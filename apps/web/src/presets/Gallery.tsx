/**
 * The preset gallery: a full-screen overlay with every preset (PresetList.tsx), opened from
 * the File menu (a lazy chunk, loaded when first opened). Choosing a card closes it.
 */

import "./presets.css";
import { type ReactNode, useCallback, useEffect, useRef } from "react";
import { loadPreset } from "./actions.ts";
import type { Preset } from "./catalog.ts";
import { useGalleryStore } from "./galleryStore.ts";
import { useModal } from "./modal.ts";
import { PresetList } from "./PresetList.tsx";
import { ps } from "./strings.ts";

export function Gallery(): ReactNode {
  const setOpen = useGalleryStore((s) => s.setOpen);
  const close = useCallback(() => setOpen(false), [setOpen]);
  const root = useRef<HTMLDivElement>(null);
  const giveBack = useRef(true); // not after a choice: Space must then play, not press File
  const onKeyDown = useModal("presets", root, close, giveBack);

  // On open, the focus goes to the first card, so Enter loads it and Tab walks the cards.
  useEffect(() => {
    root.current?.querySelector<HTMLElement>(".pg-load")?.focus({ preventScroll: true });
  }, []);

  const choose = (p: Preset, play: boolean): void => {
    if (!loadPreset(p, play)) return;
    giveBack.current = false;
    close();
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

        <PresetList onChoose={choose} />
      </div>
    </div>
  );
}
