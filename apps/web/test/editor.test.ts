/** Editor ergonomics (ADR 0022): multi-edit, clipboard, palette, mutes, recording. */

import type { PatchDocument } from "@chaotic-sound/engine";
import type { ToWorklet } from "@chaotic-sound/engine/worklet/protocol";
import { beforeEach, describe, expect, test } from "vitest";
import { Recording, recordingFileName } from "../src/audio/recording.ts";
import { pcm16Block, wavBlob, wavHeader } from "../src/audio/wavChunks.ts";
import { candidatePorts, landingPort } from "../src/editor/cableRules.ts";
import {
  copyFragment,
  deleteEdits,
  FRAGMENT_FORMAT,
  fragmentText,
  parseClipboard,
  pasteEdits,
} from "../src/editor/fragment.ts";
import { canMute, canSolo, effectiveMutes, exportCopy, parseLength } from "../src/editor/mutes.ts";
import { boxTypeOrder, searchBoxes } from "../src/editor/palette.ts";
import { SHORTCUTS, shortcutLabel } from "../src/editor/shortcuts.ts";
import { EXAMPLES } from "../src/examples.ts";
import { defaultPatch, onEngineMessage, usePatchStore } from "../src/store/patchStore.ts";

const store = usePatchStore.getState;

/** Default patch plus a modulator into the voice's parameter and a filter. */
function patchWithModulator(): PatchDocument {
  const doc = defaultPatch();
  return {
    ...doc,
    blocks: [
      ...doc.blocks,
      { id: "mod1", type: "modulator", params: { period_s: 2 }, ui: { x: -200, y: 100 } },
    ],
    cables: [...doc.cables, { from: "mod1.out", to: "osc1.param" }],
  };
}

describe("editMany: several edits as one change", () => {
  const sent: ToWorklet[] = [];
  let unsubscribe: () => void = () => {};
  beforeEach(() => {
    store().load(defaultPatch());
    usePatchStore.setState({ past: [], future: [], aside: null });
    sent.length = 0;
    unsubscribe();
    unsubscribe = onEngineMessage((m) => sent.push(m));
  });

  test("one undo step, and the engine gets the edits in order", () => {
    const ok = store().editMany([
      { op: "addBlock", block: { id: "mod1", type: "modulator", params: {} } },
      { op: "connect", from: "mod1.out", to: "osc1.param" },
    ]);
    expect(ok).toBe(true);
    expect(store().past).toHaveLength(1);
    expect(store().doc.cables).toContainEqual({ from: "mod1.out", to: "osc1.param" });
    expect(sent.map((m) => (m.type === "edit" ? m.edit.op : m.type))).toEqual([
      "addBlock",
      "connect",
    ]);
    store().undo();
    expect(store().doc.blocks.map((b) => b.id)).toEqual(["osc1", "out"]);
    expect(store().doc.cables).toEqual([{ from: "osc1.out", to: "out.in" }]);
  });

  test("validated as a whole: one bad edit rejects them all", () => {
    const ok = store().editMany([
      { op: "addBlock", block: { id: "mod1", type: "modulator", params: {} } },
      { op: "connect", from: "mod1.out", to: "out.in" }, // control into audio: rejected
    ]);
    expect(ok).toBe(false);
    expect(store().error).toMatch(/cannot connect/);
    expect(store().doc.blocks).toHaveLength(2);
    expect(store().past).toHaveLength(0);
    expect(sent).toEqual([]);
  });

  test("a step that would be invalid alone makes the engine reload instead", () => {
    // Moving the Output's cable: connecting first would put two cables into out.in.
    store().addBlock("dynamical", { x: 0, y: 400 });
    sent.length = 0;
    const ok = store().editMany([
      { op: "connect", from: "osc2.out", to: "out.in" },
      { op: "disconnect", from: "osc1.out", to: "out.in" },
    ]);
    expect(ok).toBe(true);
    expect(sent.map((m) => m.type)).toEqual(["load"]);
  });

  test("undo keeps the boxes' ui (positions and mutes are not undo steps)", () => {
    store().setParam("osc1", "amp", 0.5);
    store().setBlockUi("osc1", { muted: true });
    store().moveBlock("osc1", { x: 5, y: 6 });
    store().undo();
    const osc = store().doc.blocks.find((b) => b.id === "osc1")!;
    expect(osc.params).toEqual({ system: "rossler" });
    expect(osc.ui).toEqual({ x: 5, y: 6, muted: true });
  });
});

