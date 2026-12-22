/**
 * The editor's keyboard shortcuts (the table is in shortcuts.ts) and the clipboard.
 *
 * Copy, cut and paste listen to the browser's own `copy`, `cut` and `paste` events rather
 * than to ⌘C/⌘X/⌘V: those events carry the clipboard data directly (no permission prompt),
 * and they also fire from the browser's Edit menu. In a text field everything is left to the
 * field. While an overlay that takes the keyboard is open (store/overlays.ts) or a page such
 * as Learn more is up, the editor keys stay quiet (see `keyboardTaken` in App.tsx).
 */

import { useReactFlow } from "@xyflow/react";
import { useEffect } from "react";
import { togglePlay } from "../audio/engineBridge.ts";
import { toggleRecording } from "../audio/recorder.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { useBoxView } from "../touch/useFocusGesture.ts";
import {
  copySelection,
  cutSelection,
  duplicateSelection,
  nudgeSelection,
  pasteText,
  selectAll,
  toggleMuteSelection,
  toggleSoloSelection,
} from "./actions.ts";
import { useEditorStore } from "./editorStore.ts";
import { getPointer } from "./pointer.ts";
import { isKeyedControl, isTextField } from "./shortcuts.ts";

/** Is the keyboard focus somewhere the space bar types or presses something? */
function spaceIsTaken(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return (
    target.closest("input, textarea, select, button, [role='menuitem'], [role='radio']") !== null
  );
}

function isSelect(target: EventTarget | null): boolean {
  return target instanceof HTMLSelectElement;
}

/** The canvas element's rectangle on the screen. */
function canvasRect(): DOMRect {
  return (
    document.querySelector(".canvas")?.getBoundingClientRect() ??
    new DOMRect(0, 0, window.innerWidth, window.innerHeight)
  );
}

const NUDGE = 10;
const NUDGE_FAR = 50;

/**
 * Install the shortcuts. `keyboardTaken()` says when something else has the keyboard (App.tsx
 * passes a check of the open overlays and pages); then every editor key stays quiet.
 */
export function useEditorKeys(keyboardTaken: () => boolean): void {
  const { screenToFlowPosition } = useReactFlow();
  const { showAll } = useBoxView();

  useEffect(() => {
    /** The pointer over the canvas in flow units, or null if it is elsewhere. */
    const pointerInFlow = () => {
      const p = getPointer();
      return p === null ? null : screenToFlowPosition(p);
    };

    const onKey = (e: KeyboardEvent): void => {
      if (keyboardTaken() || e.defaultPrevented) return;
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      const text = isTextField(e.target);

      if (mod && !e.altKey) {
        if (text) return; // the field's own undo, select all…
        if (key === "z" || key === "y") {
          e.preventDefault();
          if (e.shiftKey || key === "y") usePatchStore.getState().redo();
          else usePatchStore.getState().undo();
        } else if (key === "a") {
          e.preventDefault();
          selectAll();
        } else if (key === "d") {
          e.preventDefault(); // the browser would bookmark the page
          duplicateSelection();
        }
        return;
      }
      if (e.altKey || mod) return;

      if (e.key === " ") {
        if (e.repeat || spaceIsTaken(e.target)) return;
        e.preventDefault();
        togglePlay();
        return;
      }
      if (e.key === "?") {
        if (text) return;
        e.preventDefault();
        const ed = useEditorStore.getState();
        ed.setHelpOpen(!ed.helpOpen);
        return;
      }
      // Plain letters: not in a text field or a <select> (letters pick an option there).
      // Arrows: not on a control that uses them (a knob, a radio group, a menu…).
      const isArrow = e.key.startsWith("Arrow");
      if (isArrow ? isKeyedControl(e.target) : isTextField(e.target) || isSelect(e.target)) return;
      if (e.repeat && !isArrow) return;
      const arrows: Record<string, [number, number]> = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      };
      const dir = arrows[e.key];
      if (dir) {
        const step = e.shiftKey ? NUDGE_FAR : NUDGE;
        if (nudgeSelection(dir[0] * step, dir[1] * step)) e.preventDefault();
        return;
      }
      if (e.key === "Escape") {
        useEditorStore.getState().setSelection([]);
        return;
      }
      const act: Record<string, () => void> = {
        a: () => {
          const r = canvasRect();
          const p = getPointer() ?? { x: r.left + r.width / 2, y: r.top + r.height / 3 };
          useEditorStore
            .getState()
            .openPalette({ screen: p, flow: screenToFlowPosition(p), from: null });
        },
        f: () => showAll(200),
        m: () => (e.shiftKey ? toggleSoloSelection() : toggleMuteSelection()),
        n: () => {
          const ed = useEditorStore.getState();
          ed.setMinimap(!ed.minimap);
        },
        r: toggleRecording,
      };
      // Plain S is the Stage's key (another part of the app): never bound here.
      const run = act[key];
      if (run && (key === "m" || !e.shiftKey)) {
        e.preventDefault();
        run();
      }
    };

    const clipboardAllowed = (e: ClipboardEvent): boolean => {
      if (keyboardTaken() || isTextField(document.activeElement)) return false;
      // Text selected on the page (help text, a toast): let the browser copy it.
      if (e.type !== "paste" && (globalThis.getSelection?.()?.toString() ?? "") !== "") {
        return false;
      }
      return true;
    };
    const onCopyOrCut = (e: ClipboardEvent): void => {
      if (!clipboardAllowed(e)) return;
      const text = e.type === "cut" ? cutSelection() : copySelection();
      if (text === null) return;
      e.clipboardData?.setData("text/plain", text);
      e.preventDefault();
    };
    const onPaste = (e: ClipboardEvent): void => {
      if (!clipboardAllowed(e)) return;
      const text = e.clipboardData?.getData("text/plain") ?? "";
      if (text === "") return;
      e.preventDefault();
      pasteText(text, pointerInFlow());
    };

    window.addEventListener("keydown", onKey);
    document.addEventListener("copy", onCopyOrCut);
    document.addEventListener("cut", onCopyOrCut);
    document.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("copy", onCopyOrCut);
      document.removeEventListener("cut", onCopyOrCut);
      document.removeEventListener("paste", onPaste);
    };
  }, [showAll, screenToFlowPosition, keyboardTaken]);
}
