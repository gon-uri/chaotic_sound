/**
 * The Stage: a full-screen performance view where every voice's live orbit is drawn in 3D
 * (improvement 3.3, ADR 0024). Two slots: App.tsx renders `<StageSlot />` once (the view
 * itself, shown while it is open, and the `S` shortcut), and Toolbar.tsx renders
 * `<StageButton />` among the app tools.
 *
 * The view pulls in Three.js, so it is loaded lazily: `React.lazy(() => import(...))` makes
 * a separate JavaScript file that the browser fetches the first time the Stage opens, and
 * `<Suspense>` shows a fallback meanwhile. The editor's first load does not grow.
 */

import { lazy, type ReactNode, Suspense, useEffect } from "react";
import { anyOverlayOpen } from "../store/overlays.ts";
import { useUiStore } from "../store/uiStore.ts";
import { useStageStore } from "./stageStore.ts";
import { ts } from "./strings.ts";
import "./stage-slot.css";

const Stage = lazy(() => import("./Stage.tsx").then((m) => ({ default: m.Stage })));

/** Is the keyboard focus in a field where letters are typed? */
export function typingIn(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag !== "INPUT") return false;
  const type = (target as HTMLInputElement).type;
  return !["button", "checkbox", "radio", "range", "submit", "reset"].includes(type);
}

/** Something else has the screen (a dialog, Learn more, the Atlas…): S does nothing then. */
function somethingElseOpen(): boolean {
  const ui = useUiStore.getState();
  return (
    anyOverlayOpen() ||
    ui.aboutOpen ||
    ui.atlasOpen ||
    ui.learnMoreBlock !== null ||
    ui.learnMoreSystem !== null
  );
}

export function StageSlot(): ReactNode {
  const open = useStageStore((s) => s.open);

  // `S` opens the Stage from the editor. (While it is open, Stage.tsx handles the keys.)
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (useStageStore.getState().open) return;
      if (e.key !== "s" && e.key !== "S") return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (typingIn(e.target) || somethingElseOpen()) return;
      e.preventDefault();
      useStageStore.getState().setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!open) return null;
  return (
    <Suspense
      fallback={
        <div className="stage stage-loading" role="status">
          {ts.loading}
        </div>
      }
    >
      <Stage />
    </Suspense>
  );
}

export function StageButton(): ReactNode {
  return (
    <button
      type="button"
      className="tool stage-button"
      title={ts.buttonTitle}
      aria-label={ts.button} // the word may be hidden on a narrow window: the name stays
      aria-keyshortcuts="S"
      onClick={() => useStageStore.getState().setOpen(true)}
    >
      <span aria-hidden="true">◐</span>
      <span className="stage-button-label">{ts.button}</span>
    </button>
  );
}
