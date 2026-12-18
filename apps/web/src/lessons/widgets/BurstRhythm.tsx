/**
 * The rhythm of a bursting neuron in a lesson ("A neuron that keeps time", ADR 0042): at the
 * Chaos box's current knob, the histogram of the time from one burst to the next (in
 * seconds, with the box's period dashed: where a metronome would draw its one bar) and the
 * histogram of the spikes per burst. It follows the knob: the run (learn/rhythm.ts) is
 * recomputed when the knob settles.
 *
 * Its own chunk (widgets/index.tsx loads it lazily): only this lesson needs it.
 */

import { type ReactNode, useDeferredValue, useEffect, useMemo, useRef } from "react";
import { prepareCanvas, useTokens } from "../../learn/look.ts";
import { drawRhythm, rhythmOf } from "../../learn/rhythm.ts";
import { ls } from "../../learn/strings.ts";
import { catalog } from "../../store/catalog.ts";
import { usePatchStore } from "../../store/patchStore.ts";
import { useSystems } from "../../ui/SystemPending.tsx";
import { paramValue } from "../conditions.ts";

/** The knob is rounded to this step before a new run (each run takes about 20 ms). */
const STEP = 0.02;

export function BurstRhythm({ box }: { box: string }): ReactNode {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tokens = useTokens();
  const system = usePatchStore((s) => String(paramValue(s.doc, box, "system") ?? "hindmarshrose"));
  const rawU = usePatchStore((s) => paramValue(s.doc, box, "param"));
  const period = usePatchStore((s) => Number(paramValue(s.doc, box, "period_s") ?? 1));
  const loaded = useSystems([system]) === "loaded"; // downloads the tables if needed

  const uDefault = loaded ? catalog.get(system).uDefault : 0.5;
  const u = typeof rawU === "number" ? Math.round(rawU / STEP) * STEP : uDefault;
  // `useDeferredValue`: while the knob turns, React keeps the old picture and runs the new
  // one when it has time (a turn does not wait for each 20 ms run).
  const settled = useDeferredValue(u);
  const rhythm = useMemo(
    () => (loaded ? rhythmOf(catalog, system, settled) : null),
    [loaded, system, settled],
  );

  useEffect(() => {
    if (!canvas.current || !rhythm) return;
    const c = prepareCanvas(canvas.current);
    if (!c) return;
    drawRhythm(
      c.g,
      c.w,
      c.h,
      rhythm,
      tokens,
      { time: ls.neuron.histTitle, spikes: ls.neuron.spikesAxis },
      period,
    );
  }, [rhythm, tokens, period]);

  const cv = rhythm ? String(Math.round(100 * rhythm.cv)) : "–";
  return (
    <figure className="lesson-widget">
      <figcaption className="lesson-widget-title">{ls.neuron.histTitle}</figcaption>
      <canvas
        ref={canvas}
        className="lesson-plot short"
        role="img"
        aria-label={ls.neuron.histLabel(cv)}
        data-testid="burst-rhythm"
      />
      {rhythm && (
        <p className="lesson-readout">
          {ls.neuron.histNote(
            rhythm.intervals.length,
            cv,
            Math.min(...rhythm.counts),
            Math.max(...rhythm.counts),
          )}
        </p>
      )}
    </figure>
  );
}
