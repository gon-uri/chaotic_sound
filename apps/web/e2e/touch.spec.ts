/**
 * A visit on a phone (ADR 0028), emulated by Chrome: a 390 × 844 screen in portrait, with
 * a touch screen (`hasTouch`) and a phone's viewport rules (`isMobile`). Taps are real
 * touch events; a knob is turned with a one-finger drag sent through the Chrome DevTools
 * Protocol (Playwright's own touchscreen can only tap).
 *
 * This is an emulation: it checks the layout, the touch events and the logic, not a real
 * phone's browser, its audio or its latency.
 */

import type { Locator, Page } from "@playwright/test";
import { boxCount, expect, test } from "./fixtures.ts";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

/** The page must never scroll sideways. */
async function noSideScroll(page: Page): Promise<void> {
  const widths = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    window: window.innerWidth,
  }));
  expect(widths.page, "horizontal scroll").toBeLessThanOrEqual(widths.window);
}

/**
 * A one-finger drag from the middle of `target`, `dy` pixels down (negative = up). The
 * finger rests a moment before it lifts, as a hand turning a knob does. Lifted at full speed
 * the drag is a flick, and Chrome on Linux then takes a tap in the next tenths of a second
 * as "stop the flick": it sends no click (seen on GitHub's machines, 4 times out of 4).
 */
async function touchDrag(page: Page, target: Locator, dy: number): Promise<void> {
  const box = await target.boundingBox();
  if (!box) throw new Error("nothing to drag");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", py: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y: py }],
    });
  await touch("touchStart", y);
  for (let i = 1; i <= 8; i++) await touch("touchMove", y + (dy * i) / 8);
  await page.waitForTimeout(150);
  await touch("touchMove", y + dy + Math.sign(dy) * 0.5);
  await touch("touchEnd", y + dy);
  await cdp.detach();
}

/** Open the folded tools (the header's Tools button) if they are folded. */
async function openTools(page: Page): Promise<void> {
  const tools = page.getByRole("button", { name: "Tools" });
  if ((await tools.getAttribute("aria-expanded")) === "false") await tools.tap();
}

test("a phone: a preset from the welcome, a knob, a cable by taps, every overlay", async ({
  page,
}) => {
  await page.goto("./?mute");
  await noSideScroll(page);

  // Ten seconds in: a welcome card plays a preset with one tap.
  const welcome = page.getByTestId("welcome");
  await expect(welcome).toBeVisible();
  // The first card, named by its visible text; on a touch screen it says "Play".
  const card = welcome.locator(".wl-card").first();
  await expect(card).toHaveAccessibleName(/play$/i);
  await card.tap();
  await expect(welcome).toBeHidden();
  const stop = page.getByRole("button", { name: /^stop$/i });
  await expect(stop).toBeVisible(); // the dock's Play turned into Stop
  // Its picture stands in the middle of the round button.
  const off = await stop.evaluate((b) => {
    const [r, q] = [b, b.querySelector("svg")!].map((e) => e.getBoundingClientRect());
    return [q!.x + q!.width / 2 - r!.x - r!.width / 2, q!.y + q!.height / 2 - r!.y - r!.height / 2];
  });
  for (const d of off) expect(Math.abs(d)).toBeLessThan(0.6);
  await noSideScroll(page);

  // The dock stops and plays again.
  await stop.tap();
  await expect(page.getByRole("button", { name: /^play$/i })).toBeVisible();

  // A new patch, from the folded File menu.
  await openTools(page);
  await page.getByRole("button", { name: /^file/i }).tap();
  await page.getByRole("menuitem", { name: /new patch/i }).tap();
  await expect.poll(() => boxCount(page)).toBe(2);

  // Turn a knob with a finger: the value moves, and the page does not scroll.
  const knob = page.locator('[data-id="osc1"]').getByRole("slider").first();
  const before = await knob.getAttribute("aria-valuenow");
  await touchDrag(page, knob, -60);
  await expect.poll(() => knob.getAttribute("aria-valuenow")).not.toBe(before);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  // Add a box from the dock's + (the quick-add palette).
  await page.getByRole("button", { name: /add a box/i }).tap();
  await page.getByRole("option", { name: /modulator/i }).tap();
  await expect.poll(() => boxCount(page)).toBe(3);
  // It lands beside the others, not on the one that fills the screen, and the view goes there.
  await expect(page.locator(".react-flow__node-box_modulator")).toBeInViewport({ ratio: 0.9 });

  // Connect two ports by two taps: the Modulator's output, then osc1's Param input.
  const mod = page.locator(".react-flow__node-box_modulator");
  await page.getByRole("button", { name: "All boxes in view" }).tap(); // it went to the new box
  const from = mod.locator('.react-flow__handle.source[data-handleid="out"]');
  const to = page.locator('.react-flow__handle.target[data-nodeid="osc1"][data-handleid="param"]');
  await from.tap();
  await expect(to).toHaveClass(/candidate/); // the ports it can go to light up
  await to.tap();
  await expect(page.getByText(/2 cables/)).toBeAttached();
  await expect(to).toHaveClass(/connected/);

  // A tap on a port, then on the canvas: nothing is made, nothing stays lit.
  await from.tap();
  await page.getByRole("button", { name: /^cancel$/i }).tap();
  await expect(to).not.toHaveClass(/candidate/);

  // Every overlay opens and closes by touch, without sideways scroll.
  const overlays: [string, RegExp, () => Locator][] = [
    ["Atlas", /^atlas$/i, () => page.getByRole("dialog", { name: /atlas/i })],
    ["Settings", /^settings$/i, () => page.getByRole("dialog", { name: /settings/i })],
    ["Help", /^help$/i, () => page.getByRole("dialog", { name: /help/i })],
  ];
  for (const [name, button, dialog] of overlays) {
    await openTools(page);
    await page.locator(".toolbar").getByRole("button", { name: button }).tap();
    await expect(dialog(), name).toBeVisible();
    await noSideScroll(page);
    await page.keyboard.press("Escape");
    await expect(dialog(), name).toBeHidden();
  }

  // The preset gallery, from the File menu.
  await openTools(page);
  await page.getByRole("button", { name: /^file/i }).tap();
  await page.getByRole("menuitem", { name: /^presets/i }).tap();
  const gallery = page.getByRole("dialog", { name: /presets/i });
  await expect(gallery).toBeVisible();
  await noSideScroll(page);
  await page.keyboard.press("Escape");
  await expect(gallery).toBeHidden();
});

