/**
 * Installable and offline (improvement 4.3, ADR 0024). main.tsx calls `registerPwa()` once.
 *
 * It registers the service worker (sw.js, written by the build: see sw-template.js for what
 * a service worker is). After the first visit the whole app is cached, so the editor, the
 * sound and Learn more work with no network, and the browser offers to install the app.
 *
 * Only in production builds (the dev server has no sw.js, and a worker would serve stale
 * files while editing), and never when the address has `?nosw` (to test without it).
 */

import { useUiStore } from "../store/uiStore.ts";
import { tp } from "./strings.ts";

export function registerPwa(): void {
  if (!import.meta.env.PROD) return; // Vite replaces this with true/false at build time
  if (!("serviceWorker" in navigator)) return;
  if (new URLSearchParams(location.search).has("nosw")) return;
  // Register after the page has loaded, so the downloads do not compete with the app's own.
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js")
      .then(watchForUpdates)
      .catch(() => {
        // No worker (private mode, an old browser…): the app works online as before.
      });
  });
}

/**
 * Tell the user when a newer version has been installed. `controller` is the worker that
 * serves this page; none on the very first visit, when there is nothing to update.
 */
function watchForUpdates(reg: ServiceWorkerRegistration): void {
  reg.addEventListener("updatefound", () => {
    const fresh = reg.installing;
    if (fresh === null || navigator.serviceWorker.controller === null) return;
    fresh.addEventListener("statechange", () => {
      if (fresh.state === "activated") useUiStore.getState().notify(tp.updateReady);
    });
  });
}
