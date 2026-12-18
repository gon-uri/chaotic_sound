/**
 * The lock lamp, the lock meter and the variable hints of the coupling faces (spec §4.2
 * step 6, ADR 0026, ADR 0031). Pure functions, tested in test/coupling.test.ts. Only the
 * lazy parts of the app use them (the open Drive row, the Stage), so they are not part of
 * the first load. Who leads whom is in coupling.ts.
 *
 * The numbers come from docs/studies/coupling.md:
 * - a locked pair (a copy) reads `sync_error` 0.003–0.005 at A3, up to 0.024 at C7 (Q2,
 *   "the residual error"); generalized synchronization with a different knob 0.005–0.07 (Q3);
 *   phase locks and captures 0.1–0.2 (Q4, Q5); a free pair 0.1–1 (Lorenz at A3: about 0.4).
 * - the threshold of each variable in pulls per loop κ (Q1, first table).
 */

import { couplingPullsPerLoop } from "@chaotic-sound/engine";

// -- The lock lamp -------------------------------------------------------------------------

/**
 * The lamp lights when the error has stayed at or below LOCK_ON for LOCK_HOLD_MS, and goes
 * out when it has stayed at or above LOCK_OFF for as long. 0.03 sits above the residual
 * error of a copy at the highest notes (0.024 at C7) and well below a phase lock (0.1); the
 * gap up to 0.05 and the hold keep the lamp from flickering near the threshold, where the
 * error comes in bursts (Lorenz at Coupling 0.3: median 0.025, one frame in ten above 0.1).
 */
export const LOCK_ON = 0.03;
export const LOCK_OFF = 0.05;
export const LOCK_HOLD_MS = 250;

export interface LockState {
  readonly locked: boolean;
  /** How long the error has been past the level that would switch the lamp (ms). */
  readonly heldMs: number;
}

export const UNLOCKED: LockState = { locked: false, heldMs: 0 };

/**
 * One step of the lamp: `error` is the latest `sync_error` (undefined without a drive cable
 * or while stopped), `dtMs` the time since the previous step.
 */
export function lockStep(s: LockState, error: number | undefined, dtMs: number): LockState {
  if (error === undefined || !Number.isFinite(error)) return UNLOCKED;
  const pushing = s.locked ? error >= LOCK_OFF : error <= LOCK_ON;
  if (!pushing) return { locked: s.locked, heldMs: 0 };
  const held = s.heldMs + Math.max(0, dtMs);
  if (held >= LOCK_HOLD_MS) return { locked: !s.locked, heldMs: 0 };
  return { locked: s.locked, heldMs: held };
}

/** The meter's scale: a decade per third, from 0.001 (left) to 1 (right). */
export const METER_LO = 1e-3;
export const METER_HI = 1;

/** Where an error sits on the logarithmic meter, in [0, 1] (0 = a perfect copy). */
export function meterPosition(error: number | undefined): number {
  if (error === undefined || !Number.isFinite(error)) return 1;
  const e = Math.min(METER_HI, Math.max(METER_LO, error));
  return Math.log10(e / METER_LO) / Math.log10(METER_HI / METER_LO);
}

/** "0.3 %": the error as a share of the variable's peak (the probe is |v★ − v|/π). */
export function formatError(error: number | undefined): string {
  if (error === undefined || !Number.isFinite(error)) return "–";
  const pct = 100 * error;
  return `${pct < 10 ? pct.toFixed(1) : Math.round(pct)} %`;
}

/** "5.0 pulls per loop" for the Coupling knob's readout (κ = 20·c², spec §4.2 step 6). */
export function pullsText(c: number): string {
  const k = couplingPullsPerLoop(c);
  return k < 10 ? k.toFixed(1) : String(Math.round(k));
}

/** The knob position whose pull is κ pulls per loop (the inverse of κ = 20·c²). */
export function knobForPulls(kappa: number): number {
  return Math.sqrt(kappa / couplingPullsPerLoop(1));
}

// -- What each variable does -----------------------------------------------------------------

/**
 * What coupling through one variable does for one system, from the study's first table:
 * - `locks`: locks from κ = `from` pulls per loop up to the strongest pull;
 * - `band`: some followers lock between `from` and `to`, none above (`mirror`: some lock
 *   onto the mirror image, which the lock meter reads as far apart);
 * - `late`: throws the follower out of its box below `from`, locks only from there;
 * - `never`: never locks.
 */
export type CoupleFact =
  | { kind: "locks"; from: number; mirror?: boolean }
  | { kind: "band"; from: number; to: number; mirror?: boolean }
  | { kind: "fades"; from: number; to: number; half: number }
  | { kind: "late"; from: number }
  | { kind: "escapes" }
  | { kind: "never" };
// (added for the four systems of ADR 0029)
// - `fades`: every follower locks between `from` and `to`; from `half` up, only half of them;
// - `escapes`: throws the follower out of its box at every pull, never locks.

/**
 * docs/studies/coupling.md, Q1 (κ at the default knob, A3). Systems missing here have not
 * been measured: the face then shows no hint.
 *
 * The four systems of ADR 0029 come from the study's section "Four more systems", whose
 * table also gives the lock test (how many of 6 followers lock): their `from` is where all 6
 * lock, which is what a listener hears, rather than where λ_c crosses 0.
 */
