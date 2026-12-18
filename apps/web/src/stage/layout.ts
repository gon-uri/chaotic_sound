/**
 * Where the orbits stand on stage. Pure functions (no Three.js, no DOM), so they are tested.
 *
 * Every orbit is normalized to the cube [-1, 1]³ and gets a square cell of side CELL. The
 * cells form a grid whose shape fits the window (more columns on a wide screen), and the
 * grid bends into a shallow arc: the outer columns come a little towards the audience, as
 * in a concert hall, so the picture reads as a stage and not as a spreadsheet.
 */

/** Side of one cell, in scene units (an orbit spans 2, so 0.6 is the gap between orbits). */
export const CELL = 2.6;
/** How far the outer columns come forward, per unit of distance from the centre, squared. */
const ARC = 0.06;

export interface Cell {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface StageLayout {
  readonly cells: readonly Cell[];
  readonly cols: number;
  readonly rows: number;
  /** Width and height of the whole grid, in scene units. */
  readonly width: number;
  readonly height: number;
}

/**
 * The number of columns that makes the cells largest on a screen of this aspect ratio
 * (width / height). With 16 orbits on a 16:9 screen that is 6 columns of 3 rows.
 */
export function bestColumns(n: number, aspect: number): number {
  let best = 1;
  let bestSize = 0;
  for (let cols = 1; cols <= Math.max(1, n); cols++) {
    const rows = Math.ceil(n / cols);
    const size = Math.min(aspect / cols, 1 / rows); // cell side, with the screen height as 1
    if (size > bestSize + 1e-9) {
      bestSize = size;
      best = cols;
    }
  }
  return best;
}

/** Cells for `n` orbits, row by row from the top left; a short last row is centred. */
export function stageLayout(n: number, aspect: number): StageLayout {
  if (n <= 0) return { cells: [], cols: 0, rows: 0, width: 0, height: 0 };
  const cols = bestColumns(n, aspect);
  const rows = Math.ceil(n / cols);
  const cells: Cell[] = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? n - row * cols : cols;
    const col = i - row * cols;
    const x = (col - (inRow - 1) / 2) * CELL;
    const y = ((rows - 1) / 2 - row) * CELL;
    cells.push({ x, y, z: ARC * x * x });
  }
  return { cells, cols, rows, width: cols * CELL, height: rows * CELL };
}

/**
 * The camera distance at which a grid of this size fits a window of this aspect ratio,
 * with a vertical field of view of `fovDeg` degrees and a margin around it.
 */
export function fitDistance(
  width: number,
  height: number,
  aspect: number,
  fovDeg: number,
  margin = 1.18,
): number {
  const tanHalf = Math.tan((fovDeg * Math.PI) / 360);
  const forHeight = height / 2 / tanHalf;
  const forWidth = width / 2 / (tanHalf * Math.max(0.1, aspect));
  return Math.max(forHeight, forWidth) * margin + 1; // + 1: the orbits have depth
}
