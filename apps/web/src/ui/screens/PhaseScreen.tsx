/**
 * The screen of a dynamical box: its attractor as a phase portrait.
 *
 * - Stopped: a still portrait computed with the engine's own integrator (`attractorPoints`)
 *   at the knob's value, so turning the knob morphs the picture even in silence.
 * - Playing: the live trail from the probe (the last few oscillations of the real ODE
 *   state) drawn bright over a dim portrait, with a short afterglow. The portrait follows
 *   the parameter actually in use (a cable may be moving it), and sways slowly to show
 *   the third dimension.
 *
 * A voice's trail is as bright as its sound (ADR 0045): the light, the width and the head
 * follow `boxSignal`, and a hit brightens it for a moment. A silent voice keeps a dim moving
 * trail, because its equations never stop: the amp only opens the door.
 *
 * The Chaos box reuses it (ChaosScreen.tsx): in the control colour, with its own view, and
 * with an `overlay` that draws the section plane on top.
 *
 * The portrait needs the system's tables, which download on demand (ADR 0032): until they
 * are here the glass is empty and says "Loading…" (or offers Retry if the download failed).
 */

import { attractorPoints, getSystem, type RangeName } from "@chaotic-sound/engine";
import { type ReactNode, useRef } from "react";
import { type BlockProbe, getProbe, probeFrame } from "../../audio/probes.ts";
import { catalog } from "../../store/catalog.ts";
import {
  type Normalizer,
  normalizer,
  project,
  projectedExtent,
  type View,
  viewOf,
} from "../projection.ts";
import { SystemPending, useSystems } from "../SystemPending.tsx";
import { boxSignal, SILENT } from "../signal.ts";
import { isSilenced } from "../silenced.ts";
import { drawGlass, type Screen, strokeTrace, useScreen } from "./useScreen.ts";

const PORTRAIT_POINTS = 1600;
/** While a cable moves the parameter, recompute the portrait at most this often (ms). */
const RECOMPUTE_MS = 150;
/** One full sway (there and back) takes this long (ms). */
const SWAY_PERIOD_MS = 30_000;
const PAD = 8;
/** The live picture takes this long to replace the still one, and to give way to it (ms). */
const MIX_MS = 300;
/** How long a hit brightens the trail (ms). */
const FLASH_MS = 180;

interface Portrait {
  readonly system: string;
  readonly range: RangeName;
  readonly u: number;
  readonly viewKey: string;
  readonly points: Float64Array;
  readonly dim: number;
  readonly count: number;
  readonly norm: Normalizer;
  readonly extent: [number, number];
  readonly view: View;
}

const keyOfView = (v: View): string => `${v.across}${v.up}${v.depth}${v.tilt}${v.yaw}${v.sway}`;

