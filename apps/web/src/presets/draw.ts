/**
 * Drawing a flat orbit (orbit.ts) on a 2D canvas, in the theme's colours. Shared by the preset
 * cards, the welcome and the poster.
 *
 * The look follows the visual identity: in the dark themes a trace is light on glass, so the
 * strokes are added ("lighter" compositing: where the orbit passes often, it glows brighter);
 * in Paper it is ink on paper, so the strokes simply lie on top of each other.
 */

import type { FlatOrbit } from "./orbit.ts";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Ink {
  /** A CSS colour (a token's value, read with cssVar). */
  color: string;
  /** True: light on glass (additive). False: ink on paper. */
  glow: boolean;
}

export interface Stroke {
  /** Line width in canvas units. */
  width: number;
  /** Opacity of one stroke (overlaps add up). */
  alpha: number;
  /** Points per stroke: shorter strokes let the overlaps of an orbit with itself add up. */
  chunk?: number;
  /** Draw points [from, to) only (default: all). */
  from?: number;
  to?: number;
}

/** Map orbit coordinates into `rect`, centred, keeping the proportions. y goes up. */
export function placer(
  orbit: FlatOrbit,
  rect: Rect,
): { x: (n: number) => number; y: (n: number) => number; scale: number } {
  const scale = Math.min(rect.w / (orbit.width || 1), rect.h / (orbit.height || 1));
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  return {
    x: (n) => cx + scale * orbit.xy[2 * n]!,
    y: (n) => cy - scale * orbit.xy[2 * n + 1]!,
    scale,
  };
}

/** Stroke the orbit (or part of it) once. */
export function strokeOrbit(
  g: CanvasRenderingContext2D,
  orbit: FlatOrbit,
  rect: Rect,
  ink: Ink,
  stroke: Stroke,
): void {
  const p = placer(orbit, rect);
  const from = Math.max(0, stroke.from ?? 0);
  const to = Math.min(orbit.count, stroke.to ?? orbit.count);
  const chunk = stroke.chunk ?? 400;
  g.save();
  g.globalCompositeOperation = ink.glow ? "lighter" : "source-over";
  g.strokeStyle = ink.color;
  g.globalAlpha = stroke.alpha;
  g.lineWidth = stroke.width;
  g.lineJoin = "round";
  g.lineCap = "round";
  for (let a = from; a < to - 1; a += chunk) {
    const b = Math.min(to, a + chunk + 1); // overlap one point, so the chunks join
    g.beginPath();
    g.moveTo(p.x(a), p.y(a));
    for (let n = a + 1; n < b; n++) g.lineTo(p.x(n), p.y(n));
    g.stroke();
  }
  g.restore();
}

/**
 * The orbit as a glowing trace: in the dark themes a wide faint halo under a fine bright line;
 * in Paper one line of ink. `width` is the fine line's width.
 */
export function drawTrace(
  g: CanvasRenderingContext2D,
  orbit: FlatOrbit,
  rect: Rect,
  ink: Ink,
  width: number,
  alpha: number,
  range?: { from: number; to: number },
): void {
  if (ink.glow) {
    strokeOrbit(g, orbit, rect, ink, { width: width * 4, alpha: alpha * 0.12, ...range });
  }
  strokeOrbit(g, orbit, rect, ink, { width, alpha, ...range });
}

/** A bright dot with a halo at point n (the head of a tracer). */
export function drawHead(
  g: CanvasRenderingContext2D,
  orbit: FlatOrbit,
  rect: Rect,
  ink: Ink,
  n: number,
  radius: number,
): void {
  const p = placer(orbit, rect);
  const i = Math.max(0, Math.min(orbit.count - 1, Math.floor(n)));
  g.save();
  g.fillStyle = ink.color;
  if (ink.glow) {
    g.globalCompositeOperation = "lighter";
    g.shadowColor = ink.color;
    g.shadowBlur = radius * 4;
  }
  g.beginPath();
  g.arc(p.x(i), p.y(i), radius, 0, 2 * Math.PI);
  g.fill();
  g.restore();
}
