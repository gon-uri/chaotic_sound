/**
 * The Play view's slot (ADR 0053), part of the first load and so kept small. App.tsx renders
 * `<PadSlot />` once: it opens the view with the key P and with `?pad` in the address, and
 * loads the view itself (with Three.js and every preset's pad) the first time it opens.
 * `<PadButton />` is the toolbar's way in; the dock, the now-playing card and the Stage have
 * their own.
 */

import { lazy, type ReactNode, Suspense, useEffect } from "react";
import { usePlayStore } from "../play/performer.ts";
import { typingIn } from "../stage/StageSlot.tsx";
import { useStageStore } from "../stage/stageStore.ts";
import { anyOverlayOpen } from "../store/overlays.ts";
import { useUiStore } from "../store/uiStore.ts";
import { PadIcon } from "./PadIcon.tsx";
import { closePad, openPad, usePadAllowed, usePadView } from "./padView.ts";
import { pt } from "./strings.ts";

const PlayView = lazy(() => import("./PlayView.tsx").then((m) => ({ default: m.PlayView })));

/** Something else has the screen: a dialog, a palette, Learn more, the Atlas, the Stage. */
function screenTaken(): boolean {
  const ui = useUiStore.getState();
  return (
    anyOverlayOpen() ||
    useStageStore.getState().open ||
    ui.aboutOpen ||
    ui.atlasOpen ||
    ui.learnMoreBlock !== null ||
    ui.learnMoreSystem !== null
  );
}

export function PadSlot(): ReactNode {
  const open = usePadView((s) => s.open);
  const allowed = usePadAllowed();

  // A lesson that starts, or a curtain that drops, takes the screen back.
  useEffect(() => {
    if (!allowed) closePad();
  }, [allowed]);

  useEffect(() => {
    const flags = new URLSearchParams(globalThis.location?.search ?? "");
    const elsewhere = ["lesson", "teach", "curtain"].some((f) => flags.has(f));
    if (flags.has("pad") && !elsewhere) openPad();
  }, []);

  // P opens the view. (While it is open, PlayView.tsx has the keys.) An armed Keyboard box
  // owns the letters: play/keyPlayer.ts hears P first and plays a note.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (usePadView.getState().open || (e.key !== "p" && e.key !== "P")) return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.defaultPrevented) return;
      if (typingIn(e.target) || screenTaken()) return;
      e.preventDefault();
      openPad();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!open) return null;
  return (
    // The Stage's frame and loading message: both views are a full screen over the editor.
    <Suspense
      fallback={
        <div className="stage stage-loading" role="status">
          {pt.loading}
        </div>
      }
    >
      <PlayView />
    </Suspense>
  );
}

export function PadButton(): ReactNode {
  // While a Keyboard box is armed the letters are its keys, and P plays a note.
  const letters = usePlayStore((s) => s.armed === null);
  return (
    <button
      type="button"
      className="tool pad-button"
      title={letters ? `${pt.buttonTitle} (P)` : pt.buttonTitle}
      aria-label={pt.button} // the word may be hidden on a narrow window: the name stays
      aria-keyshortcuts={letters ? "P" : undefined}
      disabled={!usePadAllowed()}
      onClick={openPad}
    >
      <PadIcon />
      <span className="pad-button-label">{pt.button}</span>
    </button>
  );
}
