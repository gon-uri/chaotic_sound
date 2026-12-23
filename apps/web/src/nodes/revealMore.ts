/**
 * Opening "More" makes a box grow downward, and its new rows can end up behind the
 * now-playing card or below the window (Butterfly Wings: the very row its card points at).
 * This says how far to move the canvas so that they show. Pure arithmetic in screen pixels,
 * tested in test/revealMore.test.ts.
 */

/** The parts of a DOM rectangle used here (`getBoundingClientRect` gives one). */
export interface Edges {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** Air kept around the box. */
const GAP = 10;

/**
 * How many pixels to move the view up (0: the section is in the clear). `openerTop` is the
 * top of the box's "More" button: the view never moves so far that this leaves the canvas.
 */
export function revealShift(
  box: Edges,
  openerTop: number,
  canvas: Edges,
  card: Edges | null,
): number {
  const underCard = card !== null && box.left < card.right && box.right > card.left;
  const floor = underCard ? Math.min(card.top, canvas.bottom) : canvas.bottom;
  const wanted = box.bottom + GAP - floor;
  const allowed = openerTop - (canvas.top + GAP);
  return Math.max(0, Math.min(wanted, allowed));
}
