/**
 * A patch in a link (share/link.ts): every example and preset survives the round trip, the
 * links stay short, and malformed or oversized links are refused without harm.
 */

import { type PatchDocument, withoutDefaults } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { PRESETS } from "../src/presets/catalog.ts";
import {
  decodePatch,
  encodePatch,
  fromBase64Url,
  hasPatchLink,
  LinkError,
  linkFor,
  MAX_JSON_BYTES,
  MAX_LINK_CHARS,
  patchFromHash,
  toBase64Url,
} from "../src/share/link.ts";
import { layout, validatePatch } from "../src/store/patchStore.ts";

const ALL: [string, PatchDocument][] = PRESETS.map((p) => [p.id, p.patch]);

async function deflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart])
    .stream()
    .pipeThrough(new CompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

describe("base64url", () => {
  test("round trip of every byte value", () => {
    const bytes = Uint8Array.from({ length: 256 * 3 }, (_, i) => i % 256);
    const text = toBase64Url(bytes);
    expect(text).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(fromBase64Url(text)).toEqual(bytes);
  });
  test("rejects characters outside the alphabet", () => {
    expect(() => fromBase64Url("ab+c")).toThrow(LinkError);
    expect(() => fromBase64Url("abc=")).toThrow(LinkError);
  });
});

describe("round trip of every preset", () => {
  test.each(ALL)("%s (compressed and plain)", async (_id, patch) => {
    // The link leaves defaults out, so compare both sides without them.
    const want = withoutDefaults(validatePatch(patch));
    for (const compress of [true, false]) {
      const value = await encodePatch(patch, compress);
      expect(value.startsWith(compress ? "1:" : "1u:")).toBe(true);
      const back = withoutDefaults(validatePatch(await decodePatch(value)));
      expect(back).toEqual(want);
    }
  });

  test("the links are short", async () => {
    const lengths = await Promise.all(
      ALL.map(async ([id, p]) => ({ id, n: (await linkFor(p, "https://example.org/a/")).length })),
    );
    lengths.sort((a, b) => b.n - a.n);
    // Printed so the report can quote them (vitest shows console output of a test).
    console.log("link lengths:", lengths.map((l) => `${l.id} ${l.n}`).join(", "));
    // A comfortable size for chat apps and e-mail (and far below the 2 MB browsers accept).
    expect(lengths[0]!.n).toBeLessThan(2000);
  });

  test("the links stay short with box positions (a patch edited on the canvas)", async () => {
    let longest = 0;
    for (const [, p] of ALL) {
      const pos = layout(p);
      const placed = { ...p, blocks: p.blocks.map((b) => ({ ...b, ui: pos.get(b.id) })) };
      longest = Math.max(longest, (await linkFor(placed, "https://example.org/a/")).length);
    }
    console.log("longest link with positions:", longest);
    expect(longest).toBeLessThan(2000);
  });

  test("the link holds nothing but the patch: no query, no old fragment", async () => {
    const link = await linkFor(ALL[0]![1], "https://example.org/app/?mute&x=1#old");
    expect(link.startsWith("https://example.org/app/#patch=1:")).toBe(true);
  });

  test("defaults are left out", async () => {
    const value = await encodePatch(ALL[0]![1], false);
    const json = new TextDecoder().decode(fromBase64Url(value.slice(3)));
    expect(JSON.parse(json)).toEqual(withoutDefaults(ALL[0]![1]));
  });
});

describe("reading the address", () => {
  test("patchFromHash", () => {
    expect(patchFromHash("#patch=1:abc")).toBe("1:abc");
    expect(patchFromHash("patch=1u:x")).toBe("1u:x");
    expect(patchFromHash("#other")).toBeNull();
    expect(patchFromHash("")).toBeNull();
    expect(hasPatchLink("#patch=")).toBe(true);
  });
});

describe("malformed and hostile links are refused", () => {
  const refuse = async (value: string): Promise<string> => {
    try {
      await decodePatch(value);
    } catch (e) {
      expect(e).toBeInstanceOf(LinkError);
      return (e as Error).message;
    }
    throw new Error(`accepted: ${value.slice(0, 40)}`);
  };

  test("no version, unknown or newer version", async () => {
    expect(await refuse("abc")).toMatch(/not a patch link/);
    expect(await refuse("x:abc")).toMatch(/not a patch link/);
    expect(await refuse("2:abc")).toMatch(/newer version/);
  });

  test("damaged data", async () => {
    expect(await refuse("1:!!!")).toMatch(/damaged/);
    expect(await refuse("1:AAAAAAAA")).toMatch(/damaged/); // not deflate data
    const good = await encodePatch(ALL[0]![1], true);
    expect(await refuse(good.slice(0, good.length - 12))).toMatch(/damaged/); // cut short
    expect(await refuse(`1u:${toBase64Url(new TextEncoder().encode("{not json"))}`)).toMatch(
      /damaged/,
    );
    expect(await refuse(`1u:${toBase64Url(Uint8Array.of(0xff, 0xfe, 0x7b))}`)).toMatch(/damaged/);
  });

  test("JSON that is not an object", async () => {
    for (const json of ["[]", "null", "42", '"patch"']) {
      expect(await refuse(`1u:${toBase64Url(new TextEncoder().encode(json))}`)).toMatch(
        /does not contain a patch/,
      );
    }
  });

  test("a link longer than the bound is refused before it is read", async () => {
    expect(await refuse(`1:${"A".repeat(MAX_LINK_CHARS)}`)).toMatch(/too long/);
  });

  test("a small link that unpacks to a huge patch (a zip bomb) stops at the bound", async () => {
    // 64 MB of spaces compress to about 64 kB; a slice that fits the length bound still
    // unpacks far beyond MAX_JSON_BYTES. The reader must stop early, not unpack it all.
    const bomb = await deflateRaw(new Uint8Array(16 * 1024 * 1024).fill(0x20));
    const value = `1:${toBase64Url(bomb)}`;
    expect(value.length).toBeLessThan(MAX_LINK_CHARS);
    expect(16 * 1024 * 1024).toBeGreaterThan(MAX_JSON_BYTES);
    expect(await refuse(value)).toMatch(/too large/);
  });

  test("an uncompressed link above the bound", async () => {
    const big = new Uint8Array(MAX_JSON_BYTES + 10).fill(0x20);
    // Too long as text as well: whichever bound comes first, it is refused.
    expect(await refuse(`1u:${toBase64Url(big)}`)).toMatch(/too (long|large)/);
  });

  test("a well-formed link to an invalid patch is caught by the engine's validation", async () => {
    const bad = { format: "chaotic-sound-patch", version: 0, blocks: [{ id: "x", type: "nope" }] };
    const value = `1u:${toBase64Url(new TextEncoder().encode(JSON.stringify(bad)))}`;
    const doc = await decodePatch(value); // reading succeeds…
    expect(() => validatePatch(doc)).toThrow(); // …validation refuses it
  });
});
