/**
 * The welcome as the page every visit starts on (ADR 0052): it opens again on the next visit,
 * not on a reload; it leads back to the visitor's own patch; every preset is on it; "Don't
 * show again" is kept; a lesson in the address is not covered. Always silent (`?mute`).
 */

import type { Page } from "@playwright/test";
import { boxCount, expect, test } from "./fixtures.ts";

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