test("a phone: the port's Connect-to menu makes and removes a cable", async ({ page }) => {
  await page.goto("./?mute&nowelcome");
  const port = page.locator('.react-flow__handle.source[data-nodeid="osc1"][data-handleid="out"]');
  await port.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu", { name: /connect/i });
  await expect(menu).toBeVisible();
  // osc1 is already plugged into the Output: the first line disconnects it.
  await menu
    .getByRole("menuitem", { name: /disconnect/i })
    .first()
    .click();
  await expect(page.getByText(/0 cables/)).toBeAttached();
  await expect(port).toBeFocused();
  await page.keyboard.press("Enter");
  await menu.getByRole("menuitem", { name: /connect to out/i }).click();
  await expect(page.getByText(/1 cables/)).toBeAttached();
});

test("in Spanish: a port says its side, and the Envelope's words fit", async ({ page }) => {
  await page.goto("./?mute&lang=es");
  const play = page
    .getByTestId("welcome")
    .locator(".wl-card")
    .filter({ hasText: /tócame/i });
  await play.tap();
  await expect(page.getByTestId("welcome")).toBeHidden();
  for (const [side, word] of [
    ["target", /^entrada /],
    ["source", /^salida /],
  ] as const) {
    const ports = page.locator(`.react-flow__handle.${side}`);
    for (const port of await ports.all()) await expect(port).toHaveAttribute("aria-label", word);
  }
  // Each label ends before the next knob, or before the edge of the box.
  await page.getByRole("button", { name: "Envolvente", exact: true }).tap();
  const box = page.locator(".react-flow__node-box_envelope");
  await expect(box).toBeInViewport({ ratio: 0.9 });
  const over = await box.evaluate((el) => {
    const edge = el.getBoundingClientRect().right;
    return [...el.querySelectorAll(".row.pair")].flatMap((row) => {
      const knobs = [...row.querySelectorAll(".knob")];
      return knobs.flatMap((knob, i) => {
        const text = document.createRange(); // the width of the words, not of their box
        text.selectNodeContents(knob.querySelector(".label")!);
        const limit = knobs[i + 1]?.getBoundingClientRect().left ?? edge;
        return text.getBoundingClientRect().right < limit ? [] : [knob.textContent];
      });
    });
  });
  expect(over).toEqual([]);
});