describe("copy and paste", () => {
  test("a fragment holds the boxes and the cables among them, never the Output", () => {
    const doc = patchWithModulator();
    const frag = copyFragment(doc, ["osc1", "mod1", "out"]);
    expect(frag.format).toBe(FRAGMENT_FORMAT);
    expect(frag.blocks.map((b) => b.id)).toEqual(["osc1", "mod1"]);
    expect(frag.cables).toEqual([{ from: "mod1.out", to: "osc1.param" }]);
  });

  test("pasting gives fresh ids, remapped cables and moved positions", () => {
    const doc = patchWithModulator();
    const frag = copyFragment(doc, ["osc1", "mod1"]);
    const plan = pasteEdits(doc, frag, { kind: "offset", dx: 40, dy: 40 });
    expect(plan.ids).toEqual(["osc2", "mod2"]);
    expect(plan.edits).toEqual([
      {
        op: "addBlock",
        block: {
          id: "osc2",
          type: "dynamical",
          params: { system: "rossler" },
          ui: { x: 120, y: 160 },
        },
      },
      {
        op: "addBlock",
        block: { id: "mod2", type: "modulator", params: { period_s: 2 }, ui: { x: -160, y: 140 } },
      },
      { op: "connect", from: "mod2.out", to: "osc2.param" },
    ]);
  });

  test("pasting at a point puts the fragment's top-left corner there", () => {
    const doc = patchWithModulator();
    const frag = copyFragment(doc, ["osc1", "mod1"]);
    const plan = pasteEdits(doc, frag, { kind: "at", x: 1000, y: 500 });
    const pos = plan.edits.flatMap((e) => (e.op === "addBlock" ? [e.block.ui] : []));
    expect(pos).toEqual([
      { x: 1280, y: 520 },
      { x: 1000, y: 500 },
    ]);
  });

  test("clipboard text round-trips, and the edits apply as one undo step", () => {
    store().load(patchWithModulator());
    const text = fragmentText(copyFragment(store().doc, ["osc1", "mod1"]));
    const frag = parseClipboard(text)!;
    expect(frag).not.toBeNull();
    const plan = pasteEdits(store().doc, frag, { kind: "offset", dx: 40, dy: 40 });
    expect(store().editMany(plan.edits)).toBe(true);
    expect(store().doc.blocks).toHaveLength(5);
    expect(store().doc.blocks.filter((b) => b.type === "output")).toHaveLength(1);
    store().undo();
    expect(store().doc.blocks).toHaveLength(3);
  });

  test("a whole patch pastes without its Output, plugged into ours when it is free", () => {
    const pasted = parseClipboard(JSON.stringify(defaultPatch()))!;
    expect(pasted.blocks.map((b) => b.type)).toEqual(["dynamical"]);
    expect(pasted.toOutput).toEqual(["osc1.out"]);
    const doc = defaultPatch();
    const freeOut = { ...doc, cables: [] };
    expect(pasteEdits(freeOut, pasted, { kind: "offset", dx: 0, dy: 0 }).edits).toContainEqual({
      op: "connect",
      from: "osc2.out",
      to: "out.in",
    });
    // Our Output is taken: the pasted voice is added unplugged.
    const plan = pasteEdits(doc, pasted, { kind: "offset", dx: 0, dy: 0 });
    expect(plan.edits.some((e) => e.op === "connect")).toBe(false);
  });

  test("anything else on the clipboard is not a fragment", () => {
    expect(parseClipboard("hello")).toBeNull();
    expect(parseClipboard('{"format": "something else"}')).toBeNull();
    expect(
      parseClipboard(
        JSON.stringify({
          format: FRAGMENT_FORMAT,
          version: 0,
          blocks: [{ id: "a", type: "nope" }],
        }),
      ),
    ).toBeNull();
  });

  test("delete edits: boxes take their cables; the Output stays", () => {
    const doc = patchWithModulator();
    const edits = deleteEdits(doc, new Set(["mod1", "out", "osc1.out->out.in"]));
    expect(edits).toEqual([
      { op: "disconnect", from: "osc1.out", to: "out.in" },
      { op: "removeBlock", id: "mod1" },
    ]);
  });
});

