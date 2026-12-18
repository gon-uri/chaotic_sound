/**
 * A small orbit diagram (lesson 4): for each knob position across a stretch, the peaks of
 * the heard variable after a transient, as the exhibit's scrubber draws them (one dot for a
 * simple loop, a few for a repeating orbit, a smear for chaos). A marker follows the box's
 * knob. The columns are computed a few at a time between frames, so the page stays smooth.
 */

import { getSystem } from "@chaotic-sound/engine";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { shortSystemName } from "../../i18n/strings.ts";
import { prepareCanvas, type Tokens, useTokens } from "../../learn/look.ts";
import { heardVariable } from "../../learn/model.ts";
import { PARAM_SYMBOLS } from "../../nodes/DynamicalBox.tsx";
import { catalog } from "../../store/catalog.ts";
import { usePatchStore } from "../../store/patchStore.ts";
import { paramValue } from "../conditions.ts";
import { rs } from "../strings-rail.ts";
import { computeNext, type Strip, strip } from "./compute.ts";

function draw(
  canvas: HTMLCanvasElement,
  s: Strip,
  u: number,
  tokens: Tokens,
  symbol: string,
  pOf: (u: number) => number,
): void {
  const c = prepareCanvas(canvas);
  if (!c) return;
  const { g, w, h } = c;
  const bottom = 14;
  const ph = h - bottom - 2;
  const from = s.us[0]!;
  const to = s.us[s.us.length - 1]!;
  const x = (v: number): number => 4 + ((v - from) / (to - from)) * (w - 8);
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  for (const col of s.columns) {
    if (!col) continue;
    for (const v of col) {
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
  }
  const pad = 0.06 * (hi - lo || 1);
  const y = (v: number): number => 2 + ph * (1 - (v - lo + pad) / (hi - lo + 2 * pad || 1));
  const colW = Math.max(1.2, (w - 8) / s.us.length);
  g.fillStyle = tokens.audio;
  g.globalAlpha = tokens.glow ? 0.5 : 0.6;
  s.columns.forEach((col, i) => {
    if (!col) return;
    const xx = x(s.us[i]!) - colW / 2;
    for (const v of col) g.fillRect(xx, y(v) - 0.6, colW, 1.3);
  });
  g.globalAlpha = 1;
  // The knob.
  const xm = Math.round(x(Math.min(to, Math.max(from, u)))) + 0.5;
  g.strokeStyle = tokens.ink;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(xm, 0);
  g.lineTo(xm, ph + 2);
  g.stroke();
  g.font = `9px ${tokens.fontUi}`;
  g.fillStyle = tokens.muted;
  g.textBaseline = "top";
  g.textAlign = "left";
  g.fillText(`${symbol} = ${pOf(from).toFixed(2)}`, 2, ph + 3);
  g.textAlign = "right";
  g.fillText(`${pOf(to).toFixed(2)}`, w - 2, ph + 3);
  g.textAlign = "center";
  g.fillStyle = tokens.ink;
  g.fillText(pOf(u).toFixed(2), Math.min(w - 40, Math.max(70, xm)), ph + 3);
}

export function OrbitStrip({
  box,
  from,
  to,
}: {
  box: string;
  from: number;
  to: number;
}): ReactNode {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tokens = useTokens();
  const system = usePatchStore((s) => String(paramValue(s.doc, box, "system") ?? "rossler"));
  const u = usePatchStore((s) => Number(paramValue(s.doc, box, "param") ?? 0.5));
  const observable = usePatchStore((s) => paramValue(s.doc, box, "observable"));
  const entry = catalog.get(system);
  const heard = heardVariable(entry, observable);
  const s = strip(system, heard, from, to);
  const [computed, setComputed] = useState(() => s.columns.filter(Boolean).length);
  const symbol = PARAM_SYMBOLS[entry.param] ?? entry.param;
  const pOf = (v: number): number => entry.paramValue(v);

  // Compute the missing columns, a few per frame.
  useEffect(() => {
    let frame = 0;
    const work = (): void => {
      const start = performance.now();
      let more = true;
      while (more && performance.now() - start < 8) more = computeNext(s, system, heard);
      setComputed(s.columns.filter(Boolean).length);
      if (more) frame = requestAnimationFrame(work);
    };
    frame = requestAnimationFrame(work);
    return () => cancelAnimationFrame(frame);
  }, [s, system, heard]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `computed` triggers the redraw
  useEffect(() => {
    if (canvas.current) draw(canvas.current, s, u, tokens, symbol, pOf);
  }, [s, u, tokens, computed, symbol]);

  const value = pOf(u).toFixed(3);
  return (
    <figure className="lesson-widget">
      <figcaption className="lesson-widget-title">
        {rs.stripTitle} · {shortSystemName(getSystem(system))}
        {computed < s.us.length && (
          <span className="lesson-widget-legend">{rs.stripComputing}</span>
        )}
      </figcaption>
      <canvas
        ref={canvas}
        className="lesson-plot"
        role="img"
        aria-label={rs.stripLabel(symbol, value)}
      />
    </figure>
  );
}
