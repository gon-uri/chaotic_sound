/**
 * The plumbing every screen shares: a sharp <canvas> at any pixel density and zoom, drawing
 * only while it is visible, with the theme's colours. Every screen is in the editor or its
 * toolbar, so none draws while a full-screen page covers them (ui/covered.ts).
 *
 * React idioms used here (they recur in every display):
 * - `useRef` holds a value that survives re-renders without causing one (here: the canvas
 *   element, and the latest `draw` function).
 * - `useEffect(fn, deps)` runs `fn` after React has put the element on the page; the
 *   function it returns runs when the component leaves the page (cleanup).
 * - The "latest ref" pattern: the animation loop is set up once, but always calls the newest
 *   `draw`, which sees the newest props (system, knob value, …).
 */

import { type RefObject, useEffect, useRef } from "react";
import { editorCovered } from "../covered.ts";
import { onFrame, prefersReducedMotion } from "../frameLoop.ts";
import { type Palette, palette } from "../palette.ts";

export interface Screen {
  readonly ctx: CanvasRenderingContext2D;
  /** Size in CSS pixels; the context is already scaled, so draw in these units. */
  readonly w: number;
  readonly h: number;
  /** Device pixels per CSS pixel, including the canvas zoom (for offscreen caches). */
  readonly scale: number;
  readonly palette: Palette;
  /**
   * Changes when the size or the theme changes, and when the screen was covered for a while:
   * redraw anything cached (an old afterglow too).
   */
  readonly version: string;
  /** The first frame after the screen was covered: show what is, do not ease towards it. */
  readonly uncovered: boolean;
  /** The user prefers reduced motion: no sway, fewer redraws. */
  readonly reduced: boolean;
}

export type ScreenDraw = (screen: Screen, now: number) => void;

/** Redraw at most this often when reduced motion is on (milliseconds). */
const REDUCED_INTERVAL = 200;

export function useScreen(ref: RefObject<HTMLCanvasElement | null>, draw: ScreenDraw): void {
  const drawRef = useRef(draw);
  drawRef.current = draw; // always the newest closure (latest-ref pattern)

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let visible = false;
    let w = 0;
    let h = 0;
    let scale = 1;
    let sizeVersion = 0;
    let lastDraw = -Infinity;
    let lastScaleCheck = 0;
    let covered = false;

    // Pixel density = screen density × the zoom of the React Flow canvas (a CSS transform
    // that ResizeObserver does not report), so traces stay crisp when zoomed in.
    const effectiveScale = (): number => {
      const rect = canvas.getBoundingClientRect();
      const zoom = canvas.offsetWidth > 0 ? rect.width / canvas.offsetWidth : 1;
      return Math.min(4, (globalThis.devicePixelRatio || 1) * Math.max(0.5, zoom));
    };
    const resize = (): void => {
      w = canvas.offsetWidth;
      h = canvas.offsetHeight;
      scale = effectiveScale();
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      sizeVersion++;
    };
    resize();

    // ResizeObserver: tells us when the element's box changes size.
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    // IntersectionObserver: tells us when the element enters or leaves the viewport.
    const io = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
    });
    io.observe(canvas);

    const off = onFrame((now) => {
      if (!visible || w === 0 || h === 0) return;
      if (editorCovered()) {
        covered = true;
        return;
      }
      if (now - lastScaleCheck > 500) {
        lastScaleCheck = now;
        if (Math.abs(effectiveScale() - scale) > 0.2) resize();
      }
      const reduced = prefersReducedMotion();
      if (reduced && !covered && now - lastDraw < REDUCED_INTERVAL) return;
      lastDraw = now;
      const uncovered = covered;
      covered = false;
      if (uncovered) sizeVersion++;
      const p = palette();
      const version = `${sizeVersion}:${p.version}`;
      drawRef.current({ ctx, w, h, scale, palette: p, version, uncovered, reduced }, now);
    });
    return () => {
      off();
      ro.disconnect();
      io.disconnect();
    };
  }, [ref]);
}

/** Fill the glass and draw the graticule (a 10 × 4 style grid with a brighter centre line). */
export function drawGlass(s: Screen, divisionsX = 8, divisionsY = 4): void {
  const { ctx, w, h, palette: p } = s;
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.fillStyle = p.screenBg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = p.screenGrid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < divisionsX; i++) {
    const x = Math.round((i * w) / divisionsX) + 0.5;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let j = 1; j < divisionsY; j++) {
    const y = Math.round((j * h) / divisionsY) + 0.5;
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
  // Small ticks on the centre lines, as on an oscilloscope graticule.
  ctx.beginPath();
  const cx = Math.round(w / 2) + 0.5;
  const cy = Math.round(h / 2) + 0.5;
  for (let i = 1; i < divisionsX * 5; i++) {
    const x = Math.round((i * w) / (divisionsX * 5)) + 0.5;
    ctx.moveTo(x, cy - 2);
    ctx.lineTo(x, cy + 2);
  }
  for (let j = 1; j < divisionsY * 5; j++) {
    const y = Math.round((j * h) / (divisionsY * 5)) + 0.5;
    ctx.moveTo(cx - 2, y);
    ctx.lineTo(cx + 2, y);
  }
  ctx.stroke();
}

/**
 * Stroke the current path as a trace: in glowing themes a wide faint halo under a thin
 * bright line (additive light); in Paper a single line of ink. `ctx` defaults to the
 * screen's own (pass another one to draw into an offscreen layer).
 */
export function strokeTrace(
  s: Screen,
  colour: string,
  width = 1.4,
  alpha = 1,
  ctx: CanvasRenderingContext2D = s.ctx,
): void {
  ctx.strokeStyle = colour;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (s.palette.glow) {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.16 * alpha;
    ctx.lineWidth = width * 4;
    ctx.stroke();
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.globalCompositeOperation = "source-over";
  } else {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
