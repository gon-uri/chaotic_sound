/** The pad in action (src/pad/player.ts): what the engine is told, and what the patch keeps. */

import { normalizePatch } from "@chaotic-sound/engine";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

/** Everything that reached "the engine", in order. */
const told = vi.hoisted(() => [] as string[]);

vi.mock("../src/audio/engineBridge.ts", async () => {
  const { create } = await import("zustand");
  const useAudioStore = create(() => ({ playing: false }));
  return {
    useAudioStore,
    play: async () => useAudioStore.setState({ playing: true }),
    sendSetting: (box: string, param: string, value: unknown) =>
      told.push(`${box}.${param}=${value}`),
  };
});
vi.mock("../src/play/performer.ts", () => ({
  pressNote: (source: string, box: string, note: number) => told.push(`${source} ${box} ${note}`),
  releaseNote: (source: string) => told.push(`${source} up`),
}));

const { useAudioStore } = await import("../src/audio/engineBridge.ts");
const { usePatchStore } = await import("../src/store/patchStore.ts");
const { PRESETS } = await import("../src/presets/catalog.ts");
const player = await import("../src/pad/player.ts");
const { clearProbes, publishProbes } = await import("../src/audio/probes.ts");
const { go } = await import("../src/nowplaying/go.ts");

const { usePadStore } = player;
let leave: () => void = () => {};

/** Load a preset as the gallery does, or as a reload of the page does (`known` false). */
function open(id: string, known = true): void {
  const preset = PRESETS.find((p) => p.id === id)!;
  const source = known ? ({ kind: "preset", id, title: preset.title } as const) : null;
  usePatchStore.getState().load(normalizePatch(preset.patch), source as never);
}
const own = (box: string, param: string): unknown =>
  usePatchStore.getState().doc.blocks.find((b) => b.id === box)?.params?.[param];

