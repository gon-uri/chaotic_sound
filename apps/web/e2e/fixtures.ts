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
