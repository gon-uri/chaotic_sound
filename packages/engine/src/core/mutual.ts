/**
 * Where two voices that pull each other keep step (a drive loop, spec v0.9 §4.2 step 6,
 * ADR 0039): the Arnold tongue of each system, measured by `lab/scripts/studies/mutual.py`
 * part a (docs/studies/mutual-coupling.md; the same numbers as
 * docs/studies/mutual-tongues.json, which `test/rules-mutual.test.ts` compares with this
 * table). For the faces and the lesson "Huygens' clocks": precomputed data, because a lock
 * takes seconds of two voices to measure.
 *
 * Two voices of one system, A3 and A3 + Δ cents, both with coupling knob c. Per Δ of
 * `TONGUE_DETUNE_CENTS`:
 * - `lockFrom`: the lowest c of the grid (0.025 … 1) at which they lock (phase coherence
 *   ≥ 0.9 and loop rates within 2 cents); null: not up to c = 1;
 * - `stepFrom`: the lowest c from which every larger c keeps coherence ≥ 0.9 (steadier for
 *   Lorenz, Chua and Rucklidge, whose loop counts are noisy);
 * - `silentFrom`: the lowest c at which both voices stop (amplitude death); null: never;
 * - `resets`: the safety rule reset the voices somewhere on the grid (Sprott's jerk).
 */

/** The detunings of the table, in cents (above the lower voice). */
export const TONGUE_DETUNE_CENTS: readonly number[] = [0, 5, 10, 20, 35, 50, 100, 200, 400, 700];

export interface Tongue {
  readonly lockFrom: readonly (number | null)[];
  readonly stepFrom: readonly (number | null)[];
  readonly silentFrom: readonly (number | null)[];
  readonly resets: boolean;
}

/** Per "system:range" ("rossler:chaos", "rossler:route", …): its tongue at A3. */
export const MUTUAL_TONGUES: Readonly<Record<string, Tongue>> = {
  "lorenz:chaos": {
    lockFrom: [0.25, 0.3, 0.25, 0.25, 0.25, 0.25, 0.7, 0.3, null, null],
    stepFrom: [0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.3, 0.5, 1.0],
    silentFrom: [null, null, null, null, null, null, null, null, 0.2, 0.2],
    resets: false,
  },
  "rossler:chaos": {
    lockFrom: [0.075, 0.075, 0.075, 0.075, 0.075, 0.1, 0.15, 0.2, 0.3, 0.4],
    stepFrom: [0.075, 0.075, 0.075, 0.075, 0.075, 0.1, 0.15, 0.2, 0.3, 0.4],
    silentFrom: [null, null, null, null, null, null, null, null, 0.25, 0.25],
    resets: false,
  },
  "chua:chaos": {
    lockFrom: [0.15, 0.15, 0.15, 0.15, 0.25, 0.15, 0.25, 1.0, 0.7, 0.7],
    stepFrom: [0.15, 0.15, 0.15, 0.25, 0.25, 0.15, 0.25, 0.3, 0.4, 0.7],
    silentFrom: [null, null, null, null, null, null, null, null, 0.3, 0.25],
    resets: false,
  },
  "rikitake:chaos": {
    lockFrom: [0.1, 0.2, 0.1, 0.4, 0.5, 0.7, 1.0, null, null, null],
    stepFrom: [0.2, 0.15, 0.1, 0.4, 0.5, 0.7, 1.0, null, null, null],
    silentFrom: [null, 0.1, null, 0.1, 0.075, 0.1, 0.075, 0.1, 0.1, 0.075],
    resets: false,
  },
  "duffing:chaos": {
    lockFrom: [0.25, null, null, null, null, null, null, 1.0, null, null],
    stepFrom: [0.25, 0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 1.0, null],
    silentFrom: [null, null, null, null, null, null, null, null, null, null],
    resets: false,
  },
  "moorespiegel:chaos": {
    lockFrom: [0.2, 0.15, 0.15, 0.2, 0.15, 0.15, 0.25, 0.25, 0.4, 0.5],
    stepFrom: [0.2, 0.5, 0.7, 0.2, 0.15, 1.0, 0.25, 0.25, 0.4, 0.5],
    silentFrom: [null, null, null, null, null, null, null, null, null, null],
    resets: false,
  },
  "aizawa:chaos": {
    lockFrom: [0.05, null, null, null, null, null, null, null, null, null],
    stepFrom: [0.05, null, null, null, null, null, null, null, null, null],
    silentFrom: [null, null, null, null, null, null, null, null, null, null],
    resets: false,
  },
  "rucklidge:chaos": {
    lockFrom: [0.25, 0.25, 0.7, 0.5, null, 1.0, null, 0.3, 0.5, 0.5],
    stepFrom: [0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.3, 0.4, 0.5],
    silentFrom: [null, null, null, null, null, null, null, null, null, 0.4],
    resets: false,
  },
  "sprottjerk:chaos": {
    lockFrom: [0.05, 0.05, 0.075, 0.1, 0.15, 0.15, 0.15, 0.2, 0.5, 1.0],
    stepFrom: [0.05, 1.0, 0.075, 0.1, 1.0, null, null, null, null, 1.0],
    silentFrom: [null, null, null, null, null, null, null, null, null, 0.4],
    resets: true,
  },
  "rossler:route": {
    lockFrom: [0.025, 0.025, 0.05, 0.075, 0.075, 0.1, 0.15, 0.2, 0.3, 0.5],
    stepFrom: [0.025, 0.025, 0.05, 0.075, 0.075, 0.1, 0.15, 0.2, 0.3, 0.5],
    silentFrom: [null, null, null, null, null, null, null, null, 0.25, 0.25],
    resets: false,
  },
  "chua:route": {
    lockFrom: [0.025, 0.05, 0.05, 0.075, 0.1, 0.1, 0.15, 0.2, 0.4, 0.7],
    stepFrom: [0.025, 0.05, 0.05, 0.075, 0.1, 0.1, 0.15, 0.2, 0.4, 0.7],
    silentFrom: [null, null, null, null, null, null, null, null, 0.2, 0.2],
    resets: false,
  },
  "sprottjerk:route": {
    lockFrom: [0.05, 0.025, 0.05, 0.05, 0.075, 0.075, 0.1, 0.2, 0.4, 0.5],
    stepFrom: [0.05, 0.025, 0.4, 0.05, 0.15, 0.075, 0.25, 0.4, 0.4, 0.5],
    silentFrom: [null, null, null, null, null, null, null, null, null, 0.4],
    resets: true,
  },
};

/**
 * The tongue of `system` in `range` at a detuning of `cents` (either sign; the nearest
 * detuning of the table at or above |cents|, so the answer errs toward "needs more"):
 * `lockFrom` (null: does not lock up to c = 1) and `silentFrom` (null: never stops). Null
 * when the table has no such system and range (a route with no cycle data, a new system).
 */
export function mutualTongue(
  system: string,
  range: string,
  cents: number,
): { lockFrom: number | null; silentFrom: number | null; resets: boolean } | null {
  const t = MUTUAL_TONGUES[`${system}:${range}`];
  if (t === undefined) return null;
  const d = Math.abs(cents);
  let k = TONGUE_DETUNE_CENTS.findIndex((x) => x >= d);
  if (k < 0) k = TONGUE_DETUNE_CENTS.length - 1;
  return { lockFrom: t.lockFrom[k]!, silentFrom: t.silentFrom[k]!, resets: t.resets };
}
