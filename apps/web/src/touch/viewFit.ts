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
/** Under this zoom a finger cannot use a box's controls: a tap opens the box instead. */
export const OVERVIEW_ZOOM = 0.5;
export const MAX_ZOOM = 2.5;
/** A patch never opens larger than life. */
const OPENING_MAX_ZOOM = 1;
/** Air around the patch, as a share of the canvas (as React Flow's `padding`). */
const PADDING = 0.06;
/** The gap kept between a box and what floats over the canvas (the card, the zoom buttons). */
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
 * The opening view of a desktop: the whole patch, with no box under the now-playing `card` or
 * the zoom `buttons` (null: not there). Only if the plain view would put a box there, the
 * patch goes above the card, or right of the buttons.
 */
export function openingView(
  boxes: readonly Rect[],
  canvas: Size,
  card: Rect | null,
  buttons: Rect | null = null,
): Viewport {
  const bounds = boundsOf(boxes);
  const px = ((1 - 1 / (1 + PADDING)) / 2) * canvas.width;
  const py = ((1 - 1 / (1 + PADDING)) / 2) * canvas.height;
  const insets: Insets = { top: py, right: px, bottom: py, left: px };
  const place = () => fitInside(bounds, canvas, insets, OPENING_MAX_ZOOM);
  let view = place();
  const covered = (by: Rect | null): by is Rect =>
    by !== null && boxes.some((b) => touches(onScreen(b, view), by, CARD_GAP));
  const clearCard = (): void => {
    if (!covered(card)) return;
    insets.bottom = canvas.height - card.y + CARD_GAP;
    view = place();
  };
  clearCard();
  if (covered(buttons)) {
    insets.left = buttons.x + buttons.width + CARD_GAP;
    view = place();
    clearCard(); // moving right may have brought a box over the card
  }
  return view;
}

/**
 * What covers the canvas on a compact screen, in pixels (styles/touch.css): the strip of box
 * chips above; the dock below and, over it, the now-playing line. On a phone lying on its
 * side (`sideways`) there is no height to spare: the dock is at the right, and the line
 * at the bottom left is `sidewaysOverview`'s and `sidewaysInsets`' affair.
 */
export function compactInsets(card: boolean, sideways: boolean): Insets {
  if (sideways) return { top: 56, right: 160, bottom: 8, left: 8 };
  return { top: 56, right: 8, bottom: card ? 152 : 100, left: 8 };
}

/**
 * On a phone lying on its side, with one box in view: the folded now-playing line stands left
 * of the box, not across it. From left to right, in pixels: the line, the box at life size,
 * the dock (with its third button, Delete or Cancel, where there is room for it).
 */
const SIDE = { min: 210, max: 300, box: 280, gap: 8, dock: 160, dockWide: 290 } as const;

/** What a notch takes at each side of the screen (0 on most screens). */
export interface Notch {
  left: number;
  right: number;
}
/** The edges as styles/touch.css and nowplaying.css keep them: 8 px left, 16 px right. */
const edges = (n: Notch): Notch => ({ left: Math.max(8, n.left), right: Math.max(16, n.right) });
/** All that stands beside the line except the two edges. */
const BESIDE = 2 * SIDE.gap + SIDE.box + (SIDE.dockWide - 16);

/** The width of the folded line there: the same sum as `SIDE_WIDTH_CSS`. */
export function sideWidth(canvas: Size, notch: Notch): number {
  const e = edges(notch);
  const free = canvas.width - BESIDE - e.left - e.right;
  return Math.max(SIDE.min, Math.min(free, SIDE.max));
}
/** For nowplaying.css (Card.tsx hands it over), so that the numbers are written once. */
export const SIDE_WIDTH_CSS = `clamp(${SIDE.min}px, 100% - ${BESIDE}px - max(8px, env(safe-area-inset-left)) - max(16px, env(safe-area-inset-right)), ${SIDE.max}px)`;

/** The folded line on a phone lying on its side: its height, and the gap under it
 * (nowplaying.css). */
const LINE = { height: 46, gap: 24 } as const;

/**
 * The whole patch on a phone lying on its side: as large as it goes, and only if a box would
 * then lie under the now-playing line at the bottom left, above that line.
 */
export function sidewaysOverview(
  boxes: readonly Rect[],
  canvas: Size,
  card: boolean,
  notch: Notch,
): Viewport {
  const insets = compactInsets(card, true);
  const view = fitInside(boundsOf(boxes), canvas, insets, 1);
  const line: Rect = {
    x: edges(notch).left,
    y: canvas.height - LINE.gap - LINE.height,
    width: sideWidth(canvas, notch),
    height: LINE.height,
  };
  if (!card || !boxes.some((b) => touches(onScreen(b, view), line, CARD_GAP))) return view;
  const above = { ...insets, bottom: canvas.height - line.y + CARD_GAP };
  return fitInside(boundsOf(boxes), canvas, above, 1);
}

/** The room around one box on a phone lying on its side. */
export function sidewaysInsets(canvas: Size, card: boolean, notch: Notch): Insets {
  const e = edges(notch);
  const left = e.left + (card ? sideWidth(canvas, notch) + SIDE.gap : 0);
  const past = e.right - 16; // the notch pushes the dock inward by this much
  const spare = canvas.width - left - SIDE.box - past; // what life size leaves for the dock
  const dock = Math.max(SIDE.dock, Math.min(spare, SIDE.dockWide));
  return { top: 56, right: dock + past, bottom: 8, left };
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
