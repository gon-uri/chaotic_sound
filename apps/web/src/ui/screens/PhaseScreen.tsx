/**
 * The screen of a dynamical box: its attractor as a phase portrait.
 *
 * - Stopped: a still portrait computed with the engine's own integrator (`attractorPoints`)
 *   at the knob's value, so turning the knob morphs the picture even in silence.
 * - Playing: the live trail from the probe (the last few oscillations of the real ODE
 *   state) drawn bright over a dim portrait, with a short afterglow. The portrait follows
 *   the parameter actually in use (a cable may be moving it), and sways slowly to show
 *   the third dimension.
 */

import { attractorPoints, getSystem } from "@chaotic-sound/engine";
import { type ReactNode, useRef } from "react";
import { getProbe, probeFrame } from "../../audio/probes.ts";
import { catalog } from "../../store/catalog.ts";
import {
  type Normalizer,
  normalizer,
  project,
  projectedExtent,
  type View,
  viewOf,
} from "../projection.ts";
import { drawGlass, type Screen, strokeTrace, useScreen } from "./useScreen.ts";

const PORTRAIT_POINTS = 1600;
/** While a cable moves the parameter, recompute the portrait at most this often (ms). */
const RECOMPUTE_MS = 150;
/** One full sway (there and back) takes this long (ms). */
const SWAY_PERIOD_MS = 30_000;
const PAD = 8;

interface Portrait {
  readonly system: string;
  readonly u: number;
  readonly points: Float64Array;
  readonly dim: number;
  readonly count: number;
  readonly norm: Normalizer;
  readonly extent: [number, number];
  readonly view: View;
}

function computePortrait(system: string, u: number): Portrait | null {
  try {
    const a = attractorPoints(catalog, system, u, PORTRAIT_POINTS, 32, 12);
    const view = viewOf(system);
    const norm = normalizer(a.points, a.dim, a.count);
    const extent = projectedExtent(a.points, a.dim, a.count, norm, view);
    return { system, u, points: a.points, dim: a.dim, count: a.count, norm, extent, view };
  } catch {
    return null; // an unknown system: leave the glass empty
  }
}

interface State {
  portrait: Portrait | null;
  computedAt: number;
  drawnKey: string;
  projected: Float32Array;
  trail: Float32Array;
  /** Offscreen canvas holding the fading trail (created on first use). */
  layer: HTMLCanvasElement | null;
  layerVersion: string;
  lastTrailFrame: number;
  head: [number, number];
}

/** The persistence layer at the screen's pixel size (cleared when the size or theme change). */
function persistence(state: State, s: Screen): HTMLCanvasElement {
  if (state.layer === null) state.layer = document.createElement("canvas");
  if (state.layerVersion !== s.version) {
    state.layer.width = Math.max(1, Math.round(s.w * s.scale));
    state.layer.height = Math.max(1, Math.round(s.h * s.scale));
    state.layerVersion = s.version;
  }
  return state.layer;
}

