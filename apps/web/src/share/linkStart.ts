/**
 * The small part of share links that every visit needs (ADR 0028, a lighter first load):
 * is there a patch in the address? Only then is the rest (link.ts: decoding, decompression,
 * validation) downloaded. `import("./link.ts")` is a *dynamic import*: the bundler puts
 * link.ts in a file of its own, fetched the first time this line runs.
 */

/** The fragment's key: "#patch=1:…". */
export const KEY = "patch=";

/** The value after `#patch=` in a fragment ("#patch=1:abc" → "1:abc"), or null. */
export function patchFromHash(hash: string): string | null {
  const h = hash.startsWith("#") ? hash.slice(1) : hash;
  return h.startsWith(KEY) ? h.slice(KEY.length) : null;
}

export function hasPatchLink(hash: string): boolean {
  return patchFromHash(hash) !== null;
}

/**
 * Did the page open with a patch link? Read once, when this module is first imported (before
 * `loadPatchFromLink` clears the fragment), so the welcome can stay away.
 */
export const STARTED_WITH_LINK: boolean = hasPatchLink(globalThis.location?.hash ?? "");

/** Load a patch link now if the address has one, and whenever the fragment changes later. */
export function startLinkLoading(): void {
  if (typeof window === "undefined") return;
  const load = (): void => {
    if (!hasPatchLink(location.hash)) return;
    void import("./link.ts").then((m) => m.loadPatchFromLink());
  };
  // A link pasted into the address bar of an open page changes only the fragment.
  window.addEventListener("hashchange", load);
  load();
}
