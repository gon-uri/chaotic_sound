/**
 * Messages between the UI thread and the AudioWorklet processor (shared types).
 * The UI owns the patch document and sends edits; the worklet applies them between
 * render quanta and reports diagnostics about four times per second.
 *
 * Live probes (ADR 0017): the UI switches them on with `probe`; while the engine plays, the
 * worklet then posts a `probeFrame` about 30 times per second. A frame is one Float32Array
 * whose buffer is *transferred* (moved, not copied) to the UI. The UI decodes it with
 * `decodeProbeFrame` and sends it back with `probeBuffer`, so the worklet reuses the same few
 * buffers instead of allocating one per frame. The layout (which block and value sits where)
 * is sent as `probeLayout` only when it changes, always before the first frame that uses it.
 *
 * Soft transport (ADR 0046, player.ts): a `load` that arrives while something sounds waits
 * until the old patch has faded out (LOAD_FADE_S); the messages after it wait with it. After
 * `play` false the engine rings out for RING_OUT_S and then answers `silent`.
 */

import type { CatalogDocument } from "../../core/catalog.ts";
import type { ParamValue, PatchDocument, PatchEdit } from "../../core/patch.ts";
import type { Diagnostics, ProbeLayout } from "../../ports.ts";

export type ToWorklet =
  /** `id`, if the page gives one, comes back in the answer (`loaded`, or `error`). */
  | { type: "load"; patch: PatchDocument; catalog: CatalogDocument; id?: number }
  /**
   * More systems for the engine's catalog (ADR 0034): `part` is a catalog document holding
   * only them. Sent just before the edit that first names one of them; it changes no
   * sound. Answered only on error (`error`).
   */
  | { type: "addSystems"; part: CatalogDocument }
  | { type: "edit"; edit: PatchEdit }
  | { type: "setParam"; blockId: string; name: string; value: ParamValue | null }
  | { type: "reset" }
  | { type: "play"; playing: boolean }
  /** Mute or unmute a box (performance state, spec §6; forgotten on the next `load`). */
  | { type: "mute"; blockId: string; muted: boolean }
  /**
   * A key pressed or released on a Keyboard box (performance state, spec §6): applied
   * before the next 128-sample quantum. `note` is a MIDI number.
   */
  | { type: "noteOn" | "noteOff"; blockId: string; note: number }
  /** Switch probe frames on or off; `framesPerSecond` defaults to 30. */
  | { type: "probe"; enabled: boolean; framesPerSecond?: number }
  /** Give a decoded frame back for reuse (transfer its buffer). */
  | { type: "probeBuffer"; frame: Float32Array };

export type FromWorklet =
  /** A patch is in the engine. A load that another one replaced before its turn has no answer. */
  | { type: "loaded"; id?: number }
  /** `load`: the id of the load that the engine refused, if that was the fault. */
  | { type: "error"; message: string; load?: number }
  | { type: "diagnostics"; diagnostics: Diagnostics; frames: number }
  | { type: "probeLayout"; layout: ProbeLayout }
  /**
   * A probe frame following layout `version` (its buffer is transferred). `gain` is the
   * output's fade at that moment (1 while playing, falling to 0 after Stop): the frame holds
   * the engine's own levels, so a display that should fade with the sound multiplies by it.
   */
  | { type: "probeFrame"; version: number; frame: Float32Array; gain: number }
  /** After Stop: the sound has rung out (or there was none) and the engine rests. */
  | { type: "silent" };

/** A load while playing: the old patch fades out, and the new one in, over this (seconds). */
export const LOAD_FADE_S = 0.03;

/** After Stop the output rings out over this (seconds). */
export const RING_OUT_S = 0.6;

/** Name the processor is registered under (`new AudioWorkletNode(ctx, PROCESSOR_NAME)`). */
export const PROCESSOR_NAME = "chaotic-sound";

/** Probe frames per second unless the UI asks for another rate. */
export const DEFAULT_PROBE_FPS = 30;

/** One block's probe, decoded (the shape `apps/web/src/audio/probes.ts` publishes). */
export interface DecodedProbe {
  /** Scalar values by name; a value that is not available yet (NaN) is left out. */
  readonly values: Readonly<Record<string, number>>;
  /** Trail points, oldest first, `dim` numbers each (a copy), or null without a trail. */
  readonly trail: Float32Array | null;
  readonly dim: number;
}

/**
 * Decode a probe frame into one entry per block id. The trails are copied out, so the frame
 * can go back to the worklet right after this call.
 */
export function decodeProbeFrame(
  layout: ProbeLayout,
  frame: Float32Array | Float64Array,
): Map<string, DecodedProbe> {
  const out = new Map<string, DecodedProbe>();
  for (const slot of layout.blocks) {
    const values: Record<string, number> = {};
    slot.names.forEach((name, k) => {
      const v = frame[slot.offset + k]!;
      if (!Number.isNaN(v)) values[name] = v;
    });
    let trail: Float32Array | null = null;
    if (slot.trailDim > 0) {
      const count = Math.min(frame[slot.trailOffset]! | 0, slot.trailCapacity);
      const start = slot.trailOffset + 1;
      trail = Float32Array.from(frame.subarray(start, start + Math.max(count, 0) * slot.trailDim));
    }
    out.set(slot.id, { values, trail, dim: slot.trailDim });
  }
  return out;
}
