/**
 * Screens of the Envelope and the Sample & hold boxes. Control signals, so drawn cool.
 *
 * - `EnvelopeScreen`: the attack, decay, sustain and release shape from the knobs, with the
 *   engine's formulas (ui/playing.ts), on a piecewise time axis; a dot rides the curve at the
 *   live level and stage.
 * - `HoldScreen`: the last few seconds of the input (a thin line) and the held output (a
 *   staircase), with a tick at each new value. The history is kept here, from the probe
 *   frames (about 30 a second), so very fast gates show as fewer steps than they are.
 */

import { type ReactNode, useEffect, useMemo, useRef } from "react";
import { getProbe, onProbeFrame, probeFrame } from "../../audio/probes.ts";
import { t } from "../../strings.ts";
import { formatShortTime } from "../format.ts";
import { type EnvelopeKnobs, envelopeDot, envelopeShape } from "../playing.ts";
import { type Screen, strokeTrace, useScreen } from "./useScreen.ts";

const PAD_X = 6;
const PAD_TOP = 8;
const PAD_BOTTOM = 14;

function clear(s: Screen): void {
  const { ctx, w, h, palette: p } = s;
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.fillStyle = p.screenBg;
  ctx.fillRect(0, 0, w, h);
}

export function EnvelopeScreen(props: {
  blockId: string;
  knobs: EnvelopeKnobs;
  width: number;
  height: number;
  label: string;
}): ReactNode {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawn = useRef("");
  const { attack, decay, sustain, release } = props.knobs;
  const shape = useMemo(
    () => envelopeShape({ attack, decay, sustain, release }),
    [attack, decay, sustain, release],
  );

  useScreen(ref, (s) => {
    const live = getProbe(props.blockId)?.values;
    const stage = live?.stage ?? 0;
    const level = live?.out ?? 0;
    const key = `${s.version}|${attack}|${decay}|${sustain}|${release}|${stage}|${level.toFixed(3)}`;
    if (key === drawn.current) return;
    drawn.current = key;
    const { ctx, w, h, palette: p } = s;
    clear(s);
    const xOf = (x: number): number => PAD_X + x * (w - 2 * PAD_X);
    const yOf = (y: number): number => h - PAD_BOTTOM - y * (h - PAD_TOP - PAD_BOTTOM);

    // The stage boundaries, each with its letter and its time.
    ctx.font = `8px ${p.fontUi}`;
    ctx.textBaseline = "bottom";
    ctx.lineWidth = 1;
    for (const seg of shape.segments) {
      const x = Math.round(xOf(seg.x0)) + 0.5;
      if (seg.x0 > 0) {
        ctx.strokeStyle = p.screenGrid;
        ctx.beginPath();
        ctx.moveTo(x, PAD_TOP - 4);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      ctx.fillStyle = p.muted;
      const letter = t.envelopeStages[seg.stage];
      const time = seg.seconds === null ? "" : ` ${formatShortTime(seg.seconds)}`;
      const text = xOf(seg.x1) - xOf(seg.x0) > 46 ? `${letter}${time}` : letter;
      ctx.fillText(text, x + 2, h - 2);
    }
    // The floor.
    ctx.strokeStyle = p.line;
    ctx.beginPath();
    ctx.moveTo(0, Math.round(yOf(0)) + 0.5);
    ctx.lineTo(w, Math.round(yOf(0)) + 0.5);
    ctx.stroke();

    // The shape.
    ctx.beginPath();
    shape.points.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(xOf(x), yOf(y));
      else ctx.lineTo(xOf(x), yOf(y));
    });
    strokeTrace(s, p.control, 1.4, live ? 0.55 : 0.9);

    // The live level: a dot on the curve, with a level line while it sounds.
    const dot = envelopeDot(shape, sustain, stage, level);
    if (dot !== null) {
      ctx.beginPath();
      ctx.moveTo(xOf(dot.x), yOf(0));
      ctx.lineTo(xOf(dot.x), yOf(dot.y));
      strokeTrace(s, p.control, 1, 0.35);
      ctx.beginPath();
      ctx.arc(xOf(dot.x), yOf(dot.y), 3.2, 0, 2 * Math.PI);
      ctx.fillStyle = p.glow ? p.ink : p.control;
      ctx.fill();
    }
  });

  return (
    <canvas
      ref={ref}
      className="screen"
      role="img"
      aria-label={props.label}
      style={{ width: props.width, height: props.height }}
    />
  );
}

