/**
 * The Stage's own state: is it open, are the labels and controls hidden, and which voice
 * is in focus (one at a time) or all of them. A tiny Zustand store: components subscribe
 * with `useStageStore((s) => s.open)`, other code reads `useStageStore.getState()`.
 */

import { create } from "zustand";

export interface StageState {
  open: boolean;
  /** H: hide the labels and the heads-up display, for a clean picture. */
  clean: boolean;
  /** -1 = every voice; otherwise the index of the one voice shown. */
  focus: number;
  setOpen: (open: boolean) => void;
  toggleClean: () => void;
  /** Step the focus by +1 or -1 through "all, voice 0, voice 1, …" (wrapping). */
  stepFocus: (delta: number, voices: number) => void;
}

export const useStageStore = create<StageState>((set) => ({
  open: false,
  clean: false,
  focus: -1,
  setOpen: (open) => set({ open, focus: -1 }),
  toggleClean: () => set((s) => ({ clean: !s.clean })),
  stepFocus: (delta, voices) => set((s) => ({ focus: nextFocus(s.focus, delta, voices) })),
}));

/** The focus after a step: "all" is the position before the first voice. Pure (tested). */
export function nextFocus(focus: number, delta: number, voices: number): number {
  if (voices <= 1) return -1;
  const positions = voices + 1; // all, 0, 1, …, voices - 1
  const at = (((focus + 1 + delta) % positions) + positions) % positions;
  return at - 1;
}
