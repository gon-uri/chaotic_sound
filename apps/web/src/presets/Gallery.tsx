/**
 * The preset gallery: a full-screen overlay of cards (a lazy chunk, loaded when first opened).
 * Each card shows the featured system's attractor, the title, the description, the tags and a
 * hint. Choosing a card loads the patch and closes; its Play button also starts the sound.
 * A row of tags filters the cards.
 */

import "./presets.css";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { xt } from "../i18n/strings.ts";
import { useTokens } from "../learn/look.ts";
import { useCoarse } from "../touch/layout.ts";
import { loadPreset } from "./actions.ts";
import { PRESETS, type Preset, tagLabel, tagsInUse, withTag } from "./catalog.ts";
import { useGalleryStore } from "./galleryStore.ts";
import { Miniature, systemName } from "./Miniature.tsx";
import type { Tag } from "./meta.ts";
import { useModal } from "./modal.ts";
import { ps } from "./strings.ts";

function voices(p: Preset): number {
  return p.patch.blocks.filter((b) => b.type === "dynamical").length;
}

function Card(props: { preset: Preset; onChoose: (p: Preset, play: boolean) => void }): ReactNode {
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
        {/* The name is "Load" (for screen readers only) and the visible text, so a voice-
            control user can say what they see (WCAG 2.5.3, label in name). */}
        <span className="sr-only">{ps.loadVerb} </span>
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

export function Gallery(): ReactNode {
  const setOpen = useGalleryStore((s) => s.setOpen);
  const close = useCallback(() => setOpen(false), [setOpen]);
  const root = useRef<HTMLDivElement>(null);
  const onKeyDown = useModal("presets", root, close);
  const [tag, setTag] = useState<Tag | null>(null);
  const tags = useMemo(() => tagsInUse(PRESETS), []);
  const shown = useMemo(() => withTag(PRESETS, tag), [tag]);

  // On open, the focus goes to the first card, so Enter loads it and Tab walks the cards.
  useEffect(() => {
    root.current?.querySelector<HTMLElement>(".pg-load")?.focus({ preventScroll: true });
  }, []);

  const choose = (p: Preset, play: boolean): void => {
    if (loadPreset(p, play)) close();
  };

  return (
    <div
      ref={root}
      className="pg-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pg-heading"
      onKeyDown={onKeyDown}
    >
      <div className="pg-page">
        <header className="pg-header">
          <div>
            <h1 id="pg-heading" className="pg-heading">
              {ps.galleryTitle}
            </h1>
            <p className="pg-lead">{ps.galleryLead}</p>
          </div>
          <button
            type="button"
            className="pg-close"
            onClick={close}
            aria-label={ps.close}
            title={ps.close}
          >
            ✕
          </button>
        </header>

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
            <Card key={p.id} preset={p} onChoose={choose} />
          ))}
        </ul>
      </div>
    </div>
  );
}
