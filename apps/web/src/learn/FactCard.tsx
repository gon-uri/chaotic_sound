/**
 * The fact card (docs/systems/facts.json): who, when, which field, one line, a few key
 * numbers with their sources, and "Try it" experiments that act on the bound box.
 */

import type { ReactNode } from "react";
import type { Experiment, SystemFacts } from "./facts.ts";
import { ls } from "./strings.ts";

function Cites({ refs, onCite }: { refs?: number[]; onCite: (n: number) => void }): ReactNode {
  if (!refs || refs.length === 0) return null;
  return (
    <span className="lx-cites">
      {refs.map((n) => (
        <button
          key={n}
          type="button"
          className="lx-cite"
          onClick={() => onCite(n)}
          aria-label={`reference ${n}`}
        >
          [{n}]
        </button>
      ))}
    </span>
  );
}

export function FactCard({
  facts,
  bound,
  onCite,
  onTry,
  active,
}: {
  facts: SystemFacts;
  bound: boolean;
  onCite: (n: number) => void;
  onTry: (e: Experiment) => void;
  /** The experiment that is running (a sweep), if any. */
  active: string | null;
}): ReactNode {
  return (
    <section className="lx-panel lx-facts" aria-label={`${facts.who}, ${facts.year}`}>
      <dl className="lx-meta">
        <div>
          <dt className="lx-label">{ls.who}</dt>
          <dd>{facts.who}</dd>
        </div>
        <div>
          <dt className="lx-label">{ls.year}</dt>
          <dd>{facts.year}</dd>
        </div>
        <div>
          <dt className="lx-label">{ls.field}</dt>
          <dd>{facts.field}</dd>
        </div>
      </dl>
      <p className="lx-summary">
        {facts.summary} <Cites refs={facts.summaryRefs} onCite={onCite} />
      </p>
      <ul className="lx-numbers">
        {facts.numbers.map((n) => (
          <li key={n.label}>
            <span className="lx-number">{n.value}</span>
            <span className="lx-number-label">
              {n.label} <Cites refs={n.refs} onCite={onCite} />
              {n.section && !n.refs && <span className="lx-source">({ls.source(n.section)})</span>}
            </span>
          </li>
        ))}
      </ul>
      <h3 className="lx-label">{ls.tryIt}</h3>
      <ul className="lx-experiments">
        {facts.experiments.map((e) => {
          const needsBox =
            !bound &&
            (e.set?.tonality !== undefined ||
              e.set?.pitch_lock !== undefined ||
              e.set?.observable !== undefined);
          return (
            <li key={e.id}>
              <button
                type="button"
                className="lx-try"
                onClick={() => onTry(e)}
                aria-describedby={`lx-exp-${e.id}`}
              >
                <span className="lx-try-icon" aria-hidden="true">
                  {active === e.id ? "◼" : "▶"}
                </span>
                {active === e.id ? ls.sweeping : e.label}
              </button>
              <p id={`lx-exp-${e.id}`} className="lx-small">
                {e.text} <Cites refs={e.refs} onCite={onCite} />
                {e.prediction && (
                  <>
                    {" "}
                    <span className="lx-prediction" title={ls.predictionTitle}>
                      {ls.prediction}
                    </span>{" "}
                    {e.prediction}
                  </>
                )}
                {needsBox && <span className="lx-needs-box"> {ls.needsBox}</span>}
              </p>
            </li>
          );
        })}
      </ul>
      {bound && <p className="lx-small lx-muted">{ls.undoHint}</p>}
    </section>
  );
}
