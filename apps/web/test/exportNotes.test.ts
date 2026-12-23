/**
 * An export never saves silence (ADR 0051): what is kept of the visitor's playing (take.ts),
 * the phrase for a box nobody played (exportPhrase.ts), and the render that uses them.
 */

import { BLOCK_SPECS, type PatchDocument } from "@chaotic-sound/engine";
import { renderOffline } from "@chaotic-sound/engine/offline";
import { describe, expect, test, vi } from "vitest";
import { type RenderedExport, renderExport, SILENT_PEAK } from "../src/audio/renderExport.ts";
import { builtInPhrase } from "../src/play/exportPhrase.ts";
import { KEEP_MS, REST_MS, type TakeKey, TakeLog } from "../src/play/take.ts";
import { PRESETS } from "../src/presets/catalog.ts";
import { catalogDocument } from "../src/store/catalog.ts";

// These render seconds of sound: a busy machine needs more than the default 5 s per test.
vi.setConfig({ testTimeout: 180_000 });

const preset = (id: string): PatchDocument => {
  const found = PRESETS.find((p) => p.id === id);
  if (found === undefined) throw new Error(`no preset ${id}`);
  return found.patch;
};
const key = (type: "noteOn" | "noteOff", note: number, blockId = "keys") =>
  ({ type, blockId, note }) as const;
const BOX = new Set(["keys"]);

describe("the last take", () => {
  test("its first note is at 0, and times are seconds", () => {
    const log = new TakeLog();
    log.record(key("noteOn", 57), 5000);
    log.record(key("noteOn", 60), 5400);
    log.record(key("noteOff", 57), 5500);
    log.record(key("noteOff", 60), 6000);
    expect(log.read(BOX, 90_000).map((k) => [k.at, k.type, k.note])).toEqual([
      [0, "noteOn", 57],
      [0.4, "noteOn", 60],
      [0.5, "noteOff", 57],
      [1, "noteOff", 60],
    ]);
  });

  test("a key still down ends at the moment of the export", () => {
    const log = new TakeLog();
    log.record(key("noteOn", 57), 1000);
    expect(log.read(BOX, 3000).map((k) => [k.at, k.type])).toEqual([
      [0, "noteOn"],
      [2, "noteOff"],
    ]);
  });

  test("a Stop or a long rest begins a new take, but not before the next key", () => {
    const log = new TakeLog();
    log.record(key("noteOn", 57), 0);
    log.stop(500);
    expect(log.read(BOX, 9000)).toHaveLength(2); // still there to export after the Stop
    log.record(key("noteOn", 60), 9000);
    log.record(key("noteOff", 60), 9100);
    expect(log.read(BOX, 9200).map((k) => k.note)).toEqual([60, 60]);
    log.record(key("noteOn", 62), 9100 + REST_MS);
    expect(log.read(BOX, 9200 + REST_MS).map((k) => k.note)).toEqual([62, 62]);
  });

  test("only the last minute is kept, and it begins with a note", () => {
    const log = new TakeLog();
    for (let t = 0; t < 3 * KEEP_MS; t += 1000) {
      log.record(key("noteOn", 57), t);
      log.record(key("noteOff", 57), t + 900);
    }
    const take = log.read(BOX, 4 * KEEP_MS);
    expect(take[0]).toMatchObject({ at: 0, type: "noteOn" });
    expect(take.at(-1)!.at).toBeLessThanOrEqual(KEEP_MS / 1000);
    expect(take.length).toBeGreaterThan(100);
  });

  test("another patch or another box has nothing", () => {
    const log = new TakeLog();
    log.record(key("noteOn", 57), 0);
    expect(log.read(new Set(["other"]), 100)).toEqual([]);
    log.clear();
    expect(log.read(BOX, 100)).toEqual([]);
  });
});

