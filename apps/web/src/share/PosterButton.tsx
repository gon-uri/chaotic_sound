/**
 * The Poster button of the Learn-more exhibit: a small panel that renders a large picture of
 * the attractor at the exhibit's parameter value, shows a preview and offers it as a PNG file.
 * Nothing downloads until the visitor presses "Save PNG".
 */

import type { RangeName } from "@chaotic-sound/engine";
import "./share.css";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { factsFor } from "../learn/facts.ts";
import { catalog, catalogDocument, loadSystem } from "../store/catalog.ts";
import { cssVar, glows } from "../theme.ts";
import {
  type Orientation,
  POSTER_SIZE,
  posterContent,
  posterFileName,
  posterLayout,
  posterOrbit,
} from "./poster.ts";
import { drawPoster, type PosterLook, toPng } from "./posterDraw.ts";
import { ss } from "./strings.ts";

/** The theme's colours and fonts, for the canvas. */
function readLook(): PosterLook {
  return {
    bg: cssVar("--screen-bg"),
    ink: cssVar("--ink"),
    muted: cssVar("--muted"),
    line: cssVar("--line-strong"),
    grid: cssVar("--screen-grid"),
    trace: cssVar("--audio"),
    glow: glows(),
    fontDisplay: cssVar("--font-display"),
    fontText: cssVar("--font-text"),
    fontUi: cssVar("--font-ui"),
  };
}

/** Make sure the fonts are loaded before a canvas draws with them (else it falls back). */
async function loadFonts(look: PosterLook): Promise<void> {
  if (!document.fonts) return;
  await Promise.all([
    document.fonts.load(`400 40px ${look.fontDisplay}`),
    document.fonts.load(`400 40px ${look.fontText}`),
    document.fonts.load(`500 40px ${look.fontText}`),
    document.fonts.load(`600 40px ${look.fontText}`),
    document.fonts.load(`400 40px ${look.fontUi}`),
    document.fonts.load(`500 40px ${look.fontUi}`),
  ]);
}

interface Made {
  url: string;
  name: string;
  orientation: Orientation;
}

export function PosterButton(props: {
  system: string;
  u: number;
  range?: RangeName;
  /** Told when the drawing starts and ends, so that the 3D picture behind can rest. */
  onBusy?: (busy: boolean) => void;
}): ReactNode {
  const { system, u, range = "chaos", onBusy } = props;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<Orientation | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const [failed, setFailed] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  // A new system or knob value makes the old picture stale. The object URL (a page-local
  // address for the PNG in memory) is released when it is no longer shown.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset when the subject changes
  useEffect(() => setMade(null), [system, u, range]);
  useEffect(() => () => (made ? URL.revokeObjectURL(made.url) : undefined), [made]);

  const make = async (orientation: Orientation): Promise<void> => {
    setBusy(orientation);
    onBusy?.(true);
    setFailed(false);
    try {
      const look = readLook();
      await loadFonts(look);
      await loadSystem(system); // its tables (ADR 0032): usually here already
      const entry = catalog.get(system).forRange(range);
      const orbit = posterOrbit(catalog, system, u, range);
      const content = posterContent(catalogDocument, system, entry.paramValue(u), factsFor(system));
      const canvas = document.createElement("canvas");
      await drawPoster(canvas, posterLayout(orientation), orbit, content, look);
      const blob = await toPng(canvas);
      canvas.width = 0; // free the large pixel buffer at once
      setMade({
        url: URL.createObjectURL(blob),
        name: posterFileName(system, orientation),
        orientation,
      });
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
      onBusy?.(false);
    }
  };

  const close = (): void => {
    setOpen(false);
    button.current?.focus();
  };

  return (
    <span className="sh-poster">
      <button
        ref={button}
        type="button"
        className="lx-button"
        title={ss.posterTitle}
        aria-expanded={open}
        aria-controls="sh-poster-panel"
        onClick={() => setOpen((o) => !o)}
      >
        {ss.poster}
      </button>
      {open && (
        <div
          ref={panel}
          id="sh-poster-panel"
          className="sh-poster-panel"
          role="dialog"
          aria-label={ss.posterHeading}
          // Esc closes this panel only, not the whole exhibit behind it.
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              close();
            }
          }}
        >
          <div className="sh-poster-head">
            <span className="lx-label">{ss.posterHeading}</span>
            <button type="button" className="lx-icon sh-x" onClick={close} aria-label={ss.close}>
              ✕
            </button>
          </div>
          <div className="sh-poster-choices">
            {(["portrait", "landscape"] as const).map((o) => (
              <button
                key={o}
                type="button"
                className={`lx-button${made?.orientation === o ? " primary" : ""}`}
                disabled={busy !== null}
                onClick={() => void make(o)}
              >
                {o === "portrait" ? ss.portrait : ss.landscape}
                <span className="sh-size">{ss.posterSize(POSTER_SIZE[o].w, POSTER_SIZE[o].h)}</span>
              </button>
            ))}
          </div>
          <p className="sh-status" aria-live="polite">
            {busy ? ss.posterMaking : failed ? ss.posterFailed : ""}
          </p>
          {made && !busy && (
            <>
              <img
                className={`sh-preview ${made.orientation}`}
                src={made.url}
                alt={ss.posterPreview(system)}
              />
              <a className="lx-button primary sh-save" href={made.url} download={made.name}>
                {ss.posterSave}
              </a>
            </>
          )}
          <p className="lx-small sh-note">{ss.posterNote}</p>
        </div>
      )}
    </span>
  );
}
