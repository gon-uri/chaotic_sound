/**
 * The main journey through the editor, as a first-time visitor would take it: the default
 * patch, adding a box and a cable, playing, turning a knob, undo and redo, an example, a
 * WAV export, Learn more and the Atlas, and the three themes.
 */

import { readFile } from "node:fs/promises";
import { boxCount, expect, openApp, test } from "./fixtures.ts";

test("the main journey through the editor", async ({ page }) => {
  await openApp(page);

  // The default patch: a dynamical box and the output.
  await expect.poll(() => boxCount(page)).toBe(2);

  // Add a modulator from the Add menu: a new box (React Flow node) appears.
  const ids = () =>
    page
      .locator(".react-flow__node")
      .evaluateAll((els) => els.map((e) => e.getAttribute("data-id") ?? ""));
  const before = await ids();
  await page.getByRole("button", { name: /add/i }).first().click();
  await page.getByRole("menuitem", { name: /modulator/i }).click();
  await expect.poll(() => boxCount(page)).toBe(3);
  const modId = (await ids()).find((id) => !before.includes(id));

  // Connect it: drag from its output to the dynamical box's Param input. React Flow marks
  // every port with data-nodeid / data-handleid, which do not depend on the layout.
  const from = page.locator(`[data-nodeid="${modId}"][data-handleid="out"]`);
  const to = page.locator('[data-nodeid="osc1"][data-handleid="param"]');
  await from.dragTo(to);
  await expect(page.getByText(/2 cables/)).toBeVisible();

  // Play: the engine runs (the status bar shows its sample rate, the time advances, and
  // a live screen moves).
  await page.getByRole("button", { name: /^(play|stop)$/i }).click();
  await expect(page.getByText(/\d{4,6} Hz/)).toBeVisible();
  const elapsed = page.getByRole("timer", { name: /elapsed/i });
  const t0 = await elapsed.textContent();
  await expect.poll(() => elapsed.textContent()).not.toBe(t0);
  const screen = page.locator("canvas.screen").first();
  const shot0 = await screen.screenshot();
  await expect.poll(async () => (await screen.screenshot()).equals(shot0)).toBe(false);

  // Turn a knob with the keyboard: its value moves.
  const knob = page.locator('[data-id="osc1"]').getByRole("slider").first();
  const start = await knob.getAttribute("aria-valuenow");
  await knob.focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  // Both steps of 0.01: read after the first one only, `after` would be a value on the way.
  await expect
    .poll(async () => Number(await knob.getAttribute("aria-valuenow")) - Number(start))
    .toBeCloseTo(0.02, 3);
  const after = await knob.getAttribute("aria-valuenow");

  // Undo brings the knob back, redo moves it again.
  const undo = page.getByRole("button", { name: /^undo/i });
  const redo = page.getByRole("button", { name: /^redo/i });
  while ((await knob.getAttribute("aria-valuenow")) !== start && (await undo.isEnabled())) {
    await undo.click();
  }
  await expect(knob).toHaveAttribute("aria-valuenow", start ?? "");
  while ((await knob.getAttribute("aria-valuenow")) !== after && (await redo.isEnabled())) {
    await redo.click();
  }
  await expect(knob).toHaveAttribute("aria-valuenow", after ?? "");

  // Stop.
  await page.getByRole("button", { name: /^(play|stop)$/i }).click();

  // Load a preset: File → Presets… opens the gallery; a card's main button loads its patch.
  await page.getByRole("button", { name: /file/i }).click();
  await page.getByRole("menuitem", { name: /^presets/i }).click();
  const gallery = page.getByRole("dialog");
  await expect(gallery).toBeVisible();
  await gallery.getByRole("button", { name: /^Load Chaotic Chord/ }).click();
  await expect(gallery).toBeHidden();
  await expect.poll(() => boxCount(page)).toBeGreaterThan(4);

  // Export a WAV: a real RIFF/WAVE file of plausible size (10 s of 16-bit stereo or more).
  // The Output box's button opens a small panel (the length); its Export button renders.
  const downloading = page.waitForEvent("download", { timeout: 60_000 });
  await page
    .getByRole("button", { name: /export wav/i })
    .first()
    .click();
  await page.getByRole("button", { name: /export$/i }).click();
  const download = await downloading;
  const path = await download.path();
  const bytes = await readFile(path);
  expect(bytes.subarray(0, 4).toString("ascii")).toBe("RIFF");
  expect(bytes.subarray(8, 12).toString("ascii")).toBe("WAVE");
  expect(bytes.length).toBeGreaterThan(10 * 44_100 * 2 * 2 * 0.9);

  // Learn more about a box, then the Atlas.
  await page
    .getByRole("button", { name: /learn more/i })
    .first()
    .click();
  const exhibit = page.getByRole("dialog");
  await expect(exhibit).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(exhibit).toBeHidden();
  await page.getByRole("button", { name: /atlas/i }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();

  // The three themes, in the toolbar's Settings.
  await page.getByRole("button", { name: /^settings$/i }).click();
  for (const theme of ["Neon", "Paper", "Phosphor"]) {
    await page.getByRole("radio", { name: theme }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme.toLowerCase());
  }
});

test("the toolbar fits every window width, from a phone to a wide desktop", async ({ page }) => {
  await openApp(page);
  for (const width of [
    1600, 1561, 1560, 1501, 1500, 1461, 1460, 1440, 1366, 1346, 1345, 1311, 1310, 1300, 1280, 1241,
    1240, 1200, 1131, 1130, 1120, 1100, 1024, 900, 801, 800, 600, 390,
  ]) {
    await page.setViewportSize({ width, height: 800 });
    const sizes = await page.evaluate(() => ({
      toolbar: document.querySelector(".toolbar")?.scrollWidth ?? 0,
      page: document.documentElement.scrollWidth,
      // The name of the page is whole, or not there at all.
      name:
        (document.querySelector(".brand")?.scrollWidth ?? 0) -
        (document.querySelector(".brand")?.clientWidth ?? 0),
    }));
    expect(sizes.name, `the name is cut at ${width} px`).toBeLessThanOrEqual(0);
    expect(sizes.toolbar, `toolbar at ${width} px`).toBeLessThanOrEqual(width);
    expect(sizes.page, `page at ${width} px`).toBeLessThanOrEqual(width);
  }
});
