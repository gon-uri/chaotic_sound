/**
 * The route to chaos on a voice (ADR 0040): the Range switch shows only on a system with a
 * route, the bifurcation diagram's cursor follows the knob both ways (knob → cursor, diagram
 * → knob), changing the system to one without a route leaves a sane face, and the lesson
 * "The road to chaos" starts. Boxes are addressed by id. Always silent (`?mute`).
 */

import type { Page } from "@playwright/test";
import { expect, openApp, test } from "./fixtures.ts";

const node = (page: Page, id: string) => page.locator(`.react-flow__node[data-id="${id}"]`);
/** The diagram on a voice's face: a slider over the picture (route/RouteDiagram.tsx). */
const plot = (page: Page, id: string) => node(page, id).locator(".route-plot");
const paramKnob = (page: Page, id: string) =>
  node(page, id)
    .getByRole("slider", { name: /^param/i })
    .first();

async function loadPreset(page: Page, title: string): Promise<void> {
  await page.getByRole("button", { name: /file/i }).click();
  await page.getByRole("menuitem", { name: /^presets/i }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: new RegExp(`^Load ${title}`) })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();
}

test("the Range switch, and the cursor that follows the knob", async ({ page }) => {
  test.setTimeout(60_000);
  await openApp(page, "&nosw");
  await loadPreset(page, "Chord on the Route");

  // Three voices on their routes, each on another stretch.
  await expect(plot(page, "high")).toHaveAttribute("data-regime", "window");
  await expect(plot(page, "low")).toHaveAttribute("data-regime", "two");
  await expect(plot(page, "mid")).toHaveAttribute("data-regime", "one");
  const high = node(page, "high");
  await expect(high.getByRole("radio", { name: /route/i })).toBeChecked();

  // Knob → cursor: two steps down on the knob move the cursor with it.
  await expect(plot(page, "high")).toHaveAttribute("data-knob", "0.875");
  await paramKnob(page, "high").focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(plot(page, "high")).not.toHaveAttribute("data-knob", "0.875");
  // Asked again until they agree: the two numbers are read one after the other, and the
  // second key press may land in between.
  const apart = async (): Promise<number> => {
    const knob = Number(await paramKnob(page, "high").getAttribute("aria-valuenow"));
    const cursor = Number(await plot(page, "high").getAttribute("data-knob"));
    return Math.abs(knob - cursor);
  };
  await expect.poll(apart).toBeLessThan(0.002);

  // Diagram → knob: Page Down jumps to the landmark below (the onset of chaos, 0.75).
  await plot(page, "high").focus();
  await page.keyboard.press("PageDown");
  await expect(plot(page, "high")).toHaveAttribute("data-knob", "0.750");
  await expect(paramKnob(page, "high")).toHaveAttribute("aria-valuenow", "0.75");
  await expect(plot(page, "high")).toHaveAttribute("aria-valuetext", /chaos/i);

  // Back to the chaotic range: the diagram goes, the knob resets; on the route again, it
  // starts at one loop (the route's default, 0).
  await high.getByRole("radio", { name: /chaos/i }).click();
  await expect(plot(page, "high")).toHaveCount(0);
  await high.getByRole("radio", { name: /route/i }).click();
  await expect(plot(page, "high")).toHaveAttribute("data-knob", "0.000");
  await expect(plot(page, "high")).toHaveAttribute("data-regime", "one");

  // A system without a route: no switch, no diagram, the classic knob (and a valid patch).
  await high.getByRole("combobox", { name: /system/i }).selectOption("lorenz");
  await expect(high.locator(".range-switch")).toHaveCount(0);
  await expect(plot(page, "high")).toHaveCount(0);
  await expect(paramKnob(page, "high")).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  // And back: the route returns with the setting the patch kept.
  await high.getByRole("combobox", { name: /system/i }).selectOption("rossler");
  await expect(high.getByRole("radio", { name: /route/i })).toBeChecked();
  await expect(plot(page, "high")).toBeVisible();
});

test("a voice whose system has no route shows no switch", async ({ page }) => {
  await openApp(page, "&nosw");
  await loadPreset(page, "Play Me");
  await expect(node(page, "lead").locator(".range-switch")).toHaveCount(0);
});

test("The road to chaos: the first steps", async ({ page }) => {
  test.setTimeout(60_000);
  await openApp(page, "&nosw&lesson=road-to-chaos");
  const rail = page.getByRole("complementary", { name: /^lesson:/i });
  const status = rail.locator(".lesson-status");
  const forward = rail.getByRole("button", { name: /^(next|skip|finish)/i });
  await expect(rail.locator(".lesson-count")).toHaveText("Step 1 of 7");

  // 1. Play.
  await page.getByRole("button", { name: /^play$/i }).click();
  await expect(status).toContainText("✓");
  await forward.click();

  // 2. The rail's diagram is a slider: to the first doubling (Page Up), then past 0.3 in
  // small steps; the voice has two loops.
  await expect(rail.locator(".lesson-count")).toHaveText("Step 2 of 7");
  const widget = rail.locator(".route-plot");
  await expect(widget).toHaveAttribute("data-regime", "one");
  await widget.focus();
  await page.keyboard.press("PageUp");
  await expect(widget).toHaveAttribute("data-knob", "0.250");
  for (let i = 0; i < 7; i++) await page.keyboard.press("ArrowUp");
  await expect(widget).toHaveAttribute("data-regime", "two");
  await expect(plot(page, "voice")).toHaveAttribute("data-regime", "two");
  await expect(status).toContainText("✓");
  await forward.click();
  await expect(rail.locator(".lesson-count")).toHaveText("Step 3 of 7");
  await page.getByRole("button", { name: /^stop$/i }).click();
});
