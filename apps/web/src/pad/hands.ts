/**
 * Playing the pad without a finger on it: the keys of the computer and the two sliders of a
 * screen reader (ADR 0053, point 10).
 */

import { togglePlay } from "../audio/engineBridge.ts";
import { go } from "../nowplaying/go.ts";
import { typingIn } from "../stage/StageSlot.tsx";
import { usePatchStore } from "../store/patchStore.ts";
import { announce } from "../touch/announce.tsx";
import type { Point } from "./plan.ts";
import { goHome, lift, moveTo, toggleSwitch, touch, usePadStore } from "./player.ts";
import { cellNotes, playsKeys, stepFrom } from "./reading.ts";
import { pt } from "./strings.ts";

export type AxisName = "x" | "y";

/** A key of a Keyboard box pressed without a finger sounds this long (ms). */
const KEY_MS = 450;
let keyTimer: ReturnType<typeof setTimeout> | undefined;

/** Move the light along one axis. On an axis of keys that plays the key, for a moment. */
export function place(name: AxisName, t: number): void {
  const { pad, at } = usePadStore.getState();
  if (pad === null) return;
  const to: Point = { ...at, [name]: t };
  if (!playsKeys(pad[name])) {
    moveTo(to);
    return;
  }
  clearTimeout(keyTimer);
  touch(to);
  keyTimer = setTimeout(lift, KEY_MS);
}

/** One press of an arrow: to the next note, or a small step (with Shift a smaller one). */
function step(name: AxisName, direction: 1 | -1, fine: boolean): void {
  const { pad, at } = usePadStore.getState();
  if (pad === null) return;
  const cells = cellNotes(usePatchStore.getState().doc, pad[name])?.length ?? null;
  place(name, stepFrom(pad[name], at[name], direction, cells, fine));
}

/** A switch, said aloud for who does not see it light up. */
export function flip(index: number): void {
  toggleSwitch(index);
  const { pad, lit } = usePadStore.getState();
  const sw = pad?.switches[index];
  if (sw !== undefined) announce(pt.switched(pt.words[sw.word], lit[index] ?? false));
}

/** The digit of a key, also where digits need Shift (a French keyboard); otherwise null. */
function digitOf(e: KeyboardEvent): string | null {
  return /^[0-9]$/.test(e.key) ? e.key : (/^Digit([0-9])$/.exec(e.code)?.[1] ?? null);
}

/** Which slider has the focus, if one has. */
function sliderOf(target: EventTarget | null): AxisName | null {
  const name = target instanceof HTMLInputElement ? target.dataset.axis : undefined;
  return name === "x" || name === "y" ? name : null;
}

const ARROWS: Readonly<Record<string, readonly [AxisName, 1 | -1]>> = {
  ArrowLeft: ["x", -1],
  ArrowRight: ["x", 1],
  ArrowDown: ["y", -1],
  ArrowUp: ["y", 1],
};

/** Keys that the browser or a focused button needs, and the one the editor answers (R records). */
const LET_THROUGH = new Set(["Tab", "Enter", "r", "R"]);

/**
 * One key pressed while the Play view is open. It is called in the "capture" phase on the
 * window, before any other listener, and stops every key that is not for the page itself, so
 * that the editor behind never hears it: Delete must not delete a box nobody sees.
 */
export function onPadKey(e: KeyboardEvent, leave: () => void): void {
  // [ and ] may need Alt, or AltGr (which Windows reports as Ctrl + Alt).
  const bracket = (e.key === "[" || e.key === "]") && !e.metaKey && (!e.ctrlKey || e.altKey);
  if (!bracket && (e.metaKey || e.ctrlKey || e.altKey)) {
    // Undo and redo go on working (after "Keep"); the editor's other shortcuts do not.
    if (!/^[zy]$/i.test(e.key)) e.stopPropagation();
    return;
  }
  if (typingIn(e.target) || LET_THROUGH.has(e.key)) return;
  e.stopPropagation();

  const arrow = ARROWS[e.key];
  const digit = digitOf(e);
  if (arrow !== undefined) {
    // On a slider every arrow moves that slider, as the reader of a screen reader expects.
    step(sliderOf(e.target) ?? arrow[0], arrow[1], e.shiftKey);
  } else if (e.key === " ") {
    if (e.target instanceof HTMLButtonElement) return; // Space presses the button in focus
    if (!e.repeat) togglePlay();
  } else if (e.repeat) return;
  else if (e.key === "Escape" || e.key === "p" || e.key === "P") leave();
  else if (bracket) go(e.key === "[" ? "previous" : "next");
  else if (digit === "0") goHome();
  else if (digit === "1" || digit === "2") flip(Number(digit) - 1);
  else return;
  e.preventDefault();
}
