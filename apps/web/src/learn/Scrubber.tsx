/**
 * The knob as a scrubber over an orbit diagram. Behind the slider, each column shows the
 * local maxima of the heard variable at one parameter value: one dot for a simple loop, a few
 * for a periodic orbit, a smear for chaos. The worker computes the columns progressively with
 * the engine's kernel. A thin strip below shows the catalog's chaos measure (λ·P) per point.
 * A little beyond the knob's range, shaded, the diagram shows where the chaos begins, within
 * the range the lab explored and only as far as the integration stays safe.
 */

import type { CatalogEntry } from "@chaotic-sound/engine";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { getProbe, onProbeFrame } from "../audio/probes.ts";
import { catalogDocument } from "../store/catalog.ts";
import { prepareCanvas, type Tokens } from "./look.ts";
import { latexSymbol } from "./markdown.ts";
import { entryInfo } from "./model.ts";
import { ls } from "./strings.ts";
import {
  type DiagramGrid,
  diagramGrid,
  type FromWorker,
  trustedColumns,
} from "./workerProtocol.ts";

/** Computed diagrams, kept while the page is loaded (switching systems back is instant). */
interface Diagram {
  grid: DiagramGrid;
  columns: (Float32Array | null)[];
  resets: (number | null)[];
  computed: number;
  done: boolean;
  token: number;
}
const diagrams = new Map<string, Diagram>();
let nextToken = 1;

const PAD = 10; // px between the canvas edge and the first or last column

/** Greek parameter names as letters, for labels ("rho" → "ρ"). */
export function paramLabel(param: string): string {
  const greek: Record<string, string> = {
    alpha: "α",
    beta: "β",
    gamma: "γ",
    delta: "δ",
    mu: "μ",
    rho: "ρ",
    sigma: "σ",
    omega: "ω",
  };
  return greek[param] ?? latexSymbol(param);
}

export function fmtP(v: number): string {
  return Number(v.toPrecision(4)).toString();
}

function drawBase(
  canvas: HTMLCanvasElement,
  size: { w: number; h: number },
  d: Diagram,
  entry: CatalogEntry,
  tokens: Tokens,
  system: string,
): void {
  const c = prepareCanvas(canvas, size);
  if (!c) return;
  const { g, w, h } = c;
  const strip = 8;
  const ph = h - strip - 6;
  const { grid } = d;
  const xOf = (p: number): number =>
    PAD + ((p - grid.lo) / (grid.hi - grid.lo || 1)) * (w - 2 * PAD);
  const trusted = trustedColumns(grid, d.resets);
  // y range from every trusted column.
  let lo = Infinity;
  let hi = -Infinity;
  d.columns.forEach((col, i) => {
    if (!col || !trusted[i]) return;
    for (const v of col) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
  });
  // Shade the stretches beyond the knob.
  const x0 = xOf(entry.pMin);
  const x1 = xOf(entry.pMax);
  g.fillStyle = tokens.screenGrid;
  if (x0 > PAD) g.fillRect(0, 0, x0, ph);
  if (x1 < w - PAD) g.fillRect(x1, 0, w - x1, ph);
  g.strokeStyle = tokens.line;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x0 + 0.5, 0);
  g.lineTo(x0 + 0.5, ph);
  g.moveTo(x1 - 0.5, 0);
  g.lineTo(x1 - 0.5, ph);
  g.stroke();
  if (!(hi > lo)) return;
  const pad = 0.06 * (hi - lo);
  const yOf = (v: number): number => ph - 4 - ((v - (lo - pad)) / (hi - lo + 2 * pad)) * (ph - 8);
  const colW = Math.max(1, (w - 2 * PAD) / grid.ps.length);
  g.globalCompositeOperation = tokens.glow ? "lighter" : "source-over";
  d.columns.forEach((col, i) => {
    if (!col || !trusted[i]) return;
    const inside = i >= grid.first && i <= grid.last;
    g.fillStyle = inside ? tokens.audio : tokens.muted;
    g.globalAlpha = tokens.glow ? (inside ? 0.2 : 0.14) : inside ? 0.35 : 0.25;
    const x = xOf(grid.ps[i]!) - colW / 2;
    for (const v of col) g.fillRect(x, yOf(v) - 0.6, colW, 1.3);
  });
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  // The chaos strip: λ·P from the catalog's table, inside the knob's range only.
  const lpp = entryInfo(system).lyapunov_per_period;
  if (lpp) {
    const ys = h - strip;
    const grid2 = catalogDocument.systems[system]!.u_grid;
    for (let j = 0; j < lpp.length; j++) {
      const ua = j === 0 ? 0 : (grid2[j - 1]! + grid2[j]!) / 2;
      const ub = j === lpp.length - 1 ? 1 : (grid2[j]! + grid2[j + 1]!) / 2;
      const xa = xOf(entry.paramValue(ua));
      const xb = xOf(entry.paramValue(ub));
      const v = lpp[j]!;
      g.fillStyle = v < 0.05 ? tokens.line : tokens.audio;
      g.globalAlpha = v < 0.05 ? 1 : Math.min(1, 0.25 + v);
      g.fillRect(xa, ys, Math.max(1, xb - xa), strip);
    }
    g.globalAlpha = 1;
  }
}

