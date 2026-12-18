/**
 * Mutes (spec §6, "Performance state"): `EnginePort.setMuted`.
 *
 * Each check compares the engine with a twin that was never muted: a mute may only scale a
 * block's audio by the 5 ms ramp, and must leave everything else exactly as it was.
 */

import { describe, expect, test } from "vitest";
import { Engine, MUTE_FADE_S } from "../src/core/engine.ts";
import type { BlockJson, PatchDocument } from "../src/core/patch.ts";
import { catalog } from "./helpers.ts";

const FS = 48_000;
const QUANTUM = 128;
/** Samples of one fade. */
const FADE = Math.round(MUTE_FADE_S * FS);

function patch(blocks: BlockJson[], cables: [string, string][]): PatchDocument {
  return {
    format: "chaotic-sound-patch",
    version: 0,
    blocks,
    cables: cables.map(([from, to]) => ({ from, to })),
  };
}

/** Two voices into a Sum; `osc1` also goes through a Delay, so its mute must reach the echo. */
const TWO_VOICES = patch(
  [
    { id: "lfo", type: "modulator", params: { period_s: 0.5 } },
    { id: "osc1", type: "dynamical", params: { system: "lorenz", note: "A3" } },
    { id: "osc2", type: "dynamical", params: { system: "rossler", note: "E4" } },
    { id: "dly", type: "delay", params: { time: 0.2 } },
    { id: "mix", type: "sum" },
    { id: "out", type: "output" },
  ],
  [
    ["lfo.out", "osc2.param"],
    ["osc1.out", "dly.in"],
    ["dly.out", "mix.in"],
    ["osc2.out", "mix.in"],
    ["mix.out", "out.in"],
  ],
);

function start(doc: PatchDocument = TWO_VOICES): Engine {
  const e = new Engine({ maxFrames: QUANTUM });
  e.load(doc, catalog, FS);
  return e;
}

/** Render `frames` samples in worklet-sized chunks; returns the left channel. */
function render(e: Engine, frames: number): Float64Array {
  const left = new Float64Array(frames);
  const right = new Float64Array(frames);
  for (let pos = 0; pos < frames; pos += QUANTUM) {
    const n = Math.min(QUANTUM, frames - pos);
    e.process(n, left.subarray(pos, pos + n), right.subarray(pos, pos + n));
  }
  return left;
}

/** The samples of one block's left audio output over `frames` samples. */
function renderBlock(e: Engine, id: string, frames: number): Float64Array {
  const out = new Float64Array(frames);
  const scratch = new Float64Array(QUANTUM);
  for (let pos = 0; pos < frames; pos += QUANTUM) {
    const n = Math.min(QUANTUM, frames - pos);
    e.process(n, scratch, scratch);
    out.set(e.block(id)!.outputs[0]![0]!.subarray(0, n), pos);
  }
  return out;
}

describe("setMuted", () => {
  test("an engine that was never muted, or was muted and fully unmuted, is bit-identical", () => {
    const a = start();
    const b = start();
    b.setMuted("osc1", true);
    b.setMuted("osc1", false); // before any sample: the gain never left 1
    expect(render(b, 4096)).toEqual(render(a, 4096));
  });

  test("a muted block fades out in a straight line over 5 ms and stays silent", () => {
    const ref = start();
    const e = start();
    renderBlock(ref, "osc1", 4800);
    renderBlock(e, "osc1", 4800);
    e.setMuted("osc1", true);
    expect(e.isMuted("osc1")).toBe(true);
    const want = renderBlock(ref, "osc1", 1024);
    const got = renderBlock(e, "osc1", 1024);
    for (let i = 0; i < 1024; i++) {
      const gain = Math.max(0, 1 - (i + 1) / FADE);
      expect(got[i]).toBeCloseTo(want[i]! * gain, 12);
    }
    // The ramp adds 1/FADE each sample, so it lands on 0 within rounding at sample FADE − 1
    // and is clamped to exactly 0 from the next sample on.
    expect(Math.abs(got[FADE - 1]!)).toBeLessThan(1e-12);
    expect(Math.max(...got.subarray(FADE).map(Math.abs))).toBe(0);
  });

  test("the block keeps running: after unmuting it is where a twin is", () => {
    const ref = start();
    const e = start();
    e.setMuted("osc1", true);
    renderBlock(ref, "osc1", 9600);
    renderBlock(e, "osc1", 9600);
    e.setMuted("osc1", false);
    const want = renderBlock(ref, "osc1", 1024);
    const got = renderBlock(e, "osc1", 1024);
    for (let i = 0; i < FADE; i++) {
      expect(got[i]).toBeCloseTo(want[i]! * Math.min(1, (i + 1) / FADE), 12);
    }
    // Once the fade is over the samples are exactly the twin's again.
    expect(got.subarray(FADE)).toEqual(want.subarray(FADE));
  });

  test("the other voice is untouched, and what follows the muted block hears silence", () => {
    const ref = start();
    const e = start();
    e.setMuted("osc1", true);
    renderBlock(ref, "osc2", 2400);
    renderBlock(e, "osc2", 2400);
    expect(renderBlock(e, "osc2", 1024)).toEqual(renderBlock(ref, "osc2", 1024));
    // The delay after osc1 only ever got the first 5 ms: 1 s later its echoes are gone.
    const quiet = renderBlock(e, "dly", 48_000 * 4).subarray(48_000 * 3);
    expect(Math.max(...quiet.map(Math.abs))).toBeLessThan(1e-6);
  });

  test("control outputs, the Output block and unknown ids are ignored", () => {
    const ref = start();
    const e = start();
    e.setMuted("lfo", true);
    e.setMuted("out", true);
    e.setMuted("nobody", true);
    expect(e.isMuted("lfo")).toBe(false);
    expect(e.isMuted("out")).toBe(false);
    expect(render(e, 4096)).toEqual(render(ref, 4096));
  });

  test("an edit and a reset keep the mute, even when the block is rebuilt; a load clears it", () => {
    const e = start();
    e.setMuted("osc1", true);
    render(e, 1024);
    e.setParam("osc2", "param", 0.4); // live edit of another block
    expect(e.isMuted("osc1")).toBe(true);
    e.setParam("osc1", "system", "chua"); // a new block object for osc1
    expect(e.isMuted("osc1")).toBe(true);
    const silent = renderBlock(e, "osc1", 1024);
    expect(Math.max(...silent.map(Math.abs))).toBe(0);
    e.reset();
    expect(e.isMuted("osc1")).toBe(true);
    e.edit({ op: "removeBlock", id: "osc1" });
    e.edit({ op: "addBlock", block: { id: "osc1", type: "dynamical" } });
    expect(e.isMuted("osc1")).toBe(false); // a removed block's mute is forgotten
    e.setMuted("osc2", true);
    e.load(TWO_VOICES, catalog, FS);
    expect(e.isMuted("osc2")).toBe(false);
  });

  test("a rejected edit changes no mute", () => {
    const e = start();
    e.setMuted("osc1", true);
    expect(() => e.edit({ op: "connect", from: "osc1.out", to: "nobody.in" })).toThrow();
    expect(e.isMuted("osc1")).toBe(true);
  });
});
