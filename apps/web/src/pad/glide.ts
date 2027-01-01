/**
 * The pad's knobs follow the finger a little late (a one-pole filter, like a spring without
 * bounce). A browser reports a finger 60 to 120 times a second; without this each report
 * would be a small step in the sound. Pure, tested in test/pad.test.ts.
 */

import type { Point } from "./plan.ts";

/** Time constant of the glide, in milliseconds: fast enough to feel direct. */
export const GLIDE_MS = 45;
/** Closer than this to the finger, the glide is over. */
const CLOSE = 0.0005;

/** Where the knobs are `dt` ms after they were at `from`, on their way to `to`. */
export function glideStep(from: Point, to: Point, dt: number): Point {
  const a = 1 - Math.exp(-Math.max(0, dt) / GLIDE_MS);
  const step = (p: number, q: number): number => (Math.abs(q - p) < CLOSE ? q : p + a * (q - p));
  return { x: step(from.x, to.x), y: step(from.y, to.y) };
}
