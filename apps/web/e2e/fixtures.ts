/**
 * Shared by every end-to-end test: a `test` that fails on any console error or uncaught
 * exception in the page, and a helper to open the app silently.
 *
 * Playwright "fixtures" are values a test asks for by name (`async ({ page }) => …`);
 * `test.extend` adds our own. The `page` fixture below wraps Playwright's: it listens to
 * the console before the test runs, and checks what it heard after the test is done.
 */

import { test as base, expect, type Page } from "@playwright/test";

export const test = base.extend<{ page: Page }>({
  page: async ({ page }, use) => {
    const problems: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") problems.push(`console error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => {
      // Not a fault: a size changed twice in one frame, so the browser reports it in the next.
      // WebKit announces that as an uncaught error (React Flow measures its boxes this way).
      if (err.message.startsWith("ResizeObserver loop")) return;
      problems.push(`uncaught: ${err.message}`);
    });
    await use(page); // the test runs here
    expect(problems, "the page logged errors").toEqual([]);
  },
});

export { expect };

/**
 * Open the editor: `?mute` keeps the speakers silent (the engine still runs), `nowelcome`
 * skips the welcome screen. `extra` adds more address flags.
 */
export async function openApp(page: Page, extra = ""): Promise<void> {
  await page.goto(`./?mute&nowelcome${extra}`);
  await expect(page.getByRole("button", { name: /^(play|stop)$/i })).toBeVisible();
}

/** The status bar's "N boxes" count. */
export async function boxCount(page: Page): Promise<number> {
  const text = await page.getByText(/\d+ boxes/).textContent();
  return Number(/(\d+) boxes/.exec(text ?? "")?.[1] ?? Number.NaN);
}

/** Around every break point of the header (styles/touch.css), and some sizes between them. */
const WIDTHS = [
  1700, 1641, 1640, 1600, 1561, 1560, 1536, 1501, 1500, 1461, 1460, 1440, 1401, 1400, 1366, 1346,
  1345, 1311, 1310, 1300, 1280, 1241, 1240, 1200, 1191, 1190, 1131, 1130, 1120, 1100, 1024, 981,
  980, 960, 930, 905, 900, 801, 800, 600, 390,
];

/** The header fits at every width of the window, and the name of the page is whole or away. */
export async function expectToolbarFits(page: Page, what = "the toolbar"): Promise<void> {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    const sizes = await page.evaluate(() => ({
      toolbar: document.querySelector(".toolbar")?.scrollWidth ?? 0,
      page: document.documentElement.scrollWidth,
      name:
        (document.querySelector(".brand")?.scrollWidth ?? 0) -
        (document.querySelector(".brand")?.clientWidth ?? 0),
    }));
    expect(sizes.name, `the name is cut at ${width} px (${what})`).toBeLessThanOrEqual(0);
    expect(sizes.toolbar, `${what} at ${width} px`).toBeLessThanOrEqual(width);
    expect(sizes.page, `page at ${width} px (${what})`).toBeLessThanOrEqual(width);
  }
}
