/**
 * Coupling and synchronization (ADR 0031): the lesson "Two become one" from the first step
 * to the closing card, the lock lamp of the preset Two Become One while it plays, the new
 * faces under axe in the three themes, and a phone with a voice's Drive row open. Always
 * silent (`?mute`); the fixture fails the test on any console error.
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

/** Type a value into the follower's Coupling readout (in percent). */
async function setCoupling(page: Page, percent: number): Promise<void> {
  await node(page, "follower").locator(".knob-manual", { hasText: "pulls" }).click();
  const input = node(page, "follower").locator(".knob-input");
  await input.fill(String(percent));
  await input.press("Enter");
}

/** Make a cable through the port's Connect-to menu (keyboard: works the same on a phone). */
async function cable(page: Page, from: string, to: string): Promise<void> {
  const [fb, fp] = from.split(".");
  const [tb, tp] = to.split(".");
  await page
    .locator(`.react-flow__handle.source[data-nodeid="${fb}"][data-handleid="${fp}"]`)
    .focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu", { name: /connect/i });
  await menu.getByRole("menuitem", { name: new RegExp(`connect to ${tb} ${tp}`, "i") }).click();
}

async function seriousViolations(page: Page, within?: string): Promise<string[]> {
  let axe = new AxeBuilder({ page });
  if (within) axe = axe.include(within);
  const result = await axe.analyze();
  return result.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id} (${v.nodes.length}): ${v.help} — ${v.nodes[0]?.target.join(" ")}`);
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

test("Two become one from the first step to the closing card", async ({ page }) => {
  test.setTimeout(120_000);
  await openApp(page, "&lesson=two-become-one");
  await expect(step(page)).toHaveText("Step 1 of 7");

  // 1. Play.
  await page.getByRole("button", { name: /^play$/i }).click();
  await doneThenNext(page);

  // 2. The cable from the leader's Sync to the follower's Drive opens the Drive row.
  await expect(step(page)).toHaveText("Step 2 of 7");
  await expect(node(page, "follower").locator(".coupling-rows")).toHaveCount(0);
  await cable(page, "leader.sync", "follower.drive");
  await expect(node(page, "follower").locator(".lock-meter")).toBeVisible();
  await expect(rail(page).getByRole("img", { name: /lock error/i })).toBeVisible();
  await doneThenNext(page);

  // 3. A weak pull: no lock.
  await setCoupling(page, 18);
  await doneThenNext(page);

  // 4. Past a third: COPYING within a few seconds.
  await expect(step(page)).toHaveText("Step 4 of 7");
  await setCoupling(page, 45);
  await expect(node(page, "follower").locator(".lock-word")).toHaveText("COPYING", {
    timeout: 10_000,
  });
  await doneThenNext(page, 10_000);

  // 5. Turned down, they part.
  await setCoupling(page, 15);
  await expect(node(page, "follower").locator(".lock-word")).not.toHaveText("COPYING", {
    timeout: 10_000,
  });
  await doneThenNext(page, 10_000);

  // 6. The lesson sets 80 %; through z there is no lock.
  await expect(step(page)).toHaveText("Step 6 of 7");
  await expect(node(page, "follower").locator(".knob-manual", { hasText: "pulls" })).toContainText(
    "80 %",
  );
  await node(page, "follower").getByRole("radio", { name: "z" }).click();
  await expect(status(page)).toContainText("✓");
  await page.waitForTimeout(3000);
  await expect(node(page, "follower").locator(".lock-word")).not.toHaveText("COPYING");
  await forward(page).click();

  // 7. Its name, then the closing card offers the next lesson.
  await expect(step(page)).toHaveText("Step 7 of 7");
  await expect(rail(page)).toContainText("Pecora");
  await forward(page).click();
  await expect(
    rail(page).getByRole("button", { name: /next lesson: chaos or noise/i }),
  ).toBeVisible();
  await page.getByRole("button", { name: /^stop$/i }).click();
});

test("the lock lamp lights in Two Become One while it plays", async ({ page }) => {
  test.setTimeout(60_000);
  await openApp(page);
  await loadPreset(page, "Two Become One");
  await page.getByRole("button", { name: /^play$/i }).click();
  // The triangle passes the threshold about 3 s into its 20 s cycle.
  const lamp = node(page, "follower").locator(".lamp.lock-lamp");
  await expect(lamp).toHaveAttribute("data-on", "on", { timeout: 15_000 });
  // The ghost: the leader's orbit is named on the follower's screen.
  await expect(
    node(page, "follower").getByRole("img", { name: /orbit of its leader/i }),
  ).toBeVisible();
  await page.getByRole("button", { name: /^stop$/i }).click();
});

for (const theme of ["phosphor", "neon", "paper"] as const) {
  test(`the coupling, Noise and Ring mod faces have no serious accessibility problems (${theme})`, async ({
    page,
  }) => {
    await page.addInitScript((name) => {
      localStorage.setItem("chaotic-sound:theme", name);
    }, theme);
    await openApp(page);
    for (const title of ["Two Become One", "Noise or Chaos", "Ring of Two"]) {
      await loadPreset(page, title);
      const play = page.getByRole("button", { name: /^play$/i });
      if (await play.isVisible()) await play.click();
      await page.waitForTimeout(600);
      expect(await seriousViolations(page, ".react-flow"), `${title} (${theme})`).toEqual([]);
    }
    await page.getByRole("button", { name: /^stop$/i }).click();
  });
}

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("a voice with its Drive row open fits, and the lesson rail is a sheet", async ({ page }) => {
    await openApp(page, "&lesson=two-become-one");
    await expect(rail(page)).toBeVisible();
    // The rail sits across the top on a phone and leaves the canvas below it.
    const sheet = await rail(page).boundingBox();
    expect(sheet!.width).toBeLessThanOrEqual(390);
    expect(sheet!.height).toBeLessThan(844 / 2 + 1);
    await page.evaluate(() => window.scrollTo(0, 0));
    const widths = await page.evaluate(() => ({
      page: document.documentElement.scrollWidth,
      window: window.innerWidth,
    }));
    expect(widths.page).toBeLessThanOrEqual(widths.window);
    await cable(page, "leader.sync", "follower.drive");
    const rows = node(page, "follower").locator(".coupling-rows");
    await expect(rows).toBeVisible();
    // Every row of the open Drive section stays inside the box.
    const box = (await node(page, "follower").boundingBox())!;
    const inner = (await rows.boundingBox())!;
    expect(inner.x).toBeGreaterThanOrEqual(box.x - 0.5);
    expect(inner.x + inner.width).toBeLessThanOrEqual(box.x + box.width + 0.5);
    expect(await seriousViolations(page, '.react-flow__node[data-id="follower"]')).toEqual([]);
  });
});
