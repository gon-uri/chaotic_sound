/**
 * Guided lessons (ADR 0027): the first lesson from start to end, a lesson opened from the
 * toolbar, and leaving and resuming. Always silent (`?mute`); the fixture fails the test on
 * any console error.
 */

import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { boxCount, expect, openApp, test } from "./fixtures.ts";

const rail = (page: Page) => page.getByRole("complementary", { name: /^lesson:/i });
const step = (page: Page) => rail(page).locator(".lesson-count");
const status = (page: Page) => rail(page).locator(".lesson-status");
const forward = (page: Page) => rail(page).getByRole("button", { name: /^(next|skip|finish)/i });
const play = (page: Page) => page.getByRole("button", { name: /^(play|stop)$/i });

/** Wait for the step's "done" line (a ✓), then go on. */
async function doneThenNext(page: Page, timeout = 5_000): Promise<void> {
  await expect(status(page)).toContainText("✓", { timeout });
  await forward(page).click();
}

test("What is chaos? from the first step to the closing card", async ({ page }) => {
  test.setTimeout(120_000);
  await openApp(page, "&lesson=what-is-chaos");
  await expect(rail(page)).toBeVisible();
  await expect(step(page)).toHaveText("Step 1 of 8");
  await expect(page.locator('.react-flow__node[data-id="twin_b"]')).toBeVisible();
  await forward(page).click();

  // 2. Press Play.
  await expect(step(page)).toHaveText("Step 2 of 8");
  await play(page).click();
  await doneThenNext(page);

  // 3. The twins part (about 8 s of sound); the distance plot is there.
  await expect(step(page)).toHaveText("Step 3 of 8");
  await expect(
    rail(page).getByRole("img", { name: /distance between the two orbits/i }),
  ).toBeVisible();
  await doneThenNext(page, 30_000);

  // 4. Exponential growth: nothing to do.
  await expect(step(page)).toHaveText("Step 4 of 8");
  await forward(page).click();

  // 5. Stop, then Play.
  await expect(step(page)).toHaveText("Step 5 of 8");
  await play(page).click();
  await expect(page.getByRole("button", { name: /^play$/i })).toBeVisible();
  await play(page).click();
  await doneThenNext(page);

  // 6. They part again.
  await expect(step(page)).toHaveText("Step 6 of 8");
  await doneThenNext(page, 30_000);

  // 7. The lesson's own button gives twin B a new seed (a normal edit).
  await expect(step(page)).toHaveText("Step 7 of 8");
  await rail(page)
    .getByRole("button", { name: /new start for b/i })
    .click();
  await doneThenNext(page);

  // 8. Lorenz, then the closing card.
  await expect(step(page)).toHaveText("Step 8 of 8");
  await forward(page).click();
  await expect(rail(page).getByText(/that is chaos\./i)).toBeVisible();
  await expect(
    rail(page).getByRole("button", { name: /next lesson: why is it in tune/i }),
  ).toBeVisible();
  await rail(page)
    .getByRole("button", { name: /stay and play/i })
    .click();
  await expect(rail(page)).toHaveCount(0);

  // The menu marks it finished.
  await page.getByRole("button", { name: /^lessons$/i }).click();
  await expect(page.getByRole("menuitem", { name: /what is chaos/i })).toContainText(/finished|✓/i);
  await play(page).click(); // stop the sound
});

test("a lesson opens from the toolbar", async ({ page }) => {
  await openApp(page);
  await page.getByRole("button", { name: /^lessons$/i }).click();
  await page.getByRole("menuitem", { name: /why is it in tune/i }).click();
  await expect(rail(page)).toBeVisible();
  await expect(rail(page)).toHaveAccessibleName(/why is it in tune/i);
  await expect(step(page)).toHaveText("Step 1 of 7");
  await expect.poll(() => boxCount(page)).toBe(2);
});

test("leave a lesson, resume it, and bring back the patch from before", async ({ page }) => {
  await openApp(page);
  const before = await boxCount(page);
  await page.getByRole("button", { name: /^lessons$/i }).click();
  await page.getByRole("menuitem", { name: /what is chaos/i }).click();
  await expect(step(page)).toHaveText("Step 1 of 8");
  await expect.poll(() => boxCount(page)).toBe(6);
  await forward(page).click();
  await forward(page).click(); // Skip "Press Play"
  await expect(step(page)).toHaveText("Step 3 of 8");

  await rail(page)
    .getByRole("button", { name: /^leave/i })
    .click();
  await expect(rail(page)).toHaveCount(0);

  // The menu offers to continue where we were.
  await page.getByRole("button", { name: /^lessons$/i }).click();
  const item = page.getByRole("menuitem", { name: /what is chaos/i });
  await expect(item).toContainText(/continue at step 3/i);
  await item.click();
  await expect(step(page)).toHaveText("Step 3 of 8");
  await rail(page)
    .getByRole("button", { name: /^leave/i })
    .click();

  // The patch from before the lesson comes back.
  await page.getByRole("button", { name: /^lessons$/i }).click();
  await page.getByRole("menuitem", { name: /bring back the patch/i }).click();
  await expect.poll(() => boxCount(page)).toBe(before);
});

test("the rail and the menu have no serious accessibility problems", async ({ page }) => {
  await openApp(page, "&lesson=what-is-chaos");
  await forward(page).click();
  await forward(page).click(); // the step with the distance plot
  await expect(rail(page).getByRole("img")).toBeVisible();
  const result = await new AxeBuilder({ page }).include(".lesson-rail").analyze();
  const serious = result.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.help} — ${v.nodes[0]?.target.join(" ")}`);
  expect(serious).toEqual([]);
  await page.getByRole("button", { name: /^lessons$/i }).click();
  const menu = await new AxeBuilder({ page }).include(".lesson-menu").analyze();
  expect(menu.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual(
    [],
  );
});

test("a lesson opens with every box beside the rail, on a slow computer too", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  // Chrome's own brake: every script takes six times as long. The systems a lesson needs and
  // the measures of its boxes then arrive late, in another order than on a fast computer.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
  const over = () =>
    page.evaluate(() => {
      const limit = document.querySelector(".lesson-rail")!.getBoundingClientRect().left;
      const boxes = [...document.querySelectorAll(".react-flow__node")];
      const out = boxes.filter((b) => {
        const r = b.getBoundingClientRect();
        return r.right > limit || r.left < 0;
      });
      return out.map((b) => b.getAttribute("data-id"));
    });
  for (const id of ["what-is-chaos", "section"]) {
    await openApp(page, `&lesson=${id}`);
    await expect(rail(page)).toBeVisible();
    await expect.poll(() => boxCount(page)).toBe(6);
    await page.waitForTimeout(3000); // whatever still moves the view has moved it
    expect(await over(), id).toEqual([]);
  }
});
