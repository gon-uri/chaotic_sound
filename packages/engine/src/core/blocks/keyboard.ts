/**
 * Keyboard box: plays notes from key presses (spec §4.10, ADR 0021). Mirrors
 * `lab/src/chaotic_sound/blocks/keyboard.py`.
 *
 * Keys are performance events (spec §6), not settings: the engine forwards
 * `EnginePort.noteOn` / `noteOff` to `noteOn()` / `noteOff()` here, between two chunks.
 * One note sounds at a time and the last key pressed wins. Every setting is live.
 */

import { onePole } from "../dsp/filters.ts";
import { glideSeconds, isKeyNumber, KEYBOARD_MAX_KEYS, keyboardPitch } from "../dsp/playing.ts";
import { BLOCK_SPECS, defaultParam, type ParamValue, PatchError, withDefaults } from "../patch.ts";
import type { ProbeBuffer, ProbeInfo } from "../probe.ts";
import type { BlockContext, BlockRuntime, PortSignal } from "./block.ts";
import { noteSetting } from "./dynamical.ts";

const def = (name: string): ParamValue => defaultParam("keyboard", name)!;

// Indices into `scalars` (numbers live in a typed array so updating them never boxes).
const TARGET = 0; // m_t, the MIDI note the pitch moves to
const Y = 1; // the glide state (the pitch control of the last sample)
const DIP = 2; // 1: the next sample's gate is 0 (a retrigger)
const FRESH = 3; // 1: no key pressed since the reset (the next key jumps)
const ALPHA = 4; // the glide coefficient α_g (0: no glide)

export class Keyboard implements BlockRuntime {
  readonly type = "keyboard" as const;
  readonly spec = BLOCK_SPECS.keyboard;
  readonly outputs: readonly PortSignal[];
  readonly id: string;
  private noteMidi: number;
  private midiMin: number;
  private midiMax: number;
  private glide: number;
  private retrigger: boolean;
  private sampleRate = 48_000;
  /** Held keys in the order pressed (the last is on top), `count[0]` of them. */
  private readonly held = new Int32Array(KEYBOARD_MAX_KEYS + 1);
  private readonly count = new Int32Array(1);
  private readonly scalars = new Float64Array(5);
  /** A view of scalars[Y] (made once: a subarray is an object), for onePole's state. */
  private readonly yState = this.scalars.subarray(Y, Y + 1);
  private readonly target: Float64Array;
  private readonly pitch: Float64Array;
  private readonly gate: Float64Array;
  /** Samples written by the latest process() call (0 after a reset): for the probe. */
  private lastN = 0;
  /**
   * Probe (ADR 0017): `pitch` and `gate` at the end of the latest chunk, and `note`, the
   * MIDI number being played (or last played; before any key, the `note` setting).
   */
  readonly probeInfo: ProbeInfo = {
    names: ["pitch", "gate", "note"],
    trailDim: 0,
    trailCapacity: 0,
  };

  constructor(id: string, given: Record<string, ParamValue>, ctx: BlockContext) {
    this.id = id;
    const params = withDefaults("keyboard", given);
    const where = `keyboard '${id}'`;
    this.noteMidi = noteSetting(where, "note", params.note as string);
    this.midiMin = noteSetting(where, "pitch_min", params.pitch_min as string);
    this.midiMax = noteSetting(where, "pitch_max", params.pitch_max as string);
    if (this.midiMin >= this.midiMax)
      throw new PatchError(`${where}: pitch_min must be lower than pitch_max`);
    this.glide = params.glide as number;
    this.retrigger = params.retrigger as boolean;
    const m = ctx.maxFrames;
    this.target = new Float64Array(m);
    this.pitch = new Float64Array(m);
    this.gate = new Float64Array(m);
    this.outputs = [[this.pitch], [this.gate]];
  }

  reset(sampleRate: number): void {
    this.sampleRate = sampleRate;
    this.count[0] = 0; // forget every held key
    const s = this.scalars;
    s[TARGET] = this.noteMidi;
    s[Y] = keyboardPitch(this.noteMidi, this.midiMin, this.midiMax);
    s[DIP] = 0;
    s[FRESH] = 1;
    this.updateAlpha();
    this.lastN = 0;
  }

  private updateAlpha(): void {
    const t = glideSeconds(this.glide);
    this.scalars[ALPHA] = t === 0 ? 0 : 1 - Math.exp(-1 / (t * this.sampleRate));
  }

