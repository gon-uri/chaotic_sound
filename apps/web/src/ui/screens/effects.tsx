/**
 * The screens of the effect boxes. Each one draws what its box does to a sound, from the
 * settings, and follows the live values (the probe) while a cable moves them:
 *
 * - `ResponseScreen` (Filter): gain against frequency, the curve every filter is known by;
 * - `EchoScreen` (Delay): what one click becomes, against time (left channel up, right down);
 * - `TailScreen` (Reverb): the tail of one click, the lows outliving the highs.
 *
 * They are pictures of the settings, not measurements of the sound. The formulas come from
 * the engine (`filterGain`, `delaySeconds`, `reverbSeconds`, …), so a picture cannot drift
 * from what is heard.
 */

import {
  delayEchoGain,
  delaySeconds,
  type FilterMode,
  filterGain,
  reverbHighRatio,
  reverbLineSeconds,
  reverbSeconds,
} from "@chaotic-sound/engine";
import { type ReactNode, useRef } from "react";
import { getProbe } from "../../audio/probes.ts";
import { type Screen, strokeTrace, useScreen } from "./useScreen.ts";

/** A finite number, or the fallback (a probe value is NaN or absent before the first frame). */
function finiteOr(v: number | undefined, fallback: number): number {
  return v !== undefined && Number.isFinite(v) ? v : fallback;
}

/** Fill the glass and return the 2D context. */
function clear(s: Screen): CanvasRenderingContext2D {
  const { ctx, w, h, palette: p } = s;
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.fillStyle = p.screenBg;
  ctx.fillRect(0, 0, w, h);
  return ctx;
}

interface Mark {
  readonly x: number;
  readonly text: string;
}

/** Vertical graticule lines at the given x positions, with tiny legends at the bottom. */
function axisMarks(s: Screen, marks: readonly Mark[]): void {
  const { ctx, h, palette: p } = s;
  ctx.strokeStyle = p.screenGrid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const m of marks) {
    const x = Math.round(m.x) + 0.5;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  ctx.stroke();
  ctx.font = `8px ${p.fontUi}`;
  ctx.textBaseline = "bottom";
  ctx.textAlign = "left";
  ctx.fillStyle = p.muted;
  ctx.globalAlpha = 0.85;
  for (const m of marks) ctx.fillText(m.text, Math.round(m.x) + 3, h - 1);
  ctx.globalAlpha = 1;
}

/** A horizontal hairline across the glass (a zero line). */
function zeroLine(s: Screen, y: number): void {
  const { ctx, w, palette: p } = s;
  ctx.strokeStyle = p.line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, Math.round(y) + 0.5);
  ctx.lineTo(w, Math.round(y) + 0.5);
  ctx.stroke();
}

/** The dry click at time zero: a bar of ink, up and down from the centre line. */
function dryClick(s: Screen, x: number, mid: number, height: number): void {
  const { ctx, palette: p } = s;
  if (height <= 0) return;
  ctx.fillStyle = p.ink;
  ctx.globalAlpha = 0.75;
  ctx.fillRect(x - 1, mid - height, 2, 2 * height);
  ctx.globalAlpha = 1;
}

/** Height (0 to 1) of an amplitude on a decibel scale with the given floor. */
function dbHeight(amp: number, floorDb: number): number {
  if (!(amp > 0)) return 0;
  return Math.max(0, 1 - (20 * Math.log10(amp)) / floorDb);
}

/** Equal-power dry and wet gains of a mix knob (spec §4.6). */
function dryWet(mix: number): { dry: number; wet: number } {
  return { dry: Math.cos((Math.PI / 2) * mix), wet: Math.sin((Math.PI / 2) * mix) };
}

const canvasOf = (
  ref: React.RefObject<HTMLCanvasElement | null>,
  props: { width: number; height: number; label: string },
): ReactNode => (
  <canvas
    ref={ref}
    className="screen"
    role="img"
    aria-label={props.label}
    style={{ width: props.width, height: props.height }}
  />
);

// -- Filter ---------------------------------------------------------------------------------

/** The response is drawn for this sample rate (the real one only matters near 20 kHz). */
const NOMINAL_RATE = 48_000;
const DB_TOP = 15;
const DB_BOTTOM = -39;

/**
 * The filter's gain from 20 Hz to 20 kHz on a logarithmic axis. The cutoff control is
 * itself a logarithmic frequency (f = 20·1000^u), so u runs evenly from the left edge to
 * the right edge and the curve slides without changing shape.
 */
