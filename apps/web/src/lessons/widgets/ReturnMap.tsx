/**
 * The return map: each value a Sample & hold takes, against the next one. The faint curve
 * is where the values can land, computed with the engine's kernel for the Chaos box's
 * current settings; the bright dots are the notes actually played, from the live probes.
 * Deterministic chaos draws a thin curve; independent random values would fill the square.
 */

import { splitRef } from "@chaotic-sound/engine";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { onProbeFrame } from "../../audio/probes.ts";
import { prepareCanvas, type Tokens, useTokens } from "../../learn/look.ts";
import { usePatchStore } from "../../store/patchStore.ts";
import { paramValue } from "../conditions.ts";
import { rs } from "../strings-rail.ts";
import { sectionSamples } from "./compute.ts";
import { held, resetHeld } from "./recorders.ts";

interface Setup {
  /** The Chaos output plugged into the Sample & hold, or null. */
  sampled: string | null;
  system: string;
  u: number;
  section: string;
  threshold: number;
}

/** What the Sample & hold samples, read from the patch (a string key for React's memo). */
function useSetup(chaos: string, hold: string): string {
  return usePatchStore((s) => {
    const cable = s.doc.cables.find((c) => c.to === `${hold}.in`);
    const [from, port] = cable ? splitRef(cable.from) : ["", ""];
    const setup: Setup = {
      sampled: from === chaos ? port : null,
      system: String(paramValue(s.doc, chaos, "system") ?? "lorenz"),
      u: Number(paramValue(s.doc, chaos, "param") ?? 0.5),
      section: String(paramValue(s.doc, chaos, "section") ?? "x"),
      threshold: Number(paramValue(s.doc, chaos, "threshold") ?? 0.5),
    };
    return JSON.stringify(setup);
  });
}

function draw(canvas: HTMLCanvasElement, curve: readonly number[], tokens: Tokens): void {
  const c = prepareCanvas(canvas);
  if (!c) return;
  const { g, w, h } = c;
  const pad = 14;
  const size = Math.min(w, h) - pad - 4;
  const ox = (w - size) / 2 + pad / 2;
  const oy = 4;
  // Zoom on the values (the notes use only part of [0, 1]).
  const all = [...curve, ...held.values];
  let lo = all.length > 0 ? Math.min(...all) : 0;
  let hi = all.length > 0 ? Math.max(...all) : 1;
  const mid = (lo + hi) / 2;
  const half = Math.max(0.05, (hi - lo) / 2) * 1.12;
  lo = mid - half;
  hi = mid + half;
  const px = (v: number): number => ox + ((v - lo) / (hi - lo)) * size;
  const py = (v: number): number => oy + (1 - (v - lo) / (hi - lo)) * size;
  g.strokeStyle = tokens.screenGrid;
  g.lineWidth = 1;
  g.strokeRect(ox + 0.5, oy + 0.5, size, size);
  g.setLineDash([2, 3]);
  g.beginPath();
  g.moveTo(px(lo), py(lo));
  g.lineTo(px(hi), py(hi));
  g.stroke();
  g.setLineDash([]);
  g.font = `9px ${tokens.fontUi}`;
  g.fillStyle = tokens.muted;
  g.textAlign = "center";
  g.textBaseline = "top";
  g.fillText(rs.mapAxisX, ox + size / 2, oy + size + 2);
  g.save();
  g.translate(ox - 4, oy + size / 2);
  g.rotate(-Math.PI / 2);
  g.textBaseline = "bottom";
  g.fillText(rs.mapAxisY, 0, 0);
  g.restore();
  // Where the notes can land.
  g.fillStyle = tokens.muted;
  g.globalAlpha = 0.55;
  for (let i = 0; i + 1 < curve.length; i++)
    g.fillRect(px(curve[i]!) - 0.6, py(curve[i + 1]!) - 0.6, 1.2, 1.2);
  // The notes played.
  g.globalAlpha = 1;
  g.fillStyle = tokens.control;
  g.shadowColor = tokens.control;
  g.shadowBlur = tokens.glow ? 6 : 0;
  const v = held.values;
  for (let i = 0; i + 1 < v.length; i++) {
    const last = i === v.length - 2;
    const r = last ? 3.2 : 2;
    g.beginPath();
    g.arc(px(v[i]!), py(v[i + 1]!), r, 0, 2 * Math.PI);
    g.fill();
  }
  g.shadowBlur = 0;
}

export function ReturnMap({ chaos, hold }: { chaos: string; hold: string }): ReactNode {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tokens = useTokens();
  const key = useSetup(chaos, hold);
  const setup = JSON.parse(key) as Setup;
  const [count, setCount] = useState(0);

  // A new setup samples something else: start the dots again.
  useEffect(() => resetHeld(key), [key]);

  const curve = useMemo(() => {
    const s = JSON.parse(key) as Setup;
    if (s.sampled === null) return [];
    return sectionSamples(s.system, s.u, s.section, s.threshold, s.sampled);
  }, [key]);

  useEffect(() => {
    let frame = 0;
    const redraw = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (canvas.current) draw(canvas.current, curve, tokens);
        setCount(held.values.length);
      });
    };
    redraw();
    const off = onProbeFrame(redraw);
    return () => {
      off();
      cancelAnimationFrame(frame);
    };
  }, [curve, tokens]);

  return (
    <figure className="lesson-widget">
      <figcaption className="lesson-widget-title">
        {rs.mapTitle}
        <span className="lesson-widget-legend">{rs.mapCurve}</span>
      </figcaption>
      <canvas ref={canvas} className="lesson-plot square" role="img" aria-label={rs.mapLabel} />
      <p className="lesson-readout">
        {setup.sampled === null ? rs.mapNoCable : rs.mapCount(count)}
      </p>
    </figure>
  );
}
