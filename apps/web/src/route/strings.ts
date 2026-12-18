/**
 * UI text of the route to chaos (ADR 0040): the diagram on a voice's face, in the lesson and
 * in the exhibit, and the ladder of the tones under the note. It loads with those pictures
 * (a lazy chunk), so it costs nothing on the first load. The switch's own words (Range,
 * Chaos, Route) are in ../strings.ts.
 */

import { localized } from "../i18n/index.ts";
import type { Regime } from "./regime.ts";

const en = {
  title: "Route to chaos",
  label: "Route to chaos: the knob along the bottom, the loop's peaks up the side",
  hint: "Drag or click to move Param along the route",
  drivenHint: "A cable moves Param: the cursor follows it",
  computing: "Drawing the route…",
  /** Short labels of the stretches under a small diagram, in knob order. */
  short: { one: "1", two: "2", four: "4", cascade: "8…", chaos: "∞", window: "3" } as Record<
    Regime,
    string
  >,
  /** Longer labels under a wide diagram. */
  long: {
    one: "1 loop",
    two: "2 loops",
    four: "4",
    cascade: "8…",
    chaos: "chaos",
    window: "3",
  } as Record<Regime, string>,
  /** The present stretch, in words (also the screen reader's value). */
  regime: {
    one: "One loop: a plain tone",
    two: "Two loops: an octave below joins",
    four: "Four loops: two octaves below, faint",
    cascade: "8, 16… loops: the doublings crowd in",
    chaos: "Chaos: it never repeats",
    window: "Order again: three loops",
  } as Record<Regime, string>,
  valueText: (u: string, words: string) => `Param ${u}: ${words}`,
  ladderTitle: "Under the note",
  ladderLabel: (lines: string) => `Tones under the note: ${lines}`,
  ladderLines: {
    half: "an octave below",
    third: "an octave and a fifth below",
    quarter: "two octaves below",
  },
  ladderLevel: { on: "heard", faint: "faint", off: "silent" },
  ladderSmear: "a smear of low tones",
  ladderHint:
    "The note (f₀) holds. Its lines below: f₀/2, f₀/3, f₀/4. Lit: within 25 dB of the note; dim: 25–50 dB under it (measured)",
  lyapunov: "chaos (λ > 0)",
  exhibitTitle: "The route to chaos",
  exhibitIntro:
    "Played on its route, the knob carries this system from one loop through period doubling into chaos, with the note held.",
  exhibitTry: "Play this voice on the route",
  exhibitShow: "Show the route",
  exhibitBack: "Back to its chaotic range",
  exhibitUnbound:
    "Drag along the diagram to see the stretches. Add the system to the patch to hear them.",
  exhibitStrip: "Below: where the orbit is chaotic (λ > 0)",
} as const;

/** The type of the English table: its translations (strings.*.ts beside it) must match it. */
export type RouteStrings = typeof en;
/** The table in the reader's language (i18n/index.ts). */
export const rt = localized(en, "route");
