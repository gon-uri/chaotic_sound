/**
 * Cable fades (spec §6 "Cable fades", ADR 0046): rewiring a running patch does not click.
 * The checks compare with a twin engine that was not edited, times the ramp the spec gives.
 */

import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { Engine } from "../src/core/engine.ts";
import type { BlockJson, PatchDocument, PatchEdit } from "../src/core/patch.ts";
import { catalog } from "./helpers.ts";

const FS = 48_000;
/** Length of a fade at 48 kHz: 10 ms. */
const FADE = 480;

const preset = (name: string): PatchDocument =>
  JSON.parse(
    readFileSync(
      new URL(`../../../apps/web/src/presets/patches/${name}.json`, import.meta.url),
      "utf8",
    ),
  ) as PatchDocument;

function doc(blocks: [string, string, Record<string, unknown>?][], cables: [string, string][]) {
  return {
    format: "chaotic-sound-patch",
    version: 0,
    blocks: blocks.map(([id, type, params]) => ({ id, type, params: params ?? {} })) as BlockJson[],
    cables: cables.map(([from, to]) => ({ from, to })),
  } as PatchDocument;
}

const start = (d: PatchDocument, maxFrames = 128): Engine => {
  const e = new Engine({ maxFrames });
  e.load(d, catalog, FS);
  return e;
};

/** The next `n` samples (left channel). */
function play(e: Engine, n: number): Float64Array {
  const l = new Float64Array(n);
  e.process(n, l, new Float64Array(n));
  return l;
}

const cut = (from: string, to: string): PatchEdit => ({ op: "disconnect", from, to });
const plug = (from: string, to: string): PatchEdit => ({ op: "connect", from, to });
const setting = (id: string, params: Record<string, string | number>): PatchEdit => ({
  op: "setParams",
  id,
  params,
});

/** Two voices into a Sum; quiet, so the soft clip does nothing and the output is linear. */
const PAIR = doc(
  [
    ["a", "dynamical", { system: "rossler", note: "A2" }],
    ["b", "dynamical", { system: "lorenz", note: "E3" }],
    ["mix", "sum"],
    ["out", "output", { volume: 0.4 }],
  ],
  [
    ["a.out", "mix.in"],
    ["b.out", "mix.in"],
    ["mix.out", "out.in"],
  ],
);

function largestStep(x: Float64Array, before: number): number {
  let m = 0;
  let prev = before;
  for (const v of x) {
    m = Math.max(m, Math.abs(v - prev));
    prev = v;
  }
  return m;
}

/** Largest step normally, and right after each of `edits` (made 0.2 s apart). */
function steps(e: Engine, edits: (() => void)[]): { normal: number; edited: number } {
  play(e, 2 * FS);
  let last = 0;
  const run = (n: number): number => {
    const x = play(e, n);
    const m = largestStep(x, last);
    last = x[n - 1]!;
    return m;
  };
  run(1);
  const normal = run(2 * FS);
  let edited = 0;
  for (const edit of edits) {
    edit();
    edited = Math.max(edited, run(9728));
  }
  return { normal, edited };
}

describe("no clicks", () => {
  test.each(["strange_attractor_choir", "tidal_drone", "weather_pad"])(
    "%s: the last cable, pulled and plugged 12 times",
    (name) => {
      const d = preset(name);
      const e = start(d);
      const id = d.blocks.find((b) => b.type === "output")!.id;
      const c = d.cables!.find((x) => x.to === `${id}.in`)!;
      const edits = Array.from({ length: 24 }, (_, k) => () => {
        e.edit(k % 2 === 0 ? cut(c.from, c.to) : plug(c.from, c.to));
      });
      const { normal, edited } = steps(e, edits);
      // Before the fades: 0.44 against 0.021 in the choir.
      expect(edited).toBeLessThan(2 * normal);
    },
  );

  test("a box removed, a box rebuilt, a cable moved to another source", () => {
    const e = start(PAIR);
    const { normal, edited } = steps(e, [
      () => e.edit(setting("a", { system: "chua" })),
      () => e.edit(setting("b", { seed: 7 })),
      () => {
        e.edit(cut("mix.out", "out.in"));
        e.edit(plug("a.out", "out.in"));
      },
      () => e.edit({ op: "removeBlock", id: "a" }),
    ]);
    expect(edited).toBeLessThan(2 * normal);
  });

  test("a member of a drive loop is removed: it lets go of the loop and fades out", () => {
    const ring = doc(
      [
        ["a", "dynamical", { system: "rossler", note: "A2" }],
        ["b", "dynamical", { system: "rossler", note: "A2", seed: 3 }],
        ["mix", "sum"],
        ["out", "output", { volume: 0.4 }],
      ],
      [
        ["a.sync", "b.drive"],
        ["b.sync", "a.drive"],
        ["a.out", "mix.in"],
        ["b.out", "mix.in"],
        ["mix.out", "out.in"],
      ],
    );
    const e = start(ring);
    const { normal, edited } = steps(e, [() => e.edit({ op: "removeBlock", id: "b" })]);
    expect(edited).toBeLessThan(2 * normal);
  });
});

