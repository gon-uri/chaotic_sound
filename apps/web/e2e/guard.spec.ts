/**
 * One fault, one part (ADR 0051): a fault in a box's face, in a view over the editor and in
 * the page itself. `?crash=<name>` (with `?mute` only) provokes them: src/guard/crash.ts.
 *
 * These tests use Playwright's plain `test`: the shared one (fixtures.ts) fails on any error
 * in the console, and here React rightly reports the faults we provoke.
 */

import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { openApp } from "./fixtures.ts";

const transport = (page: Page) => page.getByRole("button", { name: /^(play|stop)$/i });
const seconds = async (page: Page): Promise<string | null> =>
  page.getByRole("timer", { name: /elapsed/i }).textContent();

/** The engine renders: the elapsed time moves. */
async function expectSoundGoesOn(page: Page): Promise<void> {
  const before = await seconds(page);
  await expect.poll(() => seconds(page)).not.toBe(before);
}

test("a box whose face fails shows the generic face, and comes back", async ({ page }) => {
  await openApp(page, "&nosw&crash=dynamical");
  const node = page.locator('.react-flow__node[data-id="osc1"]');
  const strip = node.getByRole("alert");
  await expect(strip).toContainText("Its controls still work");
  // The generic face: a control for each parameter, all its ports; the rest is untouched.
  await expect(node.getByRole("slider", { name: /tonality/i })).toBeVisible();
  await expect(node.locator('[data-handleid="param"]')).toBeVisible();
  await expect(page.locator(".box-output .screen").first()).toBeVisible();
  await transport(page).click();
  await expectSoundGoesOn(page);

  await strip.getByRole("button", { name: "Reload this box" }).click();
  await expect(strip).toHaveCount(0);
  await expect(node.getByRole("button", { name: /learn more/i })).toBeVisible();
  await expectSoundGoesOn(page);
});

test("a box whose generic face fails too is still a box", async ({ page }) => {
  await openApp(page, "&nosw&crash=dynamical,generic");
  const node = page.locator('.react-flow__node[data-id="osc1"]');
  await expect(node.locator(".box-id")).toHaveText("osc1");
  await expect(page.locator(".box-output .screen").first()).toBeVisible();
});

test("a view that fails closes, says so, and opens again", async ({ page }) => {
  await openApp(page, "&nosw&crash=stage");
  await transport(page).click();
  await page.getByRole("button", { name: /^stage$/i }).click();
  await expect(page.getByRole("status").filter({ hasText: "The Stage had a fault" })).toBeVisible();
  await expect(page.locator(".stage")).toHaveCount(0);
  await expectSoundGoesOn(page);
  await page.getByRole("button", { name: /^stage$/i }).click();
  await expect(page.getByRole("region", { name: /stage/i })).toBeVisible();
});

test("a view whose file cannot be downloaded says so", async ({ page }) => {
  await page.route(/\/assets\/About-.*\.js$/, (route) => route.abort());
  await openApp(page, "&nosw");
  await page.getByRole("button", { name: /^settings$/i }).click();
  await page
    .getByRole("dialog", { name: /settings/i })
    .getByRole("button", { name: /^about$/i })
    .click();
  await expect(page.getByText(/The About window could not be downloaded/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Reload the page" })).toBeVisible();
  await expect(page.locator(".box-output")).toBeVisible();
});

test("a layer that fails goes away and can be brought back", async ({ page }) => {
  await openApp(page, "&nosw&crash=nowPlaying");
  await expect(page.getByText("The Now playing card had a fault")).toBeVisible();
  await page.getByRole("button", { name: "Bring it back" }).click();
  await expect(page.locator(".box-output")).toBeVisible();
});

test("the page fails: Stop, the patch, and a way back", async ({ page }) => {
  await openApp(page, "&nosw&crash=page"); // it fails once the patch plays
  await transport(page).click();
  await expect(page.getByRole("heading", { name: "The page had a fault" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Stop the sound" })).toBeFocused();

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download my patch" }).click();
  const patch = JSON.parse(await readFile(await (await downloading).path(), "utf8"));
  expect(patch.blocks.map((b: { id: string }) => b.id)).toContain("osc1");

  await page.getByRole("button", { name: "Stop the sound" }).click();
  await expect(page.getByRole("button", { name: "Stop the sound" })).toHaveCount(0);

  // The first time, nothing about starting over. After a reload the editor is back.
  await expect(page.getByRole("button", { name: "Start over" })).toHaveCount(0);
  await page.getByRole("button", { name: "Reload the page" }).click();
  await expect(page.locator(".box-output")).toBeVisible();

  // A second time in this tab: the patch may be the cause, so there is one more way out.
  await transport(page).click();
  await page.getByRole("button", { name: "Start over" }).click();
  await expect(page.locator(".box-output")).toBeVisible();
  expect(new URL(page.url()).search).toBe("");
});

test("Spanish readers read it in Spanish", async ({ page }) => {
  await page.goto("./?mute&nowelcome&nosw&lang=es&crash=dynamical,page");
  await expect(page.locator(".box-fault").first()).toContainText("tuvo un fallo");
  await page.getByRole("button", { name: /^tocar\b/i }).click();
  await expect(page.getByRole("heading", { name: "La página tuvo un fallo" })).toBeVisible();
});

test("a visitor cannot provoke a fault: without ?mute the flag does nothing", async ({ page }) => {
  await page.goto("./?nowelcome&nosw&crash=dynamical"); // it never plays
  await expect(page.locator('.react-flow__node[data-id="osc1"]')).toBeVisible();
  await expect(page.locator(".box-fault")).toHaveCount(0);
});
