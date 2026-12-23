/**
 * Drawing the light of one cable on the layer's canvas. The context is already moved and
 * scaled to the patch, so positions are in canvas units; sizes meant for the eye are given in
 * screen pixels and multiplied by `px` (canvas units per screen pixel).
 *
 * The light is one filled ribbon whose width follows the signal, not many short strokes: three
 * fills per cable, and no seams between the pieces.
 */

import type { Palette } from "../palette.ts";
import { DASH, GAP, type Line, pointAt, STEPS } from "./flow.ts";

export interface Brush {
  readonly ctx: CanvasRenderingContext2D;
  readonly palette: Palette;
  /** Canvas units per screen pixel (1 / zoom), and a size factor that grows with the zoom. */
  readonly px: number;
  readonly size: number;
  /** Draw the soft light around (not in Paper, not in light drawing). */
  readonly glow: boolean;
}

/** The soft light around a pulse: discs of these sizes (times its radius) and strengths. */
const HALO = [
  [3.2, 0.1],
  [2.3, 0.14],
  [1.6, 0.2],
] as const;

const at = new Float32Array(4);
const widths = new Float32Array(STEPS + 1);

/** One smooth band along the whole cable, `half[i]` wide on each side of point i. */
function band(ctx: CanvasRenderingContext2D, line: Line, half: Float32Array, k: number): void {
  const p = line.points;
  ctx.beginPath();
  for (let pass = 0; pass < 2; pass++) {
    // There along one side, back along the other.
    for (let n = 0; n <= STEPS; n++) {
      const i = pass === 0 ? n : STEPS - n;
      const a = Math.max(0, i - 1);
      const b = Math.min(STEPS, i + 1);
      const dx = p[2 * b]! - p[2 * a]!;
      const dy = p[2 * b + 1]! - p[2 * a + 1]!;
      const w = ((pass === 0 ? k : -k) * half[i]!) / (Math.hypot(dx, dy) || 1);
      const x = p[2 * i]! - dy * w;
      const y = p[2 * i + 1]! + dx * w;
      if (pass === 0 && n === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
  ctx.fill();
}

/** The same band cut into the dashes that mark a control cable. */
function dashes(ctx: CanvasRenderingContext2D, line: Line, half: Float32Array, k: number): void {
  ctx.beginPath();
  for (let d = 0; d < line.length; d += DASH + GAP) {
    const s0 = d / line.length;
    const s1 = Math.min(1, (d + DASH) / line.length);
    const w = k * half[Math.round(((s0 + s1) / 2) * STEPS)]!;
    if (w <= 0) continue;
    pointAt(line, s0, at);
    const [x0, y0, ax, ay] = [at[0]!, at[1]!, at[2]!, at[3]!];
    pointAt(line, s1, at);
    ctx.moveTo(x0 - ay * w, y0 + ax * w);
    ctx.lineTo(at[0]! - at[3]! * w, at[1]! + at[2]! * w);
    ctx.lineTo(at[0]! + at[3]! * w, at[1]! - at[2]! * w);
    ctx.lineTo(x0 + ay * w, y0 - ax * w);
    ctx.closePath();
  }
  ctx.fill();
}

/** The light along a cable: `value(s)` in [0, 1] at each fraction s of the way. */
export function drawLight(
  b: Brush,
  line: Line,
  signal: "audio" | "control",
  value: (s: number) => number,
): void {
  const { ctx, palette } = b;
  const grow = signal === "audio" ? 5 : 4;
  let most = 0;
  let sum = 0;
  for (let i = 0; i <= STEPS; i++) {
    const a = value(i / STEPS);
    // 1 + 5a pixels wide (a control cable 1 + 4a: the sound comes first); below a tenth the light runs out to nothing.
    widths[i] = a > 0 ? 0.5 * (1 + grow * a) * Math.min(1, 10 * a) * b.px * b.size : 0;
    most = Math.max(most, a);
    sum += a;
  }
  if (most < 0.01) return;
  ctx.fillStyle = signal === "audio" ? palette.audio : palette.control;
  if (b.glow) {
    // Two faint bands, one inside the other: the edge looks soft without a costly blur.
    const soft = 0.5 + (0.8 * sum) / (STEPS + 1);
    ctx.globalAlpha = 0.09 * soft;
    band(ctx, line, widths, 3.8);
    ctx.globalAlpha = 0.17 * soft;
    band(ctx, line, widths, 2.2);
  }
  ctx.globalAlpha = 0.95;
  if (signal === "audio") band(ctx, line, widths, 1);
  else dashes(ctx, line, widths, 1);
  ctx.globalAlpha = 1;
}

/** A gate's pulse at fraction `s`: a bright bead with a short tail behind it. */
export function drawPulse(b: Brush, line: Line, s: number): void {
  const { ctx, palette } = b;
  const r = 4 * b.px * b.size;
  pointAt(line, s, at);
  const [x, y, dx, dy] = [at[0]!, at[1]!, at[2]!, at[3]!];
  ctx.fillStyle = palette.control;
  if (b.glow) {
    for (const [k, alpha] of HALO) {
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(x, y, k * r, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  pointAt(line, s - (4.5 * r) / line.length, at);
  ctx.beginPath();
  ctx.moveTo(at[0]!, at[1]!);
  ctx.lineTo(x - dy * r, y + dx * r);
  ctx.lineTo(x + dy * r, y - dx * r);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
  // The heart of the bead: nearly white on glass, dark ink on paper.
  ctx.fillStyle = palette.ink;
  ctx.beginPath();
  ctx.arc(x, y, 0.55 * r, 0, 2 * Math.PI);
  ctx.fill();
}