describe("the ramp", () => {
  test("a removed cable falls by 1/480 per sample, a new one rises; then all is exact", () => {
    const only = (id: string) => ({ ...PAIR, cables: PAIR.cables!.filter((c) => c.from !== id) });
    const [e, both, justB] = [start(PAIR), start(PAIR), start(only("a.out"))];
    for (const x of [e, both, justB]) play(x, 5000);
    e.edit(cut("a.out", "mix.in"));
    let [y, full, b] = [play(e, 1000), play(both, 1000), play(justB, 1000)];
    for (let i = 0; i < 1000; i++) {
      const g = Math.max(0, 1 - (i + 1) / FADE);
      expect(Math.abs(y[i]! - (b[i]! + g * (full[i]! - b[i]!)))).toBeLessThan(1e-12);
      if (i >= FADE) expect(y[i]).toBe(b[i]);
    }
    e.edit(plug("a.out", "mix.in")); // now the second cable of the Sum
    [y, full, b] = [play(e, 1000), play(both, 1000), play(justB, 1000)];
    for (let i = 0; i < 1000; i++) {
      const g = Math.min(1, (i + 1) / FADE);
      expect(Math.abs(y[i]! - (b[i]! + g * (full[i]! - b[i]!)))).toBeLessThan(1e-12);
    }
  });

  test("a cable pulled and plugged back at once turns around where it is", () => {
    const [e, twin] = [start(PAIR), start(PAIR)];
    for (const x of [e, twin]) play(x, 5000);
    e.edit(cut("mix.out", "out.in"));
    let [y, ref] = [play(e, 128), play(twin, 128)];
    expect(y[127]! / ref[127]!).toBeCloseTo(1 - 128 / FADE, 10);
    e.edit(plug("mix.out", "out.in"));
    [y, ref] = [play(e, 1000), play(twin, 1000)];
    expect(y[0]! / ref[0]!).toBeCloseTo(1 - 127 / FADE, 10);
    for (let i = 128; i < 1000; i++) expect(y[i]).toBe(ref[i]);
  });

  test("the output does not depend on the chunk size", () => {
    const script: [number, PatchEdit][] = [
      [3000, cut("a.out", "mix.in")],
      [3100, setting("b", { system: "chua" })],
      [3333, plug("a.out", "mix.in")],
      [3400, setting("b", { seed: 9 })],
      [5000, { op: "removeBlock", id: "mix" }],
      [5001, plug("b.out", "out.in")],
    ];
    const render = (chunk: number, maxFrames: number): Float64Array => {
      const e = start(PAIR, maxFrames);
      const out = new Float64Array(7000);
      let next = 0;
      for (let pos = 0; pos < out.length; ) {
        while (next < script.length && script[next]![0] === pos) e.edit(script[next++]![1]);
        const stop = script[next]?.[0] ?? out.length;
        const n = Math.min(chunk, stop - pos);
        out.set(play(e, n), pos);
        pos += n;
      }
      return out;
    };
    const ref = render(1, 128);
    for (const [chunk, max] of [
      [7, 128],
      [128, 128],
      [480, 512],
      [4096, 1024],
    ] as const) {
      expect(render(chunk, max), `chunks of ${chunk}`).toEqual(ref);
    }
  });

  test("nothing fades before the first sample, nor after a reset", () => {
    const e = start(
      doc(
        [
          ["a", "dynamical"],
          ["out", "output"],
        ],
        [],
      ),
    );
    e.edit(plug("a.out", "out.in"));
    const fresh = start(e.patch!);
    expect(play(e, 1000)).toEqual(play(fresh, 1000));
    e.edit(cut("a.out", "out.in"));
    play(e, 64);
    e.edit(plug("a.out", "out.in"));
    e.reset();
    fresh.reset();
    expect(play(e, 1000)).toEqual(play(fresh, 1000));
  });
});

describe("ghosts", () => {
  test("a new cable that would close a cycle with a ghost ends the ghost", () => {
    // f → d → out. Remove d, then lead the Sum after it back into f: with d's ghost still
    // feeding the Sum, that would be a feedback loop.
    const e = start(
      doc(
        [
          ["a", "dynamical"],
          ["f", "filter"],
          ["d", "delay"],
          ["mix", "sum"],
          ["out", "output"],
        ],
        [
          ["a.out", "f.in"],
          ["f.out", "d.in"],
          ["d.out", "mix.in"],
          ["mix.out", "out.in"],
        ],
      ),
    );
    play(e, 5000);
    e.edit(cut("a.out", "f.in"));
    e.edit({ op: "removeBlock", id: "d" });
    e.edit(plug("mix.out", "f.in"));
    expect(play(e, 2000).every(Number.isFinite)).toBe(true);
    expect(play(e, 100).every((v) => v === 0)).toBe(true);
  });

  test("a box rebuilt before every quantum keeps at most a few ghosts", () => {
    const e = start(PAIR);
    play(e, 5000);
    let runs = 0;
    const counted = new WeakSet<object>();
    for (let k = 0; k < 40; k++) {
      e.edit(setting("a", { seed: k }));
      const b = e.block("a")!;
      if (!counted.has(b)) {
        counted.add(b);
        const inner = b.process.bind(b);
        b.process = (n, ins) => {
          runs++;
          inner(n, ins);
        };
      }
      play(e, 128);
    }
    // The voice itself runs once per quantum; its old selves add fewer than two on average.
    expect(runs).toBeLessThan(3 * 40);
    const before = runs;
    play(e, 480); // four calls to go (128, 128, 128, 96), and by the last one no ghosts
    runs = 0;
    play(e, 1280);
    expect(before).toBeGreaterThan(40);
    expect(runs).toBe(10);
  });
});