beforeEach(() => {
  // No frames: the knobs do not glide here, and only notes and switches are told.
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.useFakeTimers();
  useAudioStore.setState({ playing: true } as never);
});
afterEach(() => {
  leave();
  leave = () => {};
  clearProbes();
  told.length = 0;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("a preset that came without its name has the same pad", () => {
  open("butterfly_sings");
  leave = player.startPad();
  const { pad } = usePadStore.getState();
  leave();
  open("butterfly_sings", false);
  leave = player.startPad();
  expect(usePadStore.getState().pad).toEqual(pad);
  expect(pad!.y.low).toBe("slow"); // its own pad, not the automatic one
});

test("the visitor's own settings are not overwritten by Home, by Keep or by leaving", () => {
  open("butterfly_sings");
  usePatchStore.getState().edit({ op: "setParams", id: "room", params: { mix: 0.5 } });
  leave = player.startPad();
  expect(player.canKeep()).toBe(false); // nothing has been moved yet
  player.goHome();
  expect(told.filter((t) => t.startsWith("room."))).toEqual([]);
  player.toggleSwitch(1);
  player.toggleSwitch(1);
  expect(told.filter((t) => t.startsWith("room.mix")).at(-1)).toBe("room.mix=0.5");
});

test("a tune that plays by itself keeps the last key, and Home brings its own back", () => {
  open("butterfly_sings");
  leave = player.startPad();
  player.touch({ x: 0.99, y: 0.5 });
  player.lift();
  expect(told).toContain("pad keys 64");
  expect(player.canKeep()).toBe(true); // the key is a setting of this patch: its note
  told.length = 0;
  player.goHome();
  vi.advanceTimersByTime(100);
  expect(told).toEqual(["pad:home keys 57", "pad:home up"]);
  expect(player.canKeep()).toBe(false);
});

/** The keys that the pad has tapped by itself, without a finger. */
const taps = () => told.filter((t) => t.startsWith("pad:home keys"));

test("Undo after Keep brings the tune back too, and Redo takes it there again", () => {
  open("butterfly_sings");
  leave = player.startPad();
  player.touch({ x: 0.99, y: 0.5 });
  player.lift();
  expect(player.keep()).toBe(true);
  expect(own("keys", "note")).toBe("E4");
  told.length = 0;
  usePatchStore.getState().undo();
  expect(taps()).toEqual(["pad:home keys 57"]);
  usePatchStore.getState().redo();
  expect(taps().at(-1)).toBe("pad:home keys 64");
});

test("a tune that another keyboard has moved: the light is on its key, and Home works", () => {
  open("butterfly_sings");
  publishProbes(new Map([["keys", { values: { note: 48 }, trail: null, dim: 0 }]]));
  leave = player.startPad();
  const { pad, at } = usePadStore.getState();
  expect(at.x).toBeLessThan(0.5);
  expect(player.canKeep()).toBe(true);
  player.goHome();
  expect(taps()).toEqual(["pad:home keys 57"]);
  expect(usePadStore.getState()).toMatchObject({ pad, key: null });
  expect(player.canKeep()).toBe(false);
  // Also when the key is pressed while the pad is open, of which the pad hears nothing.
  told.length = 0;
  player.goHome();
  expect(taps()).toEqual(["pad:home keys 57"]);
});

test("a tune on a key that the pad does not have: Keep writes that key, and it is home", () => {
  open("butterfly_sings");
  publishProbes(new Map([["keys", { values: { note: 53 }, trail: null, dim: 0 }]]));
  leave = player.startPad();
  const { at } = usePadStore.getState();
  expect(player.canKeep()).toBe(true);
  player.keep();
  expect(own("keys", "note")).toBe("F3");
  expect(usePadStore.getState().at).toEqual(at); // the light stays, on the nearest key
  told.length = 0;
  player.touch(usePadStore.getState().at);
  expect(told).toEqual(["pad keys 53"]); // which is now the patch's own
});

test("a finger that slides after Stop takes the key along: Play and Keep mean the light", () => {
  open("butterfly_sings");
  leave = player.startPad();
  player.touch({ x: 0.99, y: 0.5 });
  useAudioStore.setState({ playing: false } as never);
  told.length = 0;
  player.moveTo({ x: 0.01, y: 0.5 });
  player.lift();
  expect(told).toEqual(["pad up"]); // silent
  useAudioStore.setState({ playing: true } as never);
  expect(taps()).toEqual(["pad:home keys 45"]);
  const { at } = usePadStore.getState();
  player.keep();
  expect(own("keys", "note")).toBe("A2");
  expect(usePadStore.getState().at.x).toBeCloseTo(at.x, 1);
});

test("a note written with a flat is not a change", () => {
  open("01_voice_rossler");
  usePatchStore.getState().edit({ op: "setParams", id: "osc", params: { note: "Bb2" } });
  leave = player.startPad();
  expect(player.canKeep()).toBe(false);
});

test("nothing is kept while the next preset is on its way", () => {
  open("01_voice_rossler");
  leave = player.startPad();
  player.moveTo({ x: 0.93, y: 0.8 });
  usePatchStore.setState({ waitingFor: ["rucklidge"] });
  expect(player.keep()).toBe(false);
  usePatchStore.setState({ waitingFor: [] });
  expect(player.keep()).toBe(true);
});

test("next goes on from a preset that is known only by its sound (after a reload)", () => {
  open(PRESETS[3]!.id, false);
  go("next");
  expect(usePatchStore.getState().source).toMatchObject({ id: PRESETS[4]!.id });
});

test("a key that sounds only while it is held leaves nothing behind", () => {
  open("play_me");
  leave = player.startPad();
  player.touch({ x: 0.99, y: 0.4 });
  player.lift();
  expect(told).toEqual(["pad keys 81", "pad up"]);
  expect(player.canKeep()).toBe(false);
});

test("Stop under a finger stays stopped until the finger comes down again", () => {
  open("play_me");
  leave = player.startPad();
  player.touch({ x: 0.5, y: 0.4 });
  useAudioStore.setState({ playing: false } as never);
  told.length = 0;
  player.moveTo({ x: 0.9, y: 0.4 });
  expect(told.filter((t) => t.startsWith("pad keys"))).toEqual([]);
  player.lift();
  player.touch({ x: 0.9, y: 0.4 });
  expect(told.filter((t) => t.startsWith("pad keys"))).toHaveLength(1);
});

test("Keep writes the sound, as tidy numbers, and it is home; Undo takes it back", () => {
  open("01_voice_rossler");
  leave = player.startPad();
  const before = usePadStore.getState();
  player.moveTo({ x: 0.93, y: 0.777 });
  player.toggleSwitch(0);
  const pad = usePadStore.getState();
  expect(player.canKeep()).toBe(true);
  expect(player.keep()).toBe(true);
  const after = usePadStore.getState();
  expect(after.at.y).toBeCloseTo(pad.at.y, 9); // the light stays where it was
  expect(after.lit[0]).toBe(true);
  expect(player.canKeep()).toBe(false);
  expect(own("osc", "param")).toBe(1); // the switch
  expect(String(own("osc", "tonality")).length).toBeLessThanOrEqual(6); // 0.7598
  usePatchStore.getState().undo();
  expect(usePadStore.getState().at).toEqual(before.at);
  expect(usePadStore.getState().lit).toEqual(before.lit);
  usePatchStore.getState().redo();
  expect(usePadStore.getState().at.y).toBeCloseTo(pad.at.y, 9);
});

test("another preset under a finger that is down: its next move plays the new one", () => {
  open("01_voice_rossler");
  leave = player.startPad();
  player.touch({ x: 0.9, y: 0.5 });
  open("01_voice_lorenz");
  expect(usePadStore.getState().touching).toBe(true);
  told.length = 0;
  player.moveTo({ x: 0.02, y: 0.5 });
  expect(told.some((t) => t.startsWith("osc.note="))).toBe(true);
});
