/** Light drawing (ADR 0048): who draws, how slow is slow, and who has the last word. */

import { beforeEach, describe, expect, test, vi } from "vitest";
import { FrameJudge, isSoftwareRenderer, median } from "../src/graphics/quality.ts";

test("a processor that draws 3D is known by its name", () => {
  for (const name of [
    "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)",
    "llvmpipe (LLVM 15.0.7, 256 bits)",
    "Software Rasterizer",
    "ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0)",
  ])
    expect(isSoftwareRenderer(name)).toBe(true);
  for (const name of ["ANGLE (Apple, ANGLE Metal Renderer: Apple M2 Pro)", "Mali-G78", ""])
    expect(isSoftwareRenderer(name)).toBe(false);
});

describe("judging by the first seconds", () => {
  /** Feed frames of `ms` for `seconds`; true if the judge said "slow". */
  const feed = (j: FrameJudge, ms: number, seconds: number, playing = true): boolean => {
    let slow = false;
    for (let t = 0; t < seconds * 1000; t += ms) slow = j.frame(ms, playing) || slow;
    return slow;
  };

  test("the median of nothing, odd and even lists", () => {
    expect(median([])).toBeNaN();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
  });

  test("60 and 30 frames a second are fine, 20 is slow, one a second is slow", () => {
    expect(feed(new FrameJudge(), 16.7, 10)).toBe(false);
    expect(feed(new FrameJudge(), 33.4, 10)).toBe(false);
    expect(feed(new FrameJudge(), 50, 10)).toBe(true);
    expect(feed(new FrameJudge(), 1000, 10)).toBe(true);
  });

  test("a few long pauses do not count", () => {
    const j = new FrameJudge();
    let slow = false;
    for (let i = 0; i < 400; i++) slow = j.frame(i % 20 === 0 ? 300 : 16, true) || slow;
    expect(slow).toBe(false);
  });

  test("it looks again when the sound starts, and then stops looking", () => {
    const j = new FrameJudge();
    expect(feed(j, 16, 20, false)).toBe(false); // still: fast
    expect(j.done).toBe(false);
    expect(feed(j, 16, 6, true)).toBe(false);
    expect(j.done).toBe(true);
    expect(feed(j, 100, 20, true)).toBe(false); // later slowness is not the first seconds
  });
});

describe("the level", () => {
  // Each test gets a fresh copy of the module (it remembers what this visit has found).
  beforeEach(() => vi.resetModules());
  const fresh = () => import("../src/graphics/quality.ts");

  test("auto goes down once and stays down; the visitor can overrule it", async () => {
    const q = await fresh();
    expect(q.lightDrawing()).toBe(false);
    q.stepDown();
    expect(q.lightDrawing()).toBe(true);
    q.chooseQuality("full");
    expect(q.lightDrawing()).toBe(false);
    q.stepDown(); // slow frames do not overrule a choice…
    expect(q.lightDrawing()).toBe(false);
    q.stepDown(true); // …a graphics card that gave up does
    expect(q.lightDrawing()).toBe(true);
    q.chooseQuality("auto"); // still light: this visit has seen it is slow
    expect(q.lightDrawing()).toBe(true);
  });

  test("the choice is remembered, and storage that fails is not fatal", async () => {
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => void kept.set(k, v),
      removeItem: (k: string) => void kept.delete(k),
    });
    (await fresh()).chooseQuality("light");
    vi.resetModules();
    expect((await fresh()).useQuality.getState()).toMatchObject({
      choice: "light",
      level: "light",
    });
    vi.resetModules();
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
    });
    expect((await fresh()).useQuality.getState().choice).toBe("auto");
    vi.unstubAllGlobals();
  });
});
