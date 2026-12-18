/**
 * Themes (docs/design/visual-identity.md). A theme is a set of CSS variables in theme.css,
 * selected by the `data-theme` attribute of <html>. Canvas code cannot use CSS variables
 * directly, so it reads them with `cssVar` and re-reads them when `onThemeChange` fires.
 */

export const THEMES = ["phosphor", "neon", "paper"] as const;
/** The union type "phosphor" | "neon" | "paper" (TypeScript derives it from the list). */
export type ThemeName = (typeof THEMES)[number];

const STORAGE_KEY = "chaotic-sound:theme";
const listeners = new Set<() => void>();

function isTheme(v: unknown): v is ThemeName {
  return typeof v === "string" && (THEMES as readonly string[]).includes(v);
}

/** The theme saved in this browser, or the default. */
export function savedTheme(): ThemeName {
  try {
    const v = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (isTheme(v)) return v;
  } catch {
    // storage can be unavailable (private mode)
  }
  return "phosphor";
}

/** Switch the theme: sets <html data-theme>, saves it and tells the canvases. */
export function applyTheme(theme: ThemeName): void {
  globalThis.document?.documentElement.setAttribute("data-theme", theme);
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, theme);
  } catch {
    // saving is a convenience only
  }
  for (const fn of listeners) fn();
}

/** Call `fn` after every theme change. Returns an unsubscribe function. */
export function onThemeChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** The current value of a CSS variable such as "--audio" (for canvas and WebGL colours). */
export function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** True when the theme draws traces as light on glass (additive glow), false for ink. */
export function glows(): boolean {
  return cssVar("--glow") !== "0";
}
