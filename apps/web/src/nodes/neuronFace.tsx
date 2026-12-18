/**
 * The face of a Chaos box that runs a bursting neuron (ADR 0042): the picture everybody knows
 * of a nerve cell, a spike train, alive. It loads in its own chunk, the first time a Chaos box
 * runs a burster (ChaosBox.tsx), so no other patch pays for it.
 *
 * - Above: the membrane potential x against time, scrolling, newest at the right. Each spike
 *   is one fast loop of the orbit; a few close together make a burst.
 * - Below: the slow current z, the ramp that climbs during a burst and ends it, then drains
 *   in the silence (with the section on y, a thin lane for y sits between them).
 * - The section's threshold is drawn, dashed, across the lane of the variable it watches, at
 *   the height where the gate fires: on z at 30 % it cuts each ramp once (one beat per burst);
 *   on x it cuts every spike (a drum roll).
 * - A tick under the picture at each gate: where the watched variable rises through the line
 *   (the engine's gate without its 1 % hysteresis, as on the orbit screen).
 * - Above each burst, its number of spikes; under the screen, the counts of the last bursts.
 *   In the chaotic range they never settle into a pattern: that is the chaos.
 *
 * The lanes are drawn in the box's own output units (0 to 1: what the x, y and z outputs
 * send), so the threshold line sits at its percentage. Spikes and bursts are counted on the
 * raw membrane potential (learn/neuron.ts). Stopped, it shows a still spike train at the
 * knob's current, like the orbit screen's still portrait.
 *
 * The live data is the box's probe trail: for a burster the engine keeps 256 points per
 * period and 4 periods (BURST_TRAIL_PER_PERIOD, ADR 0042).
 */

import {
  BURST_TRAIL_CAPACITY,
  BURST_TRAIL_PER_PERIOD,
  getSystem,
  integrateOrbit,
} from "@chaotic-sound/engine";
import { type ReactNode, useMemo, useRef } from "react";
import { type BlockProbe, getProbe, probeFrame } from "../audio/probes.ts";
import { systemName } from "../i18n/strings.ts";
import { findBursts, otsuSplit, spikeIndices, troughs } from "../learn/neuron.ts";
import { RUN_PER_PERIOD } from "../learn/rhythm.ts";
import { ls } from "../learn/strings.ts";
import { catalog } from "../store/catalog.ts";
import { SystemPending, useSystems } from "../ui/SystemPending.tsx";
import { drawGlass, type Screen, strokeTrace, useScreen } from "../ui/screens/useScreen.ts";

const VARS = ["x", "y", "z"] as const;
type Var = (typeof VARS)[number];
/** Counts kept under the screen. */
const KEPT = 8;
/** The knob is rounded to this step for the still picture and the gap level. */
const U_STEP = 0.02;

/** A still run at one knob position: what the screen shows when stopped, and the gap level. */
interface Still {
  u: number;
  /** The last 4 periods, interleaved x, y, z (raw), 256 points per period. */
  points: Float64Array;
  count: number;
  /** The trough level that splits gaps from slow spikes (Otsu on a long run). */
  gapLevel: number;
}

function stillRun(system: string, u: number): Still | null {
  try {
    // Fine steps, as the box takes (learn/rhythm.ts), then every `every`-th point, as the
    // probe trail has them.
    const spp = RUN_PER_PERIOD;
    const every = RUN_PER_PERIOD / BURST_TRAIL_PER_PERIOD;
    const orbit = integrateOrbit(catalog, system, u, {
      count: spp * 40,
      samplesPerPeriod: spp,
      transientPeriods: 10,
    });
    const spikes = spikeIndices(orbit.points, orbit.count, orbit.dim, 0);
    const gapLevel = otsuSplit(troughs(orbit.points, spikes, orbit.dim, 0));
    const count = BURST_TRAIL_CAPACITY;
    const points = new Float64Array(count * 3);
    const first = orbit.count - count * every;
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) points[i * 3 + k] = orbit.points[(first + i * every) * 3 + k]!;
    }
    return { u, points, count, gapLevel };
  } catch {
    return null; // the tables are not here yet
  }
}

/** Mean and peak of each variable at u: o = 0.5 + 0.5·(v − mean)/peak (spec §4.12). */
function scales(system: string, u: number): { mean: number[]; peak: number[] } | null {
  try {
    const e = catalog.get(system);
    return { mean: VARS.map((v) => e.mean(v, u)), peak: VARS.map((v) => e.peak(v, u)) };
  } catch {
    return null;
  }
}

