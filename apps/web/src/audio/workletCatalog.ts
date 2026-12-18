/**
 * Which systems the engine in the audio worklet holds (ADR 0032, ADR 0034), and the
 * `addSystems` message that brings the ones an edit needs. Pure bookkeeping (no audio), so
 * the bridge (engineBridge.ts) stays thin and this part has a unit test.
 */

import type { CatalogDocument } from "@chaotic-sound/engine";
import type { ToWorklet } from "@chaotic-sound/engine/worklet/protocol";

export class WorkletCatalog {
  /** The systems the worklet's engine holds, or null before its first `load`. */
  private systems: Set<string> | null = null;

  /** The worklet got a `load` with this catalog (it replaces the engine's catalog). */
  loaded(catalog: CatalogDocument): void {
    this.systems = new Set(Object.keys(catalog.systems));
  }

  /** A new worklet: it holds nothing until its first `load`. */
  forget(): void {
    this.systems = null;
  }

  /**
   * The message to send before an edit of a patch that names `names`: an `addSystems` with
   * the systems of `available` that the worklet lacks, or null if it lacks none (or has not
   * loaded yet: its first `load` will bring every system). The worklet is then assumed to
   * hold them (if a part were refused, the edit after it is refused too and reported).
   */
  before(names: readonly string[], available: CatalogDocument): ToWorklet | null {
    const have = this.systems;
    if (have === null) return null;
    const systems: CatalogDocument["systems"] = {};
    for (const name of names) {
      const entry = available.systems[name];
      if (!have.has(name) && entry !== undefined) systems[name] = entry;
    }
    const added = Object.keys(systems);
    if (added.length === 0) return null;
    for (const name of added) have.add(name);
    return { type: "addSystems", part: { ...available, systems } };
  }
}
