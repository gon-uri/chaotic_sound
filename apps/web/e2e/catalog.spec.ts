/**
 * The catalog off the first load (ADR 0032): each system's tables are a chunk of their own,
 * downloaded on demand. These tests hold those downloads back with `page.route` (Playwright
 * answers the page's requests itself: here it waits before letting one through, or fails
 * it), and check what the visitor sees meanwhile.
 *
 * `&nosw`: no service worker, so every request reaches the network (and `page.route`).
 */

import { readFileSync } from "node:fs";
import { test as base, type Page, type Route } from "@playwright/test";
import { expect, openApp, test } from "./fixtures.ts";

/** The systems, read from the catalog itself (never assume how many there are). */
const SYSTEMS: string[] = Object.keys(
  JSON.parse(readFileSync(new URL("../../../catalog/systems.json", import.meta.url), "utf8"))
    .systems,
);
/** A system's chunk in the build: assets/<name>-<hash>.js. */
const CHUNK = new RegExp(`/assets/(${SYSTEMS.join("|")})-[\\w-]+\\.js$`);
const systemOf = (url: string): string => CHUNK.exec(url)?.[1] ?? "?";

/** Hold every system chunk until `release()`; `asked` lists the systems requested. */
async function holdSystems(page: Page): Promise<{ asked: string[]; release: () => void }> {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  const asked: string[] = [];
  await page.route(CHUNK, async (route: Route) => {
    asked.push(systemOf(route.request().url()));
    await gate;
    await route.continue();
  });
  return { asked, release };
}

const playButton = (page: Page) => page.getByRole("button", { name: /^(play|stop)$/i });
/** The status bar's sample rate: shown once the engine plays. */
const playing = (page: Page) => page.getByText(/\d{4,6} Hz/);

test("the shell paints before the catalog, the boxes fill in, and Play waits for them", async ({
  page,
}) => {
  expect(SYSTEMS.length).toBeGreaterThan(1);
  const { asked, release } = await holdSystems(page);
  await openApp(page, "&nosw");

  // The shell is there: the toolbar (its mark drawn from build-time data), the box faces
  // with their knobs, and a calm loading message on the screen.
  await expect(page.locator(".mark-trace")).toHaveAttribute("d", /^M[\d.]+ /);
  await expect(page.getByRole("combobox", { name: /system/i })).toHaveValue("rossler");
  await expect(page.locator(".screen-pending")).toContainText("Loading Rössler…");
  const before = await page.locator(".box-dynamical").boundingBox();
  // The seed patch asks for its one system, and nothing else.
  expect(asked).toEqual(["rossler"]);

  // Play now: it waits for the tables (no sound yet), then starts by itself.
  await playButton(page).click();
  await page.waitForTimeout(500);
  await expect(playing(page)).toHaveCount(0);
  release();
  await expect(page.locator(".screen-pending")).toHaveCount(0);
  await expect(playing(page)).toBeVisible();
  // The face did not move or change size when the picture arrived.
  expect(await page.locator(".box-dynamical").boundingBox()).toEqual(before);
  expect(asked).toEqual(["rossler"]);
  await playButton(page).click();
});

test("a preset of another system loads after the start", async ({ page }) => {
  await openApp(page, "&nosw");
  await expect(page.locator(".screen-pending")).toHaveCount(0); // Rössler is here
  const { asked, release } = await holdSystems(page);

  await page.getByRole("button", { name: /file/i }).click();
  await page.getByRole("menuitem", { name: /^presets/i }).click();
  const gallery = page.getByRole("dialog");
  await gallery.getByRole("button", { name: /^Load Double Scroll Echoes/ }).click();
  await expect(gallery).toBeHidden();

  // The old patch stays while Chua downloads, and the status bar says so.
  await expect(page.getByRole("status").filter({ hasText: "Loading Chua…" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: /system/i }).first()).toHaveValue("rossler");
  expect(asked).toContain("chua");
  release();
  await expect(page.getByRole("combobox", { name: /system/i }).first()).toHaveValue("chua");
  await expect(page.getByText("Loading Chua…")).toHaveCount(0);
  await playButton(page).click();
  await expect(playing(page)).toBeVisible();
  await playButton(page).click();
});