  /** A key is pressed: it applies before the next sample. Invalid numbers are ignored. */
  noteOn(note: number): void {
    if (!isKeyNumber(note)) return;
    const s = this.scalars;
    const wasHeld = this.count[0]! > 0;
    this.remove(note);
    let n = this.count[0]!;
    this.held[n++] = note;
    if (n > KEYBOARD_MAX_KEYS) {
      this.held.copyWithin(0, 1, n); // forget the oldest key
      n--;
    }
    this.count[0] = n;
    s[TARGET] = note;
    if (wasHeld && this.retrigger) s[DIP] = 1;
    if (s[FRESH] === 1) {
      s[Y] = keyboardPitch(note, this.midiMin, this.midiMax); // the first key jumps
      s[FRESH] = 0;
    }
  }

  /** A key is released: the most recent key still held takes over, without a new rise. */
  noteOff(note: number): void {
    if (!isKeyNumber(note)) return;
    const n = this.count[0]!;
    const top = n > 0 && this.held[n - 1] === note;
    if (!this.remove(note)) return;
    if (top && this.count[0]! > 0) this.scalars[TARGET] = this.held[this.count[0]! - 1]!;
  }

  /** Remove `note` from the held keys; false if it was not held. */
  private remove(note: number): boolean {
    const n = this.count[0]!;
    const i = this.held.subarray(0, n).indexOf(note);
    if (i < 0) return false;
    this.held.copyWithin(i, i + 1, n);
    this.count[0] = n - 1;
    return true;
  }

  process(n: number, _inputs: readonly (PortSignal | null)[]): void {
    if (n === 0) return;
    const s = this.scalars;
    const q = keyboardPitch(s[TARGET]!, this.midiMin, this.midiMax);
    const alpha = s[ALPHA]!;
    if (alpha === 0) {
      for (let i = 0; i < n; i++) this.pitch[i] = q; // a plain loop: `fill(q)` can box q
      s[Y] = q;
    } else {
      const target = this.target;
      for (let i = 0; i < n; i++) target[i] = q;
      onePole(target, this.yState, alpha, this.pitch, n); // updates s[Y] through the view
    }
    const level = this.count[0]! > 0 ? 1 : 0;
    for (let i = 0; i < n; i++) this.gate[i] = level;
    if (s[DIP] === 1) {
      this.gate[0] = 0; // a key pressed over a held one: one sample low
      s[DIP] = 0;
    }
    this.lastN = n;
  }

  /** Nothing to switch: the values are read from the output buffers. */
  setProbing(_on: boolean): void {}

  readProbe(out: ProbeBuffer, offset: number): void {
    const k = this.lastN - 1;
    out[offset] = k >= 0 ? this.pitch[k]! : Number.NaN;
    out[offset + 1] = k >= 0 ? this.gate[k]! : Number.NaN;
    out[offset + 2] = this.scalars[TARGET]!;
  }

  /** Every Keyboard setting is live (spec §6). Throws PatchError on an invalid value. */
  setParam(name: string, value: ParamValue | undefined): boolean {
    const where = `keyboard '${this.id}'`;
    const v = value ?? def(name);
    switch (name) {
      case "note": {
        this.noteMidi = noteSetting(where, "note", v as string);
        const s = this.scalars;
        if (s[FRESH] === 1) {
          // No key yet since the reset: the pitch is the `note` setting, and it jumps.
          s[TARGET] = this.noteMidi;
          s[Y] = keyboardPitch(this.noteMidi, this.midiMin, this.midiMax);
        }
        return true;
      }
      case "pitch_min":
      case "pitch_max": {
        const lo = name === "pitch_min" ? noteSetting(where, name, v as string) : this.midiMin;
        const hi = name === "pitch_max" ? noteSetting(where, name, v as string) : this.midiMax;
        if (lo >= hi) throw new PatchError(`${where}: pitch_min must be lower than pitch_max`);
        this.midiMin = lo; // the target moves; the pitch glides there (or jumps)
        this.midiMax = hi;
        return true;
      }
      case "glide":
        this.glide = v as number;
        this.updateAlpha();
        return true;
      case "retrigger":
        this.retrigger = v as boolean;
        return true;
      default:
        return false;
    }
  }

  diagnostics(): Record<string, number> {
    return {};
  }
}
