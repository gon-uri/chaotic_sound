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
// Return map: the successive values a Sample & hold takes.

export const held: { values: number[]; key: string } = { values: [], key: "" };
const MAX_VALUES = 600;

/** Start recording box `hold`'s output each time it changes. */
export function startHeld(hold: string): () => void {
  held.values = [];
  let last: number | undefined;
  const off = onProbeFrame(() => {
    if (!useAudioStore.getState().playing) return;
    const v = getProbe(hold)?.values.out;
    if (v === undefined) return;
    if (last === undefined || Math.abs(v - last) > 1e-6) {
      held.values.push(v);
      if (held.values.length > MAX_VALUES) held.values.shift();
    }
    last = v;
  });
  return off;
}

/** Forget the values (the patch changed what is sampled). */
export function resetHeld(key: string): void {
  if (key === held.key) return;
  held.key = key;
  held.values = [];
}
