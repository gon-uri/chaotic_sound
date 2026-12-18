/**
 * The service worker of chaotic_sound (ADR 0024). The build turns this template into
 * `sw.js` at the root of the site (see pwa/vitePlugin.ts), replacing the two placeholders
 * below with the build's version and its list of files.
 *
 * What a service worker is: a small script the browser keeps next to a site, running apart
 * from the page. Once installed it sits between the page and the network: every request
 * the page makes (scripts, fonts, the audio worklet…) passes through its `fetch` handler,
 * which may answer from a local cache. That is what makes the app work offline.
 *
 * Its life cycle, in three events:
 * - `install`: the browser found a new sw.js (any byte changed). We download every file of
 *   the build into a cache named after the version. Nothing changes for open pages yet.
 * - `activate`: the new worker takes over. We delete old caches, but keep the previous
 *   version's, so a page still running the old version can lazy-load its old chunks.
 * - `fetch`: answer from the cache when we have the file, else from the network.
 *
 * Update policy: a new version installs in the background and activates at once
 * (`skipWaiting`); the page shows "a new version is ready, reload to use it"; the old page
 * keeps working until then, because its files stay in the previous cache.
 */

const VERSION = "__VERSION__";
/** Paths relative to this file (the site may live under a sub-path such as /chaotic_sound/). */
const FILES = __FILES__;
const PREFIX = "chaotic-sound-";
const CACHE = PREFIX + VERSION;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // `cache: "reload"` skips the browser's HTTP cache, so we store fresh copies.
      await cache.addAll(FILES.map((f) => new Request(f, { cache: "reload" })));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // caches.keys() lists caches in creation order: keep ours and the one before it.
      const ours = (await caches.keys()).filter((k) => k.startsWith(PREFIX) && k !== CACHE);
      const stale = ours.slice(0, Math.max(0, ours.length - 1));
      await Promise.all(stale.map((k) => caches.delete(k)));
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // never touch other sites
  event.respondWith(answer(request));
});

/** Pages (navigations) get the cached index.html whatever their ?query; files get themselves. */
async function answer(request) {
  if (request.mode === "navigate") {
    const index = new URL("index.html", self.registration.scope).href;
    const hit = await caches.match(index, { cacheName: CACHE, ignoreVary: true });
    if (hit) return hit;
  } else {
    // Look in every cache of ours: an old page may still ask for its old chunks. Match by
    // address only: `ignoreVary`, because a server may answer "Vary: Origin" and module
    // scripts are requested with an Origin header that the stored copy did not have.
    const hit = await caches.match(request.url, { ignoreSearch: true, ignoreVary: true });
    if (hit) return hit;
  }
  return fetch(request);
}
