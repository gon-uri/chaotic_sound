/**
 * The now-playing card (ADR 0050): whether it is folded to its title, and how much of the
 * canvas it covers. Small and part of the first load, because the canvas asks for the room
 * before the card's own code has arrived.
 */

import { create } from "zustand";
import type { Rect, Size } from "../touch/viewFit.ts";

const KEY = "chaotic-sound:now-playing";

/**
 * The room the card takes on a desktop (Card.tsx hands these numbers to nowplaying.css).
 * `height` is its tallest (a sentence of two lines), before "More" is opened.
 */
export const CARD = { left: 60, bottom: 15, width: 580, height: 118, folded: 36 } as const;

/** On a canvas smaller than this the card starts folded (until the visitor unfolds it). */
const ROOMY: Size = { width: 1100, height: 640 };

export interface NowPlayingState {
  /** The visitor's choice, or null: decide by the size of the canvas. */
  folded: boolean | null;
  setFolded: (folded: boolean) => void;
}

function saved(): boolean | null {
  try {
    const v = globalThis.localStorage?.getItem(KEY);
    return v === "folded" ? true : v === "open" ? false : null;
  } catch {
    return null; // storage unavailable (a private window)
  }
}

export const useNowPlayingStore = create<NowPlayingState>((set) => ({
  folded: saved(),
  setFolded: (folded) => {
    try {
      globalThis.localStorage?.setItem(KEY, folded ? "folded" : "open");
    } catch {
      // remembering is a convenience only
    }
    set({ folded });
  },
}));

export function isFolded(choice: boolean | null, canvas: Size): boolean {
  return choice ?? (canvas.width < ROOMY.width || canvas.height < ROOMY.height);
}

/** The part of a canvas (in its own pixels) that the card covers on a desktop. */
export function cardRect(canvas: Size, folded: boolean): Rect {
  const height = folded ? CARD.folded : CARD.height;
  return {
    x: CARD.left,
    y: canvas.height - CARD.bottom - height,
    width: Math.min(CARD.width, canvas.width - CARD.left - CARD.bottom),
    height,
  };
}