interface Live {
  frame: number;
  /** Bursts of the trail being shown. */
  counts: number[];
  /** Keys of the onsets already counted (their state, which is the same in every frame). */
  seen: string[];
  /** The counts of the last complete bursts, newest last (live only). */
  history: number[];
  text: string;
}

export function NeuronScreen(props: {
  blockId: string;
  system: string;
  u: number;
  section: Var;
  threshold: number;
  periodS: number;
  width: number;
  height: number;
}): ReactNode {
  const status = useSystems([props.system]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const countsRef = useRef<HTMLSpanElement>(null);
  const live = useRef<Live>({ frame: -1, counts: [], seen: [], history: [], text: "" });
  const uStill = Math.round(props.u / U_STEP) * U_STEP;
  // `useMemo`: recompute only when one of the listed values changes (like a cache).
  const still = useMemo(
    () => (status === "loaded" ? stillRun(props.system, uStill) : null),
    [props.system, uStill, status],
  );

  useScreen(canvas, (s) => {
    const probe = getProbe(props.blockId);
    const trail = probe?.trail && probe.dim === 3 ? probe : null;
    const st = live.current;
    if (!trail && st.history.length > 0) {
      st.history = [];
      st.seen = [];
    }
    const u = trail ? (probe?.values.param ?? props.u) : props.u;
    const shown = draw(s, {
      props,
      still,
      trail,
      u: Number.isFinite(u) ? u : props.u,
      st,
    });
    // Live: every burst seen since Play; stopped: the bursts of the still picture.
    const counts = trail ? st.history : (shown ?? []);
    const text = counts.length > 0 ? counts.join(" · ") : trail ? ls.neuron.countsNone : "";
    if (text !== st.text && countsRef.current) {
      st.text = text;
      countsRef.current.textContent = text;
    }
  });

  const label = ls.neuron.screen(
    systemName(getSystem(props.system)),
    props.section,
    `${Math.round(100 * props.threshold)} %`,
  );
  return (
    <div className="neuron-face">
      <div className="neuron-glass" style={{ width: props.width, height: props.height }}>
        <canvas
          ref={canvas}
          className="screen"
          role="img"
          aria-label={label}
          style={{ width: props.width, height: props.height }}
        />
        <SystemPending
          system={props.system}
          status={status}
          width={props.width}
          height={props.height}
        />
      </div>
      <p className="neuron-counts" title={ls.neuron.countsTitle}>
        {ls.neuron.counts}: <span ref={countsRef} data-testid="neuron-counts" />
      </p>
    </div>
  );
}

interface DrawArgs {
  props: { section: Var; threshold: number; periodS: number; system: string };
  still: Still | null;
  trail: BlockProbe | null;
  u: number;
  st: Live;
}

/** Lanes top to bottom: [variable, top, height] in CSS pixels. */
function lanes(section: Var, h: number): [Var, number, number][] {
  const top = 13;
  const bottom = h - 12;
  const span = bottom - top;
  if (section === "y") {
    const a = Math.round(span * 0.5);
    const b = Math.round(span * 0.2);
    return [
      ["x", top, a - 4],
      ["y", top + a, b - 4],
      ["z", top + a + b, span - a - b],
    ];
  }
  const a = Math.round(span * 0.62);
  return [
    ["x", top, a - 5],
    ["z", top + a, span - a],
  ];
}

/** Draw the picture; return the spike counts of the complete bursts shown (null: nothing). */
function draw(s: Screen, a: DrawArgs): number[] | null {
  const { ctx, w, h, palette: pal } = s;
  drawGlass(s, 8, 4);
  const sc = scales(a.props.system, a.u);
  const src = a.trail?.trail ?? a.still?.points ?? null;
  const n = a.trail ? Math.floor(a.trail.trail!.length / 3) : (a.still?.count ?? 0);
  if (!sc || !src || n < 2) return null;
  const isLive = a.trail !== null;
  const gapLevel = a.still?.gapLevel;
  // The window: the newest BURST_TRAIL_CAPACITY points, right-aligned (a trail that is
  // still filling starts part-way across).
  const cap = BURST_TRAIL_CAPACITY;
  const xOf = (i: number): number => ((cap - n + i) / (cap - 1)) * w;
  const out = (k: number, i: number): number => {
    const o = 0.5 + 0.5 * ((src[i * 3 + k]! - sc.mean[k]!) / sc.peak[k]!);
    return o < 0 ? 0 : o > 1 ? 1 : o;
  };
  const sectionK = VARS.indexOf(a.props.section);
  const lane = lanes(a.props.section, h);
  const alpha = isLive ? 1 : pal.glow ? 0.55 : 0.6;

  ctx.font = `10px ${pal.fontUi}`;
  let thresholdAt: { y: number; top: number } | null = null;
  for (const [v, top, height] of lane) {
    const k = VARS.indexOf(v);
    const yOf = (o: number): number => top + (1 - o) * height;
    // The trace.
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = xOf(i);
      const y = yOf(out(k, i));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    strokeTrace(
      s,
      v === "x" ? pal.control : pal.ink,
      v === "x" ? 1.2 : 1.1,
      alpha * (v === "x" ? 1 : 0.75),
    );
    // Its name, in the corner of the lane.
    ctx.fillStyle = pal.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(v, 4, top);
    // The section's threshold, across the lane it watches.
    if (k === sectionK) {
      const y = Math.round(yOf(a.props.threshold)) + 0.5;
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = pal.warn;
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      thresholdAt = { y, top };
    }
  }

  // Gate ticks: where the watched variable rises through the threshold.
  const [, sTop, sHeight] = lane.find(([v]) => v === a.props.section)!;
  const thr = a.props.threshold;
  ctx.fillStyle = pal.warn;
  for (let i = 1; i < n; i++) {
    const p = out(sectionK, i - 1);
    const q = out(sectionK, i);
    if (p < thr && q >= thr) {
      const x = xOf(i);
      ctx.globalAlpha = alpha;
      ctx.fillRect(Math.round(x) - 1, h - 8, 2, 6);
      ctx.beginPath();
      ctx.arc(x, sTop + (1 - thr) * sHeight, 2.2, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Bursts, counted on the raw membrane potential.
  const b = findBursts(src, n, { stride: 3, gapLevel });
  ctx.fillStyle = pal.control;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = `600 10px ${pal.fontUi}`;
  let spikeAt = 0;
  for (let k = 0; k < b.onsets.length; k++) {
    // The spikes from this onset to the next one (or to the end: the burst in progress).
    while (spikeAt < b.spikes.length && b.spikes[spikeAt]! < b.onsets[k]!) spikeAt++;
    const first = spikeAt;
    const end = k + 1 < b.onsets.length ? b.onsets[k + 1]! : Infinity;
    let last = first;
    while (last + 1 < b.spikes.length && b.spikes[last + 1]! < end) last++;
    const complete = k + 1 < b.onsets.length;
    const count = last - first + 1;
    const mid = (xOf(b.spikes[first]!) + xOf(b.spikes[last]!)) / 2;
    ctx.globalAlpha = (complete ? 1 : 0.55) * alpha;
    ctx.fillText(String(count), mid, 1);
  }
  ctx.globalAlpha = 1;

  // The threshold's name, on a patch of glass so the traces do not hide it.
  if (thresholdAt) {
    const text = `${a.props.section} ${Math.round(100 * a.props.threshold)} %`;
    ctx.font = `10px ${pal.fontUi}`;
    const tw = ctx.measureText(text).width;
    const above = thresholdAt.y - thresholdAt.top > 12;
    const ty = above ? thresholdAt.y - 12 : thresholdAt.y + 2;
    ctx.fillStyle = pal.screenBg;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(w - tw - 6, ty, tw + 4, 11);
    ctx.globalAlpha = 1;
    ctx.fillStyle = pal.warn;
    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    ctx.fillText(text, w - 4, ty + 1);
  }

  // The counter under the screen: complete bursts seen live, each once.
  if (isLive && a.trail) {
    const frame = probeFrame();
    if (frame !== a.st.frame) {
      a.st.frame = frame;
      for (let k = 0; k + 1 < b.onsets.length; k++) {
        const i = b.onsets[k]!;
        const key = `${src[i * 3 + 1]}|${src[i * 3 + 2]}`;
        if (a.st.seen.includes(key)) continue;
        a.st.seen.push(key);
        if (a.st.seen.length > 4 * KEPT) a.st.seen.shift();
        a.st.history.push(b.counts[k]!);
        if (a.st.history.length > KEPT) a.st.history.shift();
      }
    }
  }
  return b.counts.slice(-KEPT);
}