/** Probe frames of history kept by the Sample & hold screen (about 4 s). */
const HISTORY = 120;

interface History {
  input: Float32Array;
  output: Float32Array;
  /** 1 where the held value changed (or the gate rose) on that frame. */
  tick: Uint8Array;
  /** Frames recorded so far (the newest at index (count − 1) mod HISTORY). */
  count: number;
  gate: number;
}

export function HoldScreen(props: {
  blockId: string;
  width: number;
  height: number;
  label: string;
}): ReactNode {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawn = useRef("");
  const hist = useRef<History>({
    input: new Float32Array(HISTORY),
    output: new Float32Array(HISTORY),
    tick: new Uint8Array(HISTORY),
    count: 0,
    gate: 0,
  });

  // Record every probe frame (no drawing here: the screen draws on the animation loop).
  useEffect(
    () =>
      onProbeFrame(() => {
        const v = getProbe(props.blockId)?.values;
        const h = hist.current;
        if (v === undefined) {
          h.count = 0; // stopped: start over
          return;
        }
        const i = h.count % HISTORY;
        const prev = h.count > 0 ? h.output[(h.count - 1) % HISTORY]! : Number.NaN;
        const out = v.out ?? 0;
        const gate = v.gate ?? 0;
        h.input[i] = v.in ?? 0;
        h.output[i] = out;
        h.tick[i] = out !== prev || (gate >= 0.5 && h.gate < 0.5) ? 1 : 0;
        h.gate = gate;
        h.count++;
      }),
    [props.blockId],
  );

  useScreen(ref, (s) => {
    const h = hist.current;
    const key = `${s.version}|${probeFrame()}|${h.count}`;
    if (key === drawn.current) return;
    drawn.current = key;
    const { ctx, w, h: H, palette: p } = s;
    clear(s);
    const n = Math.min(h.count, HISTORY);
    const xOf = (k: number): number => w - 4 - ((n - 1 - k) * (w - 8)) / (HISTORY - 1);
    const yOf = (v: number): number => H - 5 - v * (H - 10);
    const at = (k: number): number => (h.count - n + k) % HISTORY;
    // Mid line (0.5).
    ctx.strokeStyle = p.screenGrid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, Math.round(yOf(0.5)) + 0.5);
    ctx.lineTo(w, Math.round(yOf(0.5)) + 0.5);
    ctx.stroke();
    if (n < 2) return;
    // Ticks at each new held value.
    ctx.strokeStyle = p.muted;
    ctx.beginPath();
    for (let k = 1; k < n; k++) {
      if (h.tick[at(k)] === 1) {
        const x = Math.round(xOf(k)) + 0.5;
        ctx.moveTo(x, H - 4);
        ctx.lineTo(x, H);
      }
    }
    ctx.stroke();
    // The input: a thin line.
    ctx.beginPath();
    for (let k = 0; k < n; k++) {
      const y = yOf(h.input[at(k)]!);
      if (k === 0) ctx.moveTo(xOf(k), y);
      else ctx.lineTo(xOf(k), y);
    }
    strokeTrace(s, p.control, 0.8, 0.45);
    // The held output: a staircase.
    ctx.beginPath();
    for (let k = 0; k < n; k++) {
      const y = yOf(h.output[at(k)]!);
      if (k === 0) ctx.moveTo(xOf(k), y);
      else {
        ctx.lineTo(xOf(k), yOf(h.output[at(k - 1)]!));
        ctx.lineTo(xOf(k), y);
      }
    }
    strokeTrace(s, p.control, 1.6, 1);
  });

  return (
    <canvas
      ref={ref}
      className="screen"
      role="img"
      aria-label={props.label}
      style={{ width: props.width, height: props.height }}
    />
  );
}
