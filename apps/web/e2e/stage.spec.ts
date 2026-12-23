/**
 * The Stage: loaded only when opened, opened and closed by keys, plays with Space, and draws
 * one orbit per voice (16 of them in the second test, which also measures the frame rate).
 */

import { readFileSync } from "node:fs";
import { shareLink } from "./catalogHelpers.ts";
import { expect, openApp, test } from "./fixtures.ts";

/** A patch with `n` dynamical boxes mixed into the output. */
function voicesPatch(n: number): string {
  const systems = ["lorenz", "rossler", "chua", "rikitake", "duffing"];
  const notes = ["A2", "C3", "E3", "G3", "A3", "C4", "E4", "G4", "B2", "D3", "F3", "B3"];
  const blocks: object[] = [
    { id: "out", type: "output", params: { volume: 0.3 } },
    { id: "mix", type: "sum" },
  ];
  const cables: object[] = [{ from: "mix.out", to: "out.in" }];
  for (let i = 0; i < n; i++) {
    const params = { system: systems[i % 5], note: notes[i % notes.length], amp: 0.3 };
    blocks.push({ id: `v${i}`, type: "dynamical", params });
    cables.push({ from: `v${i}.out`, to: "mix.in" });
  }
  return JSON.stringify({ format: "chaotic-sound-patch", version: 0, blocks, cables });
}

test("the Stage opens lazily, plays and closes with its keys", async ({ page }) => {
  const scripts: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "script") scripts.push(r.url());
  });
  await openApp(page);
  // The editor did not load the Stage's code (nor Three.js) on its own.
  expect(scripts.some((u) => /\/Stage-[^/]*\.js$/.test(u))).toBe(false);

  await page.keyboard.press("s");
  const stage = page.getByRole("region", { name: /stage/i });
  await expect(stage).toBeVisible();
  await expect(stage.locator("canvas").first()).toBeVisible();
  await expect(stage.getByText(/press space to play/i)).toBeVisible();
  await expect(stage.getByText(/osc1/)).toBeVisible(); // the default patch's voice label

  // Space plays (the app's global shortcut keeps working on stage).
  await page.keyboard.press("Space");
  await expect(stage.getByRole("button", { name: /^stop$/i })).toBeVisible();
  await expect(stage.getByText(/press space to play/i)).toBeHidden();

  // H hides the labels and the display; H again shows them.
  await page.keyboard.press("h");
  await expect(stage.getByRole("button", { name: /^stop$/i })).toBeHidden();
  await page.keyboard.press("h");
  await expect(stage.getByRole("button", { name: /^stop$/i })).toBeVisible();

  await page.keyboard.press("Space");
  await page.keyboard.press("Escape");
  await expect(stage).toBeHidden();
});

test("sixteen voices on stage (and the frame rate)", async ({ page }, info) => {
  await openApp(page);
  // Open a 16-voice patch through File → Open (a file chooser, as a user would).
  await page.getByRole("button", { name: /file/i }).click();
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("menuitem", { name: /^open/i }).click();
  const chooser = await choosing;
  await chooser.setFiles({
    name: "sixteen.json",
    mimeType: "application/json",
    buffer: Buffer.from(voicesPatch(16)),
  });
  await expect(page.getByText(/18 boxes/)).toBeVisible();

  await page.getByRole("button", { name: /stage/i }).click();
  const stage = page.getByRole("region", { name: /stage/i });
  await expect(stage.getByText(/· v\d+$/)).toHaveCount(16);
  await page.keyboard.press("Space");
  await expect(stage.getByRole("button", { name: /^stop$/i })).toBeVisible();

  // Count animation frames for 3 seconds while all sixteen play. Without a graphics card
  // (GitHub's machines) Chrome draws 3D on the processor and the Stage draws lightly
  // (ADR 0048; four voices are tested in stage-light.spec.ts). Sixteen made 2 frames per second
  // there on a laptop 30 times overloaded; full drawing makes far less than one.
  const fps = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let frames = 0;
        const t0 = performance.now();
        const tick = (): void => {
          frames++;
          if (performance.now() - t0 < 3000) requestAnimationFrame(tick);
          else resolve((frames * 1000) / (performance.now() - t0));
        };
        requestAnimationFrame(tick);
      }),
  );
  info.annotations.push({ type: "fps (16 voices, headless)", description: fps.toFixed(1) });
  const gpu = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    return gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "none";
  });
  const software = /swiftshader|llvmpipe|software|none/i.test(gpu);
  console.log(`stage: ${fps.toFixed(1)} frames per second with 16 voices (headless, ${gpu})`);
  expect(fps).toBeGreaterThan(software ? 1 : 5);

  await page.keyboard.press("Space");
  await page.keyboard.press("s");
  await expect(stage).toBeHidden();
});

test("a label says the note that sounds, under its orbit", async ({ page }) => {
  // Melody and Weather: a quantizer moves the lead's pitch, so its set note (A3) is not heard.
  const file = new URL("../src/presets/patches/melody_and_weather.json", import.meta.url);
  const patch = JSON.parse(readFileSync(file, "utf8"));
  await page.goto(`./?mute&nowelcome&nosw#patch=${shareLink(patch)}`);
  await expect(page.locator(".screen-pending")).toHaveCount(0);
  await page.keyboard.press("s");
  const label = page.locator(".stage-label", { hasText: "lead" });
  await expect(label).toBeVisible();
  await expect(label).toHaveText(/ · A3 · lead$/);
  await page.keyboard.press("Space");
  const notes = new Set<string>();
  await expect
    .poll(
      async () => {
        notes.add(/· (\S+) · lead/.exec((await label.textContent()) ?? "")?.[1] ?? "");
        return notes.size;
      },
      { timeout: 20_000, intervals: [100] },
    )
    .toBeGreaterThan(2);
  await page.keyboard.press("Space");
  await expect(label).toHaveText(/ · A3 · lead$/); // stopped: the set note again
});

test("after Stop the wave on the Stage rings out with the sound", async ({ page }) => {
  await openApp(page);
  await page.keyboard.press("s");
  const stage = page.getByRole("region", { name: /stage/i });
  await stage.getByRole("button", { name: /^play$/i }).click();
  /** How many rows of the small scope hold ink: a flat line fills very few. */
  const rows = (press: boolean): Promise<number> =>
    page.evaluate(async (stop) => {
      if (stop) document.querySelector<HTMLElement>(".stage-play")!.click();
      const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      for (let i = 0; i < 3; i++) await frame();
      const c = document.querySelector<HTMLCanvasElement>(".stage-scope")!;
      const { data } = c.getContext("2d")!.getImageData(0, 0, c.width, c.height);
      const lit = new Set<number>();
      for (let i = 3; i < data.length; i += 4)
        if (data[i]! > 0) lit.add(Math.floor(i / 4 / c.width));
      return lit.size;
    }, press);
  await expect.poll(() => rows(false)).toBeGreaterThan(6);
  await page.waitForTimeout(1000);
  expect(await rows(true)).toBeGreaterThan(6); // three frames after Stop
  await expect.poll(() => rows(false)).toBeLessThan(4);
});
