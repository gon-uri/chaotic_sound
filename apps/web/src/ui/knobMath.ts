/**
 * The arithmetic of a rotary knob, kept free of React and the DOM so it can be tested.
 *
 * A knob works internally on a *normalized position* n in [0, 1] (0 = fully left, 1 = fully
 * right). A `KnobScale` converts between n and the value the knob edits: linear for the
 * [0, 1] knobs of the spec, logarithmic for durations such as a modulator's period.
 */

/** The pointer sweeps 270 degrees, from 7:30 to 4:30 on a clock face. */
export const SWEEP_DEG = 270;
export const START_DEG = -135;

/** Pixels of vertical drag for the full range; Shift makes it ten times finer. */
export const DRAG_PIXELS = 200;
export const FINE_FACTOR = 10;

export interface KnobScale {
  readonly min: number;
  readonly max: number;
  /** value → position in [0, 1]. */
  toNorm(value: number): number;
  /** position in [0, 1] → value (already rounded to the scale's resolution). */
  fromNorm(n: number): number;
}

export const clamp01 = (n: number): number => (n < 0 ? 0 : n > 1 ? 1 : Number.isNaN(n) ? 0 : n);

/** Round to a number of significant digits (keeps patch files tidy: 0.4237, not 0.42371984). */
export function roundSig(x: number, digits: number): number {
  if (x === 0 || !Number.isFinite(x)) return x;
  return Number(x.toPrecision(digits));
}

/** A linear scale; `step` is the value resolution (e.g. 0.0001 for a [0, 1] knob, 1 for cents). */
export function linearScale(min: number, max: number, step = (max - min) / 10_000): KnobScale {
  const span = max - min;
  return {
    min,
    max,
    toNorm: (v) => clamp01((v - min) / span),
    fromNorm: (n) => {
      const v = min + clamp01(n) * span;
      const q = Math.round(v / step) * step;
      // Clean up float noise such as 0.30000000000000004.
      return Number(q.toFixed(Math.max(0, -Math.floor(Math.log10(step)) + 1)));
    },
  };
}

/** A logarithmic scale between two positive values (equal drag = equal ratio). */
export function logScale(min: number, max: number, digits = 3): KnobScale {
  const lo = Math.log(min);
  const span = Math.log(max) - lo;
  return {
    min,
    max,
    toNorm: (v) => clamp01((Math.log(Math.max(v, Number.MIN_VALUE)) - lo) / span),
    fromNorm: (n) => roundSig(Math.exp(lo + clamp01(n) * span), digits),
  };
}

/** Angle in degrees of the pointer at position n (0 = straight up). */
export function angleOf(n: number): number {
  return START_DEG + clamp01(n) * SWEEP_DEG;
}

/** New position after dragging `dy` pixels (positive = up) from `startNorm`. */
export function dragNorm(startNorm: number, dy: number, fine: boolean): number {
  return clamp01(startNorm + dy / (DRAG_PIXELS * (fine ? FINE_FACTOR : 1)));
}

/** New position after a wheel event (`deltaY` < 0 = wheel up = increase). */
export function wheelNorm(n: number, deltaY: number, fine: boolean): number {
  const step = fine ? 0.002 : 0.02;
  return clamp01(n + (deltaY < 0 ? step : deltaY > 0 ? -step : 0));
}

/**
 * New position for a key press, or `null` if the knob does not handle that key. Arrows
 * move 1 % (0.1 % with Shift), Page Up/Down 10 %, Home and End go to the ends.
 */
export function keyNorm(n: number, key: string, fine: boolean): number | null {
  const small = fine ? 0.001 : 0.01;
  switch (key) {
    case "ArrowUp":
    case "ArrowRight":
      return clamp01(n + small);
    case "ArrowDown":
    case "ArrowLeft":
      return clamp01(n - small);
    case "PageUp":
      return clamp01(n + 0.1);
    case "PageDown":
      return clamp01(n - 0.1);
    case "Home":
      return 0;
    case "End":
      return 1;
    default:
      return null;
  }
}

/** A point on a circle of radius r around (cx, cy) at `deg` degrees (0 = up, clockwise). */
export function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const a = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

/** SVG path of an arc from position n0 to n1 (both in [0, 1]); empty if they coincide. */
export function arcPath(cx: number, cy: number, r: number, n0: number, n1: number): string {
  const a = Math.min(clamp01(n0), clamp01(n1));
  const b = Math.max(clamp01(n0), clamp01(n1));
  if (b - a < 1e-4) return "";
  const [x0, y0] = polar(cx, cy, r, angleOf(a));
  const [x1, y1] = polar(cx, cy, r, angleOf(b));
  const large = (b - a) * SWEEP_DEG > 180 ? 1 : 0;
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
