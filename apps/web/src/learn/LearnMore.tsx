/**
 * The Learn-more overlay (a lazy chunk, loaded by App.tsx only when opened). It shows one of:
 * - an exhibit bound to a box (`learnMoreBlock`: opened from the box's "Learn more"),
 * - an exhibit of a system (`learnMoreSystem`: opened from the Atlas),
 * - the Atlas, the gallery of all systems (`atlasOpen`).
 *
 * It is a modal dialog: Esc closes the top layer (the exhibit, then the Atlas), Tab keeps
 * the focus inside, and the focus returns to where it was when the overlay closes.
 */

import { defaultParam } from "@chaotic-sound/engine";
import "katex/dist/katex.min.css";
import "./learn.css";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { usePatchStore } from "../store/patchStore.ts";
import { useUiStore } from "../store/uiStore.ts";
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
  // biome-ignore lint/correctness/useExhaustiveDependencies: refocus on a change of view
  useEffect(() => {
    const target = closeRef.current ?? root.current?.querySelector<HTMLElement>(FOCUSABLE);
    target?.focus({ preventScroll: true });
    root.current?.scrollTo({ top: 0 });
  }, [system, showExhibit]);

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
      {showExhibit ? (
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
