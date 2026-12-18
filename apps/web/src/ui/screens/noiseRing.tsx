/**
 * The screens of the Noise and Ring modulator boxes (spec §4.15, §4.16). Like the effect
 * screens (effects.tsx), they are pictures of the settings drawn with the engine's own
 * rules, and they follow the live values while a cable moves them:
 *
 * - `SpectrumScreen` (Noise): level against frequency on a log axis. White noise is flat;
 *   pink falls 3 dB per octave. The Color knob cross-fades the two with the equal-power law
 *   of spec §4.6, so the line tilts as it turns.
 * - `RingScreen` (Ring modulator): 20 ms of input A (faint) and of the output (bright),
 *   drawn as two sines at the frequencies the voices on A and B are playing. The product
 *   beats: it holds the sum and the difference of the two frequencies.
 */

import { type ReactNode, useRef } from "react";
import { getProbe } from "../../audio/probes.ts";
import { type Screen, strokeTrace, useScreen } from "./useScreen.ts";

const finiteOr = (v: number | undefined, fallback: number): number =>
  v !== undefined && Number.isFinite(v) ? v : fallback;

/** The equal-power gains of a cross-fade knob (spec §4.6, §4.15 step 4, §4.16 step 1). */
export function equalPower(c: number): { first: number; second: number } {
  const h = 0.5 * Math.PI;
  return { first: Math.sin(h * (1 - c)), second: Math.sin(h * c) };
}

const F_LO = 20;
const F_HI = 20_000;
const NOMINAL_RATE = 48_000;

/**
 * The noise's power density at frequency f (per Hz, relative), for color c: white spreads
 * unit power evenly up to fs/2; pink spreads unit power as 1/f over 20 Hz–20 kHz (§4.15
 * step 3, within ±1 dB). Returned in dB.
 */
export function noiseDensityDb(f: number, c: number): number {
  const { first: gw, second: gp } = equalPower(c);
  const white = 1 / (NOMINAL_RATE / 2);
  const pink = 1 / (f * Math.log(F_HI / F_LO));
  return 10 * Math.log10(gw * gw * white + gp * gp * pink);
}

function clear(s: Screen): CanvasRenderingContext2D {
  const { ctx, w, h, palette: p } = s;
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.fillStyle = p.screenBg;
  ctx.fillRect(0, 0, w, h);
  return ctx;
}

/** Decade lines (100 Hz, 1 kHz, 10 kHz) with tiny legends. */
function decades(s: Screen): void {
  const { ctx, w, h, palette: p } = s;
  ctx.strokeStyle = p.screenGrid;
  ctx.lineWidth = 1;
  ctx.font = `8px ${p.fontUi}`;
  ctx.textBaseline = "bottom";
  ctx.fillStyle = p.muted;
  for (const f of [100, 1000, 10_000]) {
    const x = Math.round((Math.log(f / F_LO) / Math.log(F_HI / F_LO)) * w) + 0.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
    ctx.fillText(f >= 1000 ? `${f / 1000}k` : `${f}`, x + 3, h - 1);
  }
}

export function SpectrumScreen(props: {
  blockId: string;
  color: number;
  width: number;
  height: number;
  label: string;
}): ReactNode {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawn = useRef("");
  useScreen(ref, (s: Screen) => {
    const live = getProbe(props.blockId)?.values;
    const c = finiteOr(live?.color, props.color);
    const level = finiteOr(live?.level, 0);
    const key = `${s.version}|${c.toFixed(3)}|${level.toFixed(2)}`;
    if (key === drawn.current) return;
    drawn.current = key;
    const { w, h, palette: p } = s;
    const ctx = clear(s);
    decades(s);
    // The scale: the loudest point of the pink line (20 Hz) at the top, 40 dB below at the
    // bottom; white sits in the middle of that range.
    const top = noiseDensityDb(F_LO, 1) + 3;
    const span = 42;
    const yOf = (db: number): number => ((top - db) / span) * (h - 10) + 4;
    const n = Math.max(40, Math.round(w / 2));
    const trace = (): void => {
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const f = F_LO * (F_HI / F_LO) ** (i / n);
        const y = yOf(noiseDensityDb(f, c));
        if (i === 0) ctx.moveTo(0, y);
        else ctx.lineTo((i / n) * w, y);
      }
    };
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
    // The live level: a short bar on the left edge.
    const bar = Math.max(0, Math.min(1, level / 0.8));
    ctx.fillStyle = p.audio;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, h - bar * h, 3, bar * h);
    ctx.globalAlpha = 1;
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

/** Window of the ring picture, in seconds. */
const RING_WINDOW = 0.02;

export function RingScreen(props: {
  blockId: string;
  /** The boxes plugged into A and B (their `hz` probes give the frequencies), or null. */
  sourceA: string | null;
  sourceB: string | null;
  mix: number;
  width: number;
  height: number;
  label: string;
}): ReactNode {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawn = useRef("");
  useScreen(ref, (s: Screen) => {
    const m = finiteOr(getProbe(props.blockId)?.values.mix, props.mix);
    const hz = (box: string | null, fallback: number): number | null =>
      box === null ? null : finiteOr(getProbe(box)?.values.hz, fallback);
    const fa = hz(props.sourceA, 220);
    const fb = hz(props.sourceB, 330);
    const key = `${s.version}|${m.toFixed(3)}|${fa?.toFixed(1)}|${fb?.toFixed(1)}`;
    if (key === drawn.current) return;
    drawn.current = key;
    const { w, h, palette: p } = s;
    const ctx = clear(s);
    const mid = h / 2;
    ctx.strokeStyle = p.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, Math.round(mid) + 0.5);
    ctx.lineTo(w, Math.round(mid) + 0.5);
    ctx.stroke();
    if (fa === null) return; // nothing on A: silence
    const { first: ga, second: gp } = equalPower(m);
    const n = Math.max(80, Math.round(w * 1.5));
    const amp = (h / 2 - 4) / 1.05;
    const wave = (value: (t: number) => number): void => {
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const tt = (i / n) * RING_WINDOW;
        const y = mid - amp * value(tt);
        if (i === 0) ctx.moveTo(0, y);
        else ctx.lineTo((i / n) * w, y);
      }
    };
    const a = (tt: number): number => Math.sin(2 * Math.PI * fa * tt);
    const b = (tt: number): number => (fb === null ? 0 : Math.sin(2 * Math.PI * fb * tt));
    // Input A alone, faint; then the output: g_a·A + g_p·(A·B), with A and B at full scale.
    wave(a);
    strokeTrace(s, p.muted, 1, 0.6);
    wave((tt) => (ga * a(tt) + gp * a(tt) * b(tt)) / Math.max(1, ga + gp * 0.5));
    strokeTrace(s, p.audio, 1.5);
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
