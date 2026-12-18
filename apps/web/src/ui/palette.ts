/**
 * The theme colours that canvases need, read once from the CSS tokens (theme.css) and read
 * again after every theme change. A canvas cannot use `var(--audio)`, so it asks here.
 */

import { cssVar, glows, onThemeChange } from "../theme.ts";

export interface Palette {
  readonly audio: string;
  readonly control: string;
  readonly warn: string;
  readonly ink: string;
  readonly muted: string;
  readonly screenBg: string;
  readonly screenGrid: string;
  readonly line: string;
  /** The UI font stack (for small legends drawn on screens). */
  readonly fontUi: string;
  /** Traces are light on glass (additive glow) rather than ink on paper. */
  readonly glow: boolean;
  /** Increases on every theme change, so a canvas knows its cached drawing is stale. */
  readonly version: number;
}

let cached: Palette | null = null;
let version = 0;

onThemeChange(() => {
  cached = null;
  version++;
});

export function palette(): Palette {
  if (cached === null) {
    cached = {
      audio: cssVar("--audio"),
      control: cssVar("--control"),
      warn: cssVar("--warn"),
      ink: cssVar("--ink"),
      muted: cssVar("--muted"),
      screenBg: cssVar("--screen-bg"),
      screenGrid: cssVar("--screen-grid"),
      line: cssVar("--line"),
      fontUi: cssVar("--font-ui"),
      glow: glows(),
      version,
    };
  }
  return cached;
}

/** Colour of a signal type. */
export function signalColour(p: Palette, signal: "audio" | "control"): string {
  return signal === "audio" ? p.audio : p.control;
}
