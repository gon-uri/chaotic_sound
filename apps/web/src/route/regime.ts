/**
 * Where on the route to chaos a knob position lies (spec v0.9 §4.2 "Range", ADR 0033), and
 * what the ear gets there (ADR 0040). Pure functions of the catalog's landmarks: no React,
 * no canvas, so the lessons' tests and the faces share them.
 *
 * The landmarks (catalog `route.landmarks`): the first, second and third period doubling at
 * knob 0.25, 0.5 and 0.625, the onset of chaos at 0.75, and the period-3 window (about
 * 0.851–0.899 for the three systems that have a route).
 */

import type { CatalogEntry, RouteJson } from "@chaotic-sound/engine";

/** The stretches of the route, in knob order (the window lies inside the chaos). */
export type Regime = "one" | "two" | "four" | "cascade" | "chaos" | "window";

/** The landmarks as knob positions. */
export interface RouteMarks {
  readonly first: number;
  readonly second: number;
  readonly third: number;
  readonly chaos: number;
  /** The period-3 window [start, end], or null when the route has none. */
  readonly window: readonly [number, number] | null;
}

/** The knob positions of a route's landmarks (the full entry, or its route view's source). */
export function routeMarks(route: RouteJson): RouteMarks {
  const l = route.landmarks;
  return {
    first: l.first_doubling.u,
    second: l.second_doubling.u,
    third: l.third_doubling.u,
    chaos: l.chaos.u,
    window: l.period3 ? [l.period3.u[0], l.period3.u[1]] : null,
  };
}

/** The route's landmarks of a catalog entry, or null for a system without a route. */
export function marksOf(entry: CatalogEntry): RouteMarks | null {
  return entry.routeJson === null ? null : routeMarks(entry.routeJson);
}

/** The stretch of the route at knob position `u`. */
export function regimeAt(m: RouteMarks, u: number): Regime {
  if (u < m.first) return "one";
  if (u < m.second) return "two";
  if (u < m.third) return "four";
  if (u < m.chaos) return "cascade";
  if (m.window !== null && u >= m.window[0] && u <= m.window[1]) return "window";
  return "chaos";
}

/** The loops before the orbit repeats, by stretch ("many" in chaos; 8, 16, … in the cascade). */
export const LOOPS: Readonly<Record<Regime, number | null>> = {
  one: 1,
  two: 2,
  four: 4,
  cascade: 8,
  chaos: null,
  window: 3,
};

/**
 * How loud each line under the note is, by stretch: "on" is within 25 dB of the note (heard),
 * "faint" 25–50 dB under it (easier seen than heard), "off" more than 50 dB under it.
 * Measured on all three routes at A3 and A4, Tonality 0 (test/lessons.experiments.test.ts,
 * "the road to chaos"): f₀/2 is 16–23 dB under the note from the first doubling on; f₀/4 is
 * 32–48 dB under it from the second; in the period-3 window both vanish and f₀/3 (an octave
 * and a fifth below) comes 18–24 dB under the note. In chaos the lines spread into a smear
 * whose level depends on the system, so the ladder draws it as one (`smear`).
 */
export type Level = "on" | "faint" | "off";

export interface Ladder {
  /** f₀/2, f₀/3 and f₀/4 (f₀ itself is always on: the note holds). */
  readonly half: Level;
  readonly third: Level;
  readonly quarter: Level;
  /** Chaos: the lines under the note blur into a band. */
  readonly smear: boolean;
}

export const LADDER: Readonly<Record<Regime, Ladder>> = {
  one: { half: "off", third: "off", quarter: "off", smear: false },
  two: { half: "on", third: "off", quarter: "off", smear: false },
  four: { half: "on", third: "off", quarter: "faint", smear: false },
  cascade: { half: "on", third: "off", quarter: "faint", smear: false },
  chaos: { half: "faint", third: "faint", quarter: "faint", smear: true },
  window: { half: "off", third: "on", quarter: "off", smear: false },
};

/** The level classes in dB under the note (the ladder's and the tests' shared rule). */
export function levelOf(dbUnderNote: number): Level {
  if (dbUnderNote > -25) return "on";
  if (dbUnderNote > -50) return "faint";
  return "off";
}
