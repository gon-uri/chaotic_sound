/**
 * The break points of the layout (ADR 0028, docs/design/touch-and-accessibility.md).
 *
 * A *media query* is a question the browser answers about the screen: "is the window at
 * most 900 px wide?", "is the main pointer a finger (coarse) or a mouse (fine)?". CSS uses
 * them in `@media (...) { ... }` blocks; JavaScript asks the same question with
 * `window.matchMedia(query)`. The numbers live here, and test/touch.test.ts checks that the
 * CSS files use the same ones.
 *
 * - **compact**: a phone, or a tablet held by hand. The toolbar folds its tools into a
 *   menu, Play and Add move to a dock at the bottom (where a thumb reaches), and dialogs
 *   become full-screen sheets.
 * - **coarse**: the main pointer is a finger. Hit areas grow to at least 44 px.
 */

import { useSyncExternalStore } from "react";

/** Below this width every window is compact (a phone in portrait or landscape). */
export const COMPACT_MAX_WIDTH = 900;
/** A finger on a window up to this width is compact too (a tablet, a phone in landscape). */
export const COMPACT_TOUCH_MAX_WIDTH = 1024;
/** The smallest comfortable target for a finger, in CSS pixels (WCAG 2.5.5, Apple, Google). */
export const MIN_TOUCH_TARGET = 44;

export const COARSE_QUERY = "(pointer: coarse)";
export const COMPACT_QUERY = `(max-width: ${COMPACT_MAX_WIDTH}px), (pointer: coarse) and (max-width: ${COMPACT_TOUCH_MAX_WIDTH}px)`;

/** A phone lying on its side: a compact screen with no height to spare. */
export const SIDEWAYS_QUERY = "(max-height: 480px) and (max-width: 1024px)";

/** The same rule as COMPACT_QUERY, as a pure function (for tests and for code without a window). */
export function isCompact(width: number, coarse: boolean): boolean {
  return width <= COMPACT_MAX_WIDTH || (coarse && width <= COMPACT_TOUCH_MAX_WIDTH);
}

/** Does the media query match now? False where there is no window (tests in Node). */
export function matches(query: string): boolean {
  return globalThis.matchMedia?.(query).matches ?? false;
}

/**
 * A React hook that follows a media query: the component re-renders when the answer
 * changes (the phone is turned, the window resized). `useSyncExternalStore` is React's way
 * to read a value that lives outside React and tell it when the value changes.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = globalThis.matchMedia?.(query);
      list?.addEventListener("change", onChange);
      return () => list?.removeEventListener("change", onChange);
    },
    () => matches(query),
    () => false,
  );
}

export const useCompact = (): boolean => useMediaQuery(COMPACT_QUERY);
export const useCoarse = (): boolean => useMediaQuery(COARSE_QUERY);