test("a share link naming a system not loaded yet loads it", async ({ page }) => {
  const patch = {
    format: "chaotic-sound-patch",
    version: 0,
    blocks: [
      { id: "osc", type: "dynamical", params: { system: "aizawa" } },
      { id: "out", type: "output", params: {} },
    ],
    cables: [{ from: "osc.out", to: "out.in" }],
  };
  const link = shareLink(patch);
  const { release } = await holdSystems(page);
  await page.goto(`./?mute&nowelcome&nosw#patch=${link}`);
  await expect(page.getByRole("status").filter({ hasText: "Loading Aizawa…" })).toBeVisible();
  release();
  await expect(page.getByRole("combobox", { name: /system/i })).toHaveValue("aizawa");
  await expect(page.locator(".screen-pending")).toHaveCount(0);
  await expect(page.getByText(/loaded from the link/i)).toBeVisible();
});

/** A share link ("1u:" is the format without compression: base64url of the patch JSON). */
const shareLink = (patch: object): string =>
  `1u:${Buffer.from(JSON.stringify(patch)).toString("base64url")}`;

test("a voice switched to a system not loaded yet does not restart the other voice", async ({
  page,
}) => {
  // Two Rössler voices; the store and the worklet hold Rössler alone.
  const patch = {
    format: "chaotic-sound-patch",
    version: 0,
    blocks: [
      { id: "steady", type: "dynamical", params: { system: "rossler", note: "A3" } },
      { id: "moved", type: "dynamical", params: { system: "rossler", note: "E3" } },
      { id: "mix", type: "sum", params: {} },
      { id: "out", type: "output", params: {} },
    ],
    cables: [
      { from: "steady.out", to: "mix.in" },
      { from: "moved.out", to: "mix.in" },
      { from: "mix.out", to: "out.in" },
    ],
  };
  await page.goto(`./?mute&nowelcome&nosw#patch=${shareLink(patch)}`);
  await expect(page.locator(".screen-pending")).toHaveCount(0);
  await playButton(page).click();
  await expect(playing(page)).toBeVisible();

  // Record, at every probe frame, how many trail points each voice has. A voice whose block
  // is new (a restart) starts with an empty trail; a running one keeps it full.
  await page.evaluate(() => {
    type Probe = { trail: Float32Array | null; dim: number };
    const hook = (globalThis as unknown as Record<string, unknown>).chaoticSoundProbes as {
      getProbe(id: string): Probe | undefined;
      onProbeFrame(fn: () => void): () => void;
    };
    const record: Record<string, number[]> = { steady: [], moved: [] };
    (globalThis as unknown as Record<string, unknown>).trailRecord = record;
    hook.onProbeFrame(() => {
      for (const id of ["steady", "moved"]) {
        const p = hook.getProbe(id);
        if (p?.trail) record[id]!.push(p.trail.length / p.dim);
      }
    });
  });
  await page.waitForTimeout(500);

  // Switch one voice to a system that is not downloaded; it waits for it (held), then plays.
  const held = await holdSystems(page);
  const system = page
    .locator('.react-flow__node[data-id="moved"]')
    .getByRole("combobox", { name: /system/i });
  await system.selectOption("lorenz");
  await expect(page.getByRole("status").filter({ hasText: "Loading Lorenz…" })).toBeVisible();
  await page.waitForTimeout(300);
  held.release();
  await expect(system).toHaveValue("lorenz");
  await page.waitForTimeout(800);

  const record = (await page.evaluate(
    () => (globalThis as unknown as Record<string, unknown>).trailRecord,
  )) as Record<string, number[]>;
  expect(held.asked).toEqual(["lorenz"]);
  expect(record.steady!.length).toBeGreaterThan(30); // about 30 frames a second
  // A trail only grows (up to its capacity) until its block is new: count the drops.
  const drops = (counts: number[]) => counts.filter((c, i) => i > 0 && c < counts[i - 1]!).length;
  // The steady voice never restarted.
  expect(drops(record.steady!), record.steady!.join(" ")).toBe(0);
  // The positive control: the switched voice got a new block, and its trail started again.
  expect(drops(record.moved!), record.moved!.join(" ")).toBe(1);
  await playButton(page).click();
});

