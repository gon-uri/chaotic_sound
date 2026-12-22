/**
 * The Stage's Drawing choice is remembered, and a graphics context that is lost leaves a
 * lighter picture or a sentence, never a black page (ADR 0048). A small window and one voice:
 * these tests also run on machines where the processor draws, and "full" is slow there.
 */

import { expect, type Page, test } from "@playwright/test"; // a lost context logs to the console

test.use({ viewport: { width: 640, height: 480 } });

/** Drop the canvas's WebGL context, as a graphics driver that restarts does. */
const loseContext = (page: Page): Promise<void> =>
  page.locator(".stage-canvas canvas").evaluate((el) => {
    const gl = (el as HTMLCanvasElement).getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  });

const antialiased = (page: Page): Promise<boolean | undefined> =>
  page
    .locator(".stage-canvas canvas")
    .evaluate(
      (el) => (el as HTMLCanvasElement).getContext("webgl2")?.getContextAttributes()?.antialias,
    );

async function openStage(page: Page) {
  await expect(page.getByRole("button", { name: /^play$/i })).toBeVisible();
  await page.keyboard.press("s");
  const stage = page.getByRole("region", { name: /stage/i });
  await expect(stage.locator(".stage-canvas canvas")).toBeVisible({ timeout: 30_000 });
  return stage;
}

test("the choice is remembered, and a lost context does not leave a black page", async ({
  page,
}) => {
  await page.goto("./?mute&nowelcome&nosw");
  const stage = await openStage(page);
  const choice = stage.getByLabel(/drawing/i);
  await expect(choice).toHaveValue("auto");
  await choice.selectOption("full");
  await expect.poll(() => antialiased(page)).toBe(true);
  await page.reload();
  await openStage(page);
  await expect(choice).toHaveValue("full");
  await expect.poll(() => antialiased(page)).toBe(true);

  // Lost at full: the picture comes back, light.
  await loseContext(page);
  await expect.poll(() => antialiased(page)).toBe(false);
  // Lost again: a sentence and a button, which brings it back.
  await loseContext(page);
  await expect(stage.getByRole("alert")).toContainText(/stopped/i);
  await stage.getByRole("button", { name: /draw it again/i }).click();
  await expect(stage.locator(".stage-canvas canvas")).toBeVisible();
});
