/**
 * The Learn-more overlay (a lazy chunk, loaded by App.tsx only when opened). It shows one of:
 * - an exhibit bound to a box (`learnMoreBlock`: opened from the box's "Learn more"),
 * - an exhibit of a system (`learnMoreSystem`: opened from the Atlas),
 * - the Atlas, the gallery of all systems (`atlasOpen`).
 *
 * An exhibit shows once its system's tables are here (ADR 0034): until then a page with
 * the exhibit's header and "Loading Lorenz…", or "Could not load Lorenz." and Retry. Only
 * that system downloads; the Atlas's cards download theirs as they come into view.
 *
 * It is a modal dialog: Esc closes the top layer (the exhibit, then the Atlas), Tab keeps
 * the focus inside, and the focus returns to where it was when the overlay closes.
 */

import { defaultParam, SYSTEMS } from "@chaotic-sound/engine";
import "katex/dist/katex.min.css";
import "./learn.css";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { requestSystems } from "../store/catalog.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { ks, systemLabel } from "../store/strings.ts";
import { useUiStore } from "../store/uiStore.ts";
import { useSystems } from "../ui/SystemPending.tsx";
import { Atlas } from "./Atlas.tsx";
import { Exhibit } from "./Exhibit.tsx";
import { useReducedMotion, useTokens } from "./look.ts";
import { ls } from "./strings.ts";

// App.tsx loads the fact cards' translation with this module (localPages.ts).
export { loadLocalFacts } from "./localPages.ts";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, summary, [tabindex]:not([tabindex="-1"])';

export function LearnMore(): ReactNode {
  const blockId = useUiStore((s) => s.learnMoreBlock);
  const systemOnly = useUiStore((s) => s.learnMoreSystem);
  const atlasOpen = useUiStore((s) => s.atlasOpen);
  const blockSystem = usePatchStore((s) => {
    const b = blockId ? s.doc.blocks.find((x) => x.id === blockId) : undefined;
    // A box without a `system` param plays its type's default (Rössler for a Dynamical box,
    // Lorenz for a Chaos box).
    return b
      ? ((b.params?.system as string | undefined) ??
          (defaultParam(b.type, "system") as string | undefined) ??
          "rossler")
      : null;
  });
  const tokens = useTokens();
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const system = blockId ? blockSystem : systemOnly;
  const showExhibit = system !== null;
  // The exhibit's system alone downloads (the Atlas's cards ask for theirs).
  const status = useSystems(system === null ? [] : [system]);
  const ready = status === "loaded";

  // A box that was deleted while its page was open: close the page.
  useEffect(() => {
    if (blockId && blockSystem === null) useUiStore.getState().closeLearnMore();
  }, [blockId, blockSystem]);

  // One worker for the whole overlay; terminated (its thread stopped) when the overlay closes.
  const [worker, setWorker] = useState<Worker | null>(null);
  useEffect(() => {
    const w = new Worker(new URL("./exhibit.worker.ts", import.meta.url), { type: "module" });
    setWorker(w);
    return () => w.terminate();
  }, []);

  const close = (): void => {
    const ui = useUiStore.getState();
    if (ui.learnMoreBlock !== null || ui.learnMoreSystem !== null) ui.closeLearnMore();
    else ui.setAtlas(false);
  };

  // Remember the focused element and give it back on close.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    return () => before?.focus?.();
  }, []);

  // Focus the close button whenever the view changes (a new system, or the Atlas).
  // (Also when an exhibit's tables arrive: its page replaces the waiting one.)
  // biome-ignore lint/correctness/useExhaustiveDependencies: refocus on a change of view
  useEffect(() => {
    const target = closeRef.current ?? root.current?.querySelector<HTMLElement>(FOCUSABLE);
    target?.focus({ preventScroll: true });
    root.current?.scrollTo({ top: 0 });
  }, [system, showExhibit, ready]);

  // Esc closes the top layer, wherever the focus is (a click on the 3D view can drop it).
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key !== "Tab" || !root.current) return;
    // Focus trap: from the last focusable element Tab wraps to the first, and back.
    const items = [...root.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (el) => el.offsetParent !== null,
    );
    if (items.length === 0) return;
    const first = items[0]!;
    const last = items[items.length - 1]!;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      ref={root}
      className="lx-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={showExhibit ? undefined : ls.atlasTitle}
      aria-labelledby={showExhibit ? "lx-title" : undefined}
      onKeyDown={onKeyDown}
    >
      {showExhibit && !ready ? (
        <PendingExhibit
          system={system}
          failed={status === "failed"}
          onClose={close}
          closeRef={closeRef}
        />
      ) : showExhibit ? (
        <Exhibit
          key={`${system}/${blockId ?? ""}`}
          system={system}
          blockId={blockId}
          worker={worker}
          tokens={tokens}
          reduced={reduced}
          onClose={close}
          closeRef={closeRef}
        />
      ) : (
        atlasOpen && (
          <div className="lx-exhibit">
            <header className="lx-header">
              <div className="lx-titles">
                <h1 className="lx-title">{ls.atlasTitle}</h1>
              </div>
              <div className="lx-actions">
                <span className="lx-badge" title={ls.draftTitle}>
                  {ls.draft}
                </span>
                <button
                  ref={closeRef}
                  type="button"
                  className="lx-icon"
                  onClick={close}
                  aria-label={ls.close}
                  title={ls.close}
                >
                  ✕
                </button>
              </div>
            </header>
            <Atlas tokens={tokens} reduced={reduced} />
          </div>
        )
      )}
    </div>
  );
}

