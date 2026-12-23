/**
 * The page moves with the sound (ADR 0045): there is light in the cables while a patch plays,
 * and none when it is stopped, hidden behind the curtain, or silenced by a mute.
 */

import type { Page } from "@playwright/test";
import { shareLink } from "./catalogHelpers.ts";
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

/** Count what is drawn on the 2D canvases: `drawn(selector)` = calls on them in one second. */
async function countDrawing(page: Page): Promise<(selector: string) => Promise<number>> {
  await page.addInitScript(() => {
    const calls = new Map<HTMLCanvasElement, number>();
    Object.assign(window, { calls });
    const proto = CanvasRenderingContext2D.prototype;
    for (const name of ["clearRect", "fillRect"] as const) {
      const original = proto[name];
      proto[name] = function (this: CanvasRenderingContext2D, ...args) {
        calls.set(this.canvas, (calls.get(this.canvas) ?? 0) + 1);
        original.apply(this, args);
      };
    }
  });
  return (selector) =>
    page.evaluate(async (sel) => {
      const { calls } = window as unknown as { calls: Map<HTMLCanvasElement, number> };
      calls.clear();
      await new Promise((resolve) => setTimeout(resolve, 1000));
      let n = 0;
      for (const [canvas, count] of calls) if (canvas.matches(sel)) n += count;
      return n;
    }, selector);
}

test("switching on reduced motion during a visit reaches the cables and the screens", async ({
  page,
}) => {
  const drawn = await countDrawing(page);
  await openApp(page);
  await page.getByRole("button", { name: /^play$/i }).click();
  await expect.poll(() => lit(page)).toBeGreaterThan(200);
  // The screen of the voice clears its glass once per drawing, the cables' canvas too.
  const cables = await drawn(".cable-light");
  const screen = await drawn('[data-id="osc1"] canvas.screen:not(.meter)');
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".mark-dot")).toHaveCount(0);
  expect(await drawn(".cable-light")).toBeLessThan(0.5 * cables); // 10 a second, not 60
  expect(await drawn('[data-id="osc1"] canvas.screen:not(.meter)')).toBeLessThan(0.5 * screen);
});

test("nothing of the editor is drawn behind a full-screen page", async ({ page }) => {
  const drawn = await countDrawing(page);
  await openApp(page);
  await page.getByRole("button", { name: /^play$/i }).click();
  const editor = "canvas.screen, canvas.cable-light";
  await expect.poll(() => drawn(editor)).toBeGreaterThan(20);

  await page.keyboard.press("s");
  await expect(page.locator(".stage-canvas canvas")).toBeVisible();
  expect(await drawn(editor)).toBe(0);
  await page.keyboard.press("Escape");
  await expect(page.locator(".stage")).toHaveCount(0);
  expect(await drawn(editor)).toBeGreaterThan(20);

  await page.getByRole("button", { name: /atlas/i }).first().click();
  await expect(page.locator(".lx-overlay")).toBeVisible();
  expect(await drawn(editor)).toBe(0);
});

test("a knob forgets the cable's value when the cable is unplugged", async ({ page }) => {
  const patch = {
    format: "chaotic-sound-patch",
    version: 0,
    blocks: [
      { id: "wave", type: "modulator", params: {} },
      { id: "osc1", type: "dynamical", params: { system: "lorenz", note: "A2" } },
      { id: "out", type: "output", params: {} },
    ],
    cables: [
      { from: "wave.out", to: "osc1.param" },
      { from: "osc1.out", to: "out.in" },
    ],
  };
  await page.goto(`./?mute&nowelcome&nosw#patch=${shareLink(patch)}`);
  await page.getByRole("button", { name: /^play$/i }).click();
  const live = page.locator('[data-id="osc1"] .knob.driven .knob-livevalue');
  await expect(live).not.toHaveText("");
  await page.locator('.react-flow__edge[data-id*="wave.out"]').dispatchEvent("click");
  await page.keyboard.press("Delete");
  await expect(page.locator(".react-flow__edge")).toHaveCount(1);
  await expect(page.locator('[data-id="osc1"] .knob.driven')).toHaveCount(0);
  for (const text of await page.locator('[data-id="osc1"] .knob-livevalue').allTextContents()) {
    expect(text).toBe("");
  }
  for (const arc of await page.locator('[data-id="osc1"] .knob-live').all()) {
    await expect(arc).toHaveAttribute("d", "");
  }
});
