/**
 * The face of the neuron (ADR 0042): the spike train of a Chaos box that runs Hindmarsh–Rose,
 * its counter of spikes per burst while the preset Neuron Drummer plays, the Spikes / Orbit
 * toggle, the faces under axe in the three themes, a phone; and the lesson "A neuron that
 * keeps time" through its first steps. Boxes are addressed by id. Always silent (`?mute`); the
 * fixture fails the test on any console error.
 */

import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, openApp, test } from "./fixtures.ts";

const rail = (page: Page) => page.getByRole("complementary", { name: /^lesson:/i });
const step = (page: Page) => rail(page).locator(".lesson-count");
const status = (page: Page) => rail(page).locator(".lesson-status");
const forward = (page: Page) => rail(page).getByRole("button", { name: /^(next|skip|finish)/i });
const node = (page: Page, id: string) => page.locator(`.react-flow__node[data-id="${id}"]`);

async function doneThenNext(page: Page, timeout = 5_000): Promise<void> {
  await expect(status(page)).toContainText("✓", { timeout });
  await forward(page).click();
}

async function loadPreset(page: Page, title: string): Promise<void> {
  await page.getByRole("button", { name: /file/i }).click();
  await page.getByRole("menuitem", { name: /^presets/i }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: new RegExp(`^Load ${title}`) })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();
}

async function seriousViolations(page: Page, within: string): Promise<string[]> {
  const result = await new AxeBuilder({ page }).include(within).analyze();
  return result.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id} (${v.nodes.length}): ${v.help} — ${v.nodes[0]?.target.join(" ")}`);
}

test("the Neuron Drummer's boxes show a spike train with a live count of spikes per burst", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await openApp(page, "&nosw");
  await loadPreset(page, "Neuron Drummer");
  for (const id of ["neuron", "spikes"]) {
    const face = node(page, id).locator(".neuron-screen");
    await expect(face.getByRole("img", { name: /spike train/i })).toBeVisible();
    await expect(face.getByRole("radio", { name: "Spikes" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  }
  await page.getByRole("button", { name: /^play$/i }).click();
  // The counter fills in while it plays: numbers of spikes, one per burst.
  const counts = node(page, "neuron").getByTestId("neuron-counts");
  await expect(counts).toContainText(/\d/, { timeout: 15_000 });
  await page.waitForTimeout(4000);
  const text = (await counts.textContent()) ?? "";
  const numbers = (text.match(/\d+/g) ?? []).map(Number);
  expect(numbers.length, text).toBeGreaterThan(1);
  for (const n of numbers) expect(n, text).toBeLessThan(40);

  // The orbit view stays reachable, and comes back.
  const neuron = node(page, "neuron");
  await neuron.getByRole("radio", { name: "Orbit" }).click();
  await expect(neuron.getByRole("img", { name: /spike train/i })).toHaveCount(0);
  await expect(neuron.getByTestId("neuron-counts")).toHaveCount(0);
  await expect(neuron.locator(".neuron-screen canvas")).toBeVisible();
  await neuron.getByRole("radio", { name: "Spikes" }).click();
  await expect(neuron.getByRole("img", { name: /spike train/i })).toBeVisible();
  await page.getByRole("button", { name: /^stop$/i }).click();
});

test("only a box that runs a burster gets the spike train", async ({ page }) => {
  await openApp(page, "&nosw");
  // The first patch has no neuron: no spike-train face anywhere.
  await expect(page.locator(".neuron-screen")).toHaveCount(0);
  await loadPreset(page, "Neuron Drummer");
  await expect(page.locator(".neuron-screen")).toHaveCount(2);
});

for (const theme of ["phosphor", "neon", "paper"] as const) {
  test(`the neuron's face has no serious accessibility problems (${theme})`, async ({ page }) => {
    await page.addInitScript((name) => {
      localStorage.setItem("chaotic-sound:theme", name);
    }, theme);
    await openApp(page, "&nosw");
    await loadPreset(page, "Neuron Drummer");
    await page.getByRole("button", { name: /^play$/i }).click();
    await page.waitForTimeout(1500);
    for (const id of ["neuron", "spikes"]) {
      expect(
        await seriousViolations(page, `.react-flow__node[data-id="${id}"]`),
        `${id} (${theme})`,
      ).toEqual([]);
    }
    await page.getByRole("button", { name: /^stop$/i }).click();
  });
}

test("A neuron that keeps time: the first steps, the widget, the roll and the drummer", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openApp(page, "&nosw&lesson=neuron");
  await expect(step(page)).toHaveText("Step 1 of 7");

  // 1. Play.
  await page.getByRole("button", { name: /^play$/i }).click();
  await doneThenNext(page);

  // 2. Eight beats of the gate (one burst every 0.6 s, sometimes two hits).
  await expect(step(page)).toHaveText("Step 2 of 7");
  await doneThenNext(page, 20_000);

  // 3. The line down to 30 %.
  await expect(step(page)).toHaveText("Step 3 of 7");
  await node(page, "neuron").locator(".knob-manual", { hasText: "%" }).click();
  const input = node(page, "neuron").locator(".knob-input");
  await input.fill("30");
  await input.press("Enter");
  await doneThenNext(page);

  // 4. The picture of many bursts.
  await expect(step(page)).toHaveText("Step 4 of 7");
  const widget = rail(page).getByTestId("burst-rhythm");
  await expect(widget).toBeVisible();
  await expect(widget).toHaveAttribute("aria-label", /vary by \d+ %/, { timeout: 10_000 });
  await forward(page).click();

  // 5. Turning the current (skipped here: the widget follows the knob).
  await expect(step(page)).toHaveText("Step 5 of 7");
  await expect(rail(page).getByTestId("burst-rhythm")).toBeVisible();
  await forward(page).click();

  // 6. The section on x: a roll.
  await expect(step(page)).toHaveText("Step 6 of 7");
  await node(page, "neuron").getByRole("radio", { name: "x" }).click();
  await doneThenNext(page);

  // 7. The Neuron Drummer: two neurons, the hat back on.
  await expect(step(page)).toHaveText("Step 7 of 7");
  await expect(node(page, "spikes").locator(".neuron-screen")).toBeVisible();
  await expect(node(page, "neuron").locator(".knob-manual", { hasText: "%" })).toContainText(
    "30 %",
  );
  await page.getByRole("button", { name: /^stop$/i }).click();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

  test("the lesson's rail and the neuron's face fit", async ({ page }) => {
    await openApp(page, "&nosw&lesson=neuron");
    await expect(rail(page)).toBeVisible();
    const sheet = (await rail(page).boundingBox())!;
    expect(sheet.width).toBeLessThanOrEqual(375);
    const widths = await page.evaluate(() => ({
      page: document.documentElement.scrollWidth,
      window: window.innerWidth,
    }));
    expect(widths.page).toBeLessThanOrEqual(widths.window);
    // The face's toggle and counter stay inside the box.
    // (Measured in one go, after the lazy face has loaded: the canvas may still be moving.)
    await expect(node(page, "neuron").locator(".neuron-bar")).toBeVisible();
    const inside = await node(page, "neuron").evaluate((el) => {
      const box = el.getBoundingClientRect();
      return [".neuron-bar", ".neuron-counts", ".neuron-face canvas"].map((s) => {
        const r = el.querySelector(s)!.getBoundingClientRect();
        return [s, r.left >= box.left - 0.5 && r.right <= box.right + 0.5];
      });
    });
    for (const [what, ok] of inside) expect(ok, String(what)).toBe(true);
    expect(await seriousViolations(page, '.react-flow__node[data-id="neuron"]')).toEqual([]);
  });
});
