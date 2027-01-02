/** The pad of the Play view (ADR 0053): what a position does to a patch, as pure functions. */

import { normalizePatch, type PatchDocument } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { GLIDE_MS, glideStep } from "../src/pad/glide.ts";
import {
  autoPad,
  homeOf,
  homePoint,
  isFree,
  isOn,
  keptPad,
  noteAt,
  ownValue,
  type PadSpec,
  padFor,
  settingsAt,
  throughHome,
} from "../src/pad/plan.ts";
import { PAD_SPECS } from "../src/pad/specs/index.ts";
import { PRESETS } from "../src/presets/catalog.ts";
import { catalog } from "../src/store/catalog.ts";

const knobDefault = (system: string, onRoute: boolean): number =>
  catalog.get(system).forRange(onRoute ? "route" : "chaos").uDefault;

const PATCH: PatchDocument = normalizePatch({
  format: "chaotic-sound-patch",
  version: 0,
  blocks: [
    { id: "lfo", type: "modulator", params: {} },
    { id: "v", type: "dynamical", params: { system: "lorenz", note: "A2", tonality: 0.4 } },
    { id: "f", type: "filter", params: { cutoff: 0.5 } },
    { id: "out", type: "output", params: {} },
  ],
  cables: [
    { from: "lfo.out", to: "v.param" },
    { from: "v.out", to: "f.in" },
    { from: "f.out", to: "out.in" },
  ],
});

const PAD: PadSpec = {
  x: { low: "low", high: "high", moves: [{ kind: "steps", boxes: ["v"], steps: [-12, 0, 7] }] },
  y: {
    low: "dark",
    high: "bright",
    home: 0.25,
    moves: [{ kind: "knob", box: "f", param: "cutoff", lo: 0.2, hi: 0.9 }],
  },
  switches: [{ word: "pure", sets: [{ box: "v", param: "tonality", off: 0.4, on: 1 }] }],
};

describe("positions", () => {
  test("an axis passes exactly through the patch's own value at home", () => {
    const knob = { lo: 0.1, hi: 0.9 };
    expect(throughHome(0, 0.3, knob, 0.37)).toBe(0.1);
    expect(throughHome(0.3, 0.3, knob, 0.37)).toBe(0.37);
    expect(throughHome(1, 0.3, knob, 0.37)).toBe(0.9);
    expect(throughHome(7, 0.3, knob, 0.37)).toBe(0.9); // clipped
    expect(throughHome(0.15, 0.3, knob, 0.37)).toBeCloseTo(0.235, 12); // halfway
    // Home at an end of the axis: the patch's own value counts there, and not the end's.
    expect(throughHome(0, 0, knob, 0.5)).toBe(0.5);
    expect(throughHome(0.5, 0, knob, 0.5)).toBeCloseTo(0.7, 12);
    expect(throughHome(0.5, 1, knob, 0.5)).toBeCloseTo(0.3, 12);
  });

  test("at home the pad's settings are the patch's own", () => {
    const home = homePoint(PAD);
    expect(home).toEqual({ x: 0.5, y: 0.25 });
    expect(settingsAt(PATCH, PAD, home, knobDefault)).toEqual([
      { box: "v", param: "note", value: "A2" },
      { box: "f", param: "cutoff", value: 0.5 },
    ]);
  });

  test("steps are equal cells, in semitones from the voice's own note", () => {
    const note = (x: number) => settingsAt(PATCH, PAD, { x, y: 0.25 }, knobDefault)[0]!.value;
    expect([note(0), note(0.3), note(0.4), note(0.7), note(1)]).toEqual([
      "A1",
      "A1",
      "A2",
      "E3",
      "E3",
    ]);
  });

  test("keys: the note under the finger", () => {
    const keys: PadSpec = {
      ...PAD,
      x: { low: "low", high: "high", moves: [{ kind: "keys", box: "k", notes: [57, 60, 64] }] },
    };
    expect(noteAt(keys, { x: 0.5, y: 0 })).toEqual({ box: "k", note: 60 });
    expect(noteAt(PAD, { x: 0.5, y: 0 })).toBeNull();
  });
});

