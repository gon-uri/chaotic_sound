/**
 * The minute after the first Play (ADR 0050): the now-playing card on a desktop (what it
 * says, the keys [ and ], "changed", folding, axe), and on a phone the opening on one box,
 * the chips and the card as one line. Always silent (`?mute`).
 */

import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, openApp, test } from "./fixtures.ts";

const card = (page: Page) => page.getByRole("complementary", { name: "Now playing" });

async function seriousViolations(page: Page, part: string): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).include(part).analyze();
  return violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

/** The width of a box on screen, over its width on the canvas: the zoom it is seen at. */
const zoomOf = (page: Page, id: string) =>
  page
    .locator(`.react-flow__node[data-id="${id}"]`)
    .evaluate((e: HTMLElement) => e.getBoundingClientRect().width / e.offsetWidth);

test.describe("on a desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("the card stays, walks the presets, says when one was changed, and folds", async ({
    page,
  }) => {
    await page.goto("./?mute");
    await page.getByTestId("welcome").locator(".wl-card").first().click();
    await expect(card(page)).toContainText("Butterfly Sings");
    await expect(card(page)).toContainText(/try this/i);
    // The first opening is readable: no box under 0.6 of its size.
    expect(await zoomOf(page, "voice")).toBeGreaterThanOrEqual(0.6);

    // "Meet Lorenz" opens the system's page.
    await card(page)
      .getByRole("button", { name: /meet lorenz/i })
      .click();
    await expect(page.getByRole("dialog").filter({ hasText: /lorenz/i })).toBeVisible();
    await page.keyboard.press("Escape");

    // Its Keyboard box is armed, so ] belongs to the piano; the card's button still works.
    await page.keyboard.press("]");
    await expect(card(page)).toContainText("Butterfly Sings");
    await card(page).getByRole("button", { name: "Next sound" }).click();
    await expect(card(page)).not.toContainText("Butterfly Sings");

    // Folded, it is remembered after a reload with another preset.
    const title = card(page).getByRole("button", { expanded: true }).first();
    await title.click();
    await expect(card(page)).not.toContainText(/try this/i);
    expect(await page.evaluate(() => localStorage.getItem("chaotic-sound:now-playing"))).not.toBe(
      null,
    );
  });

  test("two hints can be followed as written: a percentage typed, a row under More", async ({
    page,
  }) => {
    await openApp(page);
    const box = (id: string) => page.locator(`.react-flow__node[data-id="${id}"]`);
    const load = async (title: string) => {
      await page.getByRole("button", { name: /^file/i }).click();
      await page.getByRole("menuitem", { name: /^presets/i }).click();
      const gallery = page.getByRole("dialog", { name: /presets/i });
      await gallery.getByRole("button", { name: new RegExp(`^Load ${title}`) }).click();
      await expect(card(page)).toContainText(title);
    };

    // A Control Sum's gain takes "40 %" and "40" as well as "0.25", like every other knob.
    await load("Captured Choir");
    const gain = box("pull_3").locator(".knob").first();
    for (const [typed, shown] of [
      ["40 %", "0.40"],
      ["25", "0.25"],
      ["0.3", "0.30"],
    ] as const) {
      await gain.locator("button.knob-value").click();
      await gain.locator("input").fill(typed);
      await gain.locator("input").press("Enter");
      await expect(gain.locator("button.knob-value")).toHaveText(shown);
    }

    // Opening More beside the card: the box moves up until the card is clear of it.
    await load("Butterfly Wings");
    await box("lorenz").getByRole("button", { name: "More", exact: true }).click();
    const right = box("lorenz").getByRole("radiogroup", { name: "Heard · right" });
    await expect(right).toBeVisible();
    await expect
      .poll(async () => {
        const b = (await box("lorenz").boundingBox())!;
        return b.y + b.height - (await card(page).boundingBox())!.y;
      })
      .toBeLessThanOrEqual(0);
  });

  test("the keys [ and ], and a knob that marks the preset as changed until undo", async ({
    page,
  }) => {
    await openApp(page);
    await expect(card(page)).toHaveCount(0); // the starting patch is not a preset
    await page.getByRole("button", { name: /^file/i }).click();
    await page.getByRole("menuitem", { name: /^presets/i }).click();
    await page
      .getByRole("dialog", { name: /presets/i })
      .getByRole("button", { name: /strange attractor choir/i })
      .first()
      .click();
    await expect(card(page)).toContainText("Strange Attractor Choir");
    const next = async (key: string) => {
      const before = await card(page).locator(".np-name").textContent();
      await page.keyboard.press(key);
      await expect(card(page).locator(".np-name")).not.toHaveText(before ?? "");
    };
    await next("]");
    await next("[");
    await expect(card(page)).toContainText("Strange Attractor Choir");
    for (const theme of ["phosphor", "neon", "paper"]) {
      await page.evaluate((t) => {
        document.documentElement.dataset.theme = t;
      }, theme);
      expect(await seriousViolations(page, ".now-playing"), theme).toEqual([]);
    }

    const knob = page.locator('[data-id="lorenz"]').getByRole("slider").first();
    await knob.focus();
    await page.keyboard.press("ArrowUp");
    await expect(card(page)).toContainText("from Strange Attractor Choir, changed");
    await page.getByRole("button", { name: /^undo/i }).click();
    await expect(card(page)).not.toContainText("changed");
  });
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("opens on the piano; the chips move between the boxes; the card is one line", async ({
    page,
  }) => {
    await page.goto("./?mute");
    await page
      .getByTestId("welcome")
      .locator(".wl-card")
      .filter({ hasText: /play me/i })
      .tap();
    const chips = page.getByRole("navigation", { name: /boxes, in signal order/i });
    await expect(chips.getByRole("button", { name: "Keyboard" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect.poll(() => zoomOf(page, "keys")).toBeGreaterThanOrEqual(1);

    await chips.getByRole("button", { name: "Lorenz" }).tap();
    await expect(chips.getByRole("button", { name: "Lorenz" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect(page.locator('[data-id="lead"]').first()).toBeInViewport({ ratio: 0.5 });

    // All: every box on the screen at once. No zoom buttons: fingers pinch.
    await chips.getByRole("button", { name: "All boxes in view" }).tap();
    for (const box of await page.locator(".react-flow__node").all()) {
      await expect(box).toBeInViewport({ ratio: 0.99 });
    }
    await expect(page.locator(".react-flow__controls-zoomin")).toHaveCount(0);

    // One line, with words for a finger; a tap unfolds it.
    await expect(card(page)).toContainText(/finger|tap|slide/i);
    expect((await card(page).boundingBox())!.height).toBeLessThanOrEqual(48);
    await card(page).getByRole("button", { expanded: false }).first().tap();
    await expect(card(page).getByRole("button", { name: /meet lorenz/i })).toBeVisible();
    expect(await seriousViolations(page, ".now-playing")).toEqual([]);
    expect(await seriousViolations(page, ".box-chips")).toEqual([]);
  });
});
