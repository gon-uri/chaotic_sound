/**
 * The teachers' page and the curtain (ADR 0035): a plan opens by address and prints without
 * the app around it, the worksheet starts a page of its own; lesson 6 hides the boxes' names
 * from eyes and screen readers until the curtain lifts. Always silent (`?mute`).
 */

import AxeBuilder from "@axe-core/playwright";
import { expect, openApp, test } from "./fixtures.ts";

test("a plan by address, and its print layout", async ({ page }) => {
  await openApp(page, "&teach=section");
  const dialog = page.getByRole("dialog", { name: /for teachers/i });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("heading", { level: 2, name: "A section you can hear" }),
  ).toBeVisible();
  await expect(dialog.getByText("?lesson=section")).toHaveCount(2); // plan and worksheet
  // The key picture is computed and drawn.
  await expect(dialog.locator(".teach-figure .teach-picture svg").first()).toBeVisible({
    timeout: 20_000,
  });
  const axe = await new AxeBuilder({ page }).include(".teach-root").analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);

  await page.emulateMedia({ media: "print" });
  // On paper: no toolbar, no canvas, no buttons; black on white; the worksheet on a new page.
  await expect(page.locator(".toolbar")).toBeHidden();
  await expect(page.locator(".react-flow")).toBeHidden();
  await expect(dialog.getByRole("button", { name: /print/i }).first()).toBeHidden();
  const look = await page.evaluate(() => {
    const sheet = document.querySelector(".teach-worksheet")!;
    const root = document.querySelector(".teach-root")!;
    return {
      breakBefore: getComputedStyle(sheet).breakBefore,
      background: getComputedStyle(root).backgroundColor,
      ink: getComputedStyle(document.querySelector(".teach-goal-text")!).color,
    };
  });
  expect(look.breakBefore).toBe("page");
  expect(look.background).toBe("rgb(255, 255, 255)");
  expect(look.ink).toBe("rgb(0, 0, 0)");
});

test("every worksheet fits one printed page (A4 and Letter)", async ({ page }) => {
  test.setTimeout(120_000);
  // The preview flag lays the sheets out at the printable width, 182 mm.
  for (const id of [
    "what-is-chaos",
    "in-tune",
    "section",
    "order",
    "two-become-one",
    "chaos-or-noise",
  ]) {
    for (const lang of ["en", "es"]) {
      await openApp(page, `&teach=${id}&print&lang=${lang}`);
      const sheet = page.locator(".teach-worksheet");
      await expect(sheet.locator(".teach-picture svg")).toBeVisible({ timeout: 20_000 });
      // Height inside the margins of the shorter page, Letter: 279 − 2 × 14 = 251 mm.
      const mm = await sheet.evaluate((el) => {
        const px = el.getBoundingClientRect().height;
        const probe = document.createElement("div");
        probe.style.height = "100mm";
        document.body.append(probe);
        const perMm = probe.getBoundingClientRect().height / 100;
        probe.remove();
        // The preview adds 14 mm of padding above and below.
        return px / perMm - 28;
      });
      expect(mm, `${id} (${lang})`).toBeLessThanOrEqual(251);
    }
  }
});

test("the course, from the lessons menu", async ({ page }) => {
  await openApp(page);
  await page.getByRole("button", { name: /^lessons$/i }).click();
  await page.getByRole("menuitem", { name: /for teachers/i }).click();
  const dialog = page.getByRole("dialog", { name: /for teachers/i });
  await expect(dialog.getByRole("heading", { level: 2 })).toBeVisible();
  await expect(dialog.getByText(/three classes/i).first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("lesson 6: the curtain hides the names, and lifts", async ({ page }) => {
  await openApp(page, "&lesson=chaos-or-noise");
  const flow = page.locator(".react-flow");
  const coverA = flow.locator('[aria-label="Hidden box A"]');
  await expect(coverA).toBeVisible();
  // Neither the eye nor a screen reader learns what the boxes are.
  const tree = await flow.ariaSnapshot();
  expect(tree).not.toMatch(/noise|sample|hold|clock|rössler|rossler/i);
  await expect(page.locator(".react-flow__edge")).toHaveCount(0);

  // Skip on to the step that lifts it (the fourth).
  const rail = page.getByRole("complementary", { name: /^lesson:/i });
  const forward = rail.getByRole("button", { name: /^(next|skip)/i });
  for (let i = 0; i < 3; i++) await forward.click();
  await expect(rail).toContainText(/look instead of listening/i);
  await expect(page.getByRole("status").filter({ hasText: /curtain is lifted/i })).toBeAttached();
  await expect(coverA).toHaveCount(0, { timeout: 5_000 });
  await expect(page.locator(".react-flow__edge").first()).toBeAttached();
});

test("?curtain on any patch, lifted by the teacher, in Spanish", async ({ page }) => {
  await openApp(page, "&curtain&lang=es");
  await expect(page.locator('[aria-label="Módulo oculto A"]')).toBeVisible();
  await page.getByRole("button", { name: "Levantar el telón" }).click();
  await expect(page.locator('[aria-label^="Módulo oculto"]')).toHaveCount(0, {
    timeout: 5_000,
  });
});