export function ResponseScreen(props: {
  blockId: string;
  mode: FilterMode;
  cutoff: number;
  resonance: number;
  width: number;
  height: number;
  label: string;
}): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawn = useRef("");
  useScreen(canvasRef, (s: Screen) => {
    const live = getProbe(props.blockId)?.values;
    const u = finiteOr(live?.cutoff, props.cutoff);
    const r = finiteOr(live?.resonance, props.resonance);
    const key = `${s.version}|${props.mode}|${u.toFixed(4)}|${r.toFixed(4)}`;
    if (key === drawn.current) return;
    drawn.current = key;

    const { w, h, palette: p } = s;
    const ctx = clear(s);
    const yOf = (db: number): number => ((DB_TOP - db) / (DB_TOP - DB_BOTTOM)) * h;
    // Decades: 20 Hz is the left edge; a frequency f sits at log(f/20)/log(1000) of the width.
    axisMarks(
      s,
      [100, 1000, 10_000].map((f) => ({
        x: (Math.log(f / 20) / Math.log(1000)) * w,
        text: f >= 1000 ? `${f / 1000}k` : `${f}`,
      })),
    );
    zeroLine(s, yOf(0)); // above this line the filter makes a frequency louder

    const n = Math.max(48, Math.round(w));
    const trace = (): void => {
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const f = Math.min(20 * 1000 ** (i / n), 0.499 * NOMINAL_RATE);
        const gain = filterGain(props.mode, f, u, r, NOMINAL_RATE);
        const y = yOf(Math.max(DB_BOTTOM - 6, 20 * Math.log10(Math.max(gain, 1e-9))));
        if (i === 0) ctx.moveTo(0, y);
        else ctx.lineTo((i / n) * w, y);
      }
    };
    // What passes: a faint fill under the curve, then the curve itself.
    trace();
    ctx.lineTo(w, h + 2);
    ctx.lineTo(0, h + 2);
    ctx.closePath();
    ctx.fillStyle = p.audio;
    ctx.globalAlpha = p.glow ? 0.14 : 0.1;
    ctx.fill();
    ctx.globalAlpha = 1;
    trace();
    strokeTrace(s, p.audio, 1.5);
    // The cutoff: a small marker on the bottom edge.
    const xc = u * w;
    ctx.fillStyle = p.audio;
    ctx.beginPath();
    ctx.moveTo(xc, h - 5);
    ctx.lineTo(xc + 3.5, h);
    ctx.lineTo(xc - 3.5, h);
    ctx.closePath();
    ctx.fill();
  });
  return canvasOf(canvasRef, props);
}

// -- Delay ----------------------------------------------------------------------------------

/** Right edge of the echo picture, in seconds. */
const ECHO_SPAN_S = 6;
/** Echoes quieter than this are not drawn (decibels). */
const ECHO_FLOOR_DB = 48;
const ECHO_MARKS = [
  { t: 0.1, text: ".1" },
  { t: 0.5, text: ".5" },
  { t: 1, text: "1s" },
  { t: 2, text: "2" },
  { t: 4, text: "4" },
];

/**
 * One click and its echoes. Time runs to the right on a square-root axis, so both a 10 ms
 * slap and a 3 s loop fit; a bar's height is the echo's level in decibels. Left channel
 * up, right channel down: with ping-pong the echoes alternate. While playing, the echoes
 * sit at the delay length the tape slew has reached, so turning Time shows the glide.
 */
export function EchoScreen(props: {
  blockId: string;
  time: number;
  feedback: number;
  mix: number;
  pingPong: boolean;
  width: number;
  height: number;
  label: string;
}): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawn = useRef("");
  useScreen(canvasRef, (s: Screen) => {
    const live = getProbe(props.blockId)?.values;
    const seconds = finiteOr(live?.seconds, delaySeconds(props.time));
    const mix = finiteOr(live?.mix, props.mix);
    const key = `${s.version}|${seconds.toFixed(4)}|${props.feedback}|${mix.toFixed(3)}|${props.pingPong}`;
    if (key === drawn.current) return;
    drawn.current = key;

    const { w, h, palette: p } = s;
    const ctx = clear(s);
    const x0 = 5;
    const xOf = (t: number): number => x0 + Math.sqrt(t / ECHO_SPAN_S) * (w - x0 - 2);
    const mid = h / 2;
    const half = mid - 3;
    axisMarks(
      s,
      ECHO_MARKS.map((m) => ({ x: xOf(m.t), text: m.text })),
    );
    zeroLine(s, mid);

    const { dry, wet } = dryWet(mix);
    const g = delayEchoGain(props.feedback);
    ctx.beginPath();
    let amp = wet; // echo k has level wet·g^(k−1)
    for (let k = 1; k <= 600; k++) {
      const t = k * seconds;
      const height = dbHeight(amp, -ECHO_FLOOR_DB) * half;
      if (t > ECHO_SPAN_S || height <= 0) break;
      const x = xOf(t);
      const left = !props.pingPong || k % 2 === 1;
      const right = !props.pingPong || k % 2 === 0;
      ctx.moveTo(x, left ? mid - height : mid);
      ctx.lineTo(x, right ? mid + height : mid);
      amp *= g;
    }
    strokeTrace(s, p.audio, 1.6);
    dryClick(s, x0, mid, dbHeight(dry, -ECHO_FLOOR_DB) * half);
    // L and R legends, so "up" and "down" need no explaining.
    ctx.font = `8px ${p.fontUi}`;
    ctx.fillStyle = p.muted;
    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    ctx.fillText("L", w - 3, 2);
    ctx.textBaseline = "bottom";
    ctx.fillText("R", w - 3, h - 1);
  });
  return canvasOf(canvasRef, props);
}

