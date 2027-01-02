/**
 * The worklet's player (adapters/worklet/player.ts, ADR 0046): loads cross silence, Stop
 * rings out, and the messages that follow a load wait with it. A fake engine that outputs a
 * constant shows the gain directly; the last test uses the real one.
 */

import { describe, expect, test } from "vitest";
import { Player } from "../src/adapters/worklet/player.ts";
import type { FromWorklet, ToWorklet } from "../src/adapters/worklet/protocol.ts";
import type { CatalogDocument } from "../src/core/catalog.ts";
import { Engine } from "../src/core/engine.ts";
import type { PatchDocument } from "../src/core/patch.ts";
import type { EnginePort } from "../src/ports.ts";
import { catalog, loadPatch } from "./helpers.ts";

const FS = 48_000;
const Q = 128;
/** Quanta (rounded up) in the 30 ms load fade (1440 samples) and the 600 ms ring-out. */
const LOAD_Q = Math.ceil((0.03 * FS) / Q);
const RING_Q = Math.ceil((0.6 * FS) / Q);

/** An engine that plays the constant `level` of the patch it loaded and logs every call. */
class FakeEngine implements EnginePort {
  level = 0;
  log: string[] = [];
  failing = false;
  load(patch: PatchDocument): void {
    const name = (patch as unknown as { name: string }).name;
    if (name === "bad") throw new Error("bad patch");
    this.level = name === "old" ? 1 : 0.5;
    this.log.push(`load ${name}`);
  }
  process(n: number, l: Float32Array, r: Float32Array): void {
    if (this.failing) throw new Error("broken");
    l.fill(this.level, 0, n);
    r.fill(this.level, 0, n);
  }
  addSystems = (): void => void this.log.push("addSystems");
  edit = (): void => void this.log.push("edit");
  setParam = (id: string): void => void this.log.push(`setParam ${id}`);
  setMuted = (id: string): void => void this.log.push(`mute ${id}`);
  noteOn = (_id: string, note: number): void => void this.log.push(`noteOn ${note}`);
  noteOff = (_id: string, note: number): void => void this.log.push(`noteOff ${note}`);
  reset(): void {}
  diagnostics = () => ({});
  setProbing(): void {}
  probeLayout = () => ({ version: 1, length: 1, blocks: [] });
  readProbes = (): number => 1;
}

const load = (name: string): ToWorklet => ({
  type: "load",
  patch: { name } as unknown as PatchDocument,
  catalog: {} as CatalogDocument,
});
const transport = (playing: boolean): ToWorklet => ({ type: "play", playing });

function rig<E extends EnginePort>(engine: E) {
  const posted: FromWorklet[] = [];
  const player = new Player(engine, (m) => posted.push(m), FS);
  /** The next `quanta` quanta (left channel). */
  const run = (quanta: number): Float32Array => {
    const out = new Float32Array(quanta * Q);
    for (let q = 0; q < quanta; q++) {
      const l = new Float32Array(Q);
      const r = new Float32Array(Q);
      player.process(l, r);
      expect(r).toEqual(l);
      out.set(l, q * Q);
    }
    return out;
  };
  const send = (...msgs: ToWorklet[]): void => {
    for (const m of msgs) player.receive(m);
  };
  const types = (): string[] => posted.map((m) => m.type);
  return { engine, send, run, posted, types };
}

/** A player that has played the old patch for a while. */
function playing() {
  const p = rig(new FakeEngine());
  p.send(load("old"), transport(true));
  p.run(10);
  p.engine.log = [];
  return p;
}

/** Largest change from one sample to the next, starting from `before`. */
function largestStep(x: Float32Array, before: number): number {
  let m = 0;
  let prev = before;
  for (const v of x) {
    m = Math.max(m, Math.abs(v - prev));
    prev = v;
  }
  return m;
}

