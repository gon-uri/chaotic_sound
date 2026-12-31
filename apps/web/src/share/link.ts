/**
 * A patch in a link (improvement 3.5). The patch travels in the address's fragment, the part
 * after `#`, which browsers never send to a server:
 *
 *     https://gon-uri.github.io/chaotic_sound/#patch=1:<data>
 *
 * - `1:`  format 1, <data> = base64url( deflate-raw( JSON ) )
 * - `1u:` format 1, <data> = base64url( JSON ), for browsers without CompressionStream
 *
 * The JSON is `withoutDefaults(doc)` (spec §5): parameters at their default are left out.
 * base64url is base64 with `-` and `_` instead of `+` and `/`, and no `=` padding, so the
 * text needs no escaping in an address. A link is untrusted input: its size is bounded before
 * and while it is unpacked, and the patch is validated by the engine before it is loaded.
 *
 * main.tsx calls `startLinkLoading()` (linkStart.ts): when the address carries a patch, at
 * startup or later (`hashchange`: a link pasted into the address bar of an open page), it
 * loads this file and calls `loadPatchFromLink()`.
 */

import { normalizePatch, type PatchDocument, withoutDefaults } from "@chaotic-sound/engine";
import { isLoaded, systemsOf } from "../store/catalog.ts";
import { loadSystemsShown, usePatchStore, validatePatch } from "../store/patchStore.ts";
import { ks, systemLabel } from "../store/strings.ts";
import { useUiStore } from "../store/uiStore.ts";
import { useWelcomeStore } from "../welcome/welcomeStore.ts";
/** The fragment's key: `#patch=…`. */
import { KEY, patchFromHash } from "./linkStart.ts";
import { ss } from "./strings.ts";

// The address checks live in linkStart.ts (loaded on every visit); re-exported here.
export { hasPatchLink, patchFromHash, STARTED_WITH_LINK } from "./linkStart.ts";
/** The longest fragment we read (characters). The largest preset needs about 1 000. */
export const MAX_LINK_CHARS = 64 * 1024;
/** The largest patch JSON we unpack (bytes): far above any real patch, far below harm. */
export const MAX_JSON_BYTES = 512 * 1024;

/** A link that cannot be read; `message` says why, in plain words. */
export class LinkError extends Error {}

// ---------------------------------------------------------------------------------------
// base64url

/** Bytes → base64url text (no padding). */
export function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  // String.fromCharCode takes the bytes as arguments: go in slices to stay within limits.
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** base64url text → bytes; throws LinkError on a character outside the alphabet. */
export function fromBase64Url(text: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]*$/.test(text) || text.length % 4 === 1) throw new LinkError(ss.linkCorrupt);
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (text.length % 4)) % 4);
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// ---------------------------------------------------------------------------------------
// Compression, with the browser's built-in streams (no library)

/** True when this browser has CompressionStream and DecompressionStream. */
export function canCompress(): boolean {
  return (
    typeof globalThis.CompressionStream === "function" &&
    typeof globalThis.DecompressionStream === "function"
  );
}

/** Read a byte stream to its end, but stop with a LinkError past `max` bytes. */
async function readBounded(stream: ReadableStream<Uint8Array>, max: number): Promise<Uint8Array> {
  const reader = stream.getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > max) {
        void reader.cancel(); // stop the decompressor: no more memory is spent on it
        throw new LinkError(ss.linkTooLarge);
      }
      parts.push(value);
    }
  } catch (e) {
    if (e instanceof LinkError) throw e;
    throw new LinkError(ss.linkCorrupt); // the decompressor rejected the data
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** A stream that yields `bytes` once (Blob.stream() would do, but needs an ArrayBuffer copy). */
function streamOf(bytes: Uint8Array): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
}

async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  // pipeThrough sends the bytes through the compressor; the cast settles a typing detail of
  // the DOM library (the stream carries Uint8Array chunks either way).
  const out = streamOf(bytes).pipeThrough(
    new CompressionStream("deflate-raw") as unknown as ReadableWritablePair<Uint8Array, Uint8Array>,
  );
  return readBounded(out, Number.POSITIVE_INFINITY);
}