// A failed download logs "Failed to load resource" in the console, on purpose: this test
// uses Playwright's own `test`, and allows exactly those errors.
base("a failed download says so and offers Retry, which works", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !/Failed to (load resource|fetch)/.test(m.text())) {
      errors.push(m.text());
    }
  });
  page.on("pageerror", (e) => errors.push(e.message));
  let offline = true;
  await page.route(CHUNK, (route) => (offline ? route.abort() : route.continue()));
  await openApp(page, "&nosw");

  await expect(
    page.getByRole("alert").filter({ hasText: "Could not load Rössler." }),
  ).toBeVisible();
  // Play cannot start without the tables: a clear message, not silence.
  await playButton(page).click();
  await expect(page.getByText(/cannot play yet/i)).toBeVisible();

  offline = false;
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.locator(".screen-pending")).toHaveCount(0);
  await playButton(page).click();
  await expect(playing(page)).toBeVisible();
  await playButton(page).click();
  expect(errors).toEqual([]);
});

/**
 * Open Learn more on the seed patch's Rössler box, then go to the previous exhibit, Lorenz
 * (a system the patch does not use). Returns the system chunks asked for from the start.
 */
async function openLorenzExhibit(page: Page): Promise<string[]> {
  const { asked, release } = await holdSystems(page);
  release(); // let everything through, but count it
  await openApp(page, "&nosw");
  await expect(page.locator(".screen-pending")).toHaveCount(0);
  await page
    .locator('.react-flow__node[data-id="osc1"]')
    .getByRole("button", { name: /learn more/i })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { level: 1 })).toHaveText(/^Rössler/);
  await dialog.getByRole("button", { name: "Previous system" }).click();
  await expect(dialog.getByRole("heading", { level: 1 })).toHaveText(/^Lorenz/);
  await expect(dialog.locator("canvas").first()).toBeVisible();
  return asked;
}

test("Learn more on Lorenz downloads Lorenz alone; another exhibit loads its own", async ({
  page,
}) => {
  const asked = await openLorenzExhibit(page);
  // Among the systems' chunks: the seed patch's (Rössler) and the exhibit's, nothing else.
  expect(asked).toEqual(["rossler", "lorenz"]);

  // The previous exhibit (the last system, wrapping around) is not here: it says so, then
  // shows.
  const held = await holdSystems(page);
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Previous system" }).click(); // the last one
  const last = SYSTEMS[SYSTEMS.length - 1]!;
  await expect(dialog.getByRole("status")).toHaveText(/^Loading .+…$/);
  // Close still works while it waits, and so do the other buttons of the header.
  await expect(dialog.getByRole("button", { name: "Close" })).toBeFocused();
  held.release();
  await expect(dialog.getByRole("status")).toHaveCount(0);
  await expect(dialog.locator("canvas").first()).toBeVisible();
  expect(held.asked).toEqual([last]);
});

