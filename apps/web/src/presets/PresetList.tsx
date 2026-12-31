/**
 * Every preset as a card, with a row of tags that filters them: the body of the gallery
 * (Gallery.tsx) and the last part of the welcome (ADR 0052). Each card shows the featured
 * system's attractor, the title, the description, the tags and a hint. The card loads the
 * patch; its Play button also starts the sound.
 */

import "./presets.css";
import { type ReactNode, useMemo, useState } from "react";
import { xt } from "../i18n/strings.ts";
import { useTokens } from "../learn/look.ts";
import { useCoarse } from "../touch/layout.ts";
import { PRESETS, type Preset, tagLabel, tagsInUse, withTag } from "./catalog.ts";
import { Miniature, systemName } from "./Miniature.tsx";
import type { Tag } from "./meta.ts";
import { ps } from "./strings.ts";

function voices(p: Preset): number {
  return p.patch.blocks.filter((b) => b.type === "dynamical").length;
}

function Card(props: {
  preset: Preset;
  onChoose: (p: Preset, play: boolean) => void;
  plays: boolean;
}): ReactNode {
  const { preset: p, onChoose } = props;
  const tokens = useTokens();
  const hint = useCoarse() ? p.tryTouch : p.tryThis;
  const descId = `pg-desc-${p.id}`;
  return (
    <li className="pg-card">
      <button
        type="button"
        className="pg-load"
        aria-describedby={descId}
        onClick={() => onChoose(p, false)}
      >
        <Miniature
          className="pg-screen"
          system={p.system}
          u={p.u}
          range={p.range}
          tokens={tokens}
          decorative
        />
        {/* The name is "Load" or "Play" (for screen readers only) and the visible text, so a voice-
            control user can say what they see (WCAG 2.5.3, label in name). */}
        <span className="sr-only">{props.plays ? ps.play : ps.loadVerb} </span>
        <span className="pg-title">{p.title}</span>
        <span className="pg-meta">
          {systemName(p.system)} · {ps.voices(voices(p))}
        </span>
      </button>
      <div className="pg-body" id={descId}>
        {p.description && <p className="pg-desc">{p.description}</p>}
        {hint && (
          <p className="pg-try">
            <span className="pg-try-label">{ps.tryThis}</span> {hint}
          </p>
        )}
      </div>
      <div className="pg-foot">
        <ul className="pg-tags" aria-label={xt.tags}>
          {p.tags.map((t) => (
            <li key={t} className="pg-tag">
              {tagLabel(t)}
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="pg-play"
          aria-label={ps.playLabel(p.title)}
          onClick={() => onChoose(p, true)}
        >
          <span aria-hidden="true">▶</span> {ps.play}
        </button>
      </div>
    </li>
  );
}

export function PresetList(props: {
  onChoose: (p: Preset, play: boolean) => void;
  /** The welcome: the card itself plays too, as its big cards do. */
  alwaysPlays?: boolean;
}): ReactNode {
  const [tag, setTag] = useState<Tag | null>(null);
  const tags = useMemo(() => tagsInUse(PRESETS), []);
  const shown = useMemo(() => withTag(PRESETS, tag), [tag]);
  return (
    <>
      <fieldset className="pg-filter">
        <legend className="pg-filter-label">{ps.filter}</legend>
        {[null, ...tags].map((t) => (
          <button
            key={t ?? "all"}
            type="button"
            className="pg-chip"
            aria-pressed={tag === t}
            onClick={() => setTag(t)}
          >
            {t === null ? ps.all : tagLabel(t)}
          </button>
        ))}
        <span className="pg-count" aria-live="polite">
          {ps.count(shown.length)}
        </span>
      </fieldset>

      <ul className="pg-grid">
        {shown.map((p) => (
          <Card
            key={p.id}
            preset={p}
            onChoose={props.onChoose}
            plays={props.alwaysPlays ?? false}
          />
        ))}
      </ul>
    </>
  );
}
