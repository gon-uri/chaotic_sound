/**
 * A WAV export sounds like what is heard (ADR 0022): the offline engine knows no mutes, so
 * the editor renders `exportCopy`, a copy of the patch without the cables that leave silent
 * boxes. These tests check that copy against the two things it must equal: the patch without
 * the silent voices, and the live engine with those voices muted (spec §6).
 */

import { Engine, type PatchDocument } from "@chaotic-sound/engine";
import { renderOffline } from "@chaotic-sound/engine/offline";
import { describe, expect, test } from "vitest";
import { effectiveMutes, exportCopy } from "../src/editor/mutes.ts";
import { EXAMPLES } from "../src/examples.ts";
import { catalogDocument } from "../src/store/catalog.ts";

const FS = 48_000;
const chord = EXAMPLES.find((e) => e.name === "06_chaotic_chord")!.patch;
const voices = chord.blocks.filter((b) => b.type === "dynamical").map((b) => b.id);

/** The chord with `ids` muted the way the editor saves it: `ui.muted` on the box. */
function withMuted(ids: readonly string[]): PatchDocument {
  const blocks = chord.blocks.map((b) =>
    ids.includes(b.id) ? { ...b, ui: { ...(b.ui as object | undefined), muted: true } } : b,
  );
  return { ...chord, blocks };
}

describe("export with mutes", () => {
  test("the chord has several voices to mute (the test is not vacuous)", () => {
    expect(voices.length).toBeGreaterThanOrEqual(3);
  });

  test("a muted voice: the export equals the patch without that voice, bit for bit", () => {
    const muted = [voices[1]!];
    const doc = withMuted(muted);
    const copy = exportCopy(doc, effectiveMutes(doc, new Set()));
    const without: PatchDocument = {
      ...chord,
      blocks: chord.blocks.filter((b) => !muted.includes(b.id)),
      cables: chord.cables.filter((c) => !muted.some((id) => c.from.startsWith(`${id}.`))),
    };
    const a = renderOffline(copy, catalogDocument, { seconds: 1, sampleRate: FS });
    const b = renderOffline(without, catalogDocument, { seconds: 1, sampleRate: FS });
    expect(a.left).toEqual(b.left);
    expect(a.right).toEqual(b.right);
    // And it differs from the full chord: the mute did something.
    const full = renderOffline(chord, catalogDocument, { seconds: 1, sampleRate: FS });
    expect(a.left).not.toEqual(full.left);
  });

  test("a soloed voice: the export equals the live engine with the others muted", () => {
    const solo = new Set([voices[0]!]);
    const silent = effectiveMutes(chord, solo);
    expect([...silent].sort()).toEqual(voices.slice(1).sort());
    const copy = exportCopy(chord, silent);
    const offline = renderOffline(copy, catalogDocument, { seconds: 1, sampleRate: FS });
    // The live engine, muted before its first sample: after the 5 ms fade it adds exact zeros.
    const live = new Engine({ maxFrames: 128 });
    live.load(chord, catalogDocument, FS);
    for (const id of silent) live.setMuted(id, true);
    const left = new Float64Array(FS);
    const right = new Float64Array(FS);
    live.process(FS, left, right);
    const from = Math.round(0.01 * FS); // well past the fade
    expect(left.subarray(from)).toEqual(offline.left.subarray(from));
    expect(right.subarray(from)).toEqual(offline.right.subarray(from));
  });
});

test("a silent leader: the export equals the live engine, whose follower stays locked", () => {
  const pair = EXAMPLES.find((e) => e.name === "19_two_become_one")!.patch;
  const silent = effectiveMutes(pair, new Set(["follower"])); // solo the follower
  expect([...silent]).toEqual(["leader"]);
  const seconds = 3;
  const offline = renderOffline(exportCopy(pair, silent), catalogDocument, {
    seconds,
    sampleRate: FS,
  });
  const live = new Engine({ maxFrames: 128 });
  live.load(pair, catalogDocument, FS);
  live.setMuted("leader", true);
  const left = new Float64Array(seconds * FS);
  const right = new Float64Array(seconds * FS);
  live.process(seconds * FS, left, right);
  const from = Math.round(0.01 * FS); // well past the fade
  expect(left.subarray(from)).toEqual(offline.left.subarray(from));
});
