/**
 * Exports when the catalog arrives late (ADR 0032, ADR 0034): a WAV and a poster asked for
 * while their system's tables are still downloading wait for them, then come out whole.
 *
 * `&nosw`: no service worker, so every request reaches the network (and `page.route`).
 */

import { readFile } from "node:fs/promises";
import { holdSystems } from "./catalogHelpers.ts";
import { expect, openApp, test } from "./fixtures.ts";

test("a WAV exported before the patch's system has arrived waits for it", async ({ page }) => {
  const { asked, release } = await holdSystems(page);
  await openApp(page, "&nosw");
  await expect(page.locator(".screen-pending")).toContainText("Loading Rössler…");

  const downloading = page.waitForEvent("download", { timeout: 60_000 });
  await page
    .getByRole("button", { name: /export wav/i })
    .first()
    .click();
  await page.getByRole("button", { name: /export$/i }).click();
  // The render waits for Rössler: the button shows the progress at 0 meanwhile.
  await expect(page.getByRole("progressbar", { name: /export wav/i })).toHaveAttribute(
    "aria-valuenow",
    "0",
  );
  await page.waitForTimeout(500);
  expect(asked).toEqual(["rossler"]);
  release();
  const download = await downloading;
  const bytes = await readFile(await download.path());
  expect(bytes.subarray(0, 4).toString("ascii")).toBe("RIFF");
  expect(bytes.subarray(8, 12).toString("ascii")).toBe("WAVE");
  // 10 s of 16-bit stereo at 48 kHz, and not silence: some sample is far from zero.
  expect(bytes.length).toBeGreaterThan(10 * 48_000 * 2 * 2 * 0.9);
  const samples = new Int16Array(bytes.buffer, bytes.byteOffset + 44, 48_000);
  expect(Math.max(...samples.map(Math.abs))).toBeGreaterThan(1000);
  await expect(page.getByRole("progressbar")).toHaveCount(0);
});

test("a poster of an exhibit that arrived late is a whole PNG", async ({ page }) => {
  await openApp(page, "&nosw");
  await expect(page.locator(".screen-pending")).toHaveCount(0); // Rössler is here
  await page
    .locator('.react-flow__node[data-id="osc1"]')
    .getByRole("button", { name: /learn more/i })
    .click();
  const dialog = page.getByRole("dialog").first();
  const held = await holdSystems(page);
  // Lorenz, the previous exhibit, is not downloaded: its page waits.
  await dialog.getByRole("button", { name: "Previous system" }).click();
  await expect(dialog.getByRole("status")).toHaveText("Loading Lorenz…");
  await expect(dialog.getByRole("button", { name: "Poster" })).toHaveCount(0);
  held.release();
  await dialog.getByRole("button", { name: "Poster" }).click();
  const panel = page.getByRole("dialog", { name: "Attractor poster" });
  await panel.getByRole("button", { name: /^Portrait/ }).click();
  const save = panel.getByRole("link", { name: /save png/i });
  await expect(save).toBeVisible({ timeout: 30_000 });
  const downloading = page.waitForEvent("download");
  await save.click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/lorenz.*\.png$/i);
  const png = await readFile(await download.path());
  expect(png.subarray(1, 4).toString("ascii")).toBe("PNG");
  // A4 portrait at 300 dpi: 2480 × 3508 (the IHDR chunk holds width and height).
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([2480, 3508]);
  expect(held.asked).toEqual(["lorenz"]);
});
