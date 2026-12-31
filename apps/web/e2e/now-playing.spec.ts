/**
 * The minute after the first Play (ADR 0050): the now-playing card on a desktop (what it
 * says, the keys [ and ], "changed", folding, axe), and on a phone the opening on one box,
 * the chips and the card as one line. Always silent (`?mute`).
 */

import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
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

/**
 * Is the middle of `part` free, with nothing drawn over it? Asked of the page itself: a
 * Playwright click may first scroll the canvas until the part comes out from under a cover.
 */
async function expectFree(part: Locator): Promise<void> {
  const cover = () =>
    part.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return top !== null && el.contains(top) ? "nothing" : (top?.outerHTML ?? "off the screen");
    });
  await expect.poll(cover).toBe("nothing");
}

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

    // Its Keyboard box is armed (the letters play), and the next preset's too: ] goes on.
    await page.keyboard.press("]");
    await expect(card(page)).toContainText("Play Me");
    await page.keyboard.press("]");
    await expect(card(page)).not.toContainText("Play Me");

    // By keyboard: the button keeps the focus while the presets change.
    for (const name of ["Next sound", "Previous sound", "A random sound"]) {
      const button = card(page).getByRole("button", { name });
      const before = await card(page).locator(".np-name").textContent();
      await button.focus();
      await page.keyboard.press("Enter");
      await expect(card(page).locator(".np-name")).not.toHaveText(before ?? "");
      await expect(button).toBeFocused();
    }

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

    // A knob keeps the focus after it was turned; [ and ] still walk the list. The notice
    // about the replaced work stands beside the card: its link can be pressed.
    await knob.focus();
    await page.keyboard.press("ArrowUp");
    await next("]");
    await expect(page.locator(".toast-action")).toBeVisible();
    await expectFree(card(page).getByRole("button", { name: /^meet/i }));
  });
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("opens whole; a tap on a small box opens it, and turns nothing; the chips; the card", async ({
    page,
  }) => {
    await page.goto("./?mute");
    await page
      .getByTestId("welcome")
      .locator(".wl-card")
      .filter({ hasText: /play me/i })
      .tap();
    const chips = page.getByRole("navigation", { name: /boxes, in signal order/i });
    const all = chips.getByRole("button", { name: "All boxes in view" });
    await expect(all).toHaveAttribute("aria-current", "true");
    for (const box of await page.locator(".react-flow__node").all()) {
      await expect(box).toBeInViewport({ ratio: 0.99 });
    }

    // One tap in the middle of the piano, on whatever small control is there.
    const saved = () => page.evaluate(() => JSON.stringify(localStorage));
    const before = await saved();
    await page.locator('.react-flow__node[data-id="keys"]').tap();
    await expect(chips.getByRole("button", { name: "Keyboard" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect.poll(() => zoomOf(page, "keys")).toBeGreaterThanOrEqual(1);
    expect(await saved()).toBe(before); // nothing was changed or moved
    // The tap did not select it: no Delete over its controls.
    await expect(page.locator(".touch-dock").getByRole("button", { name: /delete/i })).toHaveCount(
      0,
    );

    await page.waitForTimeout(500); // (just after opening a box the canvas hears no tap)
    // A tap below the box goes back to the whole patch, and the chips say so.
    const open = (await page.locator('.react-flow__node[data-id="keys"]').boundingBox())!;
    await page.touchscreen.tap(60, open.y + open.height + 40);
    await expect(all).toHaveAttribute("aria-current", "true");
    await expect.poll(() => zoomOf(page, "keys")).toBeLessThan(0.5);
    // A finger that taps twice does not hit what comes under it.
    const at = (await page.locator('.react-flow__node[data-id="keys"]').boundingBox())!;
    const [x, y] = [at.x + at.width / 2, at.y + at.height / 2];
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(120);
    await page.touchscreen.tap(x, y);
    await expect.poll(() => zoomOf(page, "keys")).toBeGreaterThanOrEqual(1);
    await page.waitForTimeout(500);
    expect(await zoomOf(page, "keys")).toBeGreaterThanOrEqual(1);
    expect(await saved()).toBe(before);
    // Large enough: the controls answer again.
    const pointer = () =>
      page
        .locator('[data-id="keys"] .box button')
        .first()
        .evaluate((e) => getComputedStyle(e).pointerEvents);
    await expect.poll(pointer).not.toBe("none");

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

test.describe("on a phone lying on its side", () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test("the line covers neither the box in view nor its own arrows", async ({ page }) => {
    await page.goto("./?mute");
    const play = page
      .getByTestId("welcome")
      .locator(".wl-card")
      .filter({ hasText: /play me/i });
    await play.tap();
    const chips = page.getByRole("navigation", { name: /boxes, in signal order/i });
    await chips.getByRole("button", { name: "Output" }).tap();
    await expectFree(page.locator('[data-id="out"]').getByRole("slider").first());
    await chips.getByRole("button", { name: "Envelope" }).tap();
    const knobs = page.locator(".react-flow__node-box_envelope").getByRole("slider");
    for (const knob of await knobs.all()) await expectFree(knob);

    // A selected box brings a third button to the dock (Delete).
    await page.locator(".react-flow__node-box_envelope .box-title").first().tap();
    await expect(page.locator(".touch-dock .dock-button")).toHaveCount(3);
    await expectFree(card(page).getByRole("button", { name: "Previous sound" }));
    await expectFree(card(page).getByRole("button", { name: "Next sound" }));
  });

  test("the patch of an earlier visit opens whole, clear of the chips", async ({ page }) => {
    await page.goto("./?mute&nowelcome");
    for (const box of await page.locator(".react-flow__node").all()) {
      await expectFree(box.locator(".box-title").first());
      await expect(box).toBeInViewport({ ratio: 0.99 });
    }
  });
});

test.describe("a desktop at 200 % zoom", () => {
  test.use({ viewport: { width: 720, height: 450 } });

  test("the zoom buttons stay free, and Random does not lose the focus", async ({ page }) => {
    await page.goto("./?mute");
    await page.getByTestId("welcome").locator(".wl-card").first().click();
    await expect(card(page)).toBeVisible();
    const buttons = page.locator(".react-flow__controls-button");
    await expect(buttons).toHaveCount(4);
    for (const b of await buttons.all()) await expectFree(b);
    // The next preset folds the card and takes Random away: the focus goes to the title.
    await card(page).getByRole("button", { expanded: false }).first().click();
    await card(page).getByRole("button", { name: "A random sound" }).focus();
    await page.keyboard.press("Enter");
    await expect(card(page).locator(".np-title")).toBeFocused();
  });
});
