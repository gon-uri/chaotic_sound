/**
 * Voices that pull each other (ADR 0039, ADR 0041): drawing a loop by hand (both cables,
 * undo), the state words of a driven voice changing with its Coupling, the first steps of
 * the lesson "Huygens' clocks", and its faces under axe in the three themes. Always silent
 * (`?mute`); the fixture fails the test on any console error. Boxes are addressed by id.
 */

import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, openApp, test } from "./fixtures.ts";

const rail = (page: Page) => page.getByRole("complementary", { name: /^lesson:/i });
const step = (page: Page) => rail(page).locator(".lesson-count");
const status = (page: Page) => rail(page).locator(".lesson-status");
const forward = (page: Page) => rail(page).getByRole("button", { name: /^(next|skip|finish)/i });
const node = (page: Page, id: string) => page.locator(`.react-flow__node[data-id="${id}"]`);
const word = (page: Page, id: string) => node(page, id).locator(".lock-word");

/** Type a value into a voice's Coupling readout (in percent). */
async function setCoupling(page: Page, id: string, percent: number): Promise<void> {
  await node(page, id).locator(".knob-manual", { hasText: "pulls" }).click();
  const input = node(page, id).locator(".knob-input");
  await input.fill(String(percent));
  await input.press("Enter");
}

/** Make a cable through the port's Connect-to menu. */
async function cable(page: Page, from: string, to: string): Promise<void> {
  const [fb, fp] = from.split(".");
  const [tb, tp] = to.split(".");
  await page
    .locator(`.react-flow__handle.source[data-nodeid="${fb}"][data-handleid="${fp}"]`)
    .focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu", { name: /connect/i });
  // A generous wait: under a full parallel run the menu can take seconds to open.
  await menu
    .getByRole("menuitem", { name: new RegExp(`connect to ${tb} ${tp}`, "i") })
    .click({ timeout: 20_000 });
  await expect(menu).toBeHidden();
}

test("draw a loop by hand: both voices get a Step row; undo takes one cable back", async ({
  page,
}) => {
  test.setTimeout(60_000);
  // Two become one: two Lorenz voices on A3, no cables between them yet.
  await openApp(page, "&lesson=two-become-one");
  await expect(node(page, "leader").locator(".step-face")).toHaveCount(0);
  await cable(page, "leader.sync", "follower.drive");
  await expect(node(page, "follower").locator(".lock-meter")).toBeVisible();
  // The second cable closes the loop: allowed, and now both voices have a partner.
  await cable(page, "follower.sync", "leader.drive");
  await expect(node(page, "leader").locator(".step-face")).toBeVisible();
  await expect(node(page, "follower").locator(".step-face")).toBeVisible();
  await expect(node(page, "leader").locator(".step-face")).toHaveAttribute(
    "aria-label",
    /follower/,
  );
  // Undo removes the second cable: the leader has no Drive rows again.
  await page.getByRole("button", { name: /^undo$/i }).click();
  await expect(node(page, "leader").locator(".lock-meter")).toHaveCount(0);
  await expect(node(page, "follower").locator(".lock-meter")).toBeVisible();
  await page.getByRole("button", { name: /^redo$/i }).click();
  await expect(node(page, "leader").locator(".step-face")).toBeVisible();
});

test("the state words follow the Coupling: free, then copying", async ({ page }) => {
  test.setTimeout(60_000);
  await openApp(page, "&lesson=two-become-one");
  await cable(page, "leader.sync", "follower.drive");
  await cable(page, "follower.sync", "leader.drive");
  // The leader's Coupling starts at 50 % (the default), which locks the pair within a moment of
  // Play: "free" would then be a state that a slow computer never gets to show.
  await setCoupling(page, "leader", 0);
  await page.getByRole("button", { name: /^play$/i }).click();
  await expect(word(page, "follower")).toHaveText("free", { timeout: 8_000 });
  // Two Lorenz voices in unison pulling each other at 50 %: one orbit (measured: copying).
  await setCoupling(page, "follower", 50);
  await setCoupling(page, "leader", 50);
  await expect(word(page, "follower")).toHaveText("COPYING", { timeout: 10_000 });
  await expect(node(page, "follower").locator(".lock-lamp")).toHaveAttribute("data-on", "on");
  // Not checked: turned back to 0, a copied pair parts only when its tiny remaining error has
  // grown (seconds to never, varying run to run), so no fixed wait is honest.
  await page.getByRole("button", { name: /^stop$/i }).click();
});

test("Huygens' clocks: the first steps", async ({ page }) => {
  test.setTimeout(90_000);
  await openApp(page, "&lesson=huygens-clocks");
  await expect(step(page)).toHaveText("Step 1 of 7");
  await expect(rail(page).getByRole("img", { name: /keep step/i })).toBeVisible();

  // 1. Play: two free clocks, beating.
  await page.getByRole("button", { name: /^play$/i }).click();
  await expect(status(page)).toContainText("✓", { timeout: 5_000 });
  await expect(word(page, "left")).toHaveText("free", { timeout: 5_000 });
  await expect(node(page, "left").locator(".step-detail")).toContainText("beating");
  await forward(page).click();

  // 2. Pull left: the beating stops, left keeps step at right's pitch.
  await expect(step(page)).toHaveText("Step 2 of 7");
  await setCoupling(page, "left", 15);
  await expect(status(page)).toContainText("✓", { timeout: 10_000 });
  await expect(word(page, "left")).toHaveText("in step");
  await expect(node(page, "left").locator(".lock-lamp")).toHaveAttribute("data-on", "step");
  await expect(node(page, "left").locator(".step-detail")).toContainText("1:1 with right");
  await forward(page).click();

  // 3. Who gave way?
  await expect(step(page)).toHaveText("Step 3 of 7");
  await rail(page)
    .getByRole("button", { name: /^left$/i })
    .click();
  await expect(status(page)).toContainText("✓");
  await page.getByRole("button", { name: /^stop$/i }).click();
});

for (const theme of ["phosphor", "neon", "paper"] as const) {
  test(`the Step rows and the tongue have no serious accessibility problems (${theme})`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.addInitScript((name) => {
      localStorage.setItem("chaotic-sound:theme", name);
    }, theme);
    await openApp(page, "&lesson=huygens-clocks");
    await page.getByRole("button", { name: /^play$/i }).click();
    await setCoupling(page, "left", 15);
    await expect(word(page, "left")).toHaveText("in step", { timeout: 10_000 });
    const result = await new AxeBuilder({ page }).include(".react-flow").include("aside").analyze();
    const serious = result.violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => `${v.id} (${v.nodes.length}): ${v.help} — ${v.nodes[0]?.target.join(" ")}`);
    expect(serious, theme).toEqual([]);
    await page.getByRole("button", { name: /^stop$/i }).click();
  });
}
