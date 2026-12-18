/**
 * When the welcome shows. On a first visit it opens by itself; it keeps opening at the start
 * of later visits until the visitor has used it (played a preset, started a patch, opened the
 * Atlas or the gallery from it) or pressed "Don't show again". Closing it with ✕ or Esc only
 * says "not now". The File menu's "Welcome…" opens it at any time.
 *
 * It never opens by itself when the address carries `?nowelcome` (automated tests rely on
 * this) or a patch link (the visitor came for that patch).
 */

import { create } from "zustand";
import { STARTED_WITH_LINK } from "../share/linkStart.ts";

const DONE_KEY = "chaotic-sound:welcome-done";

/** Should the welcome open by itself? Pure, for the tests. */
export function shouldOpenAtStart(search: string, withLink: boolean, done: boolean): boolean {
  if (new URLSearchParams(search).has("nowelcome")) return false;
  if (withLink) return false;
  return !done;
}

function readDone(): boolean {
  try {
    return globalThis.localStorage?.getItem(DONE_KEY) === "1";
  } catch {
    return false; // storage unavailable (private mode): show it, it is harmless
  }
}

function writeDone(): void {
  try {
    globalThis.localStorage?.setItem(DONE_KEY, "1");
  } catch {
    // saving is a convenience only
  }
}

interface WelcomeState {
  open: boolean;
  /** Open it (the File menu's "Welcome…"). */
  show: () => void;
  /** Close it; with `done`, it no longer opens by itself. */
  close: (done: boolean) => void;
}

export const useWelcomeStore = create<WelcomeState>((set) => ({
  open: shouldOpenAtStart(globalThis.location?.search ?? "", STARTED_WITH_LINK, readDone()),
  show: () => set({ open: true }),
  close: (done) => {
    if (done) writeDone();
    set({ open: false });
  },
}));
