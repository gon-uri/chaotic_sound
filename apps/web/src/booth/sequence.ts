/**
 * The order in which the booth plays a patch (ADR 0036), apart from the audio itself, so a
 * unit test can check it (test/booth.test.ts): the functions that touch the store and the
 * audio are passed in (`PlayDeps`), as one passes a fake object to a function in Python.
 *
 * The rule: the booth never sounds another patch than the one asked for.
 *  1. Stop what plays now (silence while we get ready).
 *  2. Wait until the patch's systems are downloaded (ADR 0032). If that fails: stay silent,
 *     and say which system could not be downloaded.
 *  3. Only then load the patch into the store (with its systems here, the store takes it at
 *     once, instead of queueing it and keeping the old patch meanwhile), and check that it
 *     did take it.
 *  4. Then play.
 * If another patch is asked for meanwhile (the owner pressed N twice), the older request
 * gives way at the next step and never plays.
 */

import type { PatchDocument } from "@chaotic-sound/engine";

export interface PlayDeps {
  /** The systems the patch names (catalog.ts `systemsOf`). */
  systemsOf: (doc: PatchDocument) => string[];
  /** Download them (catalog.ts `loadSystems`); rejects if one fails. */
  loadSystems: (names: string[]) => Promise<void>;
  isLoaded: (name: string) => boolean;
  /** A system's display name ("Aizawa"). */
  label: (name: string) => string;
  /** Load the patch into the store (usePatchStore's `load`). */
  load: (doc: PatchDocument) => void;
  /** How many patches the store has taken so far (its `loads`), and its error. */
  loads: () => number;
  storeError: () => string | null;
  /** Start the sound (engineBridge `play`), and stop it. */
  play: () => Promise<void>;
  stop: () => void;
  /** After `play`: is it playing, and did the audio report an error? */
  playing: () => boolean;
  audioError: () => string | null;
}

/** What `playPatch` ended with (the booth shows it). */
export type PlayOutcome =
  | { kind: "playing" }
  | { kind: "failed"; message: string }
  /** A newer request (or Stop) came while this one was getting ready: it gave way. */
  | { kind: "superseded" };

/** The message when a system cannot be downloaded. */
export function downloadFailedMessage(labels: readonly string[]): string {
  const names = labels.length > 0 ? labels.join(", ") : "a system";
  return `Could not download ${names}: is the development server still running? Start it with npm run web and reload.`;
}

/**
 * A player: `play(patch)` follows the rule above; `cancel()` makes any request in flight
 * give way (the Stop button).
 */
export function makeSequencer(deps: PlayDeps) {
  /** Counts requests: a request whose number is no longer the last one gives way. */
  let generation = 0;
  /** The last `deps.play()` started, so a newer request waits until it has settled. */
  let inFlight: Promise<void> = Promise.resolve();

  async function play(patch: PatchDocument): Promise<PlayOutcome> {
    const mine = ++generation;
    const stale = () => mine !== generation;
    deps.stop();
    // An older request may be inside `deps.play()` (creating the audio context): let it
    // finish, then silence whatever it started.
    await inFlight.catch(() => undefined);
    if (stale()) return { kind: "superseded" };
    deps.stop();

    const systems = deps.systemsOf(patch);
    try {
      await deps.loadSystems(systems);
    } catch {
      if (stale()) return { kind: "superseded" };
      deps.stop();
      const failed = systems.filter((n) => !deps.isLoaded(n)).map(deps.label);
      return { kind: "failed", message: downloadFailedMessage(failed) };
    }
    if (stale()) return { kind: "superseded" };

    const before = deps.loads();
    // structuredClone: a deep copy (like Python's copy.deepcopy), so the bundled patch is
    // never edited by the store.
    deps.load(structuredClone(patch));
    if (deps.loads() !== before + 1) {
      // The store refused the patch (or queued it): it still holds the old one. Never play.
      deps.stop();
      return {
        kind: "failed",
        message: `The editor's store did not take this patch: ${deps.storeError() ?? "no reason given"}`,
      };
    }

    const started = deps.play();
    inFlight = started;
    await started;
    if (stale()) {
      deps.stop(); // a newer request (or Stop) came meanwhile: this one must not sound
      return { kind: "superseded" };
    }
    if (!deps.playing()) {
      return { kind: "failed", message: deps.audioError() ?? "The audio did not start." };
    }
    return { kind: "playing" };
  }

  function cancel(): void {
    generation++;
    deps.stop();
  }

  return { play, cancel };
}
