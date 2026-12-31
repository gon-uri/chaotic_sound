/**
 * What a full-screen modal overlay needs (the preset gallery and the welcome share it):
 * - it tells the app it has the keyboard (`setOverlayOpen`), so Space does not start the sound;
 * - Esc closes it;
 * - Tab stays inside it (a "focus trap"): from the last control it wraps to the first;
 * - when it closes, the focus goes back to where it was before it opened.
 */

import { type KeyboardEvent, type RefObject, useEffect } from "react";
import { setOverlayOpen } from "../store/overlays.ts";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/** The visible focusable elements inside `root`, in Tab order. */
export function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => el.offsetParent !== null,
  );
}

/**
 * Wire a modal overlay. `name` registers it with the app; `onClose` runs on Esc. Set
 * `giveBack.current` to false before closing to leave the focus on the page. Returns the
 * `onKeyDown` handler to put on the overlay's root element (the focus trap).
 */
export function useModal(
  name: string,
  root: RefObject<HTMLElement | null>,
  onClose: () => void,
  giveBack?: RefObject<boolean>,
): (e: KeyboardEvent) => void {
  // Register while mounted; give the focus back on unmount. (An effect's returned function
  // runs when the component leaves the page.)
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    setOverlayOpen(name, true);
    return () => {
      setOverlayOpen(name, false);
      // The element may be gone (a menu that closed): then the focus stays on the page.
      if (giveBack?.current !== false && before?.isConnected) before.focus({ preventScroll: true });
    };
  }, [name, giveBack]);

  // Esc closes, wherever the focus is inside the page.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent): void => {
      if (e.key === "Escape" && !e.defaultPrevented) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (e) => {
    if (e.key !== "Tab" || !root.current) return;
    const items = focusables(root.current);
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
}
