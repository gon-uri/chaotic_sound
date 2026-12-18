/**
 * The picture of the route to chaos (ADR 0040): the bifurcation diagram of a system's route
 * (knob along the bottom, the loop's peaks up the side), the landmarks marked and named, a
 * cursor at the knob, the present stretch in words, and a small ladder of the tones under
 * the note. Used on a voice's face, in the lesson "The road to chaos" and in the exhibit.
 *
 * - The dots are drawn once into the canvas (again only on resize, theme or data); the cursor
 *   is a thin element moved with CSS, so following the knob costs nothing.
 * - With `blockId`, the cursor follows the knob the engine really plays (the live probe
 *   `param`: a cable, or the glide after a jump), else the knob's setting.
 * - With `onChange`, it is a slider: drag or click on it, or use the arrow keys (1 %),
 *   Page Up / Page Down (the next landmark), Home and End. A screen reader hears the knob and
 *   the stretch in words (`aria-valuetext`).
 */

import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { getProbe, onProbeFrame } from "../audio/probes.ts";
import { prepareCanvas, type Tokens, useElementSize, useTokens } from "../learn/look.ts";
import { catalog, isLoaded } from "../store/catalog.ts";
import { formatHz } from "../ui/notes.ts";
import { type RouteDiagram as Diagram, useRouteDiagram } from "./diagram.ts";
import { LADDER, type Level, marksOf, type Regime, type RouteMarks, regimeAt } from "./regime.ts";
import { rt } from "./strings.ts";
import "./route.css";

/** Side padding of the plot inside the canvas (px): the cursor and the dots share it. */
const PAD = 4;
/** Height of the labels strip under the dots (px). */
const LABELS = 13;

/** The stretches of the route in knob order, with their ends. */
function stretches(m: RouteMarks): { regime: Regime; from: number; to: number }[] {
  const out: { regime: Regime; from: number; to: number }[] = [
    { regime: "one", from: 0, to: m.first },
    { regime: "two", from: m.first, to: m.second },
    { regime: "four", from: m.second, to: m.third },
    { regime: "cascade", from: m.third, to: m.chaos },
  ];
  if (m.window === null) out.push({ regime: "chaos", from: m.chaos, to: 1 });
  else {
    out.push({ regime: "chaos", from: m.chaos, to: m.window[0] });
    out.push({ regime: "window", from: m.window[0], to: m.window[1] });
    out.push({ regime: "chaos", from: m.window[1], to: 1 });
  }
  return out;
}

/** The landmark knob positions in order (Page Up / Page Down stop there). */
function stops(m: RouteMarks): number[] {
  const s = [0, m.first, m.second, m.third, m.chaos];
  if (m.window !== null) s.push((m.window[0] + m.window[1]) / 2);
  s.push(1);
  return s;
}

