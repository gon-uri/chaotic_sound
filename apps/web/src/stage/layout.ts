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

// -- A ring of voices (ADR 0047) ----------------------------------------------------------------

/** Rings of these sizes stand on a circle; larger loops keep the grid. */
const RING_MIN = 3;
const RING_MAX = 5;
/** Seen slightly from above: how much higher the back of the circle stands than its front. */
const RING_RISE = 0.62;
/** Two orbits of a ring are at least this far apart on the screen, across or up. */
const RING_GAP = 2.15;

/**
 * The voices that drive each other in one loop, in the order the loop visits them; [] when
 * there is no loop of 3 to 5. `mutual` pairs (both ways) alone are not a ring.
 */
export function ringOf(
  pairs: readonly { leader: string; follower: string; mutual?: true }[],
): string[] {
  const next = new Map<string, string[]>();
  const add = (a: string, b: string): void => void next.set(a, [...(next.get(a) ?? []), b]);
  for (const p of pairs) {
    add(p.leader, p.follower);
    if (p.mutual) add(p.follower, p.leader);
  }
  let best: string[] = [];
  // Walk every path without repeats, and keep the longest that comes back to its start.
  const walk = (path: string[]): void => {
    for (const to of next.get(path[path.length - 1]!) ?? []) {
      if (to === path[0] && path.length >= RING_MIN && path.length > best.length) best = path;
      if (path.length < RING_MAX && !path.includes(to)) walk([...path, to]);
    }
  };
  for (const start of next.keys()) walk([start]);
  return best;
}

/** Places on a circle for `n` orbits, one at the back, as wide as it takes to stay apart. */
export function ringLayout(n: number): StageLayout {
  const spots = (r: number): Cell[] =>
    Array.from({ length: n }, (_, i) => {
      const angle = Math.PI + (2 * Math.PI * i) / n; // 180°: the back of the circle
      const z = r * Math.cos(angle);
      return { x: r * Math.sin(angle), y: -RING_RISE * z, z: z };
    });
  const apart = (cells: readonly Cell[]): boolean =>
    cells.every((a, i) =>
      cells.every(
        (b, j) => j <= i || Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) >= RING_GAP,
      ),
    );
  let r = 1.5;
  while (!apart(spots(r)) && r < 10) r += 0.05;
  const cells = spots(r);
  const span = (values: number[]): number => Math.max(...values) - Math.min(...values);
  const height = span(cells.map((c) => c.y)) + CELL;
  // Centre it: with 3 voices the back is further from the middle than the front.
  const ys = cells.map((c) => c.y);
  const mid = (Math.max(...ys) + Math.min(...ys)) / 2;
  return {
    cells: cells.map((c) => ({ ...c, y: c.y - mid })),
    cols: n,
    rows: 1,
    // The front orbits are nearer, so they need more room on the screen.
    width: (span(cells.map((c) => c.x)) + CELL) * 1.1,
    height: height * 1.1,
  };
}

/**
 * The whole stage: voices of a ring on their circle, every other voice in a grid beside it (or
 * below it, in a tall window). Without a ring it is `stageLayout`.
 */
export function layoutWithRing(
  ids: readonly string[],
  ring: readonly string[],
  aspect: number,
): StageLayout {
  if (ring.length < RING_MIN || !ring.every((id) => ids.includes(id)))
    return stageLayout(ids.length, aspect);
  const circle = ringLayout(ring.length);
  const others = ids.filter((id) => !ring.includes(id));
  const wide = aspect >= 1;
  const grid = stageLayout(others.length, wide ? aspect / 3 : aspect * 2);
  const width = wide ? circle.width + grid.width : Math.max(circle.width, grid.width);
  const height = wide ? Math.max(circle.height, grid.height) : circle.height + grid.height;
  const place = (id: string): Cell => {
    const inRing = ring.indexOf(id);
    const c = inRing >= 0 ? circle.cells[inRing]! : grid.cells[others.indexOf(id)]!;
    const half = inRing >= 0 ? -1 : 1; // the ring to the left (or above), the rest opposite
    const other = inRing >= 0 ? grid : circle;
    return wide
      ? { ...c, x: c.x + (half * other.width) / 2 }
      : { ...c, y: c.y - (half * other.height) / 2 };
  };
  return { cells: ids.map(place), cols: circle.cols + grid.cols, rows: grid.rows, width, height };
}
