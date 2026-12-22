/**
 * The page moves with the sound (ADR 0045): there is light in the cables while a patch plays,
 * and none when it is stopped, hidden behind the curtain, or silenced by a mute.
 */

import type { Page } from "@playwright/test";
import { expect, openApp, test } from "./fixtures.ts";

/** Pixels of the cables' light that are not empty (a <canvas> under the boxes). */
const lit = (page: Page): Promise<number> =>
  page.locator("canvas.cable-light").evaluate((el) => {
    const c = el as HTMLCanvasElement;
    const { data } = c.getContext("2d")!.getImageData(0, 0, c.width, c.height);
    let n = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i]! > 0) n++;
    return n;
  });

test("the cables carry light only while they carry sound", async ({ page }) => {
  await openApp(page); // the default patch: one voice into the Output
  expect(await lit(page)).toBe(0);
  await page.getByRole("button", { name: /^play$/i }).click();
  await expect.poll(() => lit(page)).toBeGreaterThan(200);

  // A muted voice: its cable goes dark (and hollow), the patch still plays.
  await page.getByRole("button", { name: "Mute osc1" }).click();
  await expect(page.locator(".cable-muted")).toHaveCount(1);
  await expect.poll(() => lit(page)).toBe(0);
  await page.getByRole("button", { name: "Mute osc1" }).click();
  await expect.poll(() => lit(page)).toBeGreaterThan(200);

  await page.getByRole("button", { name: /^stop$/i }).click();
  await expect.poll(() => lit(page)).toBe(0);
});

test("the curtain hides the light with the cables", async ({ page }) => {
  await openApp(page, "&curtain");
  await page.getByRole("button", { name: /^play$/i }).click();
  await expect(page.locator(".app[data-playing]")).toHaveCount(1);
  // Long enough for a signal to have crossed the cable.
  await page.waitForTimeout(1500);
  expect(await lit(page)).toBe(0);
});

test("reduced motion: the light is there, and no jack blinks", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openApp(page);
  await page.getByRole("button", { name: /^play$/i }).click();
  await expect.poll(() => lit(page)).toBeGreaterThan(200);
  expect(await page.locator(".mark-dot").count()).toBe(0);
});
