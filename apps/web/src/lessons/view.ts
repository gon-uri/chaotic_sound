/**
 * Finding what a step points at on the page, and keeping it in view. The rail sits over the
 * right side of the canvas, so "in view" means inside the canvas minus the rail.
 */

import type { Target } from "./format.ts";

/** The element a target names, or null when it is not on the page. */
export function findTarget(t: Target): HTMLElement | null {
  // CSS.escape quotes any odd characters of an id for use inside a selector.
  if ("ui" in t) return visibleLessonElement(t.ui);
  const box = boxElement(t.box);
  if (box === null) return null;
  if (t.row !== undefined) {
    return box.querySelector<HTMLElement>(`[data-row="${CSS.escape(t.row)}"]`) ?? box;
  }
  if (t.css !== undefined) return box.querySelector<HTMLElement>(t.css) ?? box;
  return box;
}

/**
 * The element marked `data-lesson="<name>"` that is on screen. There can be two: on narrow
 * screens the toolbar's Play is hidden and the dock at the bottom has its own (ADR 0028).
 * A hidden element has no boxes to draw (`getClientRects()` is empty).
 */
function visibleLessonElement(name: string): HTMLElement | null {
  const all = document.querySelectorAll<HTMLElement>(`[data-lesson="${CSS.escape(name)}"]`);
  for (const el of all) if (el.getClientRects().length > 0) return el;
  return all[0] ?? null;
}

/** A box on the canvas (React Flow puts `data-id` on each node's element). */
export function boxElement(id: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`.react-flow__node[data-id="${CSS.escape(id)}"]`);
}

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** The canvas element's rectangle on the page. */
export function canvasRect(): Rect | null {
  const canvas = document.querySelector<HTMLElement>("main.canvas");
  if (canvas === null) return null;
  const c = canvas.getBoundingClientRect();
  return { left: c.left, top: c.top, right: c.right, bottom: c.bottom };
}

/**
 * The part of the canvas that is on screen and not under the rail, in page pixels. (The
 * page can be wider than the window when the toolbar does not fit, so clip to the window.)
 */
export function visibleCanvas(rail: HTMLElement | null): Rect | null {
  const c = canvasRect();
  if (c === null) return null;
  const r = rail?.getBoundingClientRect();
  // On compact screens the rail is a sheet across the top (lessons.css), not a side panel.
  const across = r !== undefined && r.width > 0.6 * window.innerWidth;
  return {
    left: Math.max(c.left, 0),
    top: Math.max(c.top, 0, across ? r.bottom : 0),
    right: Math.min(c.right, across || r === undefined ? c.right : r.left, window.innerWidth),
    bottom: Math.min(c.bottom, window.innerHeight),
  };
}

/** Is rectangle `inner` entirely inside `outer` (with a margin)? */
export function inside(inner: Rect, outer: Rect, margin = 8): boolean {
  return (
    inner.left >= outer.left + margin &&
    inner.top >= outer.top + margin &&
    inner.right <= outer.right - margin &&
    inner.bottom <= outer.bottom - margin
  );
}
