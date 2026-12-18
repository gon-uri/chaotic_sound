/**
 * The screen of the Chaos box: its slow attractor, cool (it makes control signals), with the
 * **section plane** drawn in at the threshold (spec §4.12 step 5). The lesson it teaches: a
 * Poincaré section is something you can hear.
 *
 * - The plane is where the watched variable equals the threshold. We draw it as a faint
 *   pane; the view turns so the pane is seen at an angle or edge-on (projection.ts,
 *   `chaosView`), never face-on.
 * - Each time the live orbit pierces the plane upwards (the gate rises), a dot stays where it
 *   crossed and the pane flashes. The dots of the last few dozen crossings fade slowly: the
 *   pattern they leave is the Poincaré section.
 * - Stopped, it shows the still portrait and the plane, like the Dynamical box.
 *
 * The crossings are found on the UI side, on the probe's trail (the real ODE states, about
 * 32 points per loop): where the watched variable goes from below the plane to above it.
 * That is the engine's gate without its 1% hysteresis, so the dots and the sound agree.
 */

import { chaosValue, getSystem } from "@chaotic-sound/engine";
import { type ReactNode, useMemo, useRef } from "react";
import { probeFrame } from "../../audio/probes.ts";
import { catalog } from "../../store/catalog.ts";
import { prefersReducedMotion } from "../frameLoop.ts";
import { chaosView } from "../projection.ts";
import { type OverlayContext, type PhaseOverlay, PhaseScreen } from "./PhaseScreen.tsx";

/** Crossings kept on the glass. */
const MAX_DOTS = 40;
/** How long the pane flashes after a rise (ms). */
const FLASH_MS = 220;
/** The pane reaches a little beyond the attractor's box. */
const PANE_REACH = 1.08;

interface Dot {
  readonly p: Float64Array;
  readonly born: number;
}

interface State {
  dots: Dot[];
  /** The last trail point seen, to find the new points of the next frame. */
  last: Float32Array | null;
  lastFrame: number;
  gate: number;
  flashAt: number;
  /** The plane (section index and raw value) the dots belong to: a change clears them. */
  planeKey: string;
}

/** The raw value of the watched variable at the threshold (a phase: θ·2π). */
function planeValue(system: string, section: number, u: number, threshold: number): number {
  const sys = getSystem(system);
  if (sys.phaseIndices.includes(section)) return threshold * 2 * Math.PI;
  const entry = catalog.get(system);
  const v = sys.variables[section]!;
  return chaosValue(threshold, entry.mean(v, u), entry.peak(v, u));
}

/** Index of the newest point of `prev` inside `trail` (searching from the end), or -1. */
function findPoint(trail: Float32Array, dim: number, prev: Float32Array): number {
  const n = Math.floor(trail.length / dim);
  for (let i = n - 1; i >= 0; i--) {
    let same = true;
    for (let k = 0; k < dim && same; k++) same = trail[i * dim + k] === prev[k];
    if (same) return i;
  }
  return -1;
}

/** Take in a new probe frame: gate rises flash, new upward crossings become dots. */
function ingest(st: State, o: OverlayContext, section: number, plane: number): void {
  const live = o.live;
  const frame = probeFrame();
  if (!live || frame === st.lastFrame) return;
  st.lastFrame = frame;
  const gate = live.values.gate ?? 0;
  if (gate >= 0.5 && st.gate < 0.5) st.flashAt = o.now;
  st.gate = gate;
  const trail = live.trail;
  const dim = live.dim;
  if (!trail || dim < 3) return;
  const n = Math.floor(trail.length / dim);
  if (n < 2) return;
  // Only the points that are new since the last frame (the trail is a moving window).
  const from = st.last ? findPoint(trail, dim, st.last) : n - 2;
  const start = from < 0 ? Math.max(0, n - 33) : from;
  for (let i = start + 1; i < n; i++) {
    const a = trail[(i - 1) * dim + section]!;
    const b = trail[i * dim + section]!;
    if (a < plane && b >= plane) {
      const f = (plane - a) / (b - a);
      const p = new Float64Array(dim);
      for (let k = 0; k < dim; k++) {
        const pa = trail[(i - 1) * dim + k]!;
        p[k] = pa + f * (trail[i * dim + k]! - pa);
      }
      st.dots.push({ p, born: o.now });
      if (st.dots.length > MAX_DOTS) st.dots.shift();
    }
  }
  st.last = trail.slice((n - 1) * dim, n * dim);
}

