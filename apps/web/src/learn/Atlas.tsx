/**
 * The Atlas: a gallery of every system, one card each with a live miniature of its attractor
 * (drawn on a 2D canvas, slowly turning, with a tracer), its discoverer and year, and the
 * one-line summary. A card opens the system's exhibit.
 */

import { SYSTEMS } from "@chaotic-sound/engine";
import { type ReactNode, useEffect, useMemo, useRef } from "react";
import { systemName } from "../i18n/strings.ts";
import { catalog } from "../store/catalog.ts";
import { useUiStore } from "../store/uiStore.ts";
import { factsFor } from "./facts.ts";
import { prepareCanvas, type Tokens } from "./look.ts";
import { heroShape, type Shape } from "./model.ts";
import { ls } from "./strings.ts";

/** The miniatures are seen from 32° above the horizon. */
const TILT = 0.56;
const TILT_COS = Math.cos(TILT);
const TILT_SIN = Math.sin(TILT);

/** Draw one miniature: the orbit turned by `angle` about the vertical axis, and a tracer. */
function drawMini(
  canvas: HTMLCanvasElement,
  shape: Shape,
  angle: number,
  tracer: number,
  tokens: Tokens,
): void {
  const c = prepareCanvas(canvas);
  if (!c) return;
  const { g, w, h } = c;
  const s = 0.36 * Math.min(w, h);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  // Seen a little from above (TILT), so a flat attractor such as Rössler's never turns
  // edge-on: the depth after the turn leaks into the vertical screen axis.
  const px = (n: number): number =>
    w / 2 + s * (shape.positions[3 * n]! * cos + shape.positions[3 * n + 2]! * sin);
  const py = (n: number): number => {
    const depth = -shape.positions[3 * n]! * sin + shape.positions[3 * n + 2]! * cos;
    return h / 2 - s * (shape.positions[3 * n + 1]! * TILT_COS + depth * TILT_SIN);
  };
  g.globalCompositeOperation = tokens.glow ? "lighter" : "source-over";
  g.strokeStyle = tokens.audio;
  g.globalAlpha = tokens.glow ? 0.35 : 0.5;
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(px(0), py(0));
  for (let n = 1; n < shape.count; n++) g.lineTo(px(n), py(n));
  g.stroke();
  // The tracer: a short bright stretch.
  const end = Math.floor(tracer) % shape.count;
  const start = Math.max(0, end - shape.samplesPerPeriod);
  g.globalAlpha = 1;
  g.lineWidth = 2;
  g.shadowColor = tokens.audio;
  g.shadowBlur = tokens.glow ? 8 : 0;
  g.beginPath();
  g.moveTo(px(start), py(start));
  for (let n = start + 1; n <= end; n++) g.lineTo(px(n), py(n));
  g.stroke();
  g.shadowBlur = 0;
  g.globalCompositeOperation = "source-over";
}

export function Atlas({ tokens, reduced }: { tokens: Tokens; reduced: boolean }): ReactNode {
  const open = useUiStore((s) => s.openLearnMoreSystem);
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  // 3000 points per system, 24 per period: a few milliseconds each.
  const shapes = useMemo(
    () => SYSTEMS.map((s) => heroShape(s.name, catalog.get(s.name).uDefault, 3000, 24)),
    [],
  );

  // One animation loop for all miniatures.
  useEffect(() => {
    let frame = 0;
    const t0 = performance.now();
    const tick = (now: number): void => {
      const t = reduced ? 0 : (now - t0) / 1000;
      shapes.forEach((shape, i) => {
        const el = canvases.current[i];
        if (el)
          drawMini(
            el,
            shape,
            0.6 + 0.25 * t,
            (t * shape.samplesPerPeriod * 0.8 + i * 400) % shape.count,
            tokens,
          );
      });
      if (!reduced) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [shapes, tokens, reduced]);

  return (
    <div className="lx-atlas">
      <p className="lx-atlas-lead">{ls.atlasLead}</p>
      <ul className="lx-atlas-grid">
        {SYSTEMS.map((s, i) => {
          const f = factsFor(s.name);
          return (
            <li key={s.name}>
              <button type="button" className="lx-card" onClick={() => open(s.name)}>
                <canvas
                  ref={(el) => {
                    canvases.current[i] = el;
                  }}
                  className="lx-card-screen"
                />
                <span className="lx-card-name">{systemName(s)}</span>
                {f && (
                  <span className="lx-card-who">
                    {f.who} · {f.year} · {f.field}
                  </span>
                )}
                {f && <span className="lx-card-summary">{f.summary}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