function computePortrait(system: string, range: RangeName, u: number, view: View): Portrait | null {
  try {
    const a = attractorPoints(catalog, system, u, PORTRAIT_POINTS, 32, 12, range);
    const norm = normalizer(a.points, a.dim, a.count);
    const extent = projectedExtent(a.points, a.dim, a.count, norm, view);
    const viewKey = keyOfView(view);
    const { points, dim, count } = a;
    return { system, range, u, viewKey, points, dim, count, norm, extent, view };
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
  /** 0: the still picture; 1: the live one. It moves in MIX_MS, so Stop fades the trail. */
  mix: number;
  mixedAt: number;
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

/** What an overlay gets to draw on top of the portrait and the trail. */
export interface OverlayContext {
  readonly s: Screen;
  readonly now: number;
  /** The live probe (undefined when stopped). */
  readonly live: BlockProbe | undefined;
  /** The parameter in use (the live one, or the knob). */
  readonly u: number;
  readonly norm: Normalizer;
  readonly view: View;
  /** Map points in the system's own units to screen coordinates (x, y pairs into `out`). */
  readonly toScreen: (points: ArrayLike<number>, count: number, out: Float32Array) => void;
}

export interface PhaseOverlay {
  /** Changes whenever the overlay looks different (the screen redraws only then). */
  key: (now: number) => string;
  draw: (o: OverlayContext) => void;
}

/** A jump wider than this fraction of the screen is a wrap (a phase going 2π → 0): no line. */
const WRAP = 0.5;

export function PhaseScreen(props: {
  blockId: string;
  system: string;
  /** The knob's position (used when no live value is available). */
  u: number;
  /** The box's range (default "chaos"): a route box's knob reads the route's tables. */
  range?: RangeName;
  width: number;
  height: number;
  label: string;
  /** Colour of the portrait and the trail: audio (a voice, warm) or control (cool). */
  signal?: "audio" | "control";
  /** The view (default: the system's classic view, projection.ts). */
  view?: View;
  overlay?: PhaseOverlay;
  /** A description for screen readers (the canvas is then an image). */
  ariaLabel?: string;
}): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Re-renders when the system's tables arrive; the next frame then draws the portrait.
  const status = useSystems([props.system]);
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
    mix: 0,
    mixedAt: 0,
  });

  useScreen(canvasRef, (s: Screen, now: number) => {
    const state = st.current;
    const probe = getProbe(props.blockId);
    const live = probe?.trail != null && probe.dim > 0 ? probe : undefined;
    const liveU = live?.values.param;
    const targetU = liveU !== undefined && Number.isFinite(liveU) ? liveU : props.u;
    const view = props.view ?? viewOf(props.system);
    const viewKey = keyOfView(view);
    const range = props.range ?? "chaos";

    // Recompute the portrait when the system or the parameter changed (throttled when live).
    const p = state.portrait;
    const stale =
      p === null ||
      p.system !== props.system ||
      p.range !== range ||
      p.viewKey !== viewKey ||
      (Math.abs(p.u - targetU) > 0.002 && (!live || now - state.computedAt > RECOMPUTE_MS));
    if (stale) {
      state.portrait = computePortrait(props.system, range, targetU, view);
      state.computedAt = now;
    }
    const portrait = state.portrait;
    // Between still and live: a short cross-fade (with reduced motion, a plain switch).
    const step = s.reduced ? 1 : Math.min(1, (now - state.mixedAt) / MIX_MS);
    state.mix = live ? Math.min(1, state.mix + step) : Math.max(0, state.mix - step);
    state.mixedAt = now;
    const mix = state.mix;
    const swaying = mix > 0 && !s.reduced && portrait !== null && portrait.view.sway > 0;
    const sway = swaying
      ? mix * portrait.view.sway * Math.sin((2 * Math.PI * now) / SWAY_PERIOD_MS)
      : 0;
    // How loud the voice is, for the eye. A Chaos box makes no sound: its trail is always lit.
    const voice = props.signal !== "control";
    const sound = voice && !isSilenced(props.blockId) ? boxSignal(props.blockId, now) : SILENT;
    const e = voice ? sound.light : 1;
    const flash = s.reduced ? 0 : Math.max(0, 1 - (now - sound.hitAt) / FLASH_MS);

    // Skip the frame if nothing visible changed.
    const frame = live ? probeFrame() : -1;
    const extra = props.overlay?.key(now) ?? "";
    const key = `${s.version}|${portrait?.system}|${portrait?.range}|${portrait?.viewKey}|${portrait?.u}|${frame}|${sway.toFixed(3)}|${mix.toFixed(2)}|${e.toFixed(2)}|${flash.toFixed(1)}|${extra}`;
    if (key === state.drawnKey) return;
    state.drawnKey = key;

    const { ctx, w, h, palette: pal } = s;
    const colour = props.signal === "control" ? pal.control : pal.audio;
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
      const jump = i > 0 && Math.abs(pts[2 * i]! - pts[2 * i - 2]!) * sx > WRAP * w;
      if (i === 0 || jump) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    const still = pal.glow ? 0.5 : 0.6;
    strokeTrace(s, colour, 0.8, still + (0.2 + 0.25 * flash - still) * mix);
    const overlay = props.overlay;
    const drawOverlay = (): void =>
      overlay?.draw({
        s,
        now,
        live,
        u: targetU,
        norm: portrait.norm,
        view: portrait.view,
        toScreen: (points, count, out) => {
          project(points, portrait.dim, count, portrait.norm, portrait.view, sway, out);
          for (let i = 0; i < count; i++) {
            out[2 * i] = w / 2 + out[2 * i]! * sx;
            out[2 * i + 1] = h / 2 - out[2 * i + 1]! * sy;
          }
        },
      });
    // Axis legend in the corner, e.g. "x · z", like the label on a plotter's axes.
    ctx.font = `10px ${pal.fontUi}`;
    ctx.fillStyle = pal.muted;
    ctx.textBaseline = "bottom";
    ctx.fillText(props.label, 6, h - 4);

    if (mix === 0) {
      state.lastTrailFrame = -1;
      state.layerVersion = ""; // the next Play starts on a clean layer
      drawOverlay();
      return;
    }
    // The live trail goes into a persistence layer, like the phosphor of a real scope:
    // each new frame first fades what is there, then draws the newest oscillations on top.
    const layer = persistence(state, s);
    const lc = layer.getContext("2d")!;
    // After Stop there is no live trail: the layer keeps its last picture while it fades.
    if (live?.trail && frame !== state.lastTrailFrame) {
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
          if (Math.abs(px(i + 1) - px(i)) > WRAP * w || Math.abs(px(i) - px(i - 1)) > WRAP * w) {
            lc.moveTo(px(i + 1), py(i + 1)); // a phase wrapped: jump, do not draw across
            continue;
          }
          lc.quadraticCurveTo(px(i), py(i), (px(i) + px(i + 1)) / 2, (py(i) + py(i + 1)) / 2);
        }
        if (Math.abs(px(i1) - px(i1 - 1)) <= WRAP * w) lc.lineTo(px(i1), py(i1));
        const age = (c + 1) / chunks; // 1 = newest
        strokeTrace(s, colour, voice ? 1 + 1.2 * e : 1.4, 0.25 + 0.75 * age * age, lc);
      }
      state.head = [w / 2 + tp[2 * (n - 1)]! * sx, h / 2 - tp[2 * (n - 1) + 1]! * sy];
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = pal.glow ? "lighter" : "source-over";
    // The light is applied here, not in the layer, so a hit lights the whole trail at once.
    const light = mix * (0.25 + 0.75 * e);
    ctx.globalAlpha = light;
    ctx.drawImage(layer, 0, 0);
    if (flash > 0) {
      ctx.globalAlpha = 0.7 * flash * mix;
      ctx.drawImage(layer, 0, 0);
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.setTransform(s.scale, 0, 0, s.scale, 0, 0);
    // The head of the trail: where the system is now.
    ctx.beginPath();
    ctx.arc(state.head[0], state.head[1], voice ? 1.6 + 2.5 * e : 2.2, 0, 2 * Math.PI);
    ctx.globalAlpha = Math.max(light, 0.6 * mix); // where the system is stays easy to find
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.globalAlpha = 1;
    drawOverlay();
  });

  // `<>…</>` (a fragment) groups two elements without adding one around them. The
  // placeholder is laid over the canvas (the screen's parent is `position: relative`).
  return (
    <>
      <canvas
        ref={canvasRef}
        className="screen"
        role={props.ariaLabel ? "img" : undefined}
        aria-label={props.ariaLabel}
        style={{ width: props.width, height: props.height }}
      />
      <SystemPending
        system={props.system}
        status={status}
        width={props.width}
        height={props.height}
      />
    </>
  );
}

/** "x · z": the variables a system's view draws across and up. */
export function axesLabel(system: string, view?: View): string {
  try {
    const v = view ?? viewOf(system);
    const vars = getSystem(system).variables;
    return `${vars[v.across]} · ${vars[v.up]}`;
  } catch {
    return "";
  }
}
