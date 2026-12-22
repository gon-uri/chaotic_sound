/**
 * Accessibility: axe-core (a rule engine used by browser accessibility tools) checks the
 * editor and the Stage, and the test fails on any "serious" or "critical" violation.
 */

import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, openApp, test } from "./fixtures.ts";

async function seriousViolations(page: Page, within?: string): Promise<string[]> {
  let axe = new AxeBuilder({ page });
  if (within) axe = axe.include(within);
  const result = await axe.analyze();
  return result.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id} (${v.nodes.length}): ${v.help} — ${v.nodes[0]?.target.join(" ")}`);
}

test("the editor has no serious accessibility problems", async ({ page }) => {
  await openApp(page);
  expect(await seriousViolations(page)).toEqual([]);
});

test("the Stage has no serious accessibility problems", async ({ page }) => {
  await openApp(page);
  await page.keyboard.press("s");
  await expect(page.getByRole("region", { name: /stage/i })).toBeVisible();
  expect(await seriousViolations(page, ".stage")).toEqual([]);
});

test("the playing boxes have no serious accessibility problems", async ({ page }) => {
  await openApp(page);
  // Play Me (a Keyboard and an Envelope), then Melody and Weather (Chaos, Sample & hold,
  // Quantizer), each checked while it plays.
  for (const title of ["Play Me", "Melody and Weather"]) {
    await page.getByRole("button", { name: /file/i }).click();
    await page.getByRole("menuitem", { name: /^presets/i }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: new RegExp(`^Load ${title}`) })
      .click();
    await expect(page.getByRole("dialog")).toBeHidden();
    const play = page.getByRole("button", { name: /^play$/i });
    if (await play.isVisible()) await play.click();
    await page.waitForTimeout(500);
    expect(await seriousViolations(page), title).toEqual([]);
  }
});

// ---- Every overlay, in all three themes (ADR 0028) -------------------------------------

for (const theme of ["phosphor", "neon", "paper"] as const) {
  test(`every overlay has no serious accessibility problems (${theme})`, async ({ page }) => {
    // The theme is read from localStorage before the first paint (theme.ts).
    await page.addInitScript((name) => {
      localStorage.setItem("chaotic-sound:theme", name);
    }, theme);
    const check = async (name: string): Promise<void> => {
      expect(await seriousViolations(page), `${name} (${theme})`).toEqual([]);
    };

    // The welcome.
    await page.goto("./?mute");
    const welcome = page.getByTestId("welcome");
    await expect(welcome).toBeVisible();
    await check("welcome");
    await page.keyboard.press("Escape");
    await expect(welcome).toBeHidden();

    // The preset gallery.
    await page.getByRole("button", { name: /file/i }).click();
    await page.getByRole("menuitem", { name: /^presets/i }).click();
    await expect(page.getByRole("dialog", { name: /presets/i })).toBeVisible();
    await check("gallery");
    await page.keyboard.press("Escape");

    // Learn more (an exhibit), then the Atlas.
    await page
      .getByRole("button", { name: /learn more/i })
      .first()
      .click();
    await expect(page.locator(".lx-overlay")).toBeVisible();
    await page.waitForTimeout(500); // KaTeX and the 3D view settle
    await check("exhibit");
    await page.keyboard.press("Escape");
    await expect(page.locator(".lx-overlay")).toBeHidden();
    await page.getByRole("button", { name: /^atlas$/i }).click();
    await expect(page.getByRole("dialog", { name: /atlas/i })).toBeVisible();
    await check("atlas");
    await page.keyboard.press("Escape");

    // Help, About, the export panel, the quick-add palette, a port's Connect-to menu.
    await page.getByRole("button", { name: /^help$/i }).click();
    await expect(page.getByRole("dialog", { name: /help/i })).toBeVisible();
    await check("help");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /^settings$/i }).click();
    const settings = page.getByRole("dialog", { name: /settings/i });
    await expect(settings).toBeVisible();
    await check("settings");
    await settings.getByRole("button", { name: /^about$/i }).click();
    await expect(page.getByRole("dialog", { name: /about/i })).toBeVisible();
    await check("about");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: /about/i })).toBeHidden();
    await page.getByRole("button", { name: /export wav/i }).click();
    await expect(page.locator(".export-panel")).toBeVisible();
    await check("export panel");
    await page.keyboard.press("Escape");
    await page.locator(".react-flow__pane").click({ position: { x: 20, y: 20 } });
    await page.keyboard.press("a");
    await expect(page.locator(".quick-add-input")).toBeVisible();
    await check("quick add");
    await page.keyboard.press("Escape");
    await page
      .locator('.react-flow__handle.source[data-nodeid="osc1"][data-handleid="out"]')
      .focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menu", { name: /connect/i })).toBeVisible();
    await check("port menu");
    await page.keyboard.press("Escape");
  });
}
