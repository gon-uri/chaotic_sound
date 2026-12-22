/**
 * Where the canvas looks when a patch opens (ADR 0050). Pure geometry, tested in
 * test/openings.test.ts: no React, no DOM.
 *
 * Two coordinate systems meet here. A box's rectangle is in *flow units* (the patch's own
 * coordinates, pixels at zoom 1). The canvas, its insets and the card are in *screen
 * pixels*, from the canvas's top left corner. A `Viewport` {x, y, zoom} joins them:
 * `screen = flow * zoom + (x, y)`.
 */

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface Size {
  width: number;
  height: number;
}
/** Room kept free at each edge of the canvas, in screen pixels. */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

/** Zoomed out this far, the widest preset fits a 390 px phone (test/openings.test.ts). */
export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 2.5;
/** A patch never opens larger than life. */
const OPENING_MAX_ZOOM = 1;
/** Air around the patch, as a share of the canvas (as React Flow's `padding`). */
const PADDING = 0.06;
/** The gap kept between a box and the now-playing card. */
const CARD_GAP = 10;

/** The smallest rectangle around `rects`. */
export function boundsOf(rects: readonly Rect[]): Rect {
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  return {
    x,
    y,
    width: Math.max(...rects.map((r) => r.x + r.width)) - x,
    height: Math.max(...rects.map((r) => r.y + r.height)) - y,
  };
}

/** Show `bounds` whole and centred in the canvas minus `insets`. */
export function fitInside(bounds: Rect, canvas: Size, insets: Insets, maxZoom: number): Viewport {
  const w = Math.max(1, canvas.width - insets.left - insets.right);
  const h = Math.max(1, canvas.height - insets.top - insets.bottom);
  const zoom = Math.min(maxZoom, Math.max(MIN_ZOOM, Math.min(w / bounds.width, h / bounds.height)));
  return {
    zoom,
    x: insets.left + (w - bounds.width * zoom) / 2 - bounds.x * zoom,
    y: insets.top + (h - bounds.height * zoom) / 2 - bounds.y * zoom,
  };
}

/** `r` (flow units) as it lies on the screen under `v`. */
export function onScreen(r: Rect, v: Viewport): Rect {
  return {
    x: r.x * v.zoom + v.x,
    y: r.y * v.zoom + v.y,
    width: r.width * v.zoom,
    height: r.height * v.zoom,
  };
}

/** Do two rectangles come closer than `gap`? */
export function touches(a: Rect, b: Rect, gap = 0): boolean {
  return (
    a.x < b.x + b.width + gap &&
    b.x < a.x + a.width + gap &&
    a.y < b.y + b.height + gap &&
    b.y < a.y + a.height + gap
  );
}

/**
 * The opening view of a desktop: the whole patch, with no box under the now-playing `card`
 * (null: there is none). If the plain view would put a box there, the patch goes above the
 * card.
 */
export function openingView(boxes: readonly Rect[], canvas: Size, card: Rect | null): Viewport {
  const bounds = boundsOf(boxes);
  const px = ((1 - 1 / (1 + PADDING)) / 2) * canvas.width;
  const py = ((1 - 1 / (1 + PADDING)) / 2) * canvas.height;
  const plain: Insets = { top: py, right: px, bottom: py, left: px };
  const place = (insets: Insets) => fitInside(bounds, canvas, insets, OPENING_MAX_ZOOM);
  const view = place(plain);
  if (card === null || !boxes.some((b) => touches(onScreen(b, view), card, CARD_GAP))) return view;
  return place({ ...plain, bottom: canvas.height - card.y + CARD_GAP });
}

/**
 * What covers the canvas on a compact screen, in pixels (styles/touch.css): the strip of box
 * chips above; the dock below and, over it, the now-playing line. On a phone lying on its
 * side there is no height to spare: the line sits left of the dock, and the box may pass
 * under it.
 */
export function compactInsets(canvas: Size, card: boolean): Insets {
  if (canvas.height < 480) return { top: 56, right: 160, bottom: 8, left: 8 };
  return { top: 56, right: 8, bottom: card ? 152 : 100, left: 8 };
}

/**
 * One box, large enough to read and turn: as wide as the screen allows, but whole when that
 * keeps it at least life size. A box that is still too tall shows from its top.
 */
export function readableView(box: Rect, canvas: Size, insets: Insets): Viewport {
  const w = canvas.width - insets.left - insets.right;
  const h = canvas.height - insets.top - insets.bottom;
  const zoom = Math.min(w / box.width, Math.max(1, h / box.height), MAX_ZOOM);
  const slack = h - box.height * zoom;
  return {
    zoom,
    x: insets.left + (w - box.width * zoom) / 2 - box.x * zoom,
    y: insets.top + Math.max(0, slack / 2) - box.y * zoom,
  };
}
