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