describe("the built-in phrase", () => {
  const notesOf = (keys: readonly TakeKey[]) => [...new Set(keys.map((k) => k.note))];

  test("stays inside the box's range, by octaves", () => {
    const doc = structuredClone(preset("play_me")) as PatchDocument;
    const box = doc.blocks.find((b) => b.type === "keyboard")!;
    (box as { params: object }).params = { pitch_min: "C5", pitch_max: "C6" };
    const notes = notesOf(builtInPhrase(doc, 5));
    expect(Math.min(...notes)).toBeGreaterThanOrEqual(72);
    expect(Math.max(...notes)).toBeLessThanOrEqual(84);
    expect(notes.length).toBeGreaterThan(4); // a tune, not one clipped note
  });

  test("Held Unison, with its slow pull, gets long notes; Play Me a tune", () => {
    const length = (id: string) => {
      const [on, off] = builtInPhrase(preset(id), 5);
      return off!.at - on!.at;
    };
    expect(length("held_unison")).toBeGreaterThan(2);
    expect(length("play_me")).toBeCloseTo(0.4);
  });

  test("none for a Keyboard whose gate is loose (Butterfly Sings only transposes)", () => {
    expect(preset("butterfly_sings").blocks.some((b) => b.type === "keyboard")).toBe(true);
    expect(builtInPhrase(preset("butterfly_sings"), 5)).toEqual([]);
  });
});

describe("the export", () => {
  const FS = 48_000;
  const run = (patch: PatchDocument, seconds: number, played: TakeKey[] = []): RenderedExport =>
    renderExport({
      patch,
      catalog: catalogDocument,
      seconds,
      sampleRate: FS,
      played,
      phrase: builtInPhrase(patch, seconds),
    });
  const waiting = PRESETS.filter((p) =>
    p.patch.blocks.some(
      (b) => b.type === "keyboard" && p.patch.cables.some((c) => c.from === `${b.id}.gate`),
    ),
  ).map((p) => p.id);

  test("the presets that wait for keys are the ones we know", () => {
    expect(waiting).toEqual(expect.arrayContaining(["play_me", "held_unison", "road_on_the_keys"]));
  });

  test.each(waiting)("%s, never played, is not silent", (id) => {
    const out = run(preset(id), 5);
    expect(out.notes).toBe("phrase");
    expect(out.peak).toBeGreaterThan(0.1); // -20 dBFS; it was exactly 0 before
  });

  test("a patch that sounds by itself gets no invented notes", () => {
    const drone = structuredClone(preset("play_me")) as PatchDocument;
    const [out] = drone.blocks.filter((b) => BLOCK_SPECS[b.type].sink);
    (drone.blocks as object[]).push({ id: "drone", type: "dynamical", params: {} });
    (drone.cables as object[]).push({ from: "drone.out", to: "mix.in" });
    (drone.cables as { from: string; to: string }[]).find((c) => c.to === `${out!.id}.in`)!.to =
      "mix.in";
    (drone.blocks as object[]).push({ id: "mix", type: "sum", params: {} });
    (drone.cables as object[]).push({ from: "mix.out", to: `${out!.id}.in` });
    expect(run(drone, 3).notes).toBe("none");
    expect(run(preset("butterfly_sings"), 3).notes).toBe("none");
  });

  test("the visitor's notes land on exact frames, as in the engine's own offline render", () => {
    const played: TakeKey[] = [
      { ...key("noteOn", 57), at: 0 },
      { ...key("noteOn", 64), at: 0.3337 },
      { ...key("noteOff", 57), at: 0.3337 },
      { ...key("noteOff", 64), at: 0.9 },
    ];
    const out = run(preset("play_me"), 1.5, played);
    expect(out.notes).toBe("played");
    const direct = renderOffline(preset("play_me"), catalogDocument, {
      seconds: 1.5,
      sampleRate: FS,
      events: played.map((k) => ({ ...k, frame: Math.round(k.at * FS) })),
    });
    const peak = Math.max(
      ...[direct.left, direct.right].map((x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)),
    );
    expect(out.peak).toBe(peak);
    const ours = Buffer.concat(out.blocks);
    for (let i = 0; i < direct.left.length; i += 97) {
      expect(Math.abs(ours.readInt16LE(4 * i) / 32767 - direct.left[i]!)).toBeLessThan(1e-4);
    }
  });

  test("a patch that stays silent is reported as silent", () => {
    const muted = { ...preset("play_me"), cables: [] };
    expect(run(muted, 1).peak).toBeLessThan(SILENT_PEAK);
  });
});
