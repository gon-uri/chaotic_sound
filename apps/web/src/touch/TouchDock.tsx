/**
 * The dock: a few large buttons at the bottom right of a phone or tablet screen, where the
 * thumb reaches (ADR 0028). Play/Stop and Add are always there, and Pad, the way to the Play
 * view (ADR 0053). Delete takes the Pad's place while something is selected, and Cancel while
 * a cable started by a tap waits for its second tap: never more than three buttons.
 *
 * It is drawn on every screen but shown only on compact ones (styles/touch.css): on a
 * desktop `display: none` also hides it from screen readers, so there is one Play button.
 */

import { useReactFlow } from "@xyflow/react";
import type { ReactNode } from "react";
import { togglePlay, useAudioStore } from "../audio/engineBridge.ts";
import { useEditorStore } from "../editor/editorStore.ts";
import { deleteEdits } from "../editor/fragment.ts";
import { PadIcon } from "../pad/PadIcon.tsx";
import { openPad, usePadAllowed } from "../pad/padView.ts";
import { pt } from "../pad/strings.ts";
import { boxSize, freeSpot, usePatchStore } from "../store/patchStore.ts";
import { t } from "../strings.ts";
import { cancelTap, portName } from "./portActions.ts";
import { tt } from "./strings.ts";

/** A triangle with its centre of mass in the middle of a 24 × 24 field. */
const PLAY = "M7 3.5 L22 12 L7 20.5 Z";

/** Delete the selected boxes and cables (one undo step), as the Delete key does. */
function deleteSelection(): void {
  const editor = useEditorStore.getState();
  const store = usePatchStore.getState();
  store.editMany(deleteEdits(store.doc, editor.selection));
  editor.setSelection([]);
}

export function TouchDock(): ReactNode {
  const playing = useAudioStore((s) => s.playing);
  // Only deletable things count: the Output box cannot be deleted.
  const selection = useEditorStore((s) => s.selection);
  const doc = usePatchStore((s) => s.doc);
  const selected = selection.size > 0 ? deleteEdits(doc, selection).length : 0;
  const pendingRef = useEditorStore((s) => s.pending?.ref ?? null);
  const pending = pendingRef !== null;
  const padAllowed = usePadAllowed();
  const { screenToFlowPosition } = useReactFlow();

  const add = (): void => {
    const r = document.querySelector(".canvas")?.getBoundingClientRect();
    const x = r ? r.left + r.width / 2 : window.innerWidth / 2;
    const y = r ? r.top + r.height / 3 : window.innerHeight / 3;
    // On a phone one box fills the view, so the middle of it is taken: the new box goes to
    // the nearest spot where a voice (about the largest box) covers no other. BoxChips.tsx
    // then moves the view there. (addFromPalette wants the middle of the box's title.)
    const size = boxSize("dynamical");
    const middle = screenToFlowPosition({ x, y });
    const { doc } = usePatchStore.getState();
    const spot = freeSpot(doc, "dynamical", { x: middle.x - size.width / 2, y: middle.y });
    useEditorStore.getState().openPalette({
      screen: { x, y },
      flow: { x: spot.x + size.width / 2, y: spot.y + 16 },
      from: null,
    });
  };

  return (
    <nav className="touch-dock" aria-label={tt.dock}>
      {pendingRef !== null && (
        <p className="dock-hint">
          <b>{portName(pendingRef)}</b> {tt.tapHint}
        </p>
      )}
      {pending && (
        <button type="button" className="dock-button" onClick={cancelTap}>
          {tt.cancelShort}
        </button>
      )}
      {selected > 0 && !pending && (
        <button
          type="button"
          className="dock-button"
          aria-label={tt.deleteSelection}
          onClick={deleteSelection}
        >
          {tt.deleteShort}
        </button>
      )}
      {padAllowed && selected === 0 && !pending && (
        <button
          type="button"
          className="dock-button dock-pad"
          title={pt.buttonTitle}
          onClick={openPad}
        >
          <PadIcon size={20} />
          {pt.button}
        </button>
      )}
      <button type="button" className="dock-button dock-add" aria-label={tt.addBox} onClick={add}>
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
          <path d="M12 4v16M4 12h16" fill="none" stroke="currentColor" strokeWidth="2.4" />
        </svg>
      </button>
      <button
        type="button"
        className={`dock-button dock-play${playing ? " playing" : ""}`}
        aria-pressed={playing}
        aria-label={playing ? t.stop : t.play}
        data-lesson="play"
        onClick={togglePlay}
      >
        {/* Drawn, not letters: a font puts ▶ and ■ where it likes, never quite in the middle.
            The triangle's centre of mass (a third of its width from the flat side) is at 12. */}
        <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
          {playing ? <rect x="5" y="5" width="14" height="14" rx="1.5" /> : <path d={PLAY} />}
        </svg>
      </button>
    </nav>
  );
}
