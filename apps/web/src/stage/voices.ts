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

import type { PatchDocument } from "@chaotic-sound/engine";

export interface Voice {
  readonly id: string;
  readonly type: string;
  /** The catalog system the box runs, if it names one (for the still portrait and labels). */
  readonly system: string | null;
  /** The note it plays, if it has a `note` parameter (labels only). */
  readonly note: string | null;
  /** The knob position of its `param` parameter in [0, 1], if any (for the still portrait). */
  readonly u: number | null;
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
    out.push({ id: b.id, type: b.type, system: known ? system : null, note: pick("note"), u });
  }
  return out;
}

/** "lorenz · A3 · osc1": the small label under an orbit. */
export function voiceLabel(v: Voice, systemName: (id: string) => string): string {
  const parts = [v.system !== null ? systemName(v.system) : v.type];
  if (v.note !== null) parts.push(v.note);
  parts.push(v.id);
  return parts.join(" · ");
}
