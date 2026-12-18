/**
 * The computer keyboard as a piano, for the armed Keyboard box (keymap.ts has the layout).
 *
 * The listener is installed once, in the *capture* phase on the window: it runs before every
 * other key listener of the app (the editor's shortcuts, the Stage's keys), so while a box is
 * armed the letters play notes and nothing else sees them. `stopImmediatePropagation` stops
 * the event right there. Space (play/stop), Tab, the arrows, Delete, `?` and every shortcut
 * with ⌘, Ctrl or Alt are not letters, so they keep working. Esc disarms (in the editor; on
 * the Stage Esc closes the Stage).
 *
 * Typing never plays: in a text field, a menu, a list or a dialog the keys are left alone.
 * Key repeat (a key held down sends keydown again and again) is ignored.
 */

import { useStageStore } from "../stage/stageStore.ts";
import { anyOverlayOpen } from "../store/overlays.ts";
import { useUiStore } from "../store/uiStore.ts";
import { isPlayingKey, noteForKey, OCTAVE_DOWN, OCTAVE_UP, shiftOctave } from "./keymap.ts";
import { arm, pressNote, releaseAll, releaseNote, setOctave, usePlayStore } from "./performer.ts";

/** Is the focus somewhere letters mean something else (typing, a menu, a list, a dialog)? */
export function keysTakenBy(target: EventTarget | null): boolean {
  if (typeof HTMLElement === "undefined" || !(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    const type = (target as HTMLInputElement).type;
    if (!["button", "checkbox", "radio", "range", "submit", "reset"].includes(type)) return true;
  }
  return target.closest("[role='menu'], [role='listbox'], [role='dialog']") !== null;
}

/** Another page of the app has the screen (the welcome, a dialog, Learn more, the Atlas…). */
function appBusy(): boolean {
  const ui = useUiStore.getState();
  return (
    anyOverlayOpen() ||
    ui.aboutOpen ||
    ui.atlasOpen ||
    ui.learnMoreBlock !== null ||
    ui.learnMoreSystem !== null
  );
}

const sourceOf = (code: string): string => `key:${code}`;

function onKeyDown(e: KeyboardEvent): void {
  const { armed, octave } = usePlayStore.getState();
  if (armed === null || e.metaKey || e.ctrlKey || e.altKey) return;
  if (keysTakenBy(e.target) || appBusy()) return;
  if (e.key === "Escape") {
    if (!useStageStore.getState().open) arm(null); // the editor's Esc (deselect) still runs
    return;
  }
  if (!isPlayingKey(e.code)) return;
  // The key is ours: no shortcut, no browser action (such as "find as you type").
  e.preventDefault();
  e.stopImmediatePropagation();
  if (e.repeat) return;
  if (e.code === OCTAVE_DOWN || e.code === OCTAVE_UP) {
    setOctave(shiftOctave(e.code, octave));
    return;
  }
  const note = noteForKey(e.code, octave);
  if (note !== null) pressNote(sourceOf(e.code), armed, note);
}

function onKeyUp(e: KeyboardEvent): void {
  // Always release a key that holds a note, even if the box was disarmed meanwhile.
  if (releaseNote(sourceOf(e.code))) {
    e.preventDefault();
    e.stopImmediatePropagation();
  }
}

/** A key released while the window had no focus never sends its keyup: let go of everything. */
function onBlur(): void {
  releaseAll();
}

function onVisibility(): void {
  if (document.hidden) releaseAll();
}

/** Install the listeners; returns a function that removes them. */
export function installKeyPlayer(): () => void {
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("keyup", onKeyUp, true);
  window.addEventListener("blur", onBlur);
  document.addEventListener("visibilitychange", onVisibility);
  return () => {
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("keyup", onKeyUp, true);
    window.removeEventListener("blur", onBlur);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}
