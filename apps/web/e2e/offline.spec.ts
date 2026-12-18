/**
 * Installable and offline: the manifest is served, the service worker takes control, its
 * cache holds the whole build, and with the network cut the app still loads, plays and
 * opens Learn more (a lazy chunk).
 */

import { expect, openApp, test } from "./fixtures.ts";

test("the manifest and icons are served", async ({ page, request }) => {
  await openApp(page, "&nosw");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await request.get(href ?? "")).json();
  expect(manifest.display).toBe("standalone");
  for (const icon of manifest.icons as { src: string }[]) {
    expect(icon.src.startsWith("/")).toBe(false); // relative: the site lives under a sub-path
    expect((await request.get(icon.src)).ok()).toBe(true);
  }
  // `?nosw`: no worker was registered.
  const registered = await page.evaluate(
    async () => (await navigator.serviceWorker.getRegistrations()).length,
  );
  expect(registered).toBe(0);
});

test("after one visit the app works with no network", async ({ page, context }) => {
  await openApp(page);
  // Wait until the worker is installed and active, then reload so it controls the page.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);

  // The cache holds every file the worker lists (the whole build but old font formats).
  const { listed, cached } = await page.evaluate(async () => {
    const source = await (await fetch("./sw.js")).text();
    const files = JSON.parse(/const FILES = (\[[\s\S]*?\]);/.exec(source)?.[1] ?? "[]");
    const keys = await caches.keys();
    const cache = await caches.open(keys.find((k) => k.startsWith("chaotic-sound-")) ?? "");
    let hits = 0;
    for (const f of files as string[]) if (await cache.match(new URL(f, location.href))) hits++;
    return { listed: (files as string[]).length, cached: hits };
  });
  expect(listed).toBeGreaterThan(20);
  expect(cached).toBe(listed);

  // Cut the network: the app still loads, plays, and opens Learn more.
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("button", { name: /^(play|stop)$/i })).toBeVisible();
  await page.getByRole("button", { name: /^(play|stop)$/i }).click();
  await expect(page.getByText(/\d{4,6} Hz/)).toBeVisible(); // the audio worklet loaded
  await page.getByRole("button", { name: /^(play|stop)$/i }).click();
  await page
    .getByRole("button", { name: /learn more/i })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog").locator("canvas").first()).toBeVisible();
  await context.setOffline(false);
});