async function inflate(bytes: Uint8Array, max: number): Promise<Uint8Array> {
  const out = streamOf(bytes).pipeThrough(
    new DecompressionStream("deflate-raw") as unknown as ReadableWritablePair<
      Uint8Array,
      Uint8Array
    >,
  );
  return readBounded(out, max);
}

// ---------------------------------------------------------------------------------------
// Encoding and decoding a patch

/** The fragment value for a patch: "1:<data>" (or "1u:<data>" without compression). */
export async function encodePatch(
  doc: PatchDocument,
  compress: boolean = canCompress(),
): Promise<string> {
  const json = JSON.stringify(withoutDefaults(doc));
  const bytes = new TextEncoder().encode(json);
  if (compress) return `1:${toBase64Url(await deflate(bytes))}`;
  return `1u:${toBase64Url(bytes)}`;
}

/**
 * The patch in a fragment value ("1:<data>" or "1u:<data>"). Throws LinkError. The result is
 * only parsed, not validated: the caller validates it with the engine.
 */
export async function decodePatch(value: string): Promise<PatchDocument> {
  if (value.length > MAX_LINK_CHARS) throw new LinkError(ss.linkTooLong);
  const colon = value.indexOf(":");
  if (colon < 0) throw new LinkError(ss.linkBadFormat);
  const tag = value.slice(0, colon);
  const data = value.slice(colon + 1);
  let bytes: Uint8Array;
  if (tag === "1") {
    if (!canCompress()) throw new LinkError(ss.linkCorrupt);
    bytes = await inflate(fromBase64Url(data), MAX_JSON_BYTES);
  } else if (tag === "1u") {
    bytes = fromBase64Url(data);
    if (bytes.length > MAX_JSON_BYTES) throw new LinkError(ss.linkTooLarge);
  } else if (/^\d+u?$/.test(tag)) {
    throw new LinkError(ss.linkNewer);
  } else {
    throw new LinkError(ss.linkBadFormat);
  }
  let parsed: unknown;
  try {
    // fatal: true rejects bytes that are not valid UTF-8 instead of replacing them.
    parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new LinkError(ss.linkCorrupt);
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new LinkError(ss.linkNotPatch);
  }
  return parsed as PatchDocument;
}

/** A link to this page that carries `doc`: the address without its query, plus the patch. */
export async function linkFor(doc: PatchDocument, page: string = location.href): Promise<string> {
  const url = new URL(page);
  url.search = ""; // nothing but the patch goes in the link (no ?mute or other flags)
  url.hash = "";
  return `${url.href}#${KEY}${await encodePatch(doc)}`;
}

// ---------------------------------------------------------------------------------------
// Loading a link at startup

/** Remove the fragment from the address bar, without reloading or adding a history entry. */
function clearHash(): void {
  history.replaceState(history.state, "", location.pathname + location.search);
}

/**
 * If the address carries a patch, load it (validated) and remove it from the address. On any
 * failure: an error message, and the saved patch stays.
 */
export async function loadPatchFromLink(): Promise<void> {
  if (typeof window === "undefined") return;
  const value = patchFromHash(location.hash);
  if (value === null) return;
  clearHash(); // at once: a reload must not try the same link again
  try {
    const doc = await decodePatch(value);
    // The engine checks a patch with the tables of its systems: download them first (they
    // load on demand, ADR 0032). A failure says which system could not be loaded.
    const systems = systemsOf(normalizePatch(doc));
    await loadSystemsShown(systems).catch(() => {
      const failed = systems.filter((n) => !isLoaded(n));
      throw new LinkError(ks.failed(failed.map(systemLabel).join(", ")));
    });
    validatePatch(doc); // throws the engine's own message if the patch is not valid
    usePatchStore.getState().load(doc, { kind: "link" });
    useUiStore.getState().notify(ss.linkLoaded);
  } catch (e) {
    const why = e instanceof LinkError ? e.message : (e as Error).message;
    usePatchStore.setState({ error: ss.linkFailed(why) });
  }
  // A link pasted while the welcome is open: show the patch, or why it did not load.
  useWelcomeStore.getState().close();
}
