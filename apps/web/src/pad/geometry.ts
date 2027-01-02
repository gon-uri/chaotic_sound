/**
 * From the finger's pixels to a position on the pad and back. Pure geometry, in CSS pixels
 * from the top left corner of the view.
 */

import { homePoint, type PadSpec, type Point } from "./plan.ts";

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

/** For each axis: has it no home, because its keys sound only under a finger (`momentary`)? */
export interface Homeless {
  readonly x: boolean;
  readonly y: boolean;
}

/**
 * Nobody can put a finger on one pixel, so the whole ring is home. On an axis without a home
 * only the other one counts.
 */
export function pulledHome(pad: PadSpec, field: Rect, at: Point, homeless: Homeless): Point {
  const home = homePoint(pad);
  const dx = homeless.x ? 0 : (at.x - home.x) * field.width;
  const dy = homeless.y ? 0 : (at.y - home.y) * field.height;
  if (Math.hypot(dx, dy) > HOME_RADIUS) return at;
  return { x: homeless.x ? at.x : home.x, y: homeless.y ? at.y : home.y };
}
