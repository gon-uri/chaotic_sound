/**
 * What an export says (ADR 0051): it plays the notes the visitor played, and a silent render
 * is not saved without asking. (The built-in phrase is in smoke.spec.ts.)
 */

import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { shareLink } from "./catalogHelpers.ts";
import { expect, openApp, test } from "./fixtures.ts";

async function exportFiveSeconds(page: Page): Promise<void> {
  await page.getByRole("button", { name: /export wav/i }).click();
  await page.getByRole("radio", { name: /^5 s/ }).click();
  await page.getByRole("button", { name: /export$/i }).click();
}

test("an export plays the notes the visitor played", async ({ page }) => {
  await openApp(page, "&nosw");
  await page.getByRole("button", { name: /file/i }).click();
  await page.getByRole("menuitem", { name: /^presets/i }).click();
  await page.getByRole("button", { name: /^Load Play Me/ }).click();
  await expect(page.locator(".armed-indicator")).toBeVisible();
  // The first key starts the patch; two notes, then Stop.
  for (const key of ["f", "h"]) {
    await page.keyboard.down(key);
    await page.waitForTimeout(300);
    await page.keyboard.up(key);
  }
  await page.getByRole("button", { name: /^stop$/i }).click();

  const downloading = page.waitForEvent("download");
  await exportFiveSeconds(page);
  await downloading;
  await expect(page.getByText(/It plays the notes you last played/)).toBeVisible();
});

test("a silent export is not saved, and says so", async ({ page }) => {
  const silent = {
    format: "chaotic-sound-patch",
    version: 0,
    blocks: [
      { id: "voice", type: "dynamical", params: { system: "lorenz" } },
      { id: "out", type: "output", params: {} },
    ],
    cables: [], // the voice is not plugged in
  };
  await page.goto(`./?mute&nosw#patch=${shareLink(silent)}`);
  await expect(page.locator('.react-flow__node[data-id="voice"]')).toBeVisible();
  let downloads = 0;
  page.on("download", () => downloads++);
  await exportFiveSeconds(page);
  await expect(page.getByText(/Nothing was saved: the export is silent/)).toBeVisible();
  expect(downloads).toBe(0);
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save it anyway" }).click();
  const bytes = await readFile(await (await downloading).path());
  expect(bytes.length).toBe(44 + 5 * 48_000 * 4);
});
