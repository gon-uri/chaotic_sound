/**
 * The Stage's coupling links (ADR 0031): a line is drawn between a leader's orbit and its
 * follower's, and it brightens as the follower locks. The line is WebGL, so the test reads
 * pixels: the strip between the two orbits, with and without the coupling cable.
 */

import type { Page } from "@playwright/test";
import { shareLink } from "./catalogHelpers.ts";
import { expect, test } from "./fixtures.ts";

/** Two Lorenz voices at the same note; with `coupled`, the leader drives the follower. */
function pair(coupled: boolean): object {
  return {
    format: "chaotic-sound-patch",
    version: 0,
    blocks: [
      { id: "leader", type: "dynamical", params: { system: "lorenz", note: "A2" } },
      { id: "follower", type: "dynamical", params: { system: "lorenz", note: "A2", coupling: 1 } },
      { id: "mix", type: "sum", params: {} },
      { id: "out", type: "output", params: {} },
    ],
    cables: [
      ...(coupled ? [{ from: "leader.sync", to: "follower.drive" }] : []),
      { from: "leader.out", to: "mix.in" },
      { from: "follower.out", to: "mix.in" },
      { from: "mix.out", to: "out.in" },
    ],
  };
}

/**
 * How brightly a line crosses `clip` from left to right: the brightest pixel of each column
 * (mean of R, G, B, 0 to 255), then the dimmest of those. A line across the strip lights
 * every column; a stray dot of an orbit lights only a few. The screenshot is decoded by the
 * page itself (`createImageBitmap`), so the test needs no image library.
 */
async function crossing(
  page: Page,
  clip: { x: number; y: number; width: number; height: number },
): Promise<number> {
  const png = (await page.screenshot({ clip })).toString("base64");
  return page.evaluate(async (b64) => {
    const blob = await (await fetch(`data:image/png;base64,${b64}`)).blob();
    const bitmap = await createImageBitmap(blob);
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const g = canvas.getContext("2d")!;
    g.drawImage(bitmap, 0, 0);
    const { data } = g.getImageData(0, 0, bitmap.width, bitmap.height);
    let dimmest = 255;
    for (let x = 0; x < bitmap.width; x++) {
      let column = 0;
      for (let y = 0; y < bitmap.height; y++) {
        const i = 4 * (y * bitmap.width + x);
        column = Math.max(column, (data[i]! + data[i + 1]! + data[i + 2]!) / 3);
      }
      dimmest = Math.min(dimmest, column);
    }
    return dimmest;
  }, png);
}

/**
 * The gap between the two orbits: two voices sit side by side, so the middle of the screen
 * (a narrow column, from a little above to a little below the centre) holds no orbit. The
 * link, drawn from one orbit's centre to the other's, crosses it.
 */
const GAP = { x: 630, y: 340, width: 20, height: 120 };

async function openStage(page: Page, coupled: boolean, flags = ""): Promise<void> {
  await page.goto("about:blank"); // a fresh page: a new hash alone would not reload it
  await page.goto(`./?mute&nowelcome&nosw${flags}#patch=${shareLink(pair(coupled))}`);
  await expect(page.locator(".screen-pending")).toHaveCount(0);
  await page.keyboard.press("s");
  const stage = page.getByRole("region", { name: /stage/i });
  await expect(stage.locator("canvas").first()).toBeVisible();
  await page.keyboard.press("Space");
  await expect(stage.getByRole("button", { name: /^stop$/i })).toBeVisible();
  await page.keyboard.press("h"); // hide the labels and the display: only the scene is left
  await expect(stage.getByRole("button", { name: /^stop$/i })).toBeHidden();
}

test("on the Stage a line joins a leader to its follower, and only then", async ({ page }) => {
  // Without the coupling cable no line crosses the gap (the floor's grid is lower).
  await openStage(page, false);
  await page.waitForTimeout(2000);
  const dark = await crossing(page, GAP);
  expect(dark).toBeLessThan(30); // measured: 6

  // With it, a bright line crosses the gap once the follower locks (it is faint before).
  await openStage(page, true);
  await expect.poll(() => crossing(page, GAP), { timeout: 15_000 }).toBeGreaterThan(80); // measured: 123
});

test("under the curtain the Stage does not draw the wiring", async ({ page }) => {
  await openStage(page, true, "&curtain");
  // Long enough for the follower to lock: without the curtain the line is bright by now.
  await page.waitForTimeout(6000);
  expect(await crossing(page, GAP)).toBeLessThan(30);
});
