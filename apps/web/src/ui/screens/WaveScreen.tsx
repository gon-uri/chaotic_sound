/**
 * The screen of a modulator: its shape when stopped, and while playing a chart-recorder
 * trace of the real output (from the probe) rolling right to left, with the pen at the
 * right edge. The trace shows what the cable carries, so it is drawn in the control colour.
 */

import { shapeValue } from "@chaotic-sound/engine";
import { type ReactNode, useEffect, useRef } from "react";
import { getProbe, onProbeFrame, probeFrame } from "../../audio/probes.ts";
import { tt } from "../../touch/strings.ts";
import { drawGlass, type Screen, strokeTrace, useScreen } from "./useScreen.ts";

type Shape = Parameters<typeof shapeValue>[0];
const HISTORY = 900; // samples kept (30 s at 30 frames a second)
const PAD = 6;

interface State {
  times: Float64Array;
  values: Float32Array;
  head: number;
  size: number;
  drawnKey: string;
}

export function WaveScreen(props: {
  blockId: string;
  shape: Shape;
  periodS: number;
  once: boolean;
  width: number;
  height: number;
  /** Which signal the trace shows (its colour). */
  signal?: "audio" | "control";
}): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const st = useRef<State>({
    times: new Float64Array(HISTORY),
    values: new Float32Array(HISTORY),
    head: 0,
    size: 0,
    drawnKey: "",
  });

  // Record every probe frame, also while the screen is out of view or covered (the Stage):
  // the chart has no hole when it is seen again.
  useEffect(
    () =>
      onProbeFrame(() => {
        const state = st.current;
        const value = getProbe(props.blockId)?.values.out;
        if (value === undefined || !Number.isFinite(value)) {
          state.size = 0; // stopped: a new Play starts a fresh chart
          return;
        }
        state.times[state.head] = performance.now();
        state.values[state.head] = value;
        state.head = (state.head + 1) % HISTORY;
        state.size = Math.min(HISTORY, state.size + 1);
      }),
    [props.blockId],
  );

  useScreen(canvasRef, (s: Screen, now: number) => {
    const state = st.current;
    const value = getProbe(props.blockId)?.values.out;
    const frame = probeFrame();
    const live = value !== undefined && Number.isFinite(value);

    const key = `${s.version}|${props.shape}|${props.periodS}|${props.once}|${live ? frame : "still"}`;
    if (key === state.drawnKey) return;
    state.drawnKey = key;

    const { ctx, w, h, palette: p } = s;
    const colour = props.signal === "audio" ? p.audio : p.control;
    drawGlass(s, 8, 2);
    const yOf = (v: number): number => h - PAD - v * (h - 2 * PAD);

    if (!live || state.size < 2) {
      // Two periods of the shape (one ramp and the held end value in "once" mode).
      ctx.beginPath();
      const n = 160;
      for (let i = 0; i <= n; i++) {
        const t = (2 * i) / n;
        const phase = props.once ? Math.min(t, 1) : t - Math.floor(t);
        const v = shapeValue(props.shape, props.once && t >= 1 ? 1 : phase);
        const x = PAD + (i / n) * (w - 2 * PAD);
        if (i === 0) ctx.moveTo(x, yOf(v));
        else ctx.lineTo(x, yOf(v));
      }
      strokeTrace(s, colour, 1.3, p.glow ? 0.55 : 0.7);
      return;
    }

    // Roll mode: the window shows about two periods (between 2 and 30 seconds).
    const windowMs = 1000 * Math.min(30, Math.max(2, 2 * props.periodS));
    // (A sample may be a little newer than this frame's `now`.)
    const t1 = Math.max(now, state.times[(state.head - 1 + HISTORY) % HISTORY]!);
    const t0 = t1 - windowMs;
    ctx.beginPath();
    let started = false;
    let lastX = 0;
    let lastY = 0;
    for (let k = state.size; k >= 1; k--) {
      const i = (state.head - k + HISTORY) % HISTORY;
      const t = state.times[i]!;
      if (t < t0) continue;
      const x = PAD + ((t - t0) / windowMs) * (w - 2 * PAD);
      const y = yOf(state.values[i]!);
      if (!started) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      started = true;
      lastX = x;
      lastY = y;
    }
    strokeTrace(s, colour, 1.5);
    // The pen.
    ctx.beginPath();
    ctx.arc(lastX, lastY, 2.4, 0, 2 * Math.PI);
    ctx.fillStyle = colour;
    ctx.fill();
  });

  return (
    <canvas
      ref={canvasRef}
      className="screen"
      style={{ width: props.width, height: props.height }}
      role="img"
      aria-label={tt.waveScreen(props.shape, props.periodS, props.once)}
    />
  );
}
