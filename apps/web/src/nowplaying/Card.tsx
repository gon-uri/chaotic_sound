/**
 * The now-playing card (a lazy chunk): the preset's name, one sentence, one thing to try, and
 * the way to the next sound. It stays until the visitor folds it, unlike a notice.
 *
 * On a desktop it sits at the bottom left, beside the zoom buttons; the canvas keeps the
 * boxes clear of it (touch/viewFit.ts). On a phone it is one line above the dock, and a tap
 * unfolds it upward.
 */

import "./nowplaying.css";
import { normalizePatch } from "@chaotic-sound/engine";
import { type CSSProperties, type ReactNode, useMemo, useState } from "react";
import { PRESETS, type Preset } from "../presets/catalog.ts";
import { isKnownSystem } from "../store/catalog.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { systemLabel } from "../store/strings.ts";
import { useUiStore } from "../store/uiStore.ts";
import { useCoarse, useCompact } from "../touch/layout.ts";
import { type Step, soundText } from "./browse.ts";
import { go } from "./go.ts";
import { CARD, isFolded, useNowPlayingStore } from "./nowPlayingStore.ts";
import { ns } from "./strings.ts";

function StepButton(props: { step: Step; icon: string }): ReactNode {
  const name = ns[props.step];
  // [ and ] do the same (both are on one line of the shortcuts help).
  const key = { previous: " ([)", next: " (])", random: "" }[props.step];
  return (
    <button
      type="button"
      className="np-step"
      aria-label={name}
      title={name + key}
      onClick={() => go(props.step)}
    >
      <span aria-hidden="true">{props.icon}</span>
    </button>
  );
}

export function Card({ id }: { id: string }): ReactNode {
  const preset = PRESETS.find((p) => p.id === id);
  // `key`: another preset is another card, so "More" starts closed again.
  return preset === undefined ? null : <PresetCard key={id} preset={preset} />;
}

function PresetCard({ preset: p }: { preset: Preset }): ReactNode {
  const compact = useCompact();
  const coarse = useCoarse();
  const choice = useNowPlayingStore((s) => s.folded);
  const setFolded = useNowPlayingStore((s) => s.setFolded);
  const [sheet, setSheet] = useState(false); // unfolded on a phone: not remembered
  const [more, setMore] = useState(false);
  // Compared as sounds: moving a box is no change, and undoing an edit takes the mark away.
  const original = useMemo(() => soundText(normalizePatch(p.patch)), [p]);
  const changed = usePatchStore((s) => soundText(s.doc) !== original);

  const canvas = document.querySelector("main.canvas")?.getBoundingClientRect();
  const folded = compact
    ? !sheet
    : isFolded(choice, canvas ?? { width: window.innerWidth, height: window.innerHeight });
  const hint = coarse ? p.tryTouch : p.tryThis;
  const toggle = (): void => (compact ? setSheet(!sheet) : setFolded(!folded));

  return (
    <aside
      className={`now-playing${folded ? " folded" : ""}${more ? " more" : ""}`}
      aria-label={ns.card}
      style={
        {
          "--np-left": `${CARD.left}px`,
          "--np-bottom": `${CARD.bottom}px`,
          "--np-width": `${CARD.width}px`,
          "--np-folded": `${CARD.folded}px`,
        } as CSSProperties
      }
    >
      <header className="np-head">
        <button
          type="button"
          className="np-title"
          aria-expanded={!folded}
          title={folded ? ns.unfold : ns.fold}
          onClick={toggle}
        >
          <span className="np-arrow" aria-hidden="true">
            {folded ? "▸" : "▾"}
          </span>
          <span className="np-names">
            <span className={`np-name${changed ? " changed" : ""}`}>
              {changed ? ns.changed(p.title) : p.title}
            </span>
            {compact && folded && <span className="np-peek">{hint}</span>}
          </span>
        </button>
        <StepButton step="previous" icon="‹" />
        <StepButton step="next" icon="›" />
        {!(compact && folded) && <StepButton step="random" icon="⚄" />}
      </header>
      {!folded && (
        <div className="np-body">
          <p className="np-line">{p.description}</p>
          {hint && (
            <p className="np-try">
              <b>{ns.tryThis}</b> {hint}
            </p>
          )}
          {more && <p className="np-more">{p.more}</p>}
          <p className="np-links">
            {p.more && (
              <button type="button" aria-expanded={more} onClick={() => setMore(!more)}>
                {more ? ns.less : ns.more}
              </button>
            )}
            {isKnownSystem(p.system) && (
              <button
                type="button"
                onClick={() => useUiStore.getState().openLearnMoreSystem(p.system)}
              >
                {ns.meet(systemLabel(p.system))} <span aria-hidden="true">→</span>
              </button>
            )}
          </p>
        </div>
      )}
    </aside>
  );
}