describe("load", () => {
  test("from rest a patch starts at once, at full gain", () => {
    const p = rig(new FakeEngine());
    p.send(load("old"), transport(true));
    expect(p.engine.log).toEqual(["load old"]);
    expect(p.run(1).every((v) => v === 1)).toBe(true);
  });

  test("while playing: out over 30 ms, load, in over 30 ms", () => {
    const p = playing();
    p.send(load("new"));
    expect(p.engine.log).toEqual([]); // it waits
    const x = p.run(LOAD_Q);
    expect(p.engine.log).toEqual([]);
    expect(x[0]).toBeCloseTo((1 - 1 / 1440) ** 2, 6);
    expect(x[719]).toBeCloseTo(0.25, 6); // halfway: −12 dB
    expect(x[1439]).toBeCloseTo(0, 6);
    const y = p.run(LOAD_Q + 1);
    expect(p.engine.log).toEqual(["load new"]);
    expect(y[719]).toBeCloseTo(0.25 * 0.5, 6);
    expect(y.at(-1)).toBe(0.5);
    expect(largestStep(x, 1)).toBeLessThan(0.002);
    expect(largestStep(y, 0)).toBeLessThan(0.002);
  });

  test("messages that arrive meanwhile are applied after it, in order", () => {
    const p = playing();
    p.send(load("new"), { type: "mute", blockId: "a", muted: true });
    p.run(2);
    p.send({ type: "noteOn", blockId: "kb", note: 60 }, { type: "addSystems", part: catalog });
    p.send({ type: "setParam", blockId: "a", name: "amp", value: 1 });
    p.run(LOAD_Q);
    expect(p.engine.log).toEqual(["load new", "mute a", "noteOn 60", "addSystems", "setParam a"]);
    p.send({ type: "noteOff", blockId: "kb", note: 60 }); // now nothing waits any more
    expect(p.engine.log.at(-1)).toBe("noteOff 60");
  });

  test("the answer names the load: a page knows when its newest patch is in", () => {
    const p = playing();
    p.posted.length = 0;
    const numbered = (name: string, id: number): ToWorklet => ({ ...load(name), id }) as ToWorklet;
    const answers = () => p.posted.filter((m) => m.type === "loaded" || m.type === "error");
    p.send(numbered("first", 1), numbered("second", 2));
    p.run(LOAD_Q + 1);
    expect(answers()).toEqual([{ type: "loaded", id: 2 }]); // the first one never had its turn
    p.engine.load = () => {
      throw new Error("no");
    };
    p.send(numbered("third", 3));
    p.run(LOAD_Q + 1);
    expect(answers().at(-1)).toEqual({ type: "error", message: "no", load: 3 });
  });

  test("a second load replaces the first and what belonged to it, but not Stop", () => {
    const p = playing();
    p.send(load("first"), { type: "mute", blockId: "first", muted: true });
    p.run(3);
    p.send(load("second"), { type: "mute", blockId: "second", muted: true });
    p.run(LOAD_Q);
    expect(p.engine.log).toEqual(["load second", "mute second"]);
    expect(p.run(LOAD_Q).at(-1)).toBeGreaterThan(0.45);

    p.send(load("first"), transport(false), load("second"));
    p.run(LOAD_Q + 1);
    expect(p.engine.log.at(-1)).toBe("load second");
    expect(p.run(5).every((v) => v === 0)).toBe(true); // stopped, as asked
    expect(p.types().at(-1)).toBe("silent");
  });

  test("a load that fails: the old patch comes back", () => {
    const p = playing();
    p.send(load("bad"));
    p.run(LOAD_Q);
    expect(p.run(LOAD_Q + 1).at(-1)).toBe(1);
    expect(p.types()).toContain("error");
  });

  test("a render that fails: silence until the next load, which starts at once", () => {
    const p = playing();
    p.engine.failing = true;
    expect(p.run(3).every((v) => v === 0)).toBe(true);
    expect(p.types().filter((t) => t === "error")).toHaveLength(1);
    p.engine.failing = false;
    p.send(load("new"));
    expect(p.run(1)[0]).toBe(0.5);
  });
});

describe("Stop", () => {
  test("rings out over 600 ms, then rests and says so once", () => {
    const p = playing();
    p.send(transport(false));
    const x = p.run(RING_Q);
    expect(x[14_399]).toBeCloseTo(0.25, 4); // 300 ms: −12 dB
    expect(x[28_799]).toBeCloseTo(0, 6);
    for (let i = 1; i < x.length; i++) expect(x[i]!).toBeLessThanOrEqual(x[i - 1]!);
    expect(largestStep(x, 1)).toBeLessThan(1e-4);
    p.engine.failing = true; // the engine rests: it is not called any more
    expect(p.run(20).every((v) => v === 0)).toBe(true);
    expect(p.types().filter((t) => t === "silent")).toHaveLength(1);
    expect(p.types()).not.toContain("error");
  });

  test("Play during the ring-out: quickly to silence, a fresh start, up in 30 ms", () => {
    const p = playing();
    p.send(transport(false));
    const x = p.run(20);
    p.send(load("new"), { type: "noteOn", blockId: "kb", note: 60 }, transport(true));
    const y = p.run(2 * LOAD_Q + 1);
    expect(largestStep(y, x.at(-1)!)).toBeLessThan(0.002);
    expect(p.engine.log).toEqual(["load new", "noteOn 60"]);
    expect(y.at(-1)).toBe(0.5);
    expect(p.types()).not.toContain("silent");
  });

  test("Play without a load goes on from where the fade is", () => {
    const p = playing();
    p.send(transport(false));
    const x = p.run(100);
    p.send(transport(true));
    const y = p.run(LOAD_Q);
    expect(largestStep(y, x.at(-1)!)).toBeLessThan(0.002);
    expect(y.at(-1)).toBe(1);
  });

  test("a stopped patch that never sounded has nothing to ring out", () => {
    const p = rig(new FakeEngine());
    p.send(load("old"), transport(false));
    expect(p.types().at(-1)).toBe("silent");
    expect(p.run(3).every((v) => v === 0)).toBe(true);
  });

  test("probe frames go on during the ring-out and carry the gain", () => {
    const p = playing();
    p.send({ type: "probe", enabled: true });
    p.run(30);
    p.send(transport(false));
    p.run(RING_Q);
    const gains = p.posted.flatMap((m) => (m.type === "probeFrame" ? [m.gain] : []));
    expect(gains[0]).toBe(1);
    expect(gains.filter((g) => g < 1).length).toBeGreaterThan(15); // 30 a second for 0.6 s
    expect(gains.at(-1)).toBeLessThan(0.01);
    const before = p.posted.length;
    p.run(100);
    expect(p.posted.length).toBe(before); // at rest: no frames, no diagnostics
  });
});

test("the real engine: neither Stop nor a new patch makes a step larger than the sound's own", () => {
  const p = rig(new Engine({ maxFrames: Q }));
  const real = (name: string): ToWorklet => ({ type: "load", patch: loadPatch(name), catalog });
  p.send(real("06_chaotic_chord.json"), transport(true));
  let x = p.run(800);
  const normal = largestStep(x.subarray(400 * Q), x[400 * Q - 1]!);
  for (const act of [
    () => p.send(real("02_owner_example.json")),
    () => p.send(real("06_chaotic_chord.json")),
    () => p.send(transport(false)),
    () => p.send(real("06_chaotic_chord.json"), transport(true)),
  ]) {
    const last = x.at(-1)!;
    act();
    x = p.run(120);
    expect(largestStep(x, last)).toBeLessThan(1.5 * normal);
  }
});
