/**
 * Playing (ADR 0025): computer keys play the armed Keyboard box, and the Chaos box composes.
 * Real key presses (`page.keyboard`), so the events travel the page as a visitor's would.
 */

import type { Page } from "@playwright/test";
import { expect, openApp, test } from "./fixtures.ts";

/** File → Presets… → a card's Load button. */
async function loadPreset(page: Page, title: string): Promise<void> {
  await page.getByRole("button", { name: /file/i }).click();
  await page.getByRole("menuitem", { name: /^presets/i }).click();
  const gallery = page.getByRole("dialog");
  await gallery.getByRole("button", { name: new RegExp(`^Load ${title}`) }).click();
  await expect(gallery).toBeHidden();
}

test("computer keys play the armed Keyboard box", async ({ page }) => {
  await openApp(page);
  await loadPreset(page, "Keyboard Voice");
  // Loading a patch with one Keyboard box arms it: the status bar says so.
  await expect(page.locator(".armed-indicator")).toBeVisible();
  await page.getByRole("button", { name: /^play$/i }).click();

  const box = page.locator(".box-keyboard");
  const lamp = box.locator(".lamp").first();
  await expect(lamp).toHaveAttribute("data-on", "off");

  // A is C3, F is F3. Hold F: the readout names the note and the gate lamp lights.
  await page.keyboard.down("f");
  await expect(box.locator(".key-note")).toHaveText("F3");
  await expect(lamp).toHaveAttribute("data-on", "on");
  await page.keyboard.up("f");
  await expect(lamp).toHaveAttribute("data-on", "off");

  // While armed, A plays (C3) instead of opening the quick-add palette.
  await page.keyboard.down("a");
  await expect(box.locator(".key-note")).toHaveText("C3");
  await page.keyboard.up("a");
  await expect(page.locator(".quick-add")).toHaveCount(0);

  // Esc disarms: A is the quick-add shortcut again.
  await page.keyboard.press("Escape");
  await expect(page.locator(".armed-indicator")).toHaveCount(0);
  await page.keyboard.press("a");
  await expect(page.locator(".quick-add")).toBeVisible();
});

test("the very first tap on a key sounds, though the engine is still starting", async ({
  page,
}) => {
  await openApp(page);
  await loadPreset(page, "Keyboard Voice");
  await page.evaluate(() => {
    const g = globalThis as unknown as {
      peak: number;
      chaoticSoundProbes: {
        getProbe: (id: string) => { values: Record<string, number> } | undefined;
        onProbeFrame: (fn: () => void) => void;
      };
    };
    g.peak = 0;
    g.chaoticSoundProbes.onProbeFrame(() => {
      g.peak = Math.max(g.peak, g.chaoticSoundProbes.getProbe("out")?.values.level_l ?? 0);
    });
  });
  // Play and a quick tap, both before the browser has loaded the sound engine.
  await page.getByRole("button", { name: /^play$/i }).click();
  await page.keyboard.press("f");
  const peak = () => page.evaluate(() => (globalThis as unknown as { peak: number }).peak);
  await expect.poll(peak, { timeout: 10_000 }).toBeGreaterThan(0.01);
});

test("Endless Melody plays several notes on its own", async ({ page }) => {
  await openApp(page);
  await loadPreset(page, "Endless Melody");
  await page.getByRole("button", { name: /^play$/i }).click();
  const note = page.locator(".box-quantizer .quantizer-note");
  const seen = new Set<string>();
  // The composer rises about 2.5 times a second: in four seconds, several notes.
  for (let i = 0; i < 20; i++) {
    const text = (await note.textContent()) ?? "";
    if (/^[A-G]/.test(text)) seen.add(text); // a note name, not the "no note" placeholder
    await page.waitForTimeout(200);
  }
  expect(seen.size).toBeGreaterThan(2);
  // The Chaos box's section hint names its system.
  await expect(page.locator(".box-chaos .section-hint")).toContainText("Rössler");
});

test("on the Stage, armed keys still play and the Chaos box has a place", async ({ page }) => {
  await openApp(page);
  await loadPreset(page, "Endless Melody");
  await page.getByRole("button", { name: /^stage$/i }).click();
  const stage = page.getByRole("region", { name: /stage/i });
  await expect(stage.getByText(/composer/)).toBeVisible(); // the Chaos box ("Rössler · composer")
  await page.keyboard.press("Escape");
  await expect(stage).toBeHidden();

  await loadPreset(page, "Keyboard Voice");
  await page.getByRole("button", { name: /^play$/i }).click();
  await page.getByRole("button", { name: /^stage$/i }).click();
  await expect(stage).toBeVisible();
  await page.keyboard.down("g"); // G3
  // The editor stays mounted under the Stage: its Keyboard box shows the note.
  await expect(page.locator(".box-keyboard .key-note")).toHaveText("G3");
  await page.keyboard.up("g");
  await expect(stage).toBeVisible(); // letters went to the keyboard, not to the Stage
});
