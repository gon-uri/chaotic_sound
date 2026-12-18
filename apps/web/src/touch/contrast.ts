/**
 * Colour contrast as WCAG 2 measures it, and a reader for the theme tokens in theme.css.
 * Used by test/contrast.test.ts, which checks every text/background pair the app uses in
 * each theme (ADR 0028).
 *
 * The contrast ratio of two colours is (L1 + 0.05) / (L2 + 0.05), where L is the relative
 * luminance (the lighter colour on top). It runs from 1 (the same colour) to 21 (black on
 * white). WCAG AA asks 4.5 for text, 3 for large text (24 px, or 18.66 px bold) and for the
 * outlines of controls and other graphics that must be seen.
 */

export type Rgb = readonly [number, number, number];

/** "#ffb238" or "#fb3" → [255, 178, 56]. */
export function parseHex(hex: string): Rgb {
  let h = hex.trim().replace(/^#/, "");
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  if (!/^[0-9a-f]{6}$/i.test(h)) throw new Error(`not a hex colour: ${hex}`);
  return [0, 2, 4].map((i) => Number.parseInt(h.slice(i, i + 2), 16)) as unknown as Rgb;
}

/** WCAG relative luminance of an sRGB colour (0 = black, 1 = white). */
export function luminance([r, g, b]: Rgb): number {
  const lin = (c: number): number => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** A mix of two colours in sRGB, `t` of `a` (an approximation of CSS color-mix). */
export function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [0, 1, 2].map((i) => Math.round(a[i]! * t + b[i]! * (1 - t))) as unknown as Rgb;
}

/**
 * The hex colour tokens of each theme block in theme.css, by theme name. A block is
 * recognised by its selector `[data-theme-preview="name"]`.
 */
export function themeTokens(css: string): Map<string, Map<string, string>> {
  const out = new Map<string, Map<string, string>>();
  const block = /\[data-theme-preview="(\w+)"\]\s*\{([^}]*)\}/g;
  for (const m of css.matchAll(block)) {
    const tokens = new Map<string, string>();
    for (const d of m[2]!.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,6})\s*;/g)) {
      tokens.set(d[1]!, d[2]!);
    }
    out.set(m[1]!, tokens);
  }
  return out;
}

/** The kinds of thing whose contrast is checked, and the ratio each needs (WCAG AA). */
export const NEEDS = { text: 4.5, large: 3, graphic: 3 } as const;
export type Need = keyof typeof NEEDS;

/** A foreground token on a background token, used somewhere in the app. */
export interface Pair {
  fg: string;
  bg: string;
  need: Need;
  /** Where it is used (for the report). */
  where: string;
}

/**
 * The pairs the app actually uses. Text sizes: most labels are small (11–13 px), so they
 * need 4.5; only the display headings count as large.
 */
export const PAIRS: readonly Pair[] = [
  { fg: "ink", bg: "bg", need: "text", where: "page text, welcome, Stage" },
  { fg: "ink", bg: "panel", need: "text", where: "boxes, toolbar, dialogs" },
  { fg: "ink", bg: "panel-raised", need: "text", where: "menus, popovers, buttons" },
  { fg: "ink", bg: "screen-bg", need: "text", where: "readouts on the screens" },
  { fg: "muted", bg: "bg", need: "text", where: "hints, status on the page" },
  { fg: "muted", bg: "panel", need: "text", where: "silkscreen labels, status bar" },
  { fg: "muted", bg: "panel-raised", need: "text", where: "menu blurbs, popover notes" },
  { fg: "muted", bg: "screen-bg", need: "text", where: "axis labels on the screens" },
  { fg: "audio", bg: "panel", need: "text", where: "audio-coloured text (meta lines)" },
  { fg: "audio", bg: "screen-bg", need: "text", where: "audio readouts on screens" },
  { fg: "control", bg: "panel", need: "text", where: "control-coloured text (Try this)" },
  { fg: "control", bg: "screen-bg", need: "text", where: "control readouts on screens" },
  { fg: "accent-ink", bg: "accent", need: "text", where: "primary buttons, Play when on" },
  { fg: "warn", bg: "panel", need: "text", where: "errors, Disconnect" },
  { fg: "warn", bg: "panel-raised", need: "text", where: "error toasts" },
  { fg: "audio", bg: "panel", need: "graphic", where: "audio ports and cables" },
  { fg: "control", bg: "panel", need: "graphic", where: "control ports, focus ring" },
  { fg: "control", bg: "bg", need: "graphic", where: "focus ring on the page" },
  { fg: "line-strong", bg: "panel", need: "graphic", where: "knob track, control outlines" },
  { fg: "line-strong", bg: "panel-raised", need: "graphic", where: "menu and input outlines" },
];

/** Every pair below its need in `tokens`, with its ratio. */
export function failures(
  tokens: ReadonlyMap<string, string>,
  pairs: readonly Pair[] = PAIRS,
): { pair: Pair; ratio: number }[] {
  const out: { pair: Pair; ratio: number }[] = [];
  for (const pair of pairs) {
    const fg = tokens.get(pair.fg);
    const bg = tokens.get(pair.bg);
    if (fg === undefined || bg === undefined) throw new Error(`missing ${pair.fg} or ${pair.bg}`);
    const ratio = contrast(parseHex(fg), parseHex(bg));
    if (ratio < NEEDS[pair.need]) out.push({ pair, ratio });
  }
  return out;
}
