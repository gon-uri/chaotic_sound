/** The now-playing card's pure parts (ADR 0050): stepping, "changed", folding, its room. */

import { readFileSync } from "node:fs";
import { normalizePatch } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { soundText, stepIndex } from "../src/nowplaying/browse.ts";
import { CARD, cardRect, isFolded } from "../src/nowplaying/nowPlayingStore.ts";
import { PRESETS } from "../src/presets/catalog.ts";
import { usePatchStore } from "../src/store/patchStore.ts";
import { SIDEWAYS_QUERY } from "../src/touch/layout.ts";

describe("previous, next, random", () => {
  test("the list is a ring; off the list, next is the first and previous the last", () => {
    const never = () => Number.NaN;
    expect(stepIndex(0, 5, "next", never)).toBe(1);
    expect(stepIndex(4, 5, "next", never)).toBe(0);
    expect(stepIndex(0, 5, "previous", never)).toBe(4);
    expect(stepIndex(-1, 5, "next", never)).toBe(0);
    expect(stepIndex(-1, 5, "previous", never)).toBe(4);
  });
  test("random reaches every other one and never the present one", () => {
    const seen = new Set<number>();
    for (let k = 0; k < 40; k++) seen.add(stepIndex(2, 5, "random", () => k / 40));
    expect([...seen].sort()).toEqual([0, 1, 3, 4]);
  });
});

describe("was the preset changed?", () => {
  test("a move is no change, a knob is, and undo takes it back", () => {
    const p = PRESETS.find((x) => x.id === "play_me")!;
    const store = usePatchStore.getState;
    const original = soundText(normalizePatch(p.patch));
    const changed = () => soundText(store().doc) !== original;
    store().load(structuredClone(p.patch), { kind: "preset", id: p.id });
    expect(changed()).toBe(false);
    store().moveBlock("lead", { x: 5, y: 5 });
    expect(changed()).toBe(false);
    store().setParam("lead", "tonality", 0.123);
    expect(changed()).toBe(true);
    store().undo();
    expect(changed()).toBe(false);
  });
  test("no preset looks changed right after it loads", () => {
    for (const p of PRESETS) {
      usePatchStore.getState().load(structuredClone(p.patch), { kind: "preset", id: p.id });
      expect(soundText(usePatchStore.getState().doc), p.id).toBe(
        soundText(normalizePatch(p.patch)),
      );
    }
  });
});

test("folded on a small canvas until the visitor chooses; the choice wins everywhere", () => {
  const big = { width: 1440, height: 814 };
  const small = { width: 1000, height: 600 };
  expect(isFolded(null, big)).toBe(false);
  expect(isFolded(null, small)).toBe(true);
  expect(isFolded(false, small)).toBe(false);
  expect(isFolded(true, big)).toBe(true);
  // It never reaches past the canvas.
  const r = cardRect({ width: 500, height: 600 }, false);
  expect(r.x + r.width).toBeLessThanOrEqual(500);
});

test("the CSS has the same numbers as the code", () => {
  const css = readFileSync(new URL("../src/nowplaying/nowplaying.css", import.meta.url), "utf8");
  expect(css).toContain(`@media ${SIDEWAYS_QUERY} {`);
  // The notices stand right of the open card.
  expect(css).toContain(`left: calc((${CARD.left + CARD.width}px + 100vw) / 2)`);
});