export const COUPLE_TABLE: Readonly<Record<string, Readonly<Record<string, CoupleFact>>>> = {
  lorenz: {
    x: { kind: "locks", from: 6.8 },
    y: { kind: "locks", from: 1.8 },
    z: { kind: "band", from: 1, to: 5, mirror: true },
  },
  rossler: {
    x: { kind: "locks", from: 1.0 },
    y: { kind: "locks", from: 1.0 },
    z: { kind: "never" },
  },
  chua: {
    x: { kind: "late", from: 20 },
    y: { kind: "locks", from: 2.1 },
    z: { kind: "band", from: 2, to: 7 },
  },
  rikitake: {
    x: { kind: "locks", from: 3.8 },
    y: { kind: "locks", from: 1.2 },
    z: { kind: "locks", from: 0.2, mirror: true },
  },
  duffing: {
    x: { kind: "locks", from: 1.8 },
    y: { kind: "locks", from: 1.9 },
  },
  // "escapes at every κ ≥ 0.5" | "8.5; 6/6 only from κ = 10" | "12.7; 6/6 from κ = 20"
  moorespiegel: {
    x: { kind: "escapes" },
    y: { kind: "locks", from: 10 },
    z: { kind: "locks", from: 20 },
  },
  // "0.6; 6/6 for κ 3–10, 3/6 at 1.5–2 and at 15–30" | "the same as x" | "1.0; 6/6 for κ 1.5–30"
  aizawa: {
    x: { kind: "fades", from: 3, to: 10, half: 15 },
    y: { kind: "fades", from: 3, to: 10, half: 15 },
    z: { kind: "locks", from: 1.5 },
  },
  // "3.3; 6/6 from κ = 5" | "2.1; 6/6 from κ = 3" | "28.8; mostly mirror locks": 28.8 is beyond
  // the strongest pull the knob gives (κ = 20), so on the knob z never locks.
  rucklidge: {
    x: { kind: "locks", from: 5 },
    y: { kind: "locks", from: 3 },
    z: { kind: "never" },
  },
  // "6/6 for κ 1–5, escapes from 7" | "0.9; 6/6 for κ 1–30" | "escapes below κ = 7, 6/6 at 10–15"
  sprottjerk: {
    x: { kind: "band", from: 1, to: 5 },
    y: { kind: "locks", from: 1 },
    z: { kind: "late", from: 7 },
  },
};

/**
 * What a system's hint says whatever the variable. Sprott's jerk sits 1.4 % above a boundary
 * crisis: driven by any leader but its own kind's `sync`, it is thrown out of its box again
 * and again (115–440 safety resets in 2 s at the default coupling, which click); its own kind
 * through `sync` causes none (the study, "Sprott's jerk breaks the rule").
 */
export const SYSTEM_NOTES: Readonly<Record<string, "ownKind">> = {
  sprottjerk: "ownKind",
};

/** The coupling knob of a new box (spec §4.1, `coupling` = 0.5: κ = 5). */
const DEFAULT_KNOB = 0.5;

/** The words of a hint (strings.ts fills them in). */
export interface HintWords {
  locksFrom: (percent: number) => string;
  band: (lo: number, hi: number) => string;
  late: (percent: number) => string;
  never: string;
  mirror: string;
  tryVar: (v: string) => string;
  /** After a `locks` above the default knob: "more than the default 50 %". */
  aboveDefault: (percent: number) => string;
  fades: (lo: number, hi: number, half: number) => string;
  escapes: string;
  locksAtTop: string;
  ownKind: string;
}

const pct = (kappa: number): number => Math.round(100 * Math.min(1, knobForPulls(kappa)));

/**
 * "Lorenz · z: may lock between 22 % and 50 %, never above, sometimes onto its mirror image
 * (the lamp stays dark); try y". The band is "may": in the study only some starting points
 * lock there (and the lesson's pair does not, test/lessons.experiments.test.ts).
 * `recommended` is the catalog's default coupled variable (suggested when this one is poor).
 */
export function coupleHint(
  system: string,
  displayName: string,
  variable: string,
  recommended: string,
  words: HintWords,
): string | null {
  const fact = COUPLE_TABLE[system]?.[variable];
  if (fact === undefined) return null;
  let text: string;
  let poor = false;
  switch (fact.kind) {
    case "locks": {
      const p = pct(fact.from);
      if (p >= 100) {
        text = words.locksAtTop;
        poor = true;
      } else {
        text = words.locksFrom(p);
        if (p > 100 * DEFAULT_KNOB) text += `, ${words.aboveDefault(100 * DEFAULT_KNOB)}`;
      }
      break;
    }
    case "fades":
      text = words.fades(pct(fact.from), pct(fact.to), pct(fact.half));
      poor = true;
      break;
    case "escapes":
      text = words.escapes;
      poor = true;
      break;
    case "band":
      text = words.band(pct(fact.from), pct(fact.to));
      poor = true;
      break;
    case "late":
      text = words.late(pct(fact.from));
      poor = true;
      break;
    case "never":
      text = words.never;
      poor = true;
      break;
  }
  if ("mirror" in fact && fact.mirror) {
    text += `, ${words.mirror}`;
    poor = true;
  }
  if (poor && variable !== recommended) text += `; ${words.tryVar(recommended)}`;
  if (SYSTEM_NOTES[system] === "ownKind") text += `. ${words.ownKind}`;
  return `${displayName} · ${variable}: ${text}`;
}