describe("the quick-add palette", () => {
  test("lists every engine box type, Output last", () => {
    const order = boxTypeOrder();
    expect(order[0]).toBe("dynamical");
    expect(order.at(-1)).toBe("output");
    expect(order).toEqual(expect.arrayContaining(["filter", "delay", "reverb", "sum"]));
  });

  const items = [
    { type: "dynamical" as const, name: "Dynamical", blurb: "A chaotic system tuned to a note" },
    { type: "modulator" as const, name: "Modulator", blurb: "A slow control wave (LFO)" },
    { type: "control_sum" as const, name: "Control Sum", blurb: "Adds control cables" },
    { type: "sum" as const, name: "Sum", blurb: "Mixes audio cables" },
  ];

  test("filters by name and blurb, best matches first", () => {
    expect(searchBoxes(items, "").map((i) => i.type)).toEqual(items.map((i) => i.type));
    expect(searchBoxes(items, "lfo").map((i) => i.type)).toEqual(["modulator"]);
    expect(searchBoxes(items, "sum").map((i) => i.type)).toEqual(["sum", "control_sum"]);
    expect(searchBoxes(items, "CHAOTIC note").map((i) => i.type)).toEqual(["dynamical"]);
    expect(searchBoxes(items, "zzz")).toEqual([]);
  });

  test("a cable from an audio output fits boxes with a free audio input", () => {
    const doc = defaultPatch();
    const start = { ref: "osc1.out", side: "source" as const };
    expect(landingPort(doc, start, "filter")).toBe("in");
    expect(landingPort(doc, start, "sum")).toBe("in");
    expect(landingPort(doc, start, "modulator")).toBeNull(); // no inputs at all
    expect(landingPort(doc, start, "control_sum")).toBeNull(); // control only
    expect(landingPort(doc, start, "output")).toBeNull(); // a second Output is never valid
  });

  test("a cable from a control input fits boxes with a control output", () => {
    const doc = defaultPatch();
    const start = { ref: "osc1.param", side: "target" as const };
    expect(landingPort(doc, start, "modulator")).toBe("out");
    expect(landingPort(doc, start, "control_sum")).toBe("out");
    expect(landingPort(doc, start, "dynamical")).toBeNull();
    // A taken control input takes no second cable.
    expect(landingPort(patchWithModulator(), start, "modulator")).toBeNull();
  });

  test("the ports a dragged cable may land on follow the engine's rules", () => {
    const doc = patchWithModulator();
    const fromMod = candidatePorts(doc, { ref: "mod1.out", side: "source" });
    // Free control inputs of the voice; not its taken param, never audio inputs.
    expect([...fromMod].sort()).toEqual([
      "osc1.amp",
      "osc1.coupling",
      "osc1.pitch",
      "osc1.tonality",
    ]);
    // From the Output's (taken) input: no output fits.
    expect(candidatePorts(doc, { ref: "out.in", side: "target" }).size).toBe(0);
  });
});

describe("mute and solo", () => {
  const doc: PatchDocument = {
    ...patchWithModulator(),
    blocks: [
      ...patchWithModulator().blocks,
      { id: "osc2", type: "dynamical", params: {}, ui: { muted: true } },
      { id: "osc3", type: "dynamical", params: {} },
      { id: "mix1", type: "sum", params: {} },
    ],
    cables: [
      { from: "osc1.out", to: "mix1.in" },
      { from: "osc2.out", to: "mix1.in" },
      { from: "osc3.out", to: "mix1.in" },
      { from: "mix1.out", to: "out.in" },
      { from: "mod1.out", to: "osc1.param" },
    ],
  };

  test("who can be muted and soloed", () => {
    expect(canMute({ type: "dynamical" })).toBe(true);
    expect(canMute({ type: "reverb" })).toBe(true);
    expect(canMute({ type: "output" })).toBe(false);
    expect(canMute({ type: "modulator" })).toBe(false); // control only
    expect(canSolo({ type: "dynamical" })).toBe(true);
    expect(canSolo({ type: "sum" })).toBe(false);
  });

  test("silent = muted, or a voice that is not soloed while another is", () => {
    expect([...effectiveMutes(doc, new Set())]).toEqual(["osc2"]);
    expect([...effectiveMutes(doc, new Set(["osc3"]))].sort()).toEqual(["osc1", "osc2"]);
    // A soloed voice that is muted stays muted; a stale solo id changes nothing.
    expect([...effectiveMutes(doc, new Set(["osc2"]))].sort()).toEqual(["osc1", "osc2", "osc3"]);
    expect([...effectiveMutes(doc, new Set(["gone"]))]).toEqual(["osc2"]);
  });

  test("the export copy unplugs only the silent boxes' audio outputs", () => {
    const copy = exportCopy(doc, new Set(["osc2", "mix1"]));
    expect(copy.cables).toEqual([
      { from: "osc1.out", to: "mix1.in" },
      { from: "osc3.out", to: "mix1.in" },
      { from: "mod1.out", to: "osc1.param" },
    ]);
    expect(copy.blocks).toBe(doc.blocks);
    expect(exportCopy(doc, new Set())).toBe(doc);
    // A muted leader still drives its follower: `sync` is its orbit, not a sound (spec §6).
    const pair = EXAMPLES.find((e) => e.name === "19_two_become_one")!.patch;
    const alone = exportCopy(pair, new Set(["leader"])).cables.map((c) => `${c.from}->${c.to}`);
    expect(alone).toContain("leader.sync->follower.drive");
    expect(alone.some((c) => c.startsWith("leader.out"))).toBe(false);
  });

  test("a Sum that keeps its level is as loud in the export as with the box muted", () => {
    const blocks = doc.blocks.map((b) =>
      b.id === "mix1" ? { ...b, params: { gain: 0.6, law: "even" } } : b,
    );
    const mix = exportCopy({ ...doc, blocks }, new Set(["osc2"])).blocks.find(
      (b) => b.id === "mix1",
    )!;
    // Heard: 0.6/√3 (the muted cable counts). In the copy: gain/√2.
    expect((mix.params!.gain as number) / Math.SQRT2).toBeCloseTo(0.6 / Math.sqrt(3), 12);
  });

  test("export length: typed values are rounded and kept in range", () => {
    expect(parseLength("12.4", 300)).toBe(12);
    expect(parseLength("45 s", 300)).toBe(45);
    expect(parseLength("9999", 300)).toBe(300);
    expect(parseLength("0", 300)).toBeNull();
    expect(parseLength("abc", 300)).toBeNull();
  });
});

