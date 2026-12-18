/**
 * The twin distance, live: how far apart two Chaos boxes' outputs are, against seconds of
 * sound, on a logarithmic axis. Exponential growth is a straight rising line there, until
 * the distance is as large as the attractor and the line levels off. The slope, converted
 * to the system's own time, is an estimate of the largest Lyapunov exponent.
 *
 * Measured from the live probes: each probe frame carries the boxes' x, y, z outputs (in
 * [0, 1], as 32-bit floats, so distances down to about 1e-7 can be resolved; the twins
 * start about 3e-7 apart). No separate computation is needed.
 */

import { type ReactNode, useEffect, useRef, useState } from "react";
import { onProbeFrame } from "../../audio/probes.ts";
import { prepareCanvas, type Tokens, useTokens } from "../../learn/look.ts";
import { catalogLyapunov } from "../../learn/model.ts";
import { catalog } from "../../store/catalog.ts";
import { usePatchStore } from "../../store/patchStore.ts";
import { paramValue } from "../conditions.ts";
import { rs } from "../strings-rail.ts";
import { fitGrowth, sci } from "./compute.ts";
import { type Run, twins } from "./recorders.ts";

const LOG_LO = -7.5;
const LOG_HI = 0.3;

function draw(canvas: HTMLCanvasElement, tokens: Tokens): void {
  const c = prepareCanvas(canvas);
  if (!c) return;
  const { g, w, h } = c;
  const left = 30;
  const bottom = 16;
  const top = 6;
  const right = 6;
  const pw = w - left - right;
  const ph = h - top - bottom;
  const runs = [twins.previous, twins.current].filter((r): r is Run => r !== null);
  const tMax = Math.max(15, ...runs.map((r) => r.t[r.t.length - 1] ?? 0));
  const x = (t: number): number => left + (pw * t) / tMax;
  const y = (d: number): number =>
    top + ph * (1 - (Math.log10(Math.max(d, 10 ** LOG_LO)) - LOG_LO) / (LOG_HI - LOG_LO));
  // Decades, and seconds.
  g.font = `9px ${tokens.fontUi}`;
  g.lineWidth = 1;
  g.strokeStyle = tokens.screenGrid;
  g.fillStyle = tokens.muted;
  g.textAlign = "right";
  g.textBaseline = "middle";
  for (let e = -7; e <= 0; e++) {
    const yy = Math.round(y(10 ** e)) + 0.5;
    g.beginPath();
    g.moveTo(left, yy);
    g.lineTo(w - right, yy);
    g.stroke();
    if (e % 2 === 0) g.fillText(e === 0 ? "1" : `1e${e}`, left - 3, yy);
  }
  g.textAlign = "center";
  g.textBaseline = "top";
  const step = tMax > 30 ? 10 : 5;
  for (let s = 0; s <= tMax; s += step) {
    const xx = Math.round(x(s)) + 0.5;
    g.beginPath();
    g.moveTo(xx, top);
    g.lineTo(xx, top + ph);
    g.stroke();
    g.fillText(s === 0 ? `0 ${rs.seconds}` : String(s), xx, top + ph + 3);
  }
  const line = (r: Run, colour: string, alpha: number, glow: boolean): void => {
    g.globalAlpha = alpha;
    g.strokeStyle = colour;
    g.lineWidth = 1.6;
    g.shadowColor = colour;
    g.shadowBlur = glow && tokens.glow ? 6 : 0;
    g.beginPath();
    r.t.forEach((t, i) => {
      if (i === 0) g.moveTo(x(t), y(r.d[i]!));
      else g.lineTo(x(t), y(r.d[i]!));
    });
    g.stroke();
    g.shadowBlur = 0;
    g.globalAlpha = 1;
  };
  if (twins.previous) line(twins.previous, tokens.muted, 0.8, false);
  if (twins.current) line(twins.current, tokens.control, 1, true);
}

/** The readout under the plot: the distance now, the growth rate and λ. */
function readout(a: string): string {
  const r = twins.current ?? twins.previous;
  if (r === null || r.t.length === 0) return rs.twinWaiting;
  const parts = [rs.twinNow(sci(r.d[r.d.length - 1]!))];
  const slope = fitGrowth(r.t, r.d);
  if (slope !== null && slope > 0) {
    parts.push(rs.twinRate((Math.LN10 / slope).toFixed(1)));
    // One second of sound is P(u)/T units of the system's time (spec §4.12): convert.
    const doc = usePatchStore.getState().doc;
    const system = String(paramValue(doc, a, "system") ?? "lorenz");
    const u = Number(paramValue(doc, a, "param") ?? 0.5);
    const T = Number(paramValue(doc, a, "period_s") ?? 1);
    try {
      const P = catalog.get(system).period(u);
      const lab = catalogLyapunov(system, u);
      if (lab !== null) parts.push(rs.twinLyapunov(((slope * T) / P).toFixed(2), lab.toFixed(2)));
    } catch {
      // an unknown system: no conversion
    }
  }
  return parts.join(" ");
}

export function TwinDistance({ a }: { a: string; b: string }): ReactNode {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tokens = useTokens();
  const [text, setText] = useState(() => readout(a));

  useEffect(() => {
    let frame = 0;
    let lastText = 0;
    const redraw = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (canvas.current) draw(canvas.current, tokens);
        // The words change twice a second at most (a screen reader is not flooded).
        const now = performance.now();
        if (now - lastText > 500) {
          lastText = now;
          setText(readout(a));
        }
      });
    };
    redraw();
    const off = onProbeFrame(redraw);
    return () => {
      off();
      cancelAnimationFrame(frame);
    };
  }, [a, tokens]);

  return (
    <figure className="lesson-widget">
      <figcaption className="lesson-widget-title">
        {rs.twinTitle}
        {twins.previous && <span className="lesson-widget-legend">{rs.twinPrevious}</span>}
      </figcaption>
      <canvas ref={canvas} className="lesson-plot" role="img" aria-label={rs.twinLabel} />
      <p className="lesson-readout">{text}</p>
    </figure>
  );
}
