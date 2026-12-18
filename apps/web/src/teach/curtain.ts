/**
 * The curtain ("hide the wiring", ADR 0035): a mode in which the patch still plays, and its
 * voices can still be muted and soloed, but every box is drawn as a neutral cover with a
 * letter (A, B, C…) and no cable is drawn. A class can then play "which is which?" by ear.
 *
 * This file is part of the editor's first load (the canvas reads it), so it stays small: a
 * tiny Zustand store and one pure function. The covers, the bar that lifts the curtain and
 * their styles are in teach/CurtainView.tsx, a lazy chunk fetched the first time the curtain
 * drops. Dropping does not wait for it: the phase changes at once (so a lesson never shows
 * its real boxes, not even for a moment), and the covers stay blank until it arrives.
 *
 * The curtain is a view, not an edit: it is not saved with the patch and not an undo step.
 * It stays down when another patch is loaded (a teacher can pick a preset behind it), lifts
 * when a lesson opens or is left, and follows the lesson's steps while one runs.
 */

import { create } from "zustand";

/**
 * - `up`: no curtain (the normal editor).
 * - `down`: covers instead of boxes, no cables.
 * - `lifting`: the real boxes are back and the covers roll up over them (a short animation;
 *   skipped when the reader asks for reduced motion).
 */
export type CurtainPhase = "up" | "down" | "lifting";

/** How long the covers take to roll up (ms), the last one included. */
export const LIFT_MS = 900;

export interface CurtainState {
  phase: CurtainPhase;
  /** Letters fixed by whoever dropped the curtain (a lesson: `voice_a` is "A"), by box id. */
  pins: Readonly<Record<string, string>>;
  /** What a screen reader was last told ("The curtain is down…"); read by a live region. */
  said: "" | "dropped" | "lifted";
  /** Has the covers' chunk (CurtainView.tsx) arrived? */
  ready: boolean;
  drop: (pins?: Readonly<Record<string, string>>) => void;
  /** Lift it; `animate` false (reduced motion, leaving a lesson) shows the boxes at once. */
  lift: (animate?: boolean) => void;
}

let liftTimer: ReturnType<typeof setTimeout> | undefined;

/** The covers' module, once fetched (`typeof import(...)`: the type of that module). */
export let curtainView: typeof import("./CurtainView.tsx") | null = null;

function loadView(): void {
  if (curtainView !== null) return;
  void import("./CurtainView.tsx").then((m) => {
    curtainView = m;
    useCurtainStore.setState({ ready: true });
  });
}

export const useCurtainStore = create<CurtainState>((set, get) => ({
  phase: "up",
  pins: {},
  said: "",
  ready: false,
  drop: (pins = {}) => {
    clearTimeout(liftTimer);
    loadView();
    set({ phase: "down", pins, said: "dropped" });
  },
  lift: (animate = true) => {
    clearTimeout(liftTimer);
    if (get().phase === "up") return;
    const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (!animate || reduced) {
      set({ phase: "up", said: "lifted" });
      return;
    }
    set({ phase: "lifting", said: "lifted" });
    liftTimer = setTimeout(() => set({ phase: "up" }), LIFT_MS);
  },
}));

/** Is the curtain hiding the wiring now (down, not lifting)? */
export function curtainDown(): boolean {
  return useCurtainStore.getState().phase === "down";
}

/** "A", "B", … "Z", then "AA", "AB", … for the n-th cover (from 0). */
export function letter(n: number): string {
  const A = "A".charCodeAt(0);
  return n < 26 ? String.fromCharCode(A + n) : letter(Math.floor(n / 26) - 1) + letter(n % 26);
}

/** A small, stable hash of a string (FNV-1a, 32 bits): the same id always mixes the same. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    // Math.imul: a 32-bit integer multiply (a plain `*` would lose bits in a float).
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0; // `>>> 0` reads the bits as an unsigned number
}

/**
 * The letter of every box under the curtain. Pinned boxes keep their letters; the others
 * take the letters left, in an order mixed by a hash of their ids, so neither the order on
 * the canvas nor the order in the file gives anything away. Stable: the same boxes always
 * get the same letters (a teacher can prepare "A is the dice" in advance). Pure (tested).
 */
export function curtainLetters(
  ids: readonly string[],
  pins: Readonly<Record<string, string>> = {},
): Map<string, string> {
  const out = new Map<string, string>();
  const taken = new Set<string>();
  for (const id of ids) {
    const pin = pins[id];
    if (pin !== undefined && !taken.has(pin)) {
      out.set(id, pin);
      taken.add(pin);
    }
  }
  const rest = ids
    .filter((id) => !out.has(id))
    .sort((a, b) => hash(`curtain:${a}`) - hash(`curtain:${b}`) || (a < b ? -1 : 1));
  let n = 0;
  for (const id of rest) {
    while (taken.has(letter(n))) n++;
    out.set(id, letter(n));
    taken.add(letter(n));
  }
  return out;
}