export function PhaseScreen(props: {
  blockId: string;
  system: string;
  /** The knob's position (used when no live value is available). */
  u: number;
  width: number;
  height: number;
  label: string;
}): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const st = useRef<State>({
    portrait: null,
    computedAt: -Infinity,
    drawnKey: "",
    projected: new Float32Array(2 * PORTRAIT_POINTS),
    trail: new Float32Array(0),
    layer: null,
    layerVersion: "",
    lastTrailFrame: -1,
    head: [0, 0],
  });

  useScreen(canvasRef, (s: Screen, now: number) => {
    const state = st.current;
    const probe = getProbe(props.blockId);
    const live = probe?.trail != null && probe.dim > 0 ? probe : undefined;
    const liveU = live?.values.param;
    const targetU = liveU !== undefined && Number.isFinite(liveU) ? liveU : props.u;

    // Recompute the portrait when the system or the parameter changed (throttled when live).
    const p = state.portrait;
    const stale =
      p === null ||
      p.system !== props.system ||
      (Math.abs(p.u - targetU) > 0.002 && (!live || now - state.computedAt > RECOMPUTE_MS));
    if (stale) {
      state.portrait = computePortrait(props.system, targetU);
      state.computedAt = now;
    }
    const portrait = state.portrait;
    const swaying = live !== undefined && !s.reduced && portrait !== null && portrait.view.sway > 0;
    const sway = swaying ? portrait.view.sway * Math.sin((2 * Math.PI * now) / SWAY_PERIOD_MS) : 0;

    // Skip the frame if nothing visible changed.
    const frame = live ? probeFrame() : -1;
    const key = `${s.version}|${portrait?.system}|${portrait?.u}|${frame}|${sway.toFixed(3)}`;
    if (key === state.drawnKey) return;
    state.drawnKey = key;

    const { ctx, w, h, palette: pal } = s;
    drawGlass(s);
    if (portrait === null) return;
    const [ex, ey] = portrait.extent;
    const sx = (w / 2 - PAD) / ex;
    const sy = (h / 2 - PAD) / ey;

    // The portrait: dim while the live trail plays over it.
    const pts = state.projected;
    project(portrait.points, portrait.dim, portrait.count, portrait.norm, portrait.view, sway, pts);
    ctx.beginPath();
    for (let i = 0; i < portrait.count; i++) {
      const x = w / 2 + pts[2 * i]! * sx;
      const y = h / 2 - pts[2 * i + 1]! * sy;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    strokeTrace(s, pal.audio, 0.8, live ? 0.2 : pal.glow ? 0.5 : 0.6);
    // Axis legend in the corner, e.g. "x · z", like the label on a plotter's axes.
    ctx.font = `10px ${pal.fontUi}`;
    ctx.fillStyle = pal.muted;
    ctx.textBaseline = "bottom";
    ctx.fillText(props.label, 6, h - 4);

    if (!live?.trail) {
      state.lastTrailFrame = -1;
      return;
    }
    // The live trail goes into a persistence layer, like the phosphor of a real scope:
    // each new frame first fades what is there, then draws the newest oscillations on top.
    const layer = persistence(state, s);
    const lc = layer.getContext("2d")!;
    if (frame !== state.lastTrailFrame) {
      state.lastTrailFrame = frame;
      lc.setTransform(s.scale, 0, 0, s.scale, 0, 0);
      lc.globalCompositeOperation = "destination-out";
      lc.fillStyle = "rgb(0 0 0 / 38%)"; // only the alpha matters for destination-out
      lc.fillRect(0, 0, w, h);
      lc.globalCompositeOperation = "source-over";
      const n = Math.floor(live.trail.length / live.dim);
      if (state.trail.length < 2 * n) state.trail = new Float32Array(2 * n);
      const tp = state.trail;
      project(live.trail, live.dim, n, portrait.norm, portrait.view, sway, tp);
      const chunks = 6;
      const per = Math.max(2, Math.ceil(n / chunks));
      for (let c = 0; c < chunks; c++) {
        const i0 = c * per;
        const i1 = Math.min(n - 1, i0 + per);
        if (i0 >= n - 1) break;
        // A smooth curve through the samples: quadratic segments that pass through the
        // midpoints and bend at the samples (32 points per oscillation would look polygonal).
        lc.beginPath();
        const px = (i: number): number => w / 2 + tp[2 * i]! * sx;
        const py = (i: number): number => h / 2 - tp[2 * i + 1]! * sy;
        lc.moveTo(px(i0), py(i0));
        for (let i = i0 + 1; i < i1; i++) {
          lc.quadraticCurveTo(px(i), py(i), (px(i) + px(i + 1)) / 2, (py(i) + py(i + 1)) / 2);
        }
        lc.lineTo(px(i1), py(i1));
        const age = (c + 1) / chunks; // 1 = newest
        strokeTrace(s, pal.audio, 1.4, 0.25 + 0.75 * age * age, lc);
      }
      state.head = [w / 2 + tp[2 * (n - 1)]! * sx, h / 2 - tp[2 * (n - 1) + 1]! * sy];
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = pal.glow ? "lighter" : "source-over";
    ctx.drawImage(layer, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.setTransform(s.scale, 0, 0, s.scale, 0, 0);
    // The head of the trail: where the system is now.
    ctx.beginPath();
    ctx.arc(state.head[0], state.head[1], 2.2, 0, 2 * Math.PI);
    ctx.fillStyle = pal.audio;
    ctx.fill();
  });

  return (
    <canvas
      ref={canvasRef}
      className="screen"
      style={{ width: props.width, height: props.height }}
    />
  );
}

/** "x · z": the variables a system's view draws across and up. */
export function axesLabel(system: string): string {
  try {
    const v = viewOf(system);
    const vars = getSystem(system).variables;
    return `${vars[v.across]} · ${vars[v.up]}`;
  } catch {
    return "";
  }
}
