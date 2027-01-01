/**
 * Is the Play view open (ADR 0053), and the ways in and out. Small, because it is part of the
 * first load: the view itself (PlayView.tsx) is a lazy chunk.
 */

import { create } from "zustand";
import { prepareAudio } from "../audio/engineBridge.ts";
import { useLessonStore } from "../lessons/lessonStore.ts";
import { useCurtainStore } from "../teach/curtain.ts";

const KNOWN_KEY = "chaotic-sound:pad-known";

interface PadViewState {
  open: boolean;
  /** Has this visitor ever opened the pad? Until then a phone says what it is. */
  known: boolean;
}

export const usePadView = create<PadViewState>(() => ({
  open: false,
  known: globalThis.localStorage?.getItem(KNOWN_KEY) === "yes",
}));

/**
 * Not during a lesson (its rail talks about boxes that the pad would cover) nor under the
 * curtain (the preset's name on the pad would give the answer away).
 */
export function padAllowed(): boolean {
  return useLessonStore.getState().active === null && useCurtainStore.getState().phase === "up";
}

/** The same rule for a button: a component that uses this redraws when the answer changes. */
export function usePadAllowed(): boolean {
  const lesson = useLessonStore((s) => s.active !== null);
  const curtain = useCurtainStore((s) => s.phase !== "up");
  return !lesson && !curtain;
}

/** What had the keyboard focus when the view opened: it gets it back. */
let opener: Element | null = null;

export function openPad(): void {
  if (usePadView.getState().open || !padAllowed()) return;
  opener = document.activeElement;
  // Inside the tap or the key press that opens the pad, so that the browser allows it. (With
  // ?pad in the address nobody has pressed anything yet: then the first touch does it.)
  if (navigator.userActivation?.isActive) {
    prepareAudio().catch(() => {}); // what is wrong will be said when the sound starts
  }
  usePadView.setState({ open: true, known: true });
  try {
    localStorage.setItem(KNOWN_KEY, "yes");
  } catch {
    // a private window may not save: it will be told again next time
  }
}

export function closePad(): void {
  if (!usePadView.getState().open) return;
  usePadView.setState({ open: false });
  // In the next frame, when the editor behind is shown again. The opener may be gone (the
  // Stage's button), or never have been a control (the key P): then the focus goes to the
  // button that is on screen, in the toolbar or in a phone's dock.
  requestAnimationFrame(() => {
    const buttons = document.querySelectorAll<HTMLElement>(".pad-button, .dock-pad");
    const shown = [opener, ...buttons].find(
      (el): el is HTMLElement =>
        el instanceof HTMLElement && el !== document.body && el.getClientRects().length > 0,
    );
    opener = null;
    shown?.focus({ preventScroll: true });
  });
}