// -- Reverb ---------------------------------------------------------------------------------

/** Right edge of the tail picture, in seconds (the longest decay). */
const TAIL_SPAN_S = 30;
const TAIL_MARKS = [
  { t: 1, text: "1s" },
  { t: 5, text: "5" },
  { t: 10, text: "10" },
  { t: 20, text: "20" },
];

/** A fixed pseudo-random number in [0, 1) for bar `i` (the same grain on every redraw). */
function grain(i: number): number {
  const v = Math.sin(i * 12.9898) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * The tail of one click. It ends where the sound has fallen by 60 dB (the decay time), on a
 * square-root time axis. The dim outer tail is the low frequencies; the bright inner one is
 * the highs, which Damping makes die sooner. A larger Size starts the tail later and makes
 * its grain coarser (fewer, longer reflections).
 */
export function TailScreen(props: {
  blockId: string;
  size: number;
  decay: number;
  damping: number;
  mix: number;
  width: number;
  height: number;
  label: string;
}): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawn = useRef("");
  useScreen(canvasRef, (s: Screen) => {
    const mix = finiteOr(getProbe(props.blockId)?.values.mix, props.mix);
    const key = `${s.version}|${props.size}|${props.decay}|${props.damping}|${mix.toFixed(3)}`;
    if (key === drawn.current) return;
    drawn.current = key;

    const { w, h, palette: p } = s;
    const ctx = clear(s);
    const x0 = 5;
    const span = w - x0 - 2;
    const xOf = (t: number): number => x0 + Math.sqrt(t / TAIL_SPAN_S) * span;
    const tOf = (x: number): number => ((x - x0) / span) ** 2 * TAIL_SPAN_S;
    const mid = h / 2;
    const half = mid - 3;
    axisMarks(
      s,
      TAIL_MARKS.map((m) => ({ x: xOf(m.t), text: m.text })),
    );
    zeroLine(s, mid);

    const { dry, wet } = dryWet(mix);
    const t60 = reverbSeconds(props.decay);
    const t60High = t60 * reverbHighRatio(props.damping);
    const first = reverbLineSeconds(props.size, 0); // the first reflection
    const step = 2 + 2 * props.size;
    // A level falling by 60 dB over `t60` is a straight line on a decibel scale.
    const fall = (t: number, t60: number): number => Math.max(0, 1 - t / t60);
    const layer = (t60: number, alpha: number): void => {
      ctx.beginPath();
      let i = 0;
      for (let x = xOf(first); x <= xOf(t60) && x <= w; x += step, i++) {
        const height = wet * fall(tOf(x), t60) * half * (0.35 + 0.65 * grain(i));
        if (height < 0.3) continue;
        ctx.moveTo(x, mid - height);
        ctx.lineTo(x, mid + height);
      }
      strokeTrace(s, p.audio, 1.2, alpha);
    };
    layer(t60, p.glow ? 0.4 : 0.35); // the lows
    layer(t60High, 1); // the highs
    // The envelope of the lows, so the decay time reads as a point on the axis.
    ctx.beginPath();
    for (const sign of [-1, 1]) {
      ctx.moveTo(xOf(first), mid + sign * wet * fall(first, t60) * half);
      for (let x = xOf(first); x <= Math.min(w, xOf(t60)); x += 3) {
        ctx.lineTo(x, mid + sign * wet * fall(tOf(x), t60) * half);
      }
      ctx.lineTo(Math.min(w, xOf(t60)), mid);
    }
    strokeTrace(s, p.audio, 1, 0.5);
    dryClick(s, x0, mid, dry * half);
  });
  return canvasOf(canvasRef, props);
}
