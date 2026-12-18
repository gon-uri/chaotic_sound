/**
 * The attractor poster: its size, its layout and its content, as pure functions (no canvas
 * here; posterDraw.ts paints them). Tested in test/poster.test.ts.
 *
 * The page is A4 at 300 dots per inch (2480 × 3508 pixels), upright or on its side: it prints
 * sharp on A4 and well on A3. One long orbit fills the plot; the system's name, its author and
 * year, its equations and its parameter values sit beside or below it, with a credit line.
 */

import {
  type Catalog,
  type CatalogDocument,
  getSystem,
  type RangeName,
} from "@chaotic-sound/engine";
import { systemName } from "../i18n/strings.ts";
import type { Rect } from "../presets/draw.ts";
import { type FlatOrbit, flatOrbit } from "../presets/orbit.ts";
import { EQUATIONS, formatValue } from "./equations.ts";
import { ss } from "./strings.ts";

export type Orientation = "portrait" | "landscape";

export const POSTER_SIZE: Readonly<Record<Orientation, { w: number; h: number }>> = {
  portrait: { w: 2480, h: 3508 },
  landscape: { w: 3508, h: 2480 },
};

/** Font sizes in pixels. */
export interface PosterType {
  title: number;
  subtitle: number;
  body: number;
  label: number;
  credit: number;
}

export interface PosterLayout {
  w: number;
  h: number;
  /** Where the orbit goes. */
  plot: Rect;
  /** Text columns: two side by side under the plot (portrait), one beside it (landscape). */
  columns: Rect[];
  /** The credit line's baseline, left and right ends. */
  credit: { x: number; y: number; width: number };
  type: PosterType;
}

/** The layout of a poster page. */
export function posterLayout(orientation: Orientation): PosterLayout {
  const { w, h } = POSTER_SIZE[orientation];
  const u = Math.min(w, h) / 2480; // 1 on A4 at 300 dpi
  const m = 160 * u; // the margin
  const type: PosterType = {
    title: 150 * u,
    subtitle: 50 * u,
    body: 56 * u,
    label: 30 * u,
    credit: 32 * u,
  };
  const credit = { x: m, y: h - m * 0.6, width: w - 2 * m };
  const textBottom = credit.y - type.credit * 2.5;
  if (orientation === "portrait") {
    const plot = { x: m, y: m, w: w - 2 * m, h: h * 0.62 };
    const top = plot.y + plot.h + 110 * u;
    const gap = 100 * u;
    const left = (w - 2 * m - gap) * 0.58;
    return {
      w,
      h,
      plot,
      columns: [
        { x: m, y: top, w: left, h: textBottom - top },
        { x: m + left + gap, y: top, w: w - 2 * m - gap - left, h: textBottom - top },
      ],
      credit,
      type,
    };
  }
  const plot = { x: m, y: m, w: w * 0.6, h: h - m - (h - textBottom) };
  const x = plot.x + plot.w + 140 * u;
  return {
    w,
    h,
    plot,
    columns: [{ x, y: m, w: w - m - x, h: textBottom - m }],
    credit,
    type,
  };
}

/** How long the orbit is: laps around the attractor, and points per lap. */
export const POSTER_LAPS = 500;
export const POSTER_POINTS_PER_LAP = 160;
/** Laps run (and not drawn) first, so the orbit starts on the attractor. */
export const POSTER_TRANSIENT_LAPS = 60;

/**
 * One long orbit of `system` at knob position `u`, flattened to the system's classic view.
 * 80 000 points; about 10 ms with the engine's kernel, so no worker is needed.
 */
export function posterOrbit(
  catalog: Catalog,
  system: string,
  u: number,
  range: RangeName = "chaos",
): FlatOrbit {
  return flatOrbit(catalog, system, u, {
    count: POSTER_LAPS * POSTER_POINTS_PER_LAP,
    samplesPerPeriod: POSTER_POINTS_PER_LAP,
    transientPeriods: POSTER_TRANSIENT_LAPS,
    range,
  });
}

/** One parameter as shown on the poster. */
export interface PosterParam {
  symbol: string;
  value: string;
  /** True for the parameter the box's knob turns. */
  knob: boolean;
}

/** The poster's words and numbers. */
export interface PosterContent {
  title: string;
  /** "Edward N. Lorenz · 1963" */
  byline: string;
  field: string;
  equations: readonly string[];
  params: PosterParam[];
  /** "One orbit · 500 laps · 80 000 points". */
  orbitNote: string;
  credit: string;
  creditRight: string;
}

/** Facts the poster needs about a system (from docs/systems/facts.json). */
export interface PosterFacts {
  who: string;
  year: number;
  field: string;
}

export const CREDIT = "chaotic_sound · gon-uri.github.io/chaotic_sound";

/** The words and numbers of the poster of `system` at parameter value `p`. */
export function posterContent(
  doc: CatalogDocument,
  system: string,
  p: number,
  facts: PosterFacts | null,
): PosterContent {
  const def = getSystem(system);
  const info = (doc.systems[system]?.info ?? {}) as { default_params?: number[] };
  const values = info.default_params ?? [...def.defaultParams];
  const text = EQUATIONS[system];
  const params = def.paramNames.map((name, i) => {
    const knob = name === def.modulatedParam;
    return {
      symbol: text?.symbols[name] ?? name,
      value: formatValue(knob ? p : (values[i] ?? Number.NaN)),
      knob,
    };
  });
  return {
    title: systemName(def),
    byline: facts ? `${facts.who} · ${facts.year}` : "",
    field: facts?.field ?? "",
    equations: text?.lines ?? [],
    params,
    orbitNote: ss.posterOrbitNote(POSTER_LAPS, POSTER_LAPS * POSTER_POINTS_PER_LAP),
    credit: CREDIT,
    creditRight: ss.posterCreditRight,
  };
}

/** The file name of a poster: "lorenz-attractor-portrait.png". */
export function posterFileName(system: string, orientation: Orientation): string {
  return `${system}-attractor-${orientation}.png`;
}
