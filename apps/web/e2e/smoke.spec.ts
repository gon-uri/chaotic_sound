/**
 * The smoke test (ADR 0051): one short visit that touches each thing the site must do. It runs
 * in Chrome and in WebKit (Safari's engine) before every publication, on the built site. The
 * other files test each part in depth; this one only asks "does it work at all?".
 */

import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, openApp, test } from "./fixtures.ts";

/**
 * Can this browser run audio on this machine at all? A machine without a sound card may leave
 * WebKit's audio clock still (Chrome has a fake device). That says nothing about the app, so
 * the test asks with two lines of Web Audio, not with the app.
 */
async function hasAudioClock(page: Page): Promise<boolean> {
  await page.evaluate(() => {
    addEventListener(
      "pointerdown",
      () => {
        const ctx = new AudioContext();
        void ctx.resume();
        const poll = setInterval(() => {
          if (ctx.currentTime === 0) return;
          clearInterval(poll);
          void ctx.close();
          document.documentElement.dataset.audioClock = "runs";
        }, 50);
      },
      { once: true },
    );
  });
  await page.locator(".statusbar").click(); // audio needs a gesture
  return page
    .waitForFunction(() => document.documentElement.dataset.audioClock === "runs", null, {
      timeout: 5000,
    })
    .then(
      () => true,
      () => false,
    );
}

test("a short visit: play, a knob, a preset, a WAV, a share link, Learn more", async ({
  page,
  browserName,
}, info) => {
  await openApp(page);
  await expect(page.locator(".box-output")).toBeVisible();

  // Play (muted): the engine's time advances. Then stop.
  const audio = browserName === "chromium" || (await hasAudioClock(page));
  if (audio) {
    const elapsed = page.getByRole("timer", { name: /elapsed/i });
    const before = await elapsed.textContent();
    await page.getByRole("button", { name: /^play$/i }).click();
    await expect(page.getByRole("button", { name: /^stop$/i })).toBeVisible();
    await expect.poll(() => elapsed.textContent()).not.toBe(before);
  } else {
    info.annotations.push({ type: "warning", description: "no audio clock here: Play not tested" });
    console.warn(`[smoke] ${browserName}: this machine has no audio clock, Play was not tested`);
  }

  // A knob moves.
  const knob = page.locator('[data-id="osc1"]').getByRole("slider").first();
  const start = await knob.getAttribute("aria-valuenow");
  await knob.focus();
  await page.keyboard.press("ArrowUp");
  await expect.poll(() => knob.getAttribute("aria-valuenow")).not.toBe(start);
  if (audio) await page.getByRole("button", { name: /^stop$/i }).click();

  // A preset, one that waits for keys.
  await page.getByRole("button", { name: /file/i }).click();
  await page.getByRole("menuitem", { name: /^presets/i }).click();
  const gallery = page.getByRole("dialog");
  await gallery.getByRole("button", { name: /^Load Play Me/ }).click();
  await expect(gallery).toBeHidden();
  await expect(page.locator(".box-keyboard")).toBeVisible();

  // Its WAV is not silent, though nobody played, and the notice says what it plays.
  await page.getByRole("button", { name: /export wav/i }).click();
  await page.getByRole("radio", { name: /^5 s/ }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: /export$/i }).click();
  const bytes = await readFile(await (await downloading).path());
  expect(bytes.subarray(0, 4).toString("ascii")).toBe("RIFF");
  expect(bytes.length).toBe(44 + 5 * 48_000 * 4);
  let peak = 0;
  for (let i = 44; i < bytes.length; i += 2) peak = Math.max(peak, Math.abs(bytes.readInt16LE(i)));
  expect(peak / 32_768).toBeGreaterThan(0.1);
  await expect(page.getByText(/plays a short built-in phrase/)).toBeVisible();

  // A share link, opened as somebody who receives it: on a page with nothing saved.
  await page.getByRole("button", { name: /^share/i }).click();
  const link = await page.locator('input[value*="#patch="]').inputValue();
  await page.evaluate(() => localStorage.clear());
  await page.goto("about:blank");
  await page.goto(link.replace("#", "?mute#"));
  await expect(page.locator(".box-keyboard")).toBeVisible();

  // Learn more: the page of the voice's system.
  await page
    .getByRole("button", { name: /learn more/i })
    .first()
    .click();
  await expect(
    page
      .getByRole("dialog")
      .getByRole("heading", { name: /lorenz/i })
      .first(),
  ).toBeVisible();
});