export function ChaosScreen(props: {
  blockId: string;
  system: string;
  u: number;
  section: "x" | "y" | "z";
  threshold: number;
  width: number;
  height: number;
  label: string;
  ariaLabel: string;
}): ReactNode {
  const st = useRef<State>({
    dots: [],
    last: null,
    lastFrame: -1,
    gate: 0,
    flashAt: -Infinity,
    planeKey: "",
  });
  const sectionIndex = ["x", "y", "z"].indexOf(props.section);
  const view = useMemo(() => chaosView(props.system, sectionIndex), [props.system, sectionIndex]);
  const reduced = prefersReducedMotion();

  const overlay: PhaseOverlay = {
    key: (now) => {
      const s = st.current;
      const flash = Math.max(0, 1 - (now - s.flashAt) / FLASH_MS);
      return `${props.threshold}|${props.section}|${s.dots.length}|${reduced ? s.gate : flash.toFixed(1)}`;
    },
    draw: (o) => {
      const s = st.current;
      let plane: number;
      try {
        plane = planeValue(props.system, sectionIndex, o.u, props.threshold);
      } catch {
        return; // an unknown system: no plane
      }
      const planeKey = `${props.system}|${sectionIndex}`;
      if (planeKey !== s.planeKey) {
        s.planeKey = planeKey;
        s.dots = [];
        s.last = null;
      }
      if (!o.live) {
        s.last = null;
        s.gate = 0;
      }
      ingest(s, o, sectionIndex, plane);
      drawPlane(o, sectionIndex, plane, reduced ? (s.gate >= 0.5 ? 1 : 0) : flashOf(s, o.now));
      drawDots(o, s.dots);
    },
  };

  return (
    <PhaseScreen
      blockId={props.blockId}
      system={props.system}
      u={props.u}
      width={props.width}
      height={props.height}
      label={props.label}
      signal="control"
      view={view}
      overlay={overlay}
      ariaLabel={props.ariaLabel}
    />
  );
}

function flashOf(s: State, now: number): number {
  return Math.max(0, 1 - (now - s.flashAt) / FLASH_MS);
}

/** The section plane: a pane through the attractor's box, brighter during a flash. */
function drawPlane(o: OverlayContext, section: number, plane: number, flash: number): void {
  const { s, norm } = o;
  const { ctx, palette: pal } = s;
  const dim = norm.centre.length;
  const others = [0, 1, 2].filter((k) => k !== section && k < dim);
  if (others.length < 2) return;
  const [a, b] = others as [number, number];
  const corners = new Float64Array(4 * dim);
  const signs: [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  signs.forEach(([sa, sb], i) => {
    for (let k = 0; k < dim; k++) corners[i * dim + k] = norm.centre[k]!;
    corners[i * dim + section] = plane;
    corners[i * dim + a] = norm.centre[a]! + sa * PANE_REACH * norm.half[a]!;
    corners[i * dim + b] = norm.centre[b]! + sb * PANE_REACH * norm.half[b]!;
  });
  const xy = new Float32Array(8);
  o.toScreen(corners, 4, xy);
  ctx.beginPath();
  ctx.moveTo(xy[0]!, xy[1]!);
  for (let i = 1; i < 4; i++) ctx.lineTo(xy[2 * i]!, xy[2 * i + 1]!);
  ctx.closePath();
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = pal.control;
  ctx.globalAlpha = 0.07 + 0.22 * flash;
  ctx.fill();
  ctx.globalAlpha = 0.45 + 0.55 * flash;
  ctx.strokeStyle = pal.control;
  ctx.lineWidth = 1 + flash;
  ctx.setLineDash([4, 3]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

/** The crossings: newest brightest, the oldest fading out. */
function drawDots(o: OverlayContext, dots: readonly Dot[]): void {
  if (dots.length === 0) return;
  const { s } = o;
  const { ctx, palette: pal } = s;
  const xy = new Float32Array(2);
  dots.forEach((d, i) => {
    o.toScreen(d.p, 1, xy);
    const age = (i + 1) / dots.length; // 1 = newest
    const newest = i === dots.length - 1;
    ctx.beginPath();
    ctx.arc(xy[0]!, xy[1]!, newest ? 3 : 1.8, 0, 2 * Math.PI);
    ctx.globalAlpha = 0.25 + 0.75 * age;
    ctx.fillStyle = pal.glow ? pal.ink : pal.control;
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}
