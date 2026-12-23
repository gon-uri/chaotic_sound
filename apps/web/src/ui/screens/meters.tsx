/**
 * Small displays: a segmented level meter (one or two channels) and an oscilloscope of the
 * master output (Web Audio's AnalyserNode).
 */

import { type ReactNode, useRef } from "react";
import { getAnalyser } from "../../audio/engineBridge.ts";
import { getProbe, probeFrame } from "../../audio/probes.ts";
import { tt } from "../../touch/strings.ts";
import { drawGlass, type Screen, strokeTrace, useScreen } from "./useScreen.ts";

/** Meter floor in decibels: a peak at this level or below draws nothing. */
const FLOOR_DB = -48;
/** Above this peak (dB) a segment shows the warning colour: the output is close to clipping. */
const HOT_DB = -1;

/** Peak amplitude → meter position in [0, 1] on a decibel scale. */
export function peakToMeter(peak: number): number {
  if (!(peak > 0)) return 0;
  const db = 20 * Math.log10(peak);
  return Math.max(0, Math.min(1, (db - FLOOR_DB) / -FLOOR_DB));
}

const HOT = (HOT_DB - FLOOR_DB) / -FLOOR_DB;

/**
 * The analyser's current waveform (the mono mix of the master output), or null before the
 * first Play. The buffer is made long enough for about 40 ms of sound at any sample rate
 * (the analyser is a pass-through tap: its size changes nothing in the sound).
 */
let analyserBuffer: Float32Array<ArrayBuffer> | null = null;
export function analyserWave(): Float32Array<ArrayBuffer> | null {
  const a = getAnalyser();
  if (!a) return null;
  const wanted = Math.min(32768, 2 ** Math.ceil(Math.log2(a.context.sampleRate * 0.04)));
  if (a.fftSize < wanted) a.fftSize = wanted;
  if (!analyserBuffer || analyserBuffer.length !== a.fftSize) {
    analyserBuffer = new Float32Array(a.fftSize);
  }
  a.getFloatTimeDomainData(analyserBuffer);
  return analyserBuffer;
}

/** Sample rate of the master output (for the scope's time window). */
function analyserRate(): number {
  return getAnalyser()?.context.sampleRate ?? 48_000;
}

function peakOf(buf: Float32Array): number {
  let m = 0;
  for (let i = 0; i < buf.length; i++) m = Math.max(m, Math.abs(buf[i]!));
  return m;
}

/**
 * Channel levels of a box for its meter, in [0, 1]:
 * - `audio`: the probe's peak `level` (or `level_l`/`level_r`), on a decibel scale;
 * - `control`: the probe's `out`, linear.
 * For the Output box without a probe, the analyser's peak (both channels).
 */
export function readLevels(
  blockId: string,
  kind: "audio" | "control" | "stereo",
  analyserFallback = false,
): number[] | null {
  const v = getProbe(blockId)?.values;
  if (kind === "stereo") {
    if (v?.level_l !== undefined && v.level_r !== undefined) {
      return [peakToMeter(v.level_l), peakToMeter(v.level_r)];
    }
    if (analyserFallback) {
      const wave = analyserWave();
      if (wave) {
        const m = peakToMeter(peakOf(wave));
        return [m, m];
      }
    }
    return null;
  }
  if (kind === "control") return v?.out !== undefined ? [Math.max(0, Math.min(1, v.out))] : null;
  return v?.level !== undefined ? [peakToMeter(v.level)] : null;
}

interface MeterState {
  shown: number[];
  peaks: number[];
  peakAt: number[];
  drawnKey: string;
}