describe("what can be moved", () => {
  test("not a knob whose input has a cable, nor a setting that rebuilds the box", () => {
    expect(isFree(PATCH, "v", "param")).toBe(false); // the modulator moves it
    expect(isFree(PATCH, "v", "tonality")).toBe(true);
    expect(isFree(PATCH, "v", "system")).toBe(false);
    expect(isFree(PATCH, "lfo", "period_s")).toBe(false); // a new period restarts a modulator
    expect(isFree(PATCH, "gone", "param")).toBe(false);
  });

  test("a spec whose boxes are gone falls back to the automatic pad", () => {
    const gone: PadSpec = {
      ...PAD,
      y: { ...PAD.y, moves: [{ kind: "knob", box: "x", param: "cutoff", lo: 0, hi: 1 }] },
    };
    expect(padFor(PATCH, gone, knobDefault)).toEqual(autoPad(PATCH, knobDefault));
    expect(padFor(PATCH, PAD, knobDefault)).toEqual(PAD);
  });

  test("a switch is lit when the patch already has its settings", () => {
    expect(isOn(PATCH, PAD.switches[0]!, knobDefault)).toBe(false);
  });

  test("a switch that is off means the patch as it is now, also after the visitor's changes", () => {
    const pad = padFor(changed("v", { tonality: 0.7 }), PAD, knobDefault);
    expect(pad?.switches[0]?.sets[0]?.off).toBe(0.7);
  });

  test("no step leaves the notes that the engine has: another octave takes its place", () => {
    const pad = padFor(changed("v", { note: "C0" }), PAD, knobDefault);
    expect(pad?.x.moves[0]).toMatchObject({ steps: [0, 0, 7] });
    expect(homeOf(pad!.x)).toBe(0.5); // still the cell of the note itself, not the first 0
  });

  test("a knob that the visitor turned to one end of its axis still leaves an axis to play", () => {
    const pad = padFor(changed("f", { cutoff: 0.9 }), PAD, knobDefault);
    expect(homeOf(pad!.y)).toBe(1);
    expect(
      settingsAt(changed("f", { cutoff: 0.9 }), pad!, { x: 0.5, y: 0 }, knobDefault)[1],
    ).toEqual({ box: "f", param: "cutoff", value: 0.2 });
  });
});

/** PATCH with other settings of one box. */
function changed(id: string, params: Record<string, string | number>): PatchDocument {
  const blocks = PATCH.blocks.map((b) =>
    b.id === id ? { ...b, params: { ...b.params, ...params } } : b,
  );
  return normalizePatch({ ...PATCH, blocks });
}

test("the automatic pad goes from calm to wild the way the system does", () => {
  const ends = (system: string) => {
    const doc = normalizePatch({
      ...PATCH,
      blocks: changed("v", { system }).blocks,
      cables: PATCH.cables.filter((c) => c.to !== "v.param"),
    });
    const move = autoPad(doc, knobDefault)!.y.moves[0]!;
    return move.kind === "knob" ? move.hi - move.lo : 0;
  };
  expect(ends("rossler")).toBeGreaterThan(0);
  expect(ends("lorenz")).toBeLessThan(0);
});

test("Rikitake's voice is wildest in the middle: from above, calm is the top of the knob", () => {
  const ends = (param: number) => {
    const doc = normalizePatch({
      ...PATCH,
      blocks: changed("v", { system: "rikitake", param }).blocks,
      cables: PATCH.cables.filter((c) => c.to !== "v.param"),
    });
    const move = autoPad(doc, knobDefault)!.y.moves[0]!;
    return move.kind === "knob" ? [move.lo, move.hi].map((v) => Number(v.toFixed(6))) : [];
  };
  expect(ends(0.9)).toEqual([0.97, 0.5]);
  expect(ends(0.3)).toEqual([0.05, 0.5]);
});

describe("the automatic pad of a patch with a Keyboard box", () => {
  const withKeys = (note: string, cabled: boolean): PatchDocument =>
    normalizePatch({
      ...PATCH,
      blocks: [...PATCH.blocks, { id: "k", type: "keyboard", params: { note } }],
      cables: cabled ? [...PATCH.cables, { from: "k.pitch", to: "v.pitch" }] : PATCH.cables,
    });
  const keysOf = (doc: PatchDocument): readonly number[] | null => {
    const move = autoPad(doc, knobDefault)!.x.moves[0]!;
    return move.kind === "keys" ? move.notes : null;
  };

  test("plays its keys only if a cable leaves it", () => {
    expect(keysOf(withKeys("A3", true))).toHaveLength(11);
    expect(keysOf(withKeys("A3", false))).toBeNull(); // the voice's own notes instead
  });

  test("has only keys that Keep can write", () => {
    expect(Math.min(...keysOf(withKeys("C0", true))!)).toBe(12);
    expect(Math.max(...keysOf(withKeys("C8", true))!)).toBe(108);
  });
});

test("one word of a switch is true of all its knobs: they go to the same end", () => {
  const voice = (id: string, tonality: number) => ({
    id,
    type: "dynamical",
    params: { system: "rossler", note: "A2", tonality },
  });
  const doc = normalizePatch({
    ...PATCH,
    blocks: [
      voice("a", 0.3),
      voice("b", 0.8),
      { id: "m", type: "sum", params: {} },
      { id: "out", type: "output", params: {} },
    ],
    cables: [
      { from: "a.out", to: "m.in" },
      { from: "b.out", to: "m.in" },
      { from: "m.out", to: "out.in" },
    ],
  } as never);
  const pure = autoPad(doc, knobDefault)!.switches.find((s) => s.word === "pure");
  expect(pure?.sets.map((s) => s.on)).toEqual([1, 1]);
});

