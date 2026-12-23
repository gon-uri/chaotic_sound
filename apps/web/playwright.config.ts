/**
 * Playwright: the end-to-end browser tests (ADR 0024). Run them with `npm run e2e` from
 * the repo root. They are NOT part of `npm test` (that stays Vitest, fast and browserless).
 *
 * What Playwright does: it starts a real browser (here the Google Chrome installed on the
 * machine, `channel: "chrome"`, so nothing is downloaded), opens the app, and drives it
 * like a person would: clicks, keys, downloads. A test reads like a script of a visit;
 * `expect(...)` assertions wait (up to a timeout) until the page reaches the expected state,
 * so there are no fixed sleeps.
 *
 * The tests run against the production build, served by `vite preview` (the `webServer`
 * option below builds it and starts the server first), because that is what users get and
 * the only place where the service worker runs.
 *
 * Browsers ("projects"): Chrome runs every file. With E2E_WEBKIT=1, WebKit (Safari's engine,
 * which Playwright downloads: `npx playwright install webkit`) also runs the smoke test
 * (ADR 0051). It is off by default, so `npm run e2e` still downloads nothing.
 */

import { defineConfig } from "@playwright/test";

// E2E_PORT: another port, so two checkouts (git worktrees) can run the tests at once.
// Not 4190, the old default: it is on the web's list of blocked ports, and WebKit on Linux
// refuses to open it.
const PORT = Number(process.env.E2E_PORT ?? 4319);
// E2E_BUILT: test the dist/ that is already there, without building it again (pages.yml).
const serve = `npx vite preview --port ${PORT} --strictPort`;

export default defineConfig({
  testDir: "e2e",
  // Screenshots and traces of failed tests. Inside node_modules/, which git and the linter
  // already ignore.
  outputDir: "node_modules/.e2e-results",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1, // one Chrome at a time: the audio engine and WebGL are heavy
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}/`,
    headless: true,
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: Number(process.env.E2E_DPR ?? 1),
    acceptDownloads: true,
  },
  projects: [
    {
      name: "chrome",
      use: {
        channel: "chrome",
        launchOptions: {
          args: [
            // Let the AudioContext start without waiting for a "real" gesture, and run without a
            // sound card (CI machines have none): Chrome then plays into a fake output device.
            "--autoplay-policy=no-user-gesture-required",
            "--use-fake-ui-for-media-stream",
          ],
        },
      },
    },
    ...(process.env.E2E_WEBKIT
      ? [{ name: "webkit", testMatch: "smoke.spec.ts", use: { browserName: "webkit" as const } }]
      : []),
  ],
  webServer: {
    command: process.env.E2E_BUILT ? serve : `npm run build && ${serve}`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: "ignore",
  },
});
