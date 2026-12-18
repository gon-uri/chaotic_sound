/**
 * The butterfly effect, shown: release two tracers one millionth apart from the point where
 * the hero's tracer is, watch them fly together and then apart (in the hero), and read their
 * distance against time on a log scale here. A straight rise on a log scale is exponential
 * growth; its slope is read off in words.
 */

import { type MutableRefObject, type ReactNode, useEffect, useRef, useState } from "react";
import type { Stage } from "./Hero.tsx";
import { prepareCanvas, type Tokens } from "./look.ts";
import { makeTwinRun, type Shape, type TwinRun, twinDurationMs } from "./model.ts";
import { ls } from "./strings.ts";

const LOG_FLOOR = -7; // 1e-7: below the starting distance of 1e-6

function drawPlot(
  canvas: HTMLCanvasElement,
  run: TwinRun | null,
  upto: number,
  tokens: Tokens,
  done: boolean,
): void {
  const c = prepareCanvas(canvas);
  if (!c) return;
  const { g, w, h } = c;
  const left = 34;
  const right = 8;
  const top = 8;
  const bottom = 20;
  const pw = w - left - right;
  const ph = h - top - bottom;
  const top10 = run ? Math.ceil(Math.log10(run.scale * 3)) : 2;
  const y = (d: number): number =>
    top + ph * (1 - (Math.log10(Math.max(d, 1e-12)) - LOG_FLOOR) / (top10 - LOG_FLOOR));
  const periods = run ? run.shown / run.samplesPerPeriod : 20;
  const x = (n: number): number => left + (pw * n) / (run ? run.shown : 1);
  // Grid: decades.
  g.font = `10px ${tokens.fontUi}`;
  g.fillStyle = tokens.muted;
  g.strokeStyle = tokens.screenGrid;
  g.lineWidth = 1;
  g.textAlign = "right";
  g.textBaseline = "middle";
  for (let e = LOG_FLOOR + 1; e <= top10; e += 2) {
    const yy = y(10 ** e);
    g.beginPath();
    g.moveTo(left, yy);
    g.lineTo(w - right, yy);
    g.stroke();
    g.fillText(e === 0 ? "1" : `1e${e}`, left - 4, yy);
  }
  g.textAlign = "center";
  g.textBaseline = "top";
  const stepLoops = periods > 60 ? 20 : periods > 25 ? 10 : 5;
  for (let p = 0; p <= periods - 0.6 * stepLoops; p += stepLoops) {
    const xx = left + (pw * p) / periods;
    g.fillText(String(p), xx, h - bottom + 5);
  }
  g.textAlign = "right";
  g.fillText(ls.loops, w - right, h - bottom + 5);
  if (!run) return;
  // The attractor's size: where "apart" means apart.
  g.setLineDash([2, 3]);
  g.strokeStyle = tokens.muted;
  g.beginPath();
  g.moveTo(left, y(run.scale));
  g.lineTo(w - right, y(run.scale));
  g.stroke();
  g.setLineDash([]);
  // The distance so far.
  g.strokeStyle = tokens.audio;
  g.lineWidth = 1.5;
  g.shadowColor = tokens.audio;
  g.shadowBlur = tokens.glow ? 6 : 0;
  g.beginPath();
  const last = Math.min(upto, run.shown - 1);
  for (let n = 0; n <= last; n++) {
    const xx = x(n);
    const yy = y(run.distance[n]!);
    if (n === 0) g.moveTo(xx, yy);
    else g.lineTo(xx, yy);
  }
  g.stroke();
  g.shadowBlur = 0;
  // The fitted exponential, once the run is complete.
  if (done && run.fit && run.fit.rate > 0) {
    const f = run.fit;
    g.strokeStyle = tokens.control;
    g.setLineDash([5, 4]);
    g.lineWidth = 1.2;
    g.beginPath();
    for (const n of [f.from, f.to]) {
      const d = Math.exp(f.intercept + f.rate * n * run.dt);
      if (n === f.from) g.moveTo(x(n), y(d));
      else g.lineTo(x(n), y(d));
    }
    g.stroke();
    g.setLineDash([]);
  }
}

export function Twins({
  shape,
  stage,
  tokens,
  reduced,
}: {
  shape: Shape;
  stage: MutableRefObject<Stage>;
  tokens: Tokens;
  reduced: boolean;
}): ReactNode {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [run, setRun] = useState<TwinRun | null>(null);
  const [done, setDone] = useState(false);
  const [plays, setPlays] = useState(0);

  // A new orbit (another knob position or system) ends the run.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset on a new shape only
  useEffect(() => {
    stage.current.twins = null;
    setRun(null);
    setDone(false);
  }, [shape]);

  // Clear the twins from the hero when this panel goes away.
  useEffect(() => () => void (stage.current.twins = null), [stage]);

  const start = (r: TwinRun): void => {
    stage.current.twins = r;
    stage.current.twinsStart = performance.now();
    stage.current.twinsDuration = reduced ? 0 : twinDurationMs(r);
    setRun(r);
    setDone(reduced);
    setPlays((p) => p + 1);
  };

  const release = (): void => {
    const i = Math.floor(stage.current.tracer) % shape.count;
    const x0 = shape.states.slice(i * shape.dim, (i + 1) * shape.dim);
    start(makeTwinRun(shape, x0));
  };

  // Animate the plot in step with the hero (both read the same clock in `stage`).
  // biome-ignore lint/correctness/useExhaustiveDependencies: `plays` restarts the loop
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    if (!run) {
      drawPlot(el, null, 0, tokens, false);
      return;
    }
    let frame = 0;
    const tick = (): void => {
      const st = stage.current;
      const progress =
        st.twinsDuration > 0 ? (performance.now() - st.twinsStart) / st.twinsDuration : 1;
      const finished = progress >= 1;
      drawPlot(el, run, Math.floor(Math.min(1, progress) * run.shown), tokens, finished);
      if (finished) setDone(true);
      else frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [run, tokens, plays]);

  const P = shape.dt * shape.samplesPerPeriod;
  const rate = run?.fit?.rate ?? 0;
  return (
    <section className="lx-panel lx-twins" aria-labelledby="lx-twins-title">
      <div className="lx-panel-head">
        <h2 id="lx-twins-title" className="lx-label">
          {ls.twinsTitle}
        </h2>
        <div className="lx-twins-legend" aria-hidden="true">
          <span className="dot audio" /> A <span className="dot control" /> B
        </div>
      </div>
      <p className="lx-small">{ls.twinsLead}</p>
      <div className="lx-row">
        <button
          type="button"
          className="lx-button primary"
          onClick={run ? () => start(run) : release}
          disabled={!!run && !done}
        >
          {run ? (done ? ls.replay : ls.releasing) : ls.release}
        </button>
        {run && done && (
          <button type="button" className="lx-button" onClick={release}>
            {ls.release}
          </button>
        )}
      </div>
      <canvas ref={canvas} className="lx-twins-plot" role="img" aria-label={ls.twinsPlotLabel} />
      <p className="lx-result" aria-live="polite">
        {run && done
          ? rate > 0
            ? `${ls.twinsResult(1 / rate, 1 / rate / P)} ${
                run.apart !== null
                  ? ls.twinsSeparated(run.apart / run.samplesPerPeriod)
                  : ls.twinsNotYet
              } ${run.lambda !== null ? ls.twinsCatalog(run.lambda) : ""}`
            : ls.twinsNotYet
          : " "}
      </p>
    </section>
  );
}