describe("after Keep", () => {
  const at = { x: 0.9, y: 0.6 };
  const kept = keptPad(PATCH, PAD, at, knobDefault);
  const [note, cutoff] = settingsAt(PATCH, PAD, at, knobDefault);
  const doc = normalizePatch({
    ...changed("v", { note: String(note!.value) }),
    blocks: [
      ...changed("v", { note: String(note!.value) }).blocks.filter((b) => b.id !== "f"),
      { id: "f", type: "filter", params: { cutoff: Number(cutoff!.value) } },
    ],
  });

  test("home is where the finger was, and it is the patch's own sound", () => {
    expect(homePoint(kept)).toEqual({ x: 2.5 / 3, y: 0.6 });
    expect(settingsAt(doc, kept, homePoint(kept), knobDefault)).toEqual([note, cutoff]);
  });

  test("every other place sounds as it did, also after a second Keep", () => {
    const places = [0, 0.1, 0.25, 0.4, 0.5, 0.6, 0.77, 0.9, 1];
    const expectSame = (now: PatchDocument, pad: PadSpec): void => {
      for (const x of places) {
        for (const y of places) {
          const before = settingsAt(PATCH, PAD, { x, y }, knobDefault);
          const after = settingsAt(now, pad, { x, y }, knobDefault);
          expect(after[0]).toEqual(before[0]);
          expect(after[1]!.value).toBeCloseTo(Number(before[1]!.value), 9);
        }
      }
    };
    expectSame(doc, kept);
    const again = keptPad(doc, kept, { x: 0.9, y: 0.1 }, knobDefault);
    const [, value] = settingsAt(doc, kept, { x: 0.9, y: 0.1 }, knobDefault);
    const blocks = doc.blocks.map((b) =>
      b.id === "f" ? { ...b, params: { cutoff: Number(value!.value) } } : b,
    );
    expectSame({ ...doc, blocks }, again);
  });
});

test("the knobs reach the finger smoothly and stop there", () => {
  let at = { x: 0, y: 1 };
  const to = { x: 1, y: 1 };
  at = glideStep(at, to, GLIDE_MS);
  expect(at.x).toBeCloseTo(1 - Math.exp(-1), 6);
  for (let i = 0; i < 60; i++) at = glideStep(at, to, 16);
  expect(at).toEqual(to);
});

/** Every place where a pad can lead must be a setting the patch really has. */
describe("every preset has a pad that works", () => {
  test("no spec is written for a preset that does not exist", () => {
    const ids = new Set(PRESETS.map((p) => p.id));
    expect(Object.keys(PAD_SPECS).filter((id) => !ids.has(id))).toEqual([]);
  });

  test.each(PRESETS.map((p) => [p.id] as const))("%s", (id) => {
    const doc = normalizePatch(PRESETS.find((p) => p.id === id)!.patch);
    const written = PAD_SPECS[id];
    const pad = padFor(doc, written, knobDefault)!;
    expect(pad).not.toBeNull();
    // Nothing of a written spec was dropped: every box and knob in it is there and free.
    if (written !== undefined) expect(pad).toEqual(written);

    for (const axis of [pad.x, pad.y]) {
      expect(homeOf(axis)).toBeGreaterThanOrEqual(0);
      expect(homeOf(axis)).toBeLessThanOrEqual(1);
      for (const m of axis.moves) {
        if (m.kind === "steps") {
          expect(m.steps).toContain(0);
          expect([...m.steps].sort((a, b) => a - b)).toEqual(m.steps);
        }
        if (m.kind === "knob") expect(Math.abs(m.hi - m.lo)).toBeGreaterThan(0);
      }
    }
    // Home is the patch.
    for (const s of settingsAt(doc, pad, homePoint(pad), knobDefault)) {
      expect(s.value, `${s.box}.${s.param}`).toBe(ownValue(doc, s.box, s.param, knobDefault));
    }
    expect(pad.switches.length).toBeLessThanOrEqual(2);
    for (const sw of pad.switches) {
      for (const t of sw.sets) {
        expect(t.off, `${t.box}.${t.param}`).toBe(ownValue(doc, t.box, t.param, knobDefault));
        expect(t.on).not.toBe(t.off);
      }
    }
    // No setting is moved by two things at once.
    const knobs = [
      ...settingsAt(doc, pad, { x: 0, y: 0 }, knobDefault).map((s) => `${s.box}.${s.param}`),
      ...pad.switches.flatMap((s) => s.sets.map((t) => `${t.box}.${t.param}`)),
    ];
    expect(new Set(knobs).size).toBe(knobs.length);
  });
});
