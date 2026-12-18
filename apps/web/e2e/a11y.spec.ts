/**
 * Accessibility: axe-core (a rule engine used by browser accessibility tools) checks the
 * editor and the Stage, and the test fails on any "serious" or "critical" violation.
 */

import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, openApp, test } from "./fixtures.ts";

async function seriousViolations(page: Page, within?: string): Promise<string[]> {
  let axe = new AxeBuilder({ page });
  if (within) axe = axe.include(within);
  const result = await axe.analyze();
  return result.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id} (${v.nodes.length}): ${v.help} — ${v.nodes[0]?.target.join(" ")}`);
}

test("the editor has no serious accessibility problems", async ({ page }) => {
  await openApp(page);
  expect(await seriousViolations(page)).toEqual([]);
});

test("the Stage has no serious accessibility problems", async ({ page }) => {
  await openApp(page);
  await page.keyboard.press("s");
  await expect(page.getByRole("region", { name: /stage/i })).toBeVisible();
  expect(await seriousViolations(page, ".stage")).toEqual([]);
});

test("the playing boxes have no serious accessibility problems", async ({ page }) => {
  await openApp(page);
  // Play Me (a Keyboard and an Envelope), then Melody and Weather (Chaos, Sample & hold,
  // Quantizer), each checked while it plays.
  for (const title of ["Play Me", "Melody and Weather"]) {
    await page.getByRole("button", { name: /file/i }).click();
    await page.getByRole("menuitem", { name: /^presets/i }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: `Load ${title}`, exact: true })
      .click();
    await expect(page.getByRole("dialog")).toBeHidden();
    const play = page.getByRole("button", { name: /^play$/i });
    if (await play.isVisible()) await play.click();
    await page.waitForTimeout(500);
    expect(await seriousViolations(page), title).toEqual([]);
  }
});