export function Scrubber({
  system,
  entry,
  u,
  setU,
  observable,
  blockId,
  cableDriven,
  worker,
  tokens,
  referenceLabel,
}: {
  system: string;
  entry: CatalogEntry;
  u: number;
  setU: (u: number) => void;
  observable: string;
  blockId: string | null;
  cableDriven: boolean;
  worker: Worker | null;
  tokens: Tokens;
  referenceLabel: string;
}): ReactNode {
  const canvas = useRef<HTMLCanvasElement>(null);
  const base = useRef<HTMLCanvasElement | null>(null);
  const live = useRef<HTMLDivElement>(null);
  const [version, setVersion] = useState(0);
  const key = `${system}/${observable}`;
  const sym = paramLabel(entry.param);

  const diagram = useMemo(() => {
    let d = diagrams.get(key);
    if (!d?.done) {
      const info = entryInfo(system);
      const grid = diagramGrid(entry.pMin, entry.pMax, info.candidate_range ?? null);
      d = {
        grid,
        columns: grid.ps.map(() => null),
        resets: grid.ps.map(() => null),
        computed: 0,
        done: false,
        token: nextToken++,
      };
      diagrams.set(key, d);
    }
    return d;
  }, [key, system, entry]);

  // Ask the worker for the columns, and collect them as they arrive.
  useEffect(() => {
    if (!worker || diagram.done) return;
    let pending = false;
    const onMessage = (e: MessageEvent<FromWorker>): void => {
      const msg = e.data;
      if (msg.type === "column" && msg.token === diagram.token) {
        diagram.columns[msg.index] = msg.maxima;
        diagram.resets[msg.index] = msg.resets;
        diagram.computed++;
      } else if (msg.type === "diagramDone" && msg.token === diagram.token) {
        diagram.done = true;
      } else return;
      // Redraw at most once per frame, however many columns arrive.
      if (!pending) {
        pending = true;
        requestAnimationFrame(() => {
          pending = false;
          setVersion((v) => v + 1);
        });
      }
    };
    worker.addEventListener("message", onMessage);
    worker.postMessage({
      type: "diagram",
      token: diagram.token,
      system,
      entry: catalogDocument.systems[system]!,
      observable,
      ps: diagram.grid.ps,
    });
    return () => {
      worker.removeEventListener("message", onMessage);
      if (!diagram.done) {
        worker.postMessage({ type: "stop" });
        diagrams.delete(key); // half done: start over next time
      }
    };
  }, [worker, diagram, system, observable, key]);

  // Draw the diagram into an offscreen canvas when it changes; the slider only blits it.
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `version` and `size` trigger redraws
  useEffect(() => {
    const el = canvas.current;
    if (!el || size.w === 0) return;
    if (!base.current) base.current = document.createElement("canvas");
    drawBase(base.current, size, diagram, entry, tokens, system);
    const c = prepareCanvas(el);
    if (c) c.g.drawImage(base.current, 0, 0, c.w, c.h);
  }, [version, size, tokens, diagram, entry, system]);

  // A live marker: where the box's knob really is (it follows a cable when one drives it).
  useEffect(() => {
    if (!blockId) return;
    return onProbeFrame(() => {
      const el = live.current;
      const v = getProbe(blockId)?.values.param;
      if (!el) return;
      if (v === undefined) {
        el.style.display = "none";
        return;
      }
      el.style.display = "block";
      el.style.left = `${frac(entry.paramValue(v))}`;
    });
  });

  const g = diagram.grid;
  const frac = (p: number): string =>
    `calc(${PAD}px + (100% - ${2 * PAD}px) * ${(p - g.lo) / (g.hi - g.lo || 1)})`;
  const p = entry.paramValue(u);
  const ref = entry.pReference;
  const refOn = ref >= entry.pMin && ref <= entry.pMax;
  const refVisible = ref >= g.lo && ref <= g.hi;
  const pct = (100 * diagram.computed) / g.ps.length;
  return (
    <section className="lx-panel lx-scrub" aria-labelledby="lx-scrub-title">
      <div className="lx-panel-head">
        <h2 id="lx-scrub-title" className="lx-label">
          {ls.scrubTitle}
        </h2>
        <span className="lx-readout">
          {sym} = {fmtP(p)} <span className="lx-muted">· {ls.knobAt(u.toFixed(3))}</span>
        </span>
      </div>
      <p className="lx-small">{ls.scrubLead(sym)}</p>
      <div className="lx-diagram">
        <canvas ref={canvas} role="img" aria-label={ls.diagramLabel(sym, fmtP(g.lo), fmtP(g.hi))} />
        {g.first > 0 && (
          <span className="lx-beyond left" style={{ width: frac(entry.pMin) }}>
            {ls.beyond}
          </span>
        )}
        {g.last < g.ps.length - 1 && (
          <span className="lx-beyond right" style={{ left: frac(entry.pMax) }}>
            {ls.beyond}
          </span>
        )}
        <div
          className="lx-mark default"
          style={{ left: frac(entry.pDefault) }}
          title={ls.defaultMark}
        >
          <span>{ls.defaultMark}</span>
        </div>
        {refVisible && (
          <div className="lx-mark ref" style={{ left: frac(ref) }}>
            <span>{referenceLabel}</span>
          </div>
        )}
        <div className="lx-mark now" style={{ left: frac(p) }} aria-hidden="true" />
        <div ref={live} className="lx-mark live" aria-hidden="true" />
        <input
          type="range"
          className="lx-slider"
          min={0}
          max={1}
          step={0.0005}
          value={u}
          aria-label={ls.scrubLabel(sym)}
          aria-valuetext={`${sym} = ${fmtP(p)}`}
          onChange={(e) => setU(Number(e.target.value))}
          style={{
            left: `calc(${frac(entry.pMin)} - 9px)`,
            width: `calc((100% - ${2 * PAD}px) * ${(entry.pMax - entry.pMin) / (g.hi - g.lo || 1)} + 18px)`,
          }}
        />
        {!diagram.done && <span className="lx-computing">{ls.computing(pct)}</span>}
      </div>
      <div className="lx-scrub-foot">
        <span className="lx-muted lx-strip-label">{ls.chaosStrip}</span>
        <span className="spacer" />
        {refOn ? (
          <button
            type="button"
            className="lx-button"
            onClick={() => setU((ref - entry.pMin) / (entry.pMax - entry.pMin))}
          >
            {ls.jumpTo(referenceLabel, `${sym} = ${fmtP(ref)}`)}
          </button>
        ) : (
          <span className="lx-muted">
            {ls.referenceOff(referenceLabel, `${sym} = ${fmtP(ref)}`)}
          </span>
        )}
        <button type="button" className="lx-button" onClick={() => setU(entry.uDefault)}>
          {ls.defaultMark}
        </button>
      </div>
      {cableDriven && <p className="lx-small lx-note">{ls.cableDriven}</p>}
    </section>
  );
}