// A failed download logs "Failed to load resource" in the console, on purpose (as above).
base("a failed exhibit says so, the others still open, and Retry works", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !/Failed to (load resource|fetch)/.test(m.text())) {
      errors.push(m.text());
    }
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await openLorenzExhibit(page);
  // From now on Chua's download fails (a route added later is asked first).
  let chuaOffline = true;
  await page.route(CHUNK, (route) =>
    chuaOffline && systemOf(route.request().url()) === "chua" ? route.abort() : route.fallback(),
  );
  const dialog = page.getByRole("dialog");
  const title = dialog.getByRole("heading", { level: 1 });
  const next = dialog.getByRole("button", { name: "Next system" });

  await next.click(); // Rössler (the seed patch's: here)
  await expect(title).toHaveText(/^Rössler/);
  await expect(dialog.locator("canvas").first()).toBeVisible();
  await next.click(); // Chua: its download fails
  await expect(title).toHaveText(/^Chua/);
  await expect(dialog.getByRole("alert")).toHaveText(/Could not load Chua\./);
  await next.click(); // Rikitake: unaffected
  await expect(title).toHaveText(/^Rikitake/);
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await expect(dialog.locator("canvas").first()).toBeVisible();
  await dialog.getByRole("button", { name: "Previous system" }).click(); // back to Chua
  await expect(dialog.getByRole("alert")).toHaveText(/Could not load Chua\./);

  chuaOffline = false;
  await dialog.getByRole("button", { name: "Retry" }).click();
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await expect(title).toHaveText(/^Chua/);
  await expect(dialog.locator("canvas").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("the Atlas downloads a card's system when the card comes into view", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 }); // one column of cards
  await openApp(page, "&nosw");
  await expect(page.locator(".screen-pending")).toHaveCount(0); // Rössler is here
  const { asked, release } = await holdSystems(page);
  release();
  // The Atlas opens from an exhibit ("Atlas"): open Rössler's from its box first.
  await page
    .getByRole("button", { name: /learn more/i })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Atlas" }).click();
  await dialog.getByRole("button", { name: "All systems" }).click();
  const cards = dialog.locator(".lx-card");
  await expect(cards).toHaveCount(SYSTEMS.length);
  await expect(cards.first().locator(".lx-card-pending")).toHaveCount(0); // Lorenz drew
  // The cards far below were not asked for.
  expect(asked.length).toBeLessThan(SYSTEMS.length - 1);
  expect(asked).not.toContain(SYSTEMS[SYSTEMS.length - 1]);
  // Scroll to the last card: its system downloads, and its miniature replaces the line.
  const last = cards.last();
  await last.scrollIntoViewIfNeeded();
  await expect(last.locator(".lx-card-pending")).toHaveCount(0);
  expect(asked).toContain(SYSTEMS[SYSTEMS.length - 1]);
});

test("a lesson, the Stage and undo work when the catalog arrives late", async ({ page }) => {
  const { release } = await holdSystems(page);
  await openApp(page, "&nosw&lesson=what-is-chaos");
  // The lesson waits for its patch's systems, with the rail's own loading line.
  await expect(page.locator(".lesson-loading")).toBeVisible();
  release();
  const rail = page.getByRole("complementary", { name: /^lesson:/i });
  await expect(rail).toBeVisible();
  await expect(rail.locator(".lesson-count")).toHaveText("Step 1 of 8");
  await expect(page.locator(".screen-pending")).toHaveCount(0);
  await rail.locator(".lesson-leave").click();
  await expect(rail).toBeHidden();

  // Switch a box to a system not loaded yet (held), undo after it arrives, open the Stage.
  const held = await holdSystems(page);
  // One named box: React Flow may add the boxes to the page in another order while the
  // view settles, so "the first System menu" is not always the same box.
  const system = page
    .locator('.react-flow__node[data-id="voice_a"]')
    .getByRole("combobox", { name: /system/i });
  const before = await system.inputValue();
  const other = SYSTEMS.find((s) => s !== before && s !== "lorenz" && s !== "rossler")!;
  await system.selectOption(other);
  await expect(system).toHaveValue(before); // waits for the download
  held.release();
  await expect(system).toHaveValue(other);
  await page.locator(".react-flow__pane").click({ position: { x: 5, y: 5 } }); // focus the canvas
  await page.keyboard.press("ControlOrMeta+z");
  await expect(system).toHaveValue(before);
  await page.keyboard.press("s");
  const stage = page.getByRole("region", { name: /stage/i });
  await expect(stage.locator("canvas").first()).toBeVisible();
});
