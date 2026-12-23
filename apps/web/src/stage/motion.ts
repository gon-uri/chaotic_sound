/**
 * How the Stage moves with the sound (ADR 0047): the shapes in time of a hit, a spark and an
 * entry, as pure functions of milliseconds. Nothing here knows about Three.js; the tests are
 * in test/stageMotion.test.ts. "Reduced motion" is decided by the callers: they use only
 * `flare` (softened) and `linkGlow`.
 */

import { MIN_HIT_GAP_MS } from "../ui/signal.ts";

// -- A hit: the orbit swells like a struck skin, flares, and a ring runs out -------------------

/** How much larger the orbit is at the peak of a hit. */
const SWELL = 0.06;
const SWELL_PERIOD_MS = 300;
const SWELL_DECAY_MS = 80;

const damped = (t: number): number =>
  Math.exp(-t / SWELL_DECAY_MS) * Math.sin((2 * Math.PI * t) / SWELL_PERIOD_MS);
/** The damped sine peaks where its slope is 0: tan(ωt) = ωτ. */
const W = (2 * Math.PI) / SWELL_PERIOD_MS;
const PEAK = damped(Math.atan(W * SWELL_DECAY_MS) / W);

/** The orbit's size `ms` after a hit: 1, up to 1.06 at 49 ms, settled after about 300 ms. */
export function swell(ms: number): number {
  if (!(ms > 0) || ms > 1000) return 1; // also before the first hit (Infinity)
  return 1 + (SWELL * damped(ms)) / PEAK;
}

/** Extra light after a hit, from 1 to 0. */
export function flare(ms: number): number {
  return ms >= 0 && ms < 1500 ? Math.exp(-ms / 150) : 0;
}

/**
 * How brightly to show a light that is `target` now and was shown as `shown`. A fall is
 * followed (it is slow already, ui/signal.ts). A rise is a jump only inside a flash that
 * `FlashBudget` allowed (`atOnce`); any other rise takes about a third of a second, so it
 * swells and does not flash.
 */
export function riseTo(shown: number, target: number, dtS: number, atOnce: boolean): number {
  if (target <= shown || atOnce) return target;
  return target + (shown - target) * Math.exp(-dtS / 0.35);
}

/** For how long after its hit a light may still jump (the probes come every 33 ms). */
export const JUMP_MS = 100;

/** Flashes of the whole picture in any one second. */
const MOST_FLASHES = 3;
/** Voices struck this close together make one flash, not two. */
const SAME_FLASH_MS = 50;

/**
 * The flashes of the whole Stage. Each box may be struck three times a second, but the eye
 * gets the sum of all boxes, and it is the picture that must not flash more than three times
 * a second (photosensitive epilepsy). So every orbit asks here before its light jumps; who is
 * refused still swells and throws its ring.
 */
export class FlashBudget {
  /** When the last flashes began (ms), oldest first. */
  private begun: number[] = [];

  allow(at: number): boolean {
    const last = this.begun.at(-1);
    if (last !== undefined && at - last < SAME_FLASH_MS) return true;
    // A flash may be joined SAME_FLASH_MS late: count it that much longer.
    this.begun = this.begun.filter((t) => at - t < 1000 + SAME_FLASH_MS);
    if (this.begun.length >= MOST_FLASHES) return false;
    this.begun.push(at);
    return true;
  }
}

/** How long the picture takes to go from live to stopped, once the sound has ended. */
const SETTLE_MS = 300;

/** 1 while the box is live, then down to 0: one step of `dtS` seconds from `was`. */
export function settle(was: number, live: boolean, dtS: number): number {
  return live ? 1 : Math.max(0, was - (1000 * dtS) / SETTLE_MS);
}

/** How long a hit's ring runs outwards. */
export const RIPPLE_MS = 650;

/** The ring `ms` after a hit: its radius (in orbit half-widths) and its light, or null. */
export function ripple(ms: number): { radius: number; light: number } | null {
  if (!(ms >= 0) || ms >= RIPPLE_MS) return null;
  const f = ms / RIPPLE_MS;
  const out = 1 - (1 - f) ** 2; // fast at first, then slower, as a ripple loses its push
  return { radius: 0.55 + 0.85 * out, light: (1 - f) ** 1.5 };
}

// -- A gate: a spark flies to the voice it plays ----------------------------------------------

/** How long a spark flies. */
export const SPARK_MS = 300;
/** How long a link stays lit after the last of a run of fast gates. */
const BUSY_MS = 700;

export interface LinkState {
  /** Was the gate up in the last frame? */
  readonly up: boolean;
  /** When the gate last rose, and when the last spark left (ms). */
  readonly roseAt: number;
  readonly sparkAt: number;
  /** Until when the link counts as busy: gates come faster than sparks may. */
  readonly busyUntil: number;
}

export const QUIET_LINK: LinkState = {
  up: false,
  roseAt: Number.NEGATIVE_INFINITY,
  sparkAt: Number.NEGATIVE_INFINITY,
  busyUntil: Number.NEGATIVE_INFINITY,
};

/**
 * One frame of a link: `gate` is the probe's gate value now. A rise throws a spark, but at
 * most three a second (faster flashes can harm people with photosensitive epilepsy): gates
 * that come faster make the link glow steadily instead.
 */
export function stepLink(s: LinkState, gate: number, now: number): LinkState {
  const up = gate >= 0.5;
  if (!up || s.up) return up === s.up ? s : { ...s, up };
  const fast = now - s.roseAt < MIN_HIT_GAP_MS;
  const busyUntil = fast ? now + BUSY_MS : s.busyUntil;
  const spark = now >= busyUntil && now - s.sparkAt >= MIN_HIT_GAP_MS;
  return { up, roseAt: now, sparkAt: spark ? now : s.sparkAt, busyUntil };
}

/** Where the spark is along its arc, in [0, 1], or null when none flies. */
export function sparkPlace(s: LinkState, now: number): number | null {
  const f = (now - s.sparkAt) / SPARK_MS;
  if (!(f >= 0) || f >= 1) return null;
  return f * (2 - f); // leaves fast, lands softly
}

// -- The entry: each orbit comes from its box -------------------------------------------------

export const ENTRY_MS = 600;

/** How far the entry is after `ms`, in [0, 1]: quick to leave, slow to arrive. */
export function entryPlace(ms: number): number {
  const f = Math.min(1, Math.max(0, ms / ENTRY_MS));
  return 1 - (1 - f) ** 3;
}
