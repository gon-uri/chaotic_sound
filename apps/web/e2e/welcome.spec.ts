/**
 * The welcome as the page every visit starts on (ADR 0052): it opens again on the next visit,
 * not on a reload; it leads back to the visitor's own patch; every preset is on it; "Don't
 * show again" is kept; a lesson in the address is not covered. Always silent (`?mute`).
 */

import type { Page } from "@playwright/test";
import { shareLink } from "./catalogHelpers.ts";
import { boxCount, expect, test } from "./fixtures.ts";

/** A patch of three boxes, for a share link. */
const LINKED = {
  format: "chaotic-sound-patch",
  version: 0,
  blocks: [
    { id: "keys", type: "keyboard", params: {} },
    { id: "osc", type: "dynamical", params: { system: "rossler" } },
    { id: "out", type: "output", params: {} },
  ],
  cables: [{ from: "osc.out", to: "out.in" }],
};
const welcome = (page: Page) => page.getByTestId("welcome");

test("every visit starts there, and the way back leads to the visitor's own patch", async ({
  page,
}) => {
  await page.goto("./?mute");
  // A first visit has nothing to go back to.
  await expect(welcome(page).locator(".wl-card")).toHaveCount(6);
  await expect(page.getByRole("button", { name: /continue with your patch/i })).toHaveCount(0);
  await welcome(page).locator(".wl-card").first().click();
  await expect(welcome(page)).toBeHidden();
  const boxes = await boxCount(page);

  await page.reload(); // the same visit
  await expect.poll(() => boxCount(page)).toBe(boxes);
  await expect(welcome(page)).toBeHidden();

  const next = await page.context().newPage(); // another tab: another visit
  await next.goto("./?mute");
  await next.getByRole("button", { name: /continue with your patch/i }).click();
  await expect(welcome(next)).toBeHidden();
  await expect.poll(() => boxCount(next)).toBe(boxes);

  // The logo leads back to it; "Don't show again" is kept for later visits.
  await next.getByRole("button", { name: /the welcome page/i }).click();
  await welcome(next)
    .getByRole("button", { name: /don't show again/i })
    .click();
  await next.close();
  const last = await page.context().newPage();
  await last.goto("./?mute");
  await expect.poll(() => boxCount(last)).toBe(boxes);
  await expect(welcome(last)).toBeHidden();
});

test("every preset is on it: a tag, a card, the sound", async ({ page }) => {
  await page.goto("./?mute");
  const all = page.getByRole("button", { name: /all \d+ presets/i });
  const total = Number(/\d+/.exec((await all.textContent())!)![0]);
  await all.click();
  await expect(page.getByRole("heading", { name: "Every preset" })).toBeFocused();
  const cards = welcome(page).locator(".pg-card");
  await expect(cards).toHaveCount(total);
  await welcome(page).getByRole("button", { name: "drone", exact: true }).click();
  await expect.poll(() => cards.count()).toBeLessThan(total);
  await welcome(page).getByRole("button", { name: "Load and play Weather Pad" }).click();
  await expect(welcome(page)).toBeHidden();
  await expect(page.getByRole("button", { name: /^stop$/i })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Now playing" })).toContainText(
    /weather pad/i,
  );
});

test("a lesson in the address is not covered", async ({ page }) => {
  await page.goto("./?mute&lesson=order");
  await expect(page.getByText(/step 1 of/i)).toBeVisible();
  await expect(welcome(page)).toBeHidden();
});

test("Start with one voice over an unchanged patch is one Undo away", async ({ page }) => {
  await page.goto("./?mute");
  await welcome(page).locator(".wl-card").first().click();
  await expect(welcome(page)).toBeHidden();
  const boxes = await boxCount(page);
  const next = await page.context().newPage();
  await next.goto("./?mute");
  await next.getByRole("button", { name: /start with one voice/i }).click();
  await expect.poll(() => boxCount(next)).toBe(2);
  await next.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => boxCount(next)).toBe(boxes);
});

test("after a choice Space plays and stops; it does not press the logo again", async ({ page }) => {
  await page.goto("./?mute");
  await expect(welcome(page)).toBeVisible(); // before it is drawn nothing hears the key
  await page.keyboard.press("Escape");
  await page.locator("button.brand").click();
  await welcome(page).locator(".wl-card").first().click();
  await expect(page.getByRole("button", { name: /^stop$/i })).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: /^play$/i })).toBeVisible();
  await expect(welcome(page)).toBeHidden();
});

test("the language switch keeps a visitor on the welcome they came back to", async ({ page }) => {
  await page.goto("./?mute");
  await expect(welcome(page)).toBeVisible(); // before it is drawn nothing hears the key
  await page.keyboard.press("Escape");
  await page.locator("button.brand").click();
  await welcome(page)
    .getByRole("radio", { name: /español/i })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(welcome(page)).toBeVisible();
});

test("a patch that cannot be read is told when the welcome closes", async ({ page }) => {
  await page.goto("./?mute");
  await page.evaluate(() => {
    localStorage.setItem("chaotic-sound:patch", '{"version":9,"blocks":[],"cables":[]}');
  });
  const next = await page.context().newPage();
  await next.goto("./?mute");
  await expect(welcome(next)).toBeVisible();
  await expect(next.getByText(/could not be read/i)).toHaveCount(0);
  await next.keyboard.press("Escape");
  await expect(next.getByText(/could not be read/i)).toBeVisible();
});

test("a patch link: no welcome, nor after a reload; one pasted later closes it", async ({
  page,
}) => {
  const hash = `#patch=${shareLink(LINKED)}`;
  await page.goto(`./?mute&nosw${hash}`);
  await expect.poll(() => boxCount(page)).toBe(3);
  await expect(welcome(page)).toBeHidden();
  await page.reload();
  await expect.poll(() => boxCount(page)).toBe(3);
  await expect(welcome(page)).toBeHidden();
  await page.locator("button.brand").click();
  await expect(welcome(page)).toBeVisible();
  await page.evaluate((h) => {
    location.hash = h;
  }, hash);
  await expect(welcome(page)).toBeHidden();
});

test("a preset chosen during a lesson ends the lesson", async ({ page }) => {
  await page.goto("./?mute&lesson=order");
  await expect(page.locator(".lesson-rail")).toBeVisible();
  await page.locator("button.brand").click();
  await welcome(page).locator(".wl-card").first().click();
  await expect(page.locator(".lesson-rail")).toHaveCount(0);
});