describe("recording and WAV pieces", () => {
  test("16-bit blocks are exactly the engine's WAV writer's samples", () => {
    const pcm = pcm16Block(Float32Array.of(0, 1, -1, 2), Float32Array.of(0.5, -0.5, 0, -3), 48_000);
    const v = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength);
    const samples = Array.from({ length: 8 }, (_, i) => v.getInt16(2 * i, true));
    // Interleaved L, R; clipped to ±1 and scaled by 32767 (ties to even: 16383.5 → 16384).
    expect(samples).toEqual([0, 16384, 32767, -16384, -32767, 0, 32767, -32767]);
  });

  test("the header announces the data that follows", () => {
    const h = wavHeader(1000, 44_100);
    const v = new DataView(h.buffer);
    expect(h.byteLength).toBe(44);
    expect(v.getUint32(4, true)).toBe(36 + 4000);
    expect(v.getUint32(24, true)).toBe(44_100);
    expect(v.getUint32(40, true)).toBe(4000);
  });

  test("a recording keeps 16-bit samples, stops at its cap, and makes a WAV", async () => {
    const rec = new Recording(1000, 2); // 1 kHz, 2 s cap: 2000 frames
    const block = new Float32Array(768).fill(0.25);
    for (let i = 0; i < 5; i++) rec.push(block, block);
    expect(rec.frames).toBe(2000);
    expect(rec.full).toBe(true);
    expect(rec.seconds).toBe(2);
    expect(rec.bytes).toBe(8000);
    const blob = rec.toBlob();
    expect(blob.size).toBe(44 + 8000);
    const bytes = new DataView(await blob.arrayBuffer());
    expect(bytes.getUint32(40, true)).toBe(8000);
    expect(bytes.getInt16(44, true)).toBe(8192); // 0.25 · 32767 = 8191.75 → 8192
  });

  test("wavBlob from no blocks is an empty but valid file", () => {
    expect(wavBlob([], 48_000).size).toBe(44);
  });

  test("the file name carries the local date and time", () => {
    expect(recordingFileName(new Date(2026, 11, 18, 9, 5, 7))).toBe(
      "chaotic_sound-20261218-090507.wav",
    );
  });
});

describe("shortcut labels", () => {
  test("⌘ on a Mac, Ctrl elsewhere", () => {
    expect(shortcutLabel(["Mod", "Z"], true)).toBe("⌘Z");
    expect(shortcutLabel(["Shift", "Mod", "Z"], true)).toBe("⇧⌘Z");
    expect(shortcutLabel(["Mod", "Z"], false)).toBe("Ctrl+Z");
    expect(shortcutLabel(["Shift", "Mod", "Z"], false)).toBe("Shift+Ctrl+Z");
    expect(shortcutLabel(["F"], false)).toBe("F");
  });

  test("no shortcut uses plain S (the Stage's key)", () => {
    expect(SHORTCUTS.some((s) => s.keys.length === 1 && s.keys[0] === "S")).toBe(false);
  });
});
