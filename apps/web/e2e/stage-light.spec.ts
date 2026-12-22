/**
 * Light drawing (ADR 0048), in a Chrome told to draw 3D on the processor, as on a computer
 * without a graphics card: the Stage chooses light by itself and keeps moving.
 */

import type { Page } from "@playwright/test";
import { shareLink } from "./catalogHelpers.ts";
import { expect, test } from "./fixtures.ts";

test.use({
  launchOptions: {
    args: [
      "--autoplay-policy=no-user-gesture-required",
      "--disable-gpu",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  },
});

const FOUR = {
  format: "chaotic-sound-patch",
  version: 0,
  blocks: [
    ...["lorenz", "rossler", "chua", "rikitake"].map((system, i) => ({
      id: `v${i}`,
      type: "dynamical",
      params: { system, note: ["A2", "C3", "E3", "G3"][i], amp: 0.3 },
    })),
    { id: "mix", type: "sum", params: {} },
    { id: "out", type: "output", params: { volume: 0.3 } },
  ],
  cables: [
    ...[0, 1, 2, 3].map((i) => ({ from: `v${i}.out`, to: "mix.in" })),
    { from: "mix.out", to: "out.in" },
  ],
};

async function openStage(page: Page) {
  await page.goto(`./?mute&nowelcome&nosw#patch=${shareLink(FOUR)}`);
  await expect(page.locator(".screen-pending")).toHaveCount(0);
  await page.keyboard.press("s");
  const stage = page.getByRole("region", { name: /stage/i });
  await expect(stage.locator(".stage-canvas canvas")).toBeVisible();
  return stage;
}

const antialiased = (page: Page): Promise<boolean | undefined> =>
  page
    .locator(".stage-canvas canvas")
    .evaluate(
      (el) => (el as HTMLCanvasElement).getContext("webgl2")?.getContextAttributes()?.antialias,
    );

test("without a graphics card the Stage draws lightly by itself, and moves", async ({
  page,
}, info) => {
  const stage = await openStage(page);
  expect(await antialiased(page)).toBe(false); // light
  await page.keyboard.press("Space");
  await expect(stage.getByRole("button", { name: /^stop$/i })).toBeVisible();
  await page.waitForTimeout(3000);
  const fps = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let frames = 0;
        const t0 = performance.now();
        const tick = (): void => {
          frames++;
          const t = performance.now() - t0;
          if (t < 4000) requestAnimationFrame(tick);
          else resolve((frames * 1000) / t);
        };
        requestAnimationFrame(tick);
      }),
  );
  info.annotations.push({ type: "fps (4 voices, no graphics card)", description: fps.toFixed(1) });
  console.log(`stage: ${fps.toFixed(1)} frames per second with 4 voices, drawn by the processor`);
  // Measured on a busy laptop: full drawing 0.4, light 11 to 13 (with the machine 40 times
  // overloaded, still 3 to 6). The floor fails if the thick lines come back.
  expect(fps).toBeGreaterThan(1.5);
});
