/**
 * The cheap validation of a knob tick (`validateParamChange`) must give exactly the verdict
 * of the full one (`validatePatch`): the same document, or the same error message.
 */

import { applyEdit, BLOCK_SPECS, type ParamValue, type PatchDocument } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { usePatchStore, validateParamChange, validatePatch } from "../src/store/patchStore.ts";

/** A patch with every block type, cables into every kind of input. */
const BASE: PatchDocument = {
  format: "chaotic-sound-patch",
  version: 0,
  blocks: [
    { id: "lfo", type: "modulator", params: { shape: "triangle", period_s: 2 } },
    { id: "cs", type: "control_sum" },
    { id: "a", type: "dynamical", params: { system: "lorenz", note: "E2" } },
    { id: "b", type: "dynamical", params: { system: "chua", observable_right: "y" } },
    { id: "mix", type: "sum" },
    { id: "speaker", type: "output", params: { volume: 0.4 } },
  ],
  cables: [
    { from: "lfo.out", to: "cs.in" },
    { from: "cs.out", to: "a.pitch" },
    { from: "lfo.out", to: "b.param" },
    { from: "a.out", to: "mix.in" },
    { from: "b.out", to: "mix.in" },
    { from: "mix.out", to: "speaker.in" },
  ],
};

/** Candidate values, valid and invalid, for any parameter. */
const VALUES: (ParamValue | null)[] = [
  null,
  -0.5,
  0,
  0.25,
  1,
  3,
  250,
  true,
  false,
  "A4",
  "C0",
  "C8",
  "C9",
  "G#7",
  "B0",
  "lorenz",
  "rossler",
  "duffing",
  "x",
  "y",
  "z",
  "w",
  "loop",
  "once",
  "square",
  "linear",
  "perceptual",
];

type Verdict = { ok: PatchDocument } | { error: string };

function verdict(f: () => PatchDocument): Verdict {
  try {
    return { ok: f() };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

describe("validateParamChange gives the verdict of validatePatch", () => {
  const cases: [string, string][] = [];
  for (const b of BASE.blocks) {
    for (const name of Object.keys(BLOCK_SPECS[b.type].params)) cases.push([b.id, name]);
  }

  test.each(cases)("%s.%s, every candidate value", (id, name) => {
    let checked = 0;
    for (const value of VALUES) {
      let edited: PatchDocument;
      try {
        edited = applyEdit(BASE, { op: "setParams", id, params: { [name]: value } });
      } catch {
        continue; // rejected by the document rules before either validation runs
      }
      const full = verdict(() => validatePatch(edited));
      const cheap = verdict(() => validateParamChange(edited, id));
      expect(cheap, `${id}.${name} = ${JSON.stringify(value)}`).toEqual(full);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });

  test("some candidates are rejected by the engine itself (not only by the document rules)", () => {
    const edited = applyEdit(BASE, { op: "setParams", id: "a", params: { pitch_max: "C9" } });
    expect(() => validateParamChange(edited, "a")).toThrow(/C0 and C8/);
    const obs = applyEdit(BASE, { op: "setParams", id: "a", params: { observable: "w" } });
    expect(() => validateParamChange(obs, "a")).toThrow(/not an audible variable/);
  });

  test("a knob tick in the store uses it and is cheap", () => {
    const store = usePatchStore.getState;
    const voices = Array.from({ length: 16 }, (_, i) => ({
      id: `v${i}`,
      type: "dynamical" as const,
      params: { system: ["lorenz", "rossler", "chua", "rikitake", "duffing"][i % 5]! },
    }));
    const big: PatchDocument = {
      format: "chaotic-sound-patch",
      version: 0,
      blocks: [...voices, { id: "mix", type: "sum" }, { id: "out", type: "output" }],
      cables: [
        ...voices.map((v) => ({ from: `${v.id}.out`, to: "mix.in" })),
        { from: "mix.out", to: "out.in" },
      ],
    };
    store().load(big);
    expect(store().error).toBeNull();
    const time = (f: () => void) => {
      for (let k = 0; k < 20; k++) f();
      const t = performance.now();
      for (let k = 0; k < 100; k++) f();
      return (performance.now() - t) / 100;
    };
    const edited = applyEdit(big, { op: "setParams", id: "v3", params: { param: 0.3 } });
    const full = time(() => validatePatch(edited));
    const cheap = time(() => validateParamChange(edited, "v3"));
    expect(cheap).toBeLessThan(full / 3);
    store().setParam("v3", "param", 0.31);
    expect(store().error).toBeNull();
    expect(store().doc.blocks[3]!.params).toEqual({ system: "rikitake", param: 0.31 });
  });
});
