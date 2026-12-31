/**
 * When the welcome shows: at the start of every visit (ADR 0052), until the visitor presses
 * "Don't show again". A reload of the same tab is the same visit: once the welcome was closed
 * there it stays closed (sessionStorage: what a browser keeps for one tab, until it closes).
 * The logo and the File menu's "Welcome…" open it at any time.
 *
 * It never opens by itself when the address asks for something else: a patch link, a lesson,
 * the teacher's page, or `?nowelcome` (automated tests rely on this).
 */

import { create } from "zustand";
import { STARTED_WITH_LINK } from "../share/linkStart.ts";

/** Only "Don't show again" writes it. (The old key, `welcome-done`, also meant "used once".) */
const NEVER_KEY = "chaotic-sound:welcome-never";
/** In sessionStorage: this tab has closed the welcome. */
const SEEN_KEY = "chaotic-sound:welcome-seen";

/** Address flags that say what to open instead. */
const ELSEWHERE = ["nowelcome", "lesson", "teach", "curtain", "booth"];

/** Should the welcome open by itself? Pure, for the tests. */
export function shouldOpenAtStart(search: string, withLink: boolean, closed: boolean): boolean {
  const flags = new URLSearchParams(search);
  return !withLink && !closed && !ELSEWHERE.some((f) => flags.has(f));
}

// A browser may refuse its storage (private windows, settings): then the welcome just shows.
function read(area: "localStorage" | "sessionStorage", key: string): boolean {
  try {
    return (globalThis[area]?.getItem(key) ?? null) !== null;
  } catch {
    return false;
  }
}
function write(area: "localStorage" | "sessionStorage", key: string): void {
  try {
    globalThis[area]?.setItem(key, "1");
  } catch {
    // saving is a convenience only
  }
}

interface WelcomeState {
  open: boolean;
  /** Open it (the logo, the File menu's "Welcome…"). */
  show: () => void;
  /** Close it for this visit; with `never`, it no longer opens by itself. */
  close: (never?: boolean) => void;
}

export const useWelcomeStore = create<WelcomeState>((set) => ({
  open: shouldOpenAtStart(
    globalThis.location?.search ?? "",
    STARTED_WITH_LINK,
    read("localStorage", NEVER_KEY) || read("sessionStorage", SEEN_KEY),
  ),
  show: () => set({ open: true }),
  close: (never = false) => {
    write("sessionStorage", SEEN_KEY);
    if (never) write("localStorage", NEVER_KEY);
    set({ open: false });
  },
}));
