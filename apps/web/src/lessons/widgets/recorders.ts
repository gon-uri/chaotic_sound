/**
 * Recorders: they listen to the live probes for the whole lesson (not only while a picture
 * is on screen), so the twin distance starts at the first Play even if the picture appears
 * one step later. Plain module state, read by the pictures inside requestAnimationFrame.
 */

import { useAudioStore } from "../../audio/engineBridge.ts";
import { getProbe, onProbeFrame } from "../../audio/probes.ts";

const CHAOS_VALUES = ["x", "y", "z"] as const;

// ---------------------------------------------------------------------------------------
// Twin distance: the distance between two Chaos boxes' outputs, against seconds of sound.

export interface Run {
  /** Seconds since the sound started. */
  t: number[];
  /** Distance between the two boxes' x, y, z outputs (each in [0, 1]). */
  d: number[];
}

export const twins: { current: Run | null; previous: Run | null } = {
  current: null,
  previous: null,
};

let twinStop: (() => void) | null = null;

/** Start recording the distance between boxes `a` and `b` (idempotent per pair). */
export function startTwins(a: string, b: string): () => void {
  twinStop?.();
  twins.current = null;
  twins.previous = null;
  let t0 = 0;
  const offFrame = onProbeFrame(() => {
    if (!useAudioStore.getState().playing) return;
    const pa = getProbe(a)?.values;
    const pb = getProbe(b)?.values;
    if (pa === undefined || pb === undefined) return;
    let s = 0;
    for (const name of CHAOS_VALUES) {
      const va = pa[name];
      const vb = pb[name];
      if (va === undefined || vb === undefined) return;
      s += (va - vb) ** 2;
    }
    const now = performance.now();
    if (twins.current === null) {
      twins.current = { t: [], d: [] };
      t0 = now;
    }
    twins.current.t.push((now - t0) / 1000);
    twins.current.d.push(Math.sqrt(s));
  });
  // A new start of the sound begins a new run; the last one stays, faint, for comparison.
  const offAudio = useAudioStore.subscribe((s, prev) => {
    if (s.playing && !prev.playing && twins.current !== null && twins.current.t.length > 5) {
      twins.previous = twins.current;
      twins.current = null;
    } else if (s.playing && !prev.playing) {
      twins.current = null;
    }
  });
  twinStop = () => {
    offFrame();
    offAudio();
  };
  return () => {
    twinStop?.();
    twinStop = null;
  };
}

// ---------------------------------------------------------------------------------------
// Return maps: the successive values each Sample & hold takes.

/** The values each Sample & hold took, by box id, and the setup they belong to. */
export const held: { values: Map<string, number[]>; keys: Map<string, string> } = {
  values: new Map(),
  keys: new Map(),
};
const MAX_VALUES = 600;

/** The values recorded for one Sample & hold (empty before the first). */
export function heldValues(hold: string): readonly number[] {
  return held.values.get(hold) ?? [];
}

/** Start recording each box in `holds`, each time its output changes. */
export function startHeld(holds: readonly string[]): () => void {
  for (const h of holds) held.values.set(h, []);
  const last = new Map<string, number>();
  const off = onProbeFrame(() => {
    if (!useAudioStore.getState().playing) return;
    for (const h of holds) {
      const v = getProbe(h)?.values.out;
      if (v === undefined) continue;
      const before = last.get(h);
      if (before === undefined || Math.abs(v - before) > 1e-6) {
        const list = held.values.get(h) ?? [];
        list.push(v);
        if (list.length > MAX_VALUES) list.shift();
        held.values.set(h, list);
      }
      last.set(h, v);
    }
  });
  return off;
}

/** Forget a box's values (the patch changed what it samples). */
export function resetHeld(hold: string, key: string): void {
  if (key === held.keys.get(hold)) return;
  held.keys.set(hold, key);
  held.values.set(hold, []);
}

// ---------------------------------------------------------------------------------------
// Lock error: a voice's `sync_error`, against seconds of sound (ADR 0031).

export const syncRun: { t: number[]; e: number[] } = { t: [], e: [] };
const MAX_SYNC = 3000;

/** Start recording the lock error of voice `box` (absent without a drive cable: a gap). */
export function startSync(box: string): () => void {
  syncRun.t = [];
  syncRun.e = [];
  let t0: number | null = null;
  const off = onProbeFrame(() => {
    if (!useAudioStore.getState().playing) return;
    const now = performance.now();
    if (t0 === null) t0 = now;
    const e = getProbe(box)?.values.sync_error;
    syncRun.t.push((now - t0) / 1000);
    syncRun.e.push(e !== undefined && Number.isFinite(e) ? e : Number.NaN);
    if (syncRun.t.length > MAX_SYNC) {
      syncRun.t.shift();
      syncRun.e.shift();
    }
  });
  return off;
}
