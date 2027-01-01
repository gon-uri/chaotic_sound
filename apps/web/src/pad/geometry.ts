/**
 * From the finger's pixels to a position on the pad and back. Pure geometry, in CSS pixels
 * from the top left corner of the view.
 */

import { homePoint, type PadSpec, type Point } from "./plan.ts";
import { playsKeys } from "./reading.ts";

export interface Rect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/**
 * The ends of an axis are this far inside the glass: the very edge of a phone is hard to
 * reach, and its system takes the swipes that begin there.
 */
const MARGIN = 20;

/** The part of the glass where the finger's place counts; outside it, the nearest end. */
export function fieldOf(glass: Rect): Rect {
  return {
    left: glass.left + MARGIN,
    top: glass.top + MARGIN,
    width: Math.max(1, glass.width - 2 * MARGIN),
    height: Math.max(1, glass.height - 2 * MARGIN),
  };
}

const clip = (v: number): number => Math.max(0, Math.min(1, v));

/** The position under a pixel: x to the right, y upward, both in [0, 1]. */
export function positionAt(field: Rect, x: number, y: number): Point {
  return {
    x: clip((x - field.left) / field.width),
    y: clip(1 - (y - field.top) / field.height),
  };
}

export function pixelOf(field: Rect, at: Point): { x: number; y: number } {
  return { x: field.left + at.x * field.width, y: field.top + (1 - at.y) * field.height };
}

/** The home ring's radius; a finger inside it is at home exactly. */
export const HOME_RADIUS = 14;

/**
 * Nobody can put a finger on one pixel, so the whole ring is home. An axis of keys has no
 * home: there only the other axis counts.
 */
export function pulledHome(pad: PadSpec, field: Rect, at: Point): Point {
  const home = homePoint(pad);
  const keys = { x: playsKeys(pad.x), y: playsKeys(pad.y) };
  const dx = keys.x ? 0 : (at.x - home.x) * field.width;
  const dy = keys.y ? 0 : (at.y - home.y) * field.height;
  if (Math.hypot(dx, dy) > HOME_RADIUS) return at;
  return { x: keys.x ? at.x : home.x, y: keys.y ? at.y : home.y };
}
