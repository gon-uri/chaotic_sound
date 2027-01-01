/**
 * The app in Spanish (ADR 0030), opened with the address flag `?lang=es`: the first visit
 * (welcome, a preset that plays, the first steps of a lesson), the toolbar at every width,
 * accessibility, and the language switch there and back. Always silent (`?mute`); the
 * fixture fails a test on any console error, including the mechanism's own warning that a
 * text was read before the Spanish pack arrived.
 */

import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, openApp, test } from "./fixtures.ts";

const play = (page: Page) => page.getByRole("button", { name: /^(tocar|parar)\b/i });

async function openSpanish(page: Page, extra = ""): Promise<void> {
  await page.goto(`./?mute&nowelcome&lang=es${extra}`);
  await expect(play(page)).toBeVisible();
}

async function seriousViolations(page: Page): Promise<string[]> {
  const result = await new AxeBuilder({ page }).analyze();
  return result.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id} (${v.nodes.length}): ${v.help} — ${v.nodes[0]?.target.join(" ")}`);
}

test("a first visit in Spanish: the welcome, a preset that plays, a lesson's first steps", async ({
  page,
}) => {
  await page.goto("./?mute&lang=es");
  const welcome = page.getByTestId("welcome");
  await expect(welcome).toBeVisible();
  // The first paint is already Spanish, and the page says so.
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(welcome.getByText(/un sintetizador cuyas voces/i)).toBeVisible();
  await expect(welcome.getByRole("heading", { name: /cómo funciona/i })).toBeVisible();

  // A featured preset, by its Spanish title: it loads and plays (muted).
  await welcome
    .locator(".wl-card")
    .filter({ hasText: /coro de atractores extraños/i })
    .click();
  await expect(welcome).toBeHidden();
  // Playing. (At this width the Spanish label is folded away and the button is named by its
  // tooltip, "Tocar (Espacio)"; the pressed state says it plays.)
  await expect(play(page)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/\d{4,6} Hz/)).toBeVisible();
  await play(page).click();
  await expect(play(page)).toHaveAttribute("aria-pressed", "false");

  // The lessons menu, then the first lesson's first two steps.
  await page.getByRole("button", { name: /^lecciones$/i }).click();
  await page.getByRole("menuitem", { name: /qué es el caos/i }).click();
  const rail = page.getByRole("complementary", { name: /^lección:/i });
  await expect(rail).toBeVisible();
  await expect(rail.locator(".lesson-count")).toHaveText("Paso 1 de 8");
  await expect(rail.getByText(/estos dos módulos caos/i)).toBeVisible();
  await rail.getByRole("button", { name: /^(siguiente|saltar)/i }).click();
  await expect(rail.locator(".lesson-count")).toHaveText("Paso 2 de 8");
  await expect(rail.getByText(/pulsa tocar y escucha/i)).toBeVisible();
  await play(page).click();
  await expect(rail.locator(".lesson-status")).toContainText("✓");
  await expect(rail.getByText(/una sola melodía/i)).toBeVisible();
  await play(page).click(); // stop the sound
});

test("the toolbar fits every window width in Spanish", async ({ page }) => {
  await openSpanish(page);
  for (const width of [
    1600, 1561, 1560, 1501, 1500, 1461, 1460, 1440, 1366, 1346, 1345, 1311, 1310, 1300, 1280, 1241,
    1240, 1200, 1131, 1130, 1120, 1100, 1024, 900, 801, 800, 600, 390,
  ]) {
    await page.setViewportSize({ width, height: 800 });
    const sizes = await page.evaluate(() => ({
      toolbar: document.querySelector(".toolbar")?.scrollWidth ?? 0,
      page: document.documentElement.scrollWidth,
      // The name of the page is whole, or not there at all.
      name:
        (document.querySelector(".brand")?.scrollWidth ?? 0) -
        (document.querySelector(".brand")?.clientWidth ?? 0),
    }));
    expect(sizes.name, `the name is cut at ${width} px`).toBeLessThanOrEqual(0);
    expect(sizes.toolbar, `toolbar at ${width} px`).toBeLessThanOrEqual(width);
    expect(sizes.page, `page at ${width} px`).toBeLessThanOrEqual(width);
  }
});

test("the editor and the welcome have no serious accessibility problems in Spanish", async ({
  page,
}) => {
  await openSpanish(page);
  expect(await seriousViolations(page), "editor").toEqual([]);
  await page.goto("./?mute&lang=es");
  await expect(page.getByTestId("welcome")).toBeVisible();
  expect(await seriousViolations(page), "welcome").toEqual([]);
});

test("the language switch goes to Spanish and back, and remembers", async ({ page }) => {
  await openApp(page); // English: the browser's language (en-US), no flag, nothing saved
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  // The switch is in the toolbar's Settings, beside the theme and About (ADR 0050).
  await page.getByRole("button", { name: /^settings$/i }).click();
  await page.getByRole("radio", { name: /español/i }).click();
  // The page reloads in Spanish and keeps its other flags.
  await expect(page.getByRole("button", { name: /^tocar\b/i })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  expect(new URL(page.url()).searchParams.has("mute")).toBe(true);
  await page.getByRole("button", { name: /^ajustes$/i }).click();
  await expect(page.getByRole("radio", { name: /español/i })).toBeChecked();

  // The choice is saved: a plain visit (no flag) opens in Spanish, welcome included.
  await page.goto("./?mute");
  const welcome = page.getByTestId("welcome");
  await expect(welcome.getByRole("button", { name: /los \d+ presets/i })).toBeVisible();

  // And back to English from the welcome's own switch (a pair of radio buttons).
  const lang = welcome.getByRole("radiogroup", { name: /^idioma$/i });
  await expect(lang.getByRole("radio", { name: /español/i })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await lang.getByRole("radio", { name: /english/i }).click();
  await expect(
    page.getByTestId("welcome").getByRole("button", { name: /all \d+ presets/i }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.goto("./?mute&nowelcome");
  await expect(page.getByRole("button", { name: /^play\b/i })).toBeVisible();
});

test("the Help, About and the preset gallery speak Spanish", async ({ page }) => {
  await openSpanish(page);
  await page.getByRole("button", { name: /^ayuda/i }).click();
  await expect(page.getByRole("heading", { name: /cómo conectar/i })).toBeVisible();
  await expect(page.getByText(/tocar o parar/i).first()).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: /^ajustes$/i }).click();
  await page
    .getByRole("dialog", { name: /ajustes/i })
    .getByRole("button", { name: /^acerca de$/i })
    .click();
  const about = page.getByRole("dialog", { name: /acerca de/i });
  await expect(about.getByText(/software libre/i)).toBeVisible();
  // The attribution line stays exactly as NOTICE.md requires it, in every language.
  await expect(
    about.getByText(
      "Based on chaotic_sound by Gonzalo Uribarri (github.com/gon-uri/chaotic_sound)",
    ),
  ).toBeVisible();
  await about.getByRole("button", { name: /cerrar/i }).click();

  await page.getByRole("button", { name: /archivo/i }).click();
  await page.getByRole("menuitem", { name: /^presets/i }).click();
  const gallery = page.getByRole("dialog");
  await expect(gallery.getByRole("button", { name: /^para empezar$/i })).toBeVisible();
  await expect(gallery.getByText(/prueba esto/i).first()).toBeVisible();
  await expect(gallery.getByRole("button", { name: /^cargar tócame/i })).toBeVisible();
});

test("the Atlas and an exhibit speak Spanish, page and fact card", async ({ page }) => {
  await openSpanish(page);
  await page.getByRole("button", { name: /^atlas$/i }).click();
  const atlas = page.getByRole("dialog", { name: /atlas/i });
  await expect(atlas.getByText("Dinamo de Rikitake", { exact: true })).toBeVisible();
  await expect(atlas.getByText(/Moore y Edward A\. Spiegel · 1966 · Astrofísica/)).toBeVisible();
  // Open an exhibit: its page comes from docs/systems/es/, fetched now.
  await atlas.getByRole("button", { name: /moore–spiegel/i }).click();
  await expect(page.getByText(/Una pequeña parcela de fluido sujeta a un resorte/)).toBeVisible();
  await expect(page.getByText(/^Astrofísica$/)).toBeVisible();
  await page.getByRole("tab", { name: /ecuaciones/i }).click();
  await expect(page.getByRole("heading", { name: /el parámetro que controlas/i })).toBeVisible();
});