/**
 * An exhibit whose system's tables are still downloading, or failed to: the header of an
 * exhibit (previous, next, the Atlas, close: so a failed system never traps the reader) and
 * one calm line, or the failure and Retry. The same words as a box's screen, in both
 * languages (store/strings.ts).
 */
function PendingExhibit(props: {
  system: string;
  failed: boolean;
  onClose: () => void;
  closeRef: React.RefObject<HTMLButtonElement | null>;
}): ReactNode {
  const { system, failed } = props;
  const atlasOpen = useUiStore((s) => s.atlasOpen);
  const name = systemLabel(system);
  const index = SYSTEMS.findIndex((s) => s.name === system);
  const go = (step: number): void => {
    const next = SYSTEMS[(index + step + SYSTEMS.length) % SYSTEMS.length]!;
    useUiStore.getState().openLearnMoreSystem(next.name);
  };
  return (
    <article className="lx-exhibit" aria-labelledby="lx-title" aria-busy={!failed}>
      <header className="lx-header">
        <div className="lx-nav">
          <button
            type="button"
            className="lx-icon"
            onClick={() => go(-1)}
            aria-label={ls.previous}
            title={ls.previous}
          >
            ‹
          </button>
          <button
            type="button"
            className="lx-icon"
            onClick={() => go(1)}
            aria-label={ls.next}
            title={ls.next}
          >
            ›
          </button>
        </div>
        <div className="lx-titles">
          <h1 id="lx-title" className="lx-title">
            {name}
          </h1>
        </div>
        <div className="lx-actions">
          <button
            type="button"
            className="lx-button"
            onClick={() =>
              atlasOpen
                ? useUiStore.getState().closeLearnMore()
                : useUiStore.getState().setAtlas(true)
            }
          >
            {atlasOpen ? ls.backToAtlas : ls.openAtlas}
          </button>
          <button
            ref={props.closeRef}
            type="button"
            className="lx-icon"
            onClick={props.onClose}
            aria-label={ls.close}
            title={ls.close}
          >
            ✕
          </button>
        </div>
      </header>
      {failed ? (
        <div className="lx-pending" role="alert">
          <span>{ks.failed(name)}</span>
          <button type="button" className="lx-button" onClick={() => requestSystems([system])}>
            {ks.retry}
          </button>
        </div>
      ) : (
        <div className="lx-pending" role="status">
          <span className="lx-pending-line">{ks.loading(name)}</span>
        </div>
      )}
    </article>
  );
}