function draw(
  canvas: HTMLCanvasElement,
  size: { w: number; h: number },
  d: Diagram | null,
  m: RouteMarks,
  tokens: Tokens,
  wide: boolean,
  lyapunov: { grid: Float64Array; values: readonly number[] } | null,
): void {
  const c = prepareCanvas(canvas, size);
  if (!c) return;
  const { g, w, h } = c;
  const strip = lyapunov ? 5 : 0;
  const bottom = LABELS + strip;
  const ph = h - bottom - 4;
  const x = (u: number): number => PAD + u * (w - 2 * PAD);
  const y = (v: number): number => 2 + (1 - v) * ph;

  // The window, shaded, and the landmarks as faint dashed lines.
  if (m.window !== null) {
    g.fillStyle = tokens.line;
    g.globalAlpha = 0.55;
    g.fillRect(x(m.window[0]), 0, x(m.window[1]) - x(m.window[0]), ph + 4);
    g.globalAlpha = 1;
  }
  g.strokeStyle = tokens.line;
  g.lineWidth = 1;
  g.setLineDash([2, 3]);
  for (const u of [m.first, m.second, m.third, m.chaos]) {
    const xx = Math.round(x(u)) + 0.5;
    g.beginPath();
    g.moveTo(xx, 0);
    g.lineTo(xx, ph + 4);
    g.stroke();
  }
  g.setLineDash([]);

  // The dots: every section value of every column.
  if (d !== null) {
    const colW = Math.max(1.2, (w - 2 * PAD) / d.columns);
    g.fillStyle = tokens.audio;
    g.globalCompositeOperation = tokens.glow ? "lighter" : "source-over";
    g.globalAlpha = tokens.glow ? 0.55 : 0.7;
    for (let col = 0; col < d.columns; col++) {
      const xx = x(col / (d.columns - 1)) - colW / 2;
      for (let i = d.columnStart[col]!; i < d.columnStart[col + 1]!; i++) {
        g.fillRect(xx, y(d.value[i]!) - 0.7, colW, 1.4);
      }
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  // The chaos strip (exhibit): where the lab measured λ > 0 along the route.
  if (lyapunov) {
    const ys = ph + 5;
    const { grid, values } = lyapunov;
    for (let j = 0; j < values.length; j++) {
      const ua = j === 0 ? 0 : (grid[j - 1]! + grid[j]!) / 2;
      const ub = j === values.length - 1 ? 1 : (grid[j]! + grid[j + 1]!) / 2;
      const v = values[j]!;
      g.fillStyle = v > 0.01 ? tokens.audio : tokens.line;
      g.globalAlpha = v > 0.01 ? Math.min(1, 0.35 + 4 * v) : 1;
      g.fillRect(x(ua), ys, Math.max(1, x(ub) - x(ua)), strip - 1);
    }
    g.globalAlpha = 1;
  }

  // The stretches' names, centred under each (the window's in the ink colour).
  g.font = `${wide ? 10 : 9}px ${tokens.fontUi}`;
  g.textBaseline = "bottom";
  g.textAlign = "center";
  const names = wide ? rt.long : rt.short;
  // A name that does not fit its stretch is left out (the words under the picture say it),
  // except the window's, which may spill over its neighbours.
  for (const s of stretches(m)) {
    const mid = (x(s.from) + x(s.to)) / 2;
    const text = names[s.regime];
    const room = x(s.to) - x(s.from);
    if (s.regime !== "window" && g.measureText(text).width > room - 2) continue;
    g.fillStyle = s.regime === "window" ? tokens.ink : tokens.muted;
    g.fillText(text, mid, h - 1);
  }
}

/** One bar of the ladder. */
function Rung(props: { level: Level; mark: string; title: string; smear: boolean }): ReactNode {
  return (
    <span className={`rung ${props.level}${props.smear ? " smear" : ""}`} title={props.title}>
      <span className="rung-bar" aria-hidden="true" />
      <span className="rung-mark" aria-hidden="true">
        {props.mark}
      </span>
    </span>
  );
}

/**
 * The tones under the note at this stretch, as a tiny spectrum: f₀/4, f₀/3, f₀/2 and f₀ from
 * low to high, lit by how loud they were measured (regime.ts `LADDER`).
 */
export function Ladder(props: { regime: Regime; f0: number | null }): ReactNode {
  const l = LADDER[props.regime];
  const f = props.f0;
  const hz = (k: number): string => (f === null ? "" : ` · ${formatHz(f / k)}`);
  const words = l.smear
    ? rt.ladderSmear
    : (["half", "third", "quarter"] as const)
        .filter((k) => l[k] !== "off")
        .map((k) => `${rt.ladderLines[k]} (${rt.ladderLevel[l[k]]})`)
        .join(", ") || rt.ladderLevel.off;
  return (
    <div className="route-ladder" role="img" aria-label={rt.ladderLabel(words)}>
      <span className="route-ladder-title" title={rt.ladderHint}>
        {rt.ladderTitle}
      </span>
      <span className="rungs" title={rt.ladderHint}>
        <Rung level={l.quarter} mark="¼" title={`f₀/4${hz(4)}`} smear={l.smear} />
        <Rung level={l.third} mark="⅓" title={`f₀/3${hz(3)}`} smear={l.smear} />
        <Rung level={l.half} mark="½" title={`f₀/2${hz(2)}`} smear={l.smear} />
        <Rung level="on" mark="f₀" title={`f₀${hz(1)}`} smear={false} />
      </span>
    </div>
  );
}

export interface RouteDiagramProps {
  system: string;
  /** The knob's setting. */
  u: number;
  /** Follow this box's live knob (probe `param`) while it plays. */
  blockId?: string | null;
  /** Make it a slider that sets the knob (left out: a picture only). */
  onChange?: (u: number) => void;
  /** A cable drives the knob: the cursor follows it and the picture is not a slider. */
  driven?: boolean;
  /** Canvas height in px (the width is the container's). */
  height: number;
  /** Long labels and the λ strip (the exhibit). */
  wide?: boolean;
  /** The note's frequency for the ladder's tooltips, or null (a cable plays the pitch). */
  f0?: number | null;
  /** Show the ladder beside the words. */
  ladder?: boolean;
  className?: string;
}

export function RouteDiagram(props: RouteDiagramProps): ReactNode {
  const { system, u, blockId = null, onChange, driven = false, height, wide = false } = props;
  const d = useRouteDiagram(system);
  const tokens = useTokens();
  const canvas = useRef<HTMLCanvasElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const [plot, setPlot] = useState<HTMLDivElement | null>(null);
  const size = useElementSize(plot);
  const entry = isLoaded(system) ? catalog.get(system) : null;
  const marks = entry === null ? null : marksOf(entry);
  // The knob the engine plays (live), or the setting; the words follow the live one.
  const [live, setLive] = useState<number | null>(null);
  const shown = live ?? u;
  const regime: Regime | null = marks === null ? null : regimeAt(marks, shown);

  const lyap =
    wide && entry?.routeJson
      ? ((entry.routeJson.info?.lyapunov_per_period as number[] | undefined) ?? null)
      : null;
  const grid = entry?.routeJson ? entry.forRange("route").uGrid : null;

  // biome-ignore lint/correctness/useExhaustiveDependencies: redraw on data, size and theme
  useEffect(() => {
    const el = canvas.current;
    if (!el || marks === null || size.w === 0) return;
    draw(
      el,
      { w: size.w, h: height },
      d,
      marks,
      tokens,
      wide,
      lyap && grid ? { grid, values: lyap } : null,
    );
  }, [d, size.w, height, tokens, wide, system, marks === null]);

  // The live knob: moved with CSS on every probe frame, a re-render only when the stretch
  // (or a hundredth of the knob) changes.
  useEffect(() => {
    if (blockId === null) return;
    let last: number | null = null;
    const off = onProbeFrame(() => {
      const v = getProbe(blockId)?.values.param;
      const next = v === undefined ? null : Math.round(v * 1000) / 1000;
      if (next === last) return;
      last = next;
      setLive(next);
    });
    return () => {
      off();
      setLive(null);
    };
  }, [blockId]);

  const pct = Math.min(1, Math.max(0, shown));
  const left = `calc(${PAD}px + (100% - ${2 * PAD}px) * ${pct})`;

  const interactive = onChange !== undefined && !driven;
  const dragging = useRef(false);
  const knobAt = (e: PointerEvent<HTMLDivElement>): number => {
    const r = e.currentTarget.getBoundingClientRect();
    const v = (e.clientX - r.left - PAD) / Math.max(1, r.width - 2 * PAD);
    return Number(Math.min(1, Math.max(0, v)).toFixed(4));
  };
  const onDown = (e: PointerEvent<HTMLDivElement>): void => {
    if (!interactive) return;
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    onChange(knobAt(e));
  };
  const onMove = (e: PointerEvent<HTMLDivElement>): void => {
    if (interactive && dragging.current) onChange(knobAt(e));
  };
  const onUp = (): void => {
    dragging.current = false;
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (!interactive || marks === null) return;
    const s = stops(marks);
    let v: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") v = u + 0.01;
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") v = u - 0.01;
    else if (e.key === "PageUp") v = s.find((x) => x > u + 1e-6) ?? 1;
    else if (e.key === "PageDown") v = [...s].reverse().find((x) => x < u - 1e-6) ?? 0;
    else if (e.key === "Home") v = 0;
    else if (e.key === "End") v = 1;
    if (v === null) return;
    e.preventDefault();
    onChange(Number(Math.min(1, Math.max(0, v)).toFixed(4)));
  };

  if (marks === null || regime === null) return null; // no route here (or no tables yet)
  const words = rt.regime[regime];
  const valueText = rt.valueText(shown.toFixed(2), words);
  const slider = onChange !== undefined;
  const plotInside = (
    <>
      <canvas ref={canvas} className="route-canvas" />
      <div ref={cursor} className="route-cursor" style={{ left }} aria-hidden="true" />
      {d === null && <span className="route-computing">{rt.computing}</span>}
    </>
  );

  return (
    <div className={`route ${wide ? "wide" : ""} ${props.className ?? ""}`}>
      {slider ? (
        // `role="slider"` makes the picture a control that a screen reader announces with its
        // value; `tabIndex` lets the keyboard reach it.
        <div
          ref={setPlot}
          className={`route-plot nodrag nowheel${interactive ? " interactive" : ""}`}
          style={{ height }}
          data-regime={regime}
          data-knob={shown.toFixed(3)}
          title={interactive ? rt.hint : rt.drivenHint}
          role="slider"
          tabIndex={interactive ? 0 : -1}
          aria-label={rt.label}
          aria-valuemin={0}
          aria-valuemax={1}
          aria-valuenow={Number(shown.toFixed(3))}
          aria-valuetext={valueText}
          aria-disabled={driven || undefined}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onKeyDown={onKey}
        >
          {plotInside}
        </div>
      ) : (
        <div
          ref={setPlot}
          className="route-plot"
          style={{ height }}
          data-regime={regime}
          data-knob={shown.toFixed(3)}
          role="img"
          aria-label={`${rt.label}. ${valueText}`}
        >
          {plotInside}
        </div>
      )}
      <div className="route-under">
        <p className="route-words" data-regime={regime}>
          {words}
        </p>
        {props.ladder && <Ladder regime={regime} f0={props.f0 ?? null} />}
      </div>
    </div>
  );
}
