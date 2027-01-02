/**
 * Which boxes stand on stage, and what their labels say. Pure functions on the patch
 * document, so they are tested.
 *
 * The rule is generic on purpose: a box is on stage when its live probe carries a trail
 * (today the dynamical boxes; any future box with a trail simply appears), or when it had
 * one earlier while the Stage was open. Before anything has played, a box whose `system`
 * parameter names a system of the catalog is shown too (as a dim still portrait), so the
 * Stage is not empty before the first Play. No list of box types appears here.
 */

import type { PatchDocument, RangeName } from "@chaotic-sound/engine";
import { midiToNote, safeMidi } from "../ui/notes.ts";

export interface Voice {
  readonly id: string;
  readonly type: string;
  /** The catalog system the box runs, if it names one (for the still portrait and labels). */
  readonly system: string | null;
  /** The note it plays, if it has a `note` parameter (labels only). */
  readonly note: string | null;
  /** The knob position of its `param` parameter in [0, 1], if any (for the still portrait)… */
  readonly u: number | null;
  /** …and the range that the knob walks through (ADR 0033). */
  readonly range: RangeName;
  /** A box whose gate watches a section: the variable's index (x 0, y 1, z 2)… */
  readonly section: number | null;
  /** …and the threshold it must rise through, in [0, 1]. */
  readonly threshold: number;
}

function stringParam(params: Readonly<Record<string, unknown>> | undefined, name: string) {
  const v = params?.[name];
  return typeof v === "string" ? v : null;
}

/**
 * The voices on stage, in the patch's order.
 * - `hasTrail(id)`: the box's probe has a trail now, or had one earlier.
 * - `isSystem(name)`: the catalog knows this system.
 * - `defaults(type, name)`: a parameter's default (when the patch leaves it out).
 */
export function stageVoices(
  doc: PatchDocument,
  hasTrail: (id: string) => boolean,
  isSystem: (name: string) => boolean,
  defaults: (type: string, name: string) => unknown,
): Voice[] {
  const out: Voice[] = [];
  for (const b of doc.blocks) {
    const params = b.params as Readonly<Record<string, unknown>> | undefined;
    const pick = (name: string): string | null => {
      const own = stringParam(params, name);
      if (own !== null) return own;
      const d = defaults(b.type, name);
      return typeof d === "string" ? d : null;
    };
    const system = pick("system");
    const known = system !== null && isSystem(system);
    if (!hasTrail(b.id) && !known) continue;
    const own = params?.param;
    const fallback = defaults(b.type, "param");
    const u = typeof own === "number" ? own : typeof fallback === "number" ? fallback : null;
    const section = ["x", "y", "z"].indexOf(pick("section") ?? "");
    const line = params?.threshold;
    out.push({
      id: b.id,
      type: b.type,
      system: known ? system : null,
      note: pick("note"),
      u,
      range: pick("range") === "route" ? "route" : "chaos",
      section: section >= 0 ? section : null,
      threshold: typeof line === "number" ? line : 0.5,
    });
  }
  return out;
}

/**
 * The note to show: the one that SOUNDS. `hz` is what the box plays now (its probe), or
 * undefined when it is stopped. The set note stays, as the visitor spelled it (Bb3), unless
 * what sounds is another note: a cable, a glide or the Param knob moved it.
 */
export function soundingNote(set: string | null, hz: number | undefined): string | null {
  if (set === null || hz === undefined || !(hz > 0)) return set;
  const midi = 69 + 12 * Math.log2(hz / 440);
  // 0.6 and not 0.5: a voice detuned by half a semitone does not flicker between two names.
  return Math.abs(midi - safeMidi(set, -100)) <= 0.6 ? set : midiToNote(midi);
}

/** "lorenz · A3 · osc1": the small label under an orbit, in its three parts. */
export function labelParts(
  v: Voice,
  systemName: (id: string) => string,
): { name: string; note: string | null; id: string } {
  return { name: v.system !== null ? systemName(v.system) : v.type, note: v.note, id: v.id };
}
