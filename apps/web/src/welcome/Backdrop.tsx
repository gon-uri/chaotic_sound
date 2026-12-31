/**
 * The welcome's background: a large attractor drawing itself, one system after another, like
 * a pen plotter (or a phosphor trace) following the orbit. Each frame strokes only the new
 * stretch of the orbit on top of what is already there, so a frame is cheap.
 *
 * Still under `prefers-reduced-motion` (the whole orbit at once), and paused while the tab is
 * hidden (the browser stops calling requestAnimationFrame then).
 *
 * Each system's tables download on demand (ADR 0032): the show asks for the first one at
 * once and for the next one while it holds the current drawing, and waits if it is late.
 */

import { type ReactNode, useEffect, useRef } from "react";
import { prepareCanvas, type Tokens } from "../learn/look.ts";
import { drawTrace, type Rect } from "../presets/draw.ts";
import { type FlatOrbit, flatOrbit } from "../presets/orbit.ts";
import {
  catalog,
  isLoaded,
  onCatalogChange,
  requestSystems,
  systemStatus,
} from "../store/catalog.ts";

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

/** Where the drawing goes: right of the title on wide and low screens, else across the top. */
export function backdropRect(w: number, h: number): Rect {
  if (w >= 900) return { x: w * 0.34, y: h * 0.04, w: w * 0.62, h: h * 0.62 };
  // A phone on its side: beside the text, left of the close button.
  if (h <= 480) return { x: w * 0.62, y: h * 0.06, w: w * 0.26, h: h * 0.6 };
  return { x: w * 0.06, y: h * 0.03, w: w * 0.88, h: h * 0.24 };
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
    requestSystems([SHOW[0]!]);

    const resize = (): void => {
      const c = prepareCanvas(el, { w: el.clientWidth, h: el.clientHeight });
      size = c ? { w: c.w, h: c.h } : { w: 0, h: 0 };
      drawn = 0; // the buffer was cleared: redraw what was there
    };
    /** Stroke the orbit from `drawn` up to point `to`. */
    const drawTo = (to: number): void => {
      const g = el.getContext("2d");
      if (!g || size.w === 0 || to <= drawn || !isLoaded(SHOW[show]!)) return;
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
      const off = onCatalogChange(() => drawTo(POINTS)); // the tables arrived late
      return () => {
        ro.disconnect();
        off();
      };
    }

    const tick = (now: number): void => {
      // A long gap (the tab was hidden) counts as one frame: the drawing resumes where it was.
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      // The system's tables are not here yet: wait, without starting its clock. If they
      // could not be downloaded (offline), skip to the next system.
      if (isLoaded(SHOW[show]!)) t += dt;
      else if (systemStatus(SHOW[show]!) === "failed") t = DRAW_S + HOLD_S + FADE_S;
      if (t < DRAW_S) {
        drawTo(Math.floor((t / DRAW_S) * POINTS));
      } else if (t < DRAW_S + HOLD_S) {
        drawTo(POINTS);
        const next = SHOW[(show + 1) % SHOW.length]!;
        if (systemStatus(next) === "idle") requestSystems([next]); // the next one, in good time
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
        if (systemStatus(SHOW[show]!) === "idle") requestSystems([SHOW[show]!]);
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
