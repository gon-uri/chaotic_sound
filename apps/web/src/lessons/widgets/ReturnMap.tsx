/**
 * The return map: each value a Sample & hold takes, against the next one. With the Chaos box
 * it samples (`chaos`), a faint curve shows where the values can land, computed with the
 * engine's kernel for the box's current settings; the bright dots are the notes actually
 * played, from the live probes. Deterministic chaos draws a thin curve; independent random
 * values fill the square with a cloud.
 *
 * `ReturnMaps` puts several maps side by side (lesson 6: a Noise box against a Chaos box),
 * each fed by any sampled signal, without the faint curve.
 */

import { splitRef } from "@chaotic-sound/engine";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { onProbeFrame } from "../../audio/probes.ts";
import { prepareCanvas, type Tokens, useTokens } from "../../learn/look.ts";
import { usePatchStore } from "../../store/patchStore.ts";
import { paramValue } from "../conditions.ts";
import { rs } from "../strings-rail.ts";
import { sectionSamples } from "./compute.ts";
import { heldValues, resetHeld } from "./recorders.ts";

interface Setup {
  /** The Chaos output plugged into the Sample & hold, or null. */
  sampled: string | null;
  /** The box plugged into the Sample & hold's input (any box), or null. */
  source: string | null;
  system: string;
  u: number;
  section: string;
  threshold: number;
}

/** What the Sample & hold samples, read from the patch (a string key for React's memo). */
function useSetup(chaos: string | undefined, hold: string): string {
  return usePatchStore((s) => {
    const cable = s.doc.cables.find((c) => c.to === `${hold}.in`);
    const [from, port] = cable ? splitRef(cable.from) : [null, ""];
    const box = chaos ?? "";
    const setup: Setup = {
      sampled: chaos !== undefined && from === chaos ? port : null,
      source: cable ? `${from}.${port}` : null,
      system: String(paramValue(s.doc, box, "system") ?? "lorenz"),
      u: Number(paramValue(s.doc, box, "param") ?? 0.5),
      section: String(paramValue(s.doc, box, "section") ?? "x"),
      threshold: Number(paramValue(s.doc, box, "threshold") ?? 0.5),
    };
    return JSON.stringify(setup);
  });
}

function draw(
  canvas: HTMLCanvasElement,
  curve: readonly number[],
  values: readonly number[],
  tokens: Tokens,
): void {
  const c = prepareCanvas(canvas);
  if (!c) return;
  const { g, w, h } = c;
  const pad = 14;
  const size = Math.min(w, h) - pad - 4;
  const ox = (w - size) / 2 + pad / 2;
  const oy = 4;
  // Zoom on the values (the notes use only part of [0, 1]).
  const all = [...curve, ...values];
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
  for (let i = 0; i + 1 < values.length; i++) {
    const last = i === values.length - 2;
    const r = last ? 3.2 : 2;
    g.beginPath();
    g.arc(px(values[i]!), py(values[i + 1]!), r, 0, 2 * Math.PI);
    g.fill();
  }
  g.shadowBlur = 0;
}

/** Redraw a canvas on every probe frame; returns the number of values recorded. */
function useMapCanvas(hold: string, curve: readonly number[], tokens: Tokens) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [count, setCount] = useState(0);
  useEffect(() => {
    let frame = 0;
    const redraw = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const values = heldValues(hold);
        if (canvas.current) draw(canvas.current, curve, values, tokens);
        setCount(values.length);
      });
    };
    redraw();
    const off = onProbeFrame(redraw);
    return () => {
      off();
      cancelAnimationFrame(frame);
    };
  }, [hold, curve, tokens]);
  return { canvas, count };
}

export function ReturnMap({ chaos, hold }: { chaos?: string; hold: string }): ReactNode {
  const tokens = useTokens();
  const key = useSetup(chaos, hold);
  const setup = JSON.parse(key) as Setup;

  // A new setup samples something else: start the dots again.
  useEffect(() => resetHeld(hold, key), [hold, key]);

  const curve = useMemo(() => {
    const s = JSON.parse(key) as Setup;
    if (s.sampled === null) return [];
    return sectionSamples(s.system, s.u, s.section, s.threshold, s.sampled);
  }, [key]);
  const { canvas, count } = useMapCanvas(hold, curve, tokens);

  return (
    <figure className="lesson-widget">
      <figcaption className="lesson-widget-title">
        {rs.mapTitle}
        {chaos !== undefined && <span className="lesson-widget-legend">{rs.mapCurve}</span>}
      </figcaption>
      <canvas ref={canvas} className="lesson-plot square" role="img" aria-label={rs.mapLabel} />
      <p className="lesson-readout">
        {setup.source === null ? rs.mapNoCable : rs.mapCount(count)}
      </p>
    </figure>
  );
}

const NO_CURVE: readonly number[] = [];

/** One small map of `ReturnMaps`. */
function SmallMap({ hold, title }: { hold: string; title: string }): ReactNode {
  const tokens = useTokens();
  const key = useSetup(undefined, hold);
  useEffect(() => resetHeld(hold, key), [hold, key]);
  const { canvas, count } = useMapCanvas(hold, NO_CURVE, tokens);
  return (
    <div className="lesson-map">
      <p className="lesson-map-title">{title}</p>
      <canvas
        ref={canvas}
        className="lesson-plot square"
        role="img"
        aria-label={rs.mapsLabel(title, count)}
      />
    </div>
  );
}

export function ReturnMaps({ maps }: { maps: readonly { hold: string; title: string }[] }): ReactNode {
  return (
    <figure className="lesson-widget">
      <figcaption className="lesson-widget-title">{rs.mapTitle}</figcaption>
      <div className="lesson-maps">
        {maps.map((m) => (
          <SmallMap key={m.hold} hold={m.hold} title={m.title} />
        ))}
      </div>
    </figure>
  );
}
