/**
 * The welcome's background: a large attractor drawing itself, one system after another, like
 * a pen plotter (or a phosphor trace) following the orbit. Each frame strokes only the new
 * stretch of the orbit on top of what is already there, so a frame is cheap.
 *
 * Still under `prefers-reduced-motion` (the whole orbit at once), and paused while the tab is
 * hidden (the browser stops calling requestAnimationFrame then).
 */

import { type ReactNode, useEffect, useRef } from "react";
import { prepareCanvas, type Tokens } from "../learn/look.ts";
import { drawTrace, type Rect } from "../presets/draw.ts";
import { type FlatOrbit, flatOrbit } from "../presets/orbit.ts";
import { catalog } from "../store/catalog.ts";

/** The order of the show. */
const SHOW = ["lorenz", "chua", "rossler", "rikitake", "duffing"];
const POINTS = 9000;
/** Seconds to draw one orbit, to hold it, and to fade it out. */
const DRAW_S = 22;
const HOLD_S = 5;
const FADE_S = 1.5;

const orbits = new Map<string, FlatOrbit>();
function orbitOf(system: string): FlatOrbit {
  let o = orbits.get(system);
  if (!o) {
    o = flatOrbit(catalog, system, catalog.get(system).uDefault, {
      count: POINTS,
      samplesPerPeriod: 64,
    });
    orbits.set(system, o);
  }
  return o;
}

/** Where the drawing goes: right of the title on wide screens, across the top on narrow. */
export function backdropRect(w: number, h: number): Rect {
  if (w >= 900) return { x: w * 0.34, y: h * 0.04, w: w * 0.62, h: h * 0.62 };
  return { x: w * 0.04, y: h * 0.02, w: w * 0.92, h: h * 0.42 };
}

export function Backdrop(props: { tokens: Tokens; reduced: boolean }): ReactNode {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { tokens, reduced } = props;

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ink = { color: tokens.audio, glow: tokens.glow };
    const alpha = tokens.glow ? 0.55 : 0.4;
    let show = 0; // index into SHOW
    let drawn = 0; // points already on the canvas
    let t = 0; // seconds into the current system
    let last = performance.now();
    let frame = 0;
    let size = { w: 0, h: 0 };

    const resize = (): void => {
      const c = prepareCanvas(el, { w: el.clientWidth, h: el.clientHeight });
      size = c ? { w: c.w, h: c.h } : { w: 0, h: 0 };
      drawn = 0; // the buffer was cleared: redraw what was there
    };
    /** Stroke the orbit from `drawn` up to point `to`. */
    const drawTo = (to: number): void => {
      const g = el.getContext("2d");
      if (!g || size.w === 0 || to <= drawn) return;
      const orbit = orbitOf(SHOW[show]!);
      const range = { from: Math.max(0, drawn - 1), to };
      drawTrace(g, orbit, backdropRect(size.w, size.h), ink, 1.3, alpha, range);
      drawn = to;
    };

    resize();
    if (reduced) {
      drawTo(POINTS);
      const ro = new ResizeObserver(() => {
        resize();
        drawTo(POINTS);
      });
      ro.observe(el);
      return () => ro.disconnect();
    }

    const tick = (now: number): void => {
      // A long gap (the tab was hidden) counts as one frame: the drawing resumes where it was.
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      t += dt;
      if (t < DRAW_S) {
        drawTo(Math.floor((t / DRAW_S) * POINTS));
      } else if (t < DRAW_S + HOLD_S) {
        drawTo(POINTS);
      } else if (t < DRAW_S + HOLD_S + FADE_S) {
        // Fade: erase a little of everything each frame ("destination-out" removes paint).
        const g = el.getContext("2d");
        if (g) {
          g.save();
          g.globalCompositeOperation = "destination-out";
          g.globalAlpha = Math.min(1, dt * 4);
          g.fillRect(0, 0, size.w, size.h);
          g.restore();
        }
      } else {
        const g = el.getContext("2d");
        g?.clearRect(0, 0, size.w, size.h);
        show = (show + 1) % SHOW.length;
        t = 0;
        drawn = 0;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    const ro = new ResizeObserver(() => {
      const keep = drawn;
      resize();
      drawTo(keep);
    });
    ro.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [tokens, reduced]);

  // Decoration only: hidden from screen readers (the page's text says what this is).
  return (
    <div className="wl-backdrop" aria-hidden="true">
      <canvas ref={canvas} className="wl-backdrop-canvas" />
    </div>
  );
}