/** A segmented bar meter, like the LED meters on a mixing desk. */
export function MeterScreen(props: {
  read: () => number[] | null;
  channels: number;
  signal: "audio" | "control";
  width: number;
  height: number;
  /** Control meters show a value, not a level: no hot zone, no peak hold. */
  linear?: boolean;
  segments?: number;
}): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const st = useRef<MeterState>({ shown: [], peaks: [], peakAt: [], drawnKey: "" });
  useScreen(canvasRef, (s: Screen, now: number) => {
    const state = st.current;
    const levels = props.read();
    const n = props.channels;
    // Smooth the fall (the rise is instant), and hold peaks for a second.
    let moving = false;
    for (let c = 0; c < n; c++) {
      const target = levels?.[c] ?? 0;
      const prev = state.shown[c] ?? 0;
      const jump = props.linear || s.uncovered || target > prev;
      const next = jump ? target : Math.max(target, prev - 0.025);
      if (Math.abs(next - prev) > 1e-4) moving = true;
      state.shown[c] = next;
      if (!props.linear) {
        if (target >= (state.peaks[c] ?? 0) || now - (state.peakAt[c] ?? 0) > 1200) {
          if (Math.abs(target - (state.peaks[c] ?? 0)) > 1e-4) moving = true;
          state.peaks[c] = target;
          state.peakAt[c] = now;
        }
      }
    }
    const key = `${s.version}|${moving ? now : state.shown.join(",")}|${state.peaks.join(",")}|${probeFrame()}`;
    if (key === state.drawnKey) return;
    state.drawnKey = key;

    const { ctx, w, h, palette: p } = s;
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = p.screenBg;
    ctx.fillRect(0, 0, w, h);
    const segs = props.segments ?? Math.max(8, Math.floor(w / 6));
    const gap = 1.5;
    const segW = (w - 4 - gap * (segs - 1)) / segs;
    const rowGap = 2;
    const rowH = (h - 4 - rowGap * (n - 1)) / n;
    const colour = props.signal === "audio" ? p.audio : p.control;
    for (let c = 0; c < n; c++) {
      const y = 2 + c * (rowH + rowGap);
      const lit = Math.round((state.shown[c] ?? 0) * segs);
      const peakSeg = Math.round((state.peaks[c] ?? 0) * segs) - 1;
      for (let i = 0; i < segs; i++) {
        const x = 2 + i * (segW + gap);
        const hot = !props.linear && (i + 1) / segs > HOT;
        const on = i < lit || (!props.linear && i === peakSeg && peakSeg > 0);
        ctx.fillStyle = hot ? p.warn : colour;
        ctx.globalAlpha = on ? 1 : p.glow ? 0.1 : 0.14;
        ctx.fillRect(x, y, segW, rowH);
      }
    }
    ctx.globalAlpha = 1;
  });
  return (
    <canvas
      ref={canvasRef}
      className="screen meter"
      style={{ width: props.width, height: props.height }}
      // A text alternative for screen readers: what the picture is, not its live value
      // (a value read 30 times a second would never stop talking).
      role="img"
      aria-label={props.signal === "control" && props.linear ? tt.valueScreen : tt.meterScreen}
    />
  );
}

interface ScopeState {
  drawnKey: string;
}

/**
 * Oscilloscope of the master output. It triggers on a rising zero crossing, so a pitched
 * sound stands still on the glass while a chaotic one shimmers.
 */
export function ScopeScreen(props: { width: number; height: number; grid?: boolean }): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const st = useRef<ScopeState>({ drawnKey: "" });
  useScreen(canvasRef, (s: Screen, now: number) => {
    const state = st.current;
    const wave = analyserWave();
    // Redraw at about 30 frames a second while there is a signal, else only on change.
    const silent = !wave || peakOf(wave) < 1e-5;
    const key = `${s.version}|${silent ? "silent" : Math.floor(now / 33)}`;
    if (key === state.drawnKey) return;
    state.drawnKey = key;
    const { ctx, w, h, palette: p } = s;
    if (props.grid === false) {
      ctx.fillStyle = p.screenBg;
      ctx.fillRect(0, 0, w, h);
    } else {
      drawGlass(s, 8, 4);
    }
    ctx.beginPath();
    if (!wave || silent) {
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      strokeTrace(s, p.audio, 1, 0.45);
      return;
    }
    // Show 12 ms (about two and a half periods of A3) after a rising zero crossing.
    const span = Math.min(Math.floor(wave.length / 2), Math.round(analyserRate() * 0.012));
    let start = 0;
    for (let i = 1; i < wave.length - span; i++) {
      if (wave[i - 1]! < 0 && wave[i]! >= 0) {
        start = i;
        break;
      }
    }
    const gain = 0.9 * (h / 2);
    // At most about two points per pixel: take the extreme of each bucket of samples.
    const points = Math.min(span, Math.ceil(w * 2));
    const per = span / points;
    for (let k = 0; k < points; k++) {
      const i0 = start + Math.floor(k * per);
      let v = wave[i0]!;
      for (let i = i0 + 1; i < start + Math.floor((k + 1) * per); i++) {
        if (Math.abs(wave[i]!) > Math.abs(v)) v = wave[i]!;
      }
      const x = (k / (points - 1)) * w;
      const y = h / 2 - Math.max(-1, Math.min(1, v)) * gain;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    strokeTrace(s, p.audio, 1.2);
  });
  return (
    <canvas
      ref={canvasRef}
      className="screen scope"
      style={{ width: props.width, height: props.height }}
      role="img"
      aria-label={tt.scopeScreen}
    />
  );
}
