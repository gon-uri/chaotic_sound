/**
 * Accessibility: axe-core (a rule engine used by browser accessibility tools) checks the
 * editor and the Stage, and the test fails on any "serious" or "critical" violation.
 */

import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, openApp, test } from "./fixtures.ts";

/**
 * Known problems in the editor, found when this test was written (batch 2) and reported to
 * be fixed by their owners. Each is skipped by rule id; remove a line once it is fixed, and
 * never add one for new code.
 * - label-content-name-mismatch: the note button's name "Note: A3" does not contain its
 *   visible text "A3 220.0 Hz" (ui/NotePicker.tsx).
 * - nested-interactive: the "Classic value" tick is a button inside the knob's slider
 *   (ui/Knob.tsx).
 */
const KNOWN = ["label-content-name-mismatch", "nested-interactive"];

async function seriousViolations(page: Page, within?: string): Promise<string[]> {
  let axe = new AxeBuilder({ page }).disableRules(KNOWN);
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
