/**
 * How richly the page may draw (batch 5, ADR 0048): "full", or "light" for a computer without
 * a good graphics card. Everything that costs drawing time asks `useQuality` (in React) or
 * `lightDrawing()` (inside an animation frame).
 *
 * `choice` is what the visitor wants ("auto" lets the app decide); `level` is what is used.
 * Under "auto" the app starts at full and goes to light when a 3D view finds out that the
 * browser draws 3D on the processor (the renderer's name says so), that frames are slow
 * (`FrameJudge`), or that the graphics card gave up (a lost context). It never goes back up
 * by itself during a visit: a picture that keeps changing its mind is worse than either.
 */

import { create } from "zustand";

export type QualityLevel = "full" | "light";
export type QualityChoice = "auto" | QualityLevel;

export interface QualityState {
  level: QualityLevel;
  choice: QualityChoice;
}

const STORAGE_KEY = "chaotic-sound:drawing";

function savedChoice(): QualityChoice {
  try {
    const v = globalThis.localStorage?.getItem(STORAGE_KEY);
    return v === "full" || v === "light" ? v : "auto";
  } catch {
    return "auto"; // storage is blocked (a private window)
  }
}

/** What "auto" has found out in this visit. */
let found: QualityLevel = "full";

export const useQuality = create<QualityState>(() => {
  const choice = savedChoice();
  return { level: choice === "auto" ? found : choice, choice };
});

/** True when the page should draw lightly now. */
export const lightDrawing = (): boolean => useQuality.getState().level === "light";

/** The visitor's choice, remembered in this browser. */
export function chooseQuality(choice: QualityChoice): void {
  useQuality.setState({ choice, level: choice === "auto" ? found : choice });
  try {
    if (choice === "auto") globalThis.localStorage?.removeItem(STORAGE_KEY);
    else globalThis.localStorage?.setItem(STORAGE_KEY, choice);
  } catch {
    // not remembered, but it holds for this visit
  }
}

/**
 * This computer draws slowly: under "auto", draw lightly from now on. With `force` (the
 * graphics card gave up) it happens even if the visitor chose "full", until they choose again.
 */
export function stepDown(force = false): void {
  found = "light";
  const { choice, level } = useQuality.getState();
  if (level === "full" && (choice === "auto" || force)) useQuality.setState({ level: "light" });
}

/** Does a WebGL renderer's name say that the processor draws, not a graphics card? */
export function isSoftwareRenderer(name: string): boolean {
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

// -- Judging by the frame times ---------------------------------------------------------------

/** A median frame slower than this (ms) is too slow: under about 28 frames a second. */
export const SLOW_FRAME_MS = 35;
/** The first moments are not counted: shaders compile and tables arrive. */
const WARM_UP_MS = 700;
const WINDOW_MS = 2000;
/** Fewer frames than this say little: the window waits for them. */
const MIN_FRAMES = 5;
/** Windows judged while the sound plays (the view is at its heaviest), and while it does not. */
const WINDOWS_PLAYING = 2;
const WINDOWS_STILL = 1;

export function median(values: readonly number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length === 0 ? Number.NaN : s.length % 2 === 1 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/**
 * Judges a 3D view by its first seconds: feed it every frame, and it answers "slow" once if
 * the median frame of a 2-second window is too slow. The median, not the mean: one long
 * pause (a download, a tab that was hidden) says nothing about the drawing.
 */
export class FrameJudge {
  private warm = 0;
  private times: number[] = [];
  private sum = 0;
  private playing = false;
  private left = { playing: WINDOWS_PLAYING, still: WINDOWS_STILL };

  /** Has it seen enough? (It then costs nothing.) */
  get done(): boolean {
    return this.left.playing === 0;
  }

  /** One frame that took `dtMs`. True = too slow: draw lightly. */
  frame(dtMs: number, playing: boolean): boolean {
    if (this.done || !(dtMs > 0)) return false;
    if (playing !== this.playing) {
      // Play or stop: another load, so a new window.
      this.playing = playing;
      this.restart();
    }
    if (this.warm < WARM_UP_MS) {
      this.warm += dtMs;
      return false;
    }
    const kind = playing ? "playing" : "still";
    if (this.left[kind] === 0) return false;
    this.times.push(dtMs);
    this.sum += dtMs;
    if (this.sum < WINDOW_MS || this.times.length < MIN_FRAMES) return false;
    const slow = median(this.times) > SLOW_FRAME_MS;
    this.left[kind]--;
    this.times = [];
    this.sum = 0;
    return slow;
  }

  private restart(): void {
    this.warm = 0;
    this.times = [];
    this.sum = 0;
  }
}
