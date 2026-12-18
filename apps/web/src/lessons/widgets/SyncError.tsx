/**
 * The lock error, live (ADR 0031): how far a follower is from its leader's orbit (the probe
 * `sync_error`, the mean of |v★ − v| as a share of the variable's peak), against seconds of
 * sound, on a logarithmic axis from 0.1 % to 100 %. A dashed line marks the level under
 * which the lamp says LOCKED (ui/lock.ts). Free voices wander near the top; a lock drops
 * the line by two decades within a few loops; letting go sends it back up.
 */

import { type ReactNode, useEffect, useRef, useState } from "react";
import { onProbeFrame } from "../../audio/probes.ts";
import { prepareCanvas, type Tokens, useTokens } from "../../learn/look.ts";
import { formatError, LOCK_ON, METER_HI, METER_LO } from "../../ui/lock.ts";
import { rs } from "../strings-rail.ts";
import { syncRun } from "./recorders.ts";

/** Seconds shown: the last half minute. */
const WINDOW_S = 30;

function draw(canvas: HTMLCanvasElement, tokens: Tokens): void {
  const c = prepareCanvas(canvas);
  if (!c) return;
  const { g, w, h } = c;
  const left = 32;
  const bottom = 16;
  const top = 6;
  const right = 6;
  const pw = w - left - right;
  const ph = h - top - bottom;
  const { t, e } = syncRun;
  const tEnd = Math.max(WINDOW_S, t[t.length - 1] ?? 0);
  const tStart = tEnd - WINDOW_S;
  const x = (s: number): number => left + (pw * (s - tStart)) / WINDOW_S;
  const lo = Math.log10(METER_LO);
  const hi = Math.log10(METER_HI);
  const y = (v: number): number =>
    top + ph * (1 - (Math.log10(Math.min(METER_HI, Math.max(v, METER_LO))) - lo) / (hi - lo));
  g.font = `9px ${tokens.fontUi}`;
  g.lineWidth = 1;
  g.strokeStyle = tokens.screenGrid;
  g.fillStyle = tokens.muted;
  g.textAlign = "right";
  g.textBaseline = "middle";
  for (const v of [0.001, 0.01, 0.1, 1]) {
    const yy = Math.round(y(v)) + 0.5;
    g.beginPath();
    g.moveTo(left, yy);
    g.lineTo(w - right, yy);
    g.stroke();
    g.fillText(formatError(v), left - 3, yy);
  }
  // The lamp's level: under it, LOCKED.
  g.strokeStyle = tokens.audio;
  g.setLineDash([3, 3]);
  g.beginPath();
  g.moveTo(left, Math.round(y(LOCK_ON)) + 0.5);
  g.lineTo(w - right, Math.round(y(LOCK_ON)) + 0.5);
  g.stroke();
  g.setLineDash([]);
  g.textAlign = "left";
  g.textBaseline = "top";
  g.fillStyle = tokens.muted;
  g.fillText(rs.syncLocked, left + 3, y(LOCK_ON) + 2);
  // Seconds.
  g.textAlign = "center";
  g.textBaseline = "top";
  for (let s = Math.ceil(tStart / 10) * 10; s <= tEnd; s += 10) {
    g.fillText(s === 0 ? `0 ${rs.seconds}` : String(s), x(s), top + ph + 3);
  }
  // The error: a gap where there was no drive cable.
  g.strokeStyle = tokens.audio;
  g.lineWidth = 1.6;
  g.shadowColor = tokens.audio;
  g.shadowBlur = tokens.glow ? 6 : 0;
  g.beginPath();
  let pen = false;
  for (let i = 0; i < t.length; i++) {
    const ti = t[i]!;
    const ei = e[i]!;
    if (ti < tStart || !Number.isFinite(ei)) {
      pen = false;
      continue;
    }
    if (pen) g.lineTo(x(ti), y(ei));
    else g.moveTo(x(ti), y(ei));
    pen = true;
  }
  g.stroke();
  g.shadowBlur = 0;
}

function readout(): string {
  const e = syncRun.e;
  for (let i = e.length - 1; i >= 0 && i >= e.length - 3; i--) {
    if (Number.isFinite(e[i]!)) return rs.syncNow(formatError(e[i]!), e[i]! <= LOCK_ON);
  }
  return syncRun.t.length === 0 ? rs.syncWaiting : rs.syncNoCable;
}

export function SyncError(_props: { box: string }): ReactNode {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tokens = useTokens();
  const [text, setText] = useState(readout);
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
          setText(readout());
        }
      });
    };
    redraw();
    const off = onProbeFrame(redraw);
    return () => {
      off();
      cancelAnimationFrame(frame);
    };
  }, [tokens]);
  return (
    <figure className="lesson-widget">
      <figcaption className="lesson-widget-title">{rs.syncTitle}</figcaption>
      <canvas ref={canvas} className="lesson-plot" role="img" aria-label={rs.syncLabel} />
      <p className="lesson-readout">{text}</p>
    </figure>
  );
}
