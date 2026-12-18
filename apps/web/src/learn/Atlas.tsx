/**
 * The Atlas: a gallery of every system, one card each with a live miniature of its attractor
 * (drawn on a 2D canvas, slowly turning, with a tracer), its discoverer and year, and the
 * one-line summary. A card opens the system's exhibit. Each card downloads its system's tables
 * only when it comes near the screen (ADR 0034).
 */

import { SYSTEMS, type SystemDef } from "@chaotic-sound/engine";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { systemName } from "../i18n/strings.ts";
import { systemFacts } from "../store/catalog.ts";
import { ks, systemLabel } from "../store/strings.ts";
import { useUiStore } from "../store/uiStore.ts";
import { useSystems } from "../ui/SystemPending.tsx";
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

/**
 * One card. Its system's tables download when the card first comes near the screen (ADR
 * 0034): until then, and while they download, the glass shows a calm "Loading Lorenz…"; if
 * the download fails, "Could not load Lorenz." (the card still opens the exhibit, which
 * offers Retry). Once the tables are here the card computes its miniature and hands it to
 * the Atlas's animation loop with `setShape`.
 */
function AtlasCard(props: {
  system: SystemDef;
  index: number;
  canvasRef: (el: HTMLCanvasElement | null) => void;
  setShape: (index: number, shape: Shape | null) => void;
}): ReactNode {
  const { system, index, setShape } = props;
  const name = system.name;
  const open = useUiStore((s) => s.openLearnMoreSystem);
  const f = factsFor(name);
  const card = useRef<HTMLButtonElement>(null);
  const near = useNearScreen(card);
  // `useSystems([])` asks for nothing: a card far from the screen downloads nothing.
  const status = useSystems(near ? [name] : []);
  const ready = near && status === "loaded";
  useEffect(() => {
    if (!ready) return;
    // 3000 points, 24 per period: a few milliseconds. The facts index gives the default knob.
    setShape(index, heroShape(name, systemFacts(name).uDefault, 3000, 24));
    return () => setShape(index, null);
  }, [ready, name, index, setShape]);
  const label = systemLabel(name);
  return (
    <button ref={card} type="button" className="lx-card" onClick={() => open(name)}>
      <span className="lx-card-glass">
        <canvas ref={props.canvasRef} className="lx-card-screen" />
        {!ready && (
          // aria-hidden: the card's name is what a screen reader needs; the picture's state is
          // not (and the exhibit it opens says "Loading…" or offers Retry itself).
          <span
            className={`lx-card-pending${status === "failed" ? " failed" : ""}`}
            aria-hidden="true"
          >
            {status === "failed" ? ks.failed(label) : ks.loading(label)}
          </span>
        )}
      </span>
      <span className="lx-card-name">{systemName(system)}</span>
      {f && (
        <span className="lx-card-who">
          {f.who} · {f.year} · {f.field}
        </span>
      )}
      {f && <span className="lx-card-summary">{f.summary}</span>}
    </button>
  );
}

/**
 * True once `ref`'s element has come within a screen's height of the visible area (and
 * from then on). Without IntersectionObserver (an old browser, the unit tests' jsdom) it is
 * true at once.
 */
function useNearScreen(ref: React.RefObject<HTMLElement | null>): boolean {
  const [near, setNear] = useState(typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const el = ref.current;
    if (near || el === null) return;
    // IntersectionObserver: calls back when the element enters (or leaves) the area.
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setNear(true);
      },
      { rootMargin: "50% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, near]);
  return near;
}

export function Atlas({ tokens, reduced }: { tokens: Tokens; reduced: boolean }): ReactNode {
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  /** The miniatures computed so far, by card index (a card fills its slot when it can). */
  const shapes = useRef<(Shape | null)[]>([]);
  const [shapesVersion, setShapesVersion] = useState(0);
  // `useCallback` keeps one function for the component's life, so the cards' effects do
  // not run again on every render of the Atlas.
  const setShape = useCallback((index: number, shape: Shape | null) => {
    shapes.current[index] = shape;
    setShapesVersion((v) => v + 1);
  }, []);

  // One animation loop for all miniatures; a card without its shape yet stays empty.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new shape redraws (reduced motion)
  useEffect(() => {
    let frame = 0;
    const t0 = performance.now();
    const tick = (now: number): void => {
      const t = reduced ? 0 : (now - t0) / 1000;
      shapes.current.forEach((shape, i) => {
        const el = canvases.current[i];
        if (el && shape)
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
  }, [tokens, reduced, shapesVersion]);

  return (
    <div className="lx-atlas">
      <p className="lx-atlas-lead">{ls.atlasLead}</p>
      <ul className="lx-atlas-grid">
        {SYSTEMS.map((s, i) => (
          <li key={s.name}>
            <AtlasCard
              system={s}
              index={i}
              setShape={setShape}
              canvasRef={(el) => {
                canvases.current[i] = el;
              }}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
