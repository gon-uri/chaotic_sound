/**
 * The Play view (ADR 0053): one finger plays the whole patch. What these tests watch is the
 * sound itself (the live numbers of the engine, `chaoticSoundProbes`) and the patch, which
 * must not change unless "Keep" says so. Always silent (`?mute`).
 */

import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, openApp, test } from "./fixtures.ts";

const view = (page: Page) => page.getByRole("region", { name: "Play view" });
const glass = (page: Page) => page.locator(".pad-glass");
const undo = (page: Page) => page.getByRole("button", { name: "Undo" });

/** The pitch (Hz) of the default patch's voice as the engine plays it now; 0: no sound yet. */
const pitch = (page: Page) =>
  page.evaluate(() => {
    type Hook = { getProbe(id: string): { values: Record<string, number> } | undefined };
    const hook = (globalThis as unknown as { chaoticSoundProbes: Hook }).chaoticSoundProbes;
    return hook.getProbe("osc1")?.values.hz ?? 0;
  });

/** Real fingers, through Chrome's own protocol: each has a number and may move on its own. */
async function fingers(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const down = new Map<number, { x: number; y: number }>();
  const send = (type: "touchStart" | "touchMove" | "touchEnd", which = [...down]) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: which.map(([id, at]) => ({ id, ...at })),
    });
  return {
    async press(id: number, x: number, y: number): Promise<void> {
      down.set(id, { x, y });
      await send("touchStart");
    },
    async slide(id: number, x: number, y: number): Promise<void> {
      const from = down.get(id)!;
      for (let i = 1; i <= 8; i++) {
        down.set(id, { x: from.x + ((x - from.x) * i) / 8, y: from.y + ((y - from.y) * i) / 8 });
        await send("touchMove");
      }
    },
    async lift(id: number): Promise<void> {
      const at = down.get(id)!;
      down.delete(id);
      await send("touchEnd", [[id, at]]); // "touchEnd" names the finger that goes up
    },
  };
}

/** A place on the glass, as shares of its width and height (from its top left corner). */
async function spot(page: Page, across: number, down: number): Promise<[number, number]> {
  const box = (await glass(page).boundingBox())!;
  return [box.x + across * box.width, box.y + down * box.height];
}

/** What is wrong with the places of the buttons and the words: cut, too small, one on another. */
function faultsOf(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth) out.push("the page scrolls");
    const rects = (selector: string) =>
      [...document.querySelectorAll<HTMLElement>(selector)].map((e) => ({
        e,
        r: e.getBoundingClientRect(),
      }));
    for (const { e, r } of rects(".pad button, .pad-word, .pad-hint, .pad-title")) {
      const name = e.textContent || e.className;
      if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight) {
        out.push(`${name} leaves the screen`);
      }
      if (e.scrollWidth > e.clientWidth + 1) out.push(`${name} is cut`);
    }
    for (const { e, r } of rects(".pad button")) {
      if (r.width < 44 || r.height < 44) out.push(`${e.className} is small for a finger`);
    }
    const parts = rects(".pad button, .pad-word, .pad-hint");
    for (const a of parts) {
      for (const b of parts) {
        if (a.e === b.e || a.e.compareDocumentPosition(b.e) & 2) continue;
        const apart =
          a.r.right <= b.r.left ||
          b.r.right <= a.r.left ||
          a.r.bottom <= b.r.top ||
          b.r.bottom <= a.r.top;
        if (!apart) out.push(`${a.e.textContent} touches ${b.e.textContent}`);
      }
    }
    return out;
  });
}

async function seriousViolations(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).include(".pad").analyze();
  return violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the dock opens it, the first touch starts the sound, a second finger presses a switch", async ({
    page,
  }) => {
    await openApp(page);
    await page.locator(".dock-pad").tap();
    await expect(view(page)).toBeVisible();
    await expect(page.getByText("Slide a finger")).toBeVisible();

    const hand = await fingers(page);
    await hand.press(1, ...(await spot(page, 0.5, 0.5)));
    await expect(view(page).getByRole("button", { name: "Stop" })).toBeVisible();
    await expect(page.getByText("Slide a finger")).toBeHidden();
    await expect.poll(() => pitch(page)).toBeGreaterThan(0);

    // To the right edge: a higher note.
    const before = await pitch(page);
    await hand.slide(1, ...(await spot(page, 0.97, 0.5)));
    await expect.poll(() => pitch(page)).toBeGreaterThan(before * 1.5);

    // The first finger stays down; another one presses the switch, and it lights up.
    await glass(page).evaluate((e) => {
      e.addEventListener("pointerdown", () => e.setAttribute("data-down-again", ""));
    });
    const button = page.locator(".pad-switch").first();
    await expect(button).toHaveAttribute("aria-pressed", "false");
    const box = (await button.boundingBox())!;
    await hand.press(2, box.x + box.width / 2, box.y + box.height / 2);
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await hand.lift(2);
    await hand.slide(1, ...(await spot(page, 0.03, 0.5)));
    await expect.poll(() => pitch(page)).toBeLessThan(before);
    await hand.lift(1);
    await expect(button).toHaveAttribute("aria-pressed", "true"); // one press, not two
    await expect(glass(page)).not.toHaveAttribute("data-down-again");

    // Out: the patch's own pitch is back, and the sound goes on.
    await view(page).getByRole("button", { name: "Leave the Play view" }).tap();
    await expect(view(page)).toHaveCount(0);
    await expect.poll(() => pitch(page)).toBeCloseTo(before, 0);
    await expect(page.locator(".dock-play")).toHaveAccessibleName(/stop/i);
  });

  test("right after a flick, the first tap on a button counts", async ({ page }) => {
    // Without the "touchmove" listener of Glass.tsx this fails in Chrome on Linux (not on a Mac).
    await openApp(page, "&pad");
    await expect(glass(page)).toBeVisible();
    const hand = await fingers(page);
    await hand.press(1, ...(await spot(page, 0.9, 0.5)));
    await hand.slide(1, ...(await spot(page, 0.1, 0.5)));
    await hand.lift(1);
    await view(page).getByRole("button", { name: "Next sound" }).tap();
    await expect(view(page).getByRole("heading")).toHaveText("Butterfly Sings");
  });

  test("a look at the pad starts no sound, also not with the next preset", async ({ page }) => {
    // The live numbers say nothing before Play, so this listens to the master output itself.
    await page.addInitScript(() => {
      const make = AudioContext.prototype.createAnalyser;
      AudioContext.prototype.createAnalyser = function () {
        const analyser = make.call(this);
        (globalThis as { heard?: () => number }).heard = () => {
          const samples = new Float32Array(analyser.fftSize);
          analyser.getFloatTimeDomainData(samples);
          return Math.max(...samples.map(Math.abs));
        };
        return analyser;
      };
    });
    const loudest = () =>
      page.evaluate(() => (globalThis as unknown as { heard: () => number }).heard());
    await openApp(page);
    await page.locator(".dock-pad").tap();
    await expect(glass(page)).toBeVisible();
    await view(page).getByRole("button", { name: "Next sound" }).tap();
    await expect(view(page).getByRole("heading")).toHaveText("Butterfly Sings");
    for (let i = 0; i < 5; i++) {
      await page.waitForTimeout(200);
      expect(await loudest()).toBe(0);
    }
    const play = view(page).getByRole("button", { name: "Play", exact: true });
    await play.tap();
    await expect.poll(loudest).toBeGreaterThan(0.01); // it does listen
    await expect(page.locator(".toast-error")).toHaveCount(0);
  });

  test("until the pad has been opened once, the card says what the Pad button is", async ({
    page,
  }) => {
    await openApp(page);
    await page.keyboard.press("]");
    const line = page.locator(".np-peek");
    await expect(line).toHaveText("Tap Pad to play it with one finger");
    await page.locator(".dock-pad").tap();
    await expect(glass(page)).toBeVisible();
    await view(page).getByRole("button", { name: "Leave the Play view" }).tap();
    await expect(line).not.toHaveText("Tap Pad to play it with one finger");
  });

  /**
   * An iPhone starts sound only in answer to a finger that lifts, a tap or a key, not to one
   * that comes down. This gives Chrome the same rule (no iPhone runs these tests).
   */
  const iPhoneRule = () => {
    const Real = globalThis.AudioContext;
    let answering = false;
    for (const name of ["touchend", "click", "keydown"]) {
      const begin = () => {
        answering = true;
        setTimeout(() => {
          answering = false;
        });
      };
      globalThis.addEventListener(name, begin, true);
    }
    let waiting: (() => void)[] = [];
    globalThis.AudioContext = class extends Real {
      #allowed = false;
      constructor(options?: AudioContextOptions) {
        super(options);
        void super.suspend();
      }
      override get state() {
        return this.#allowed ? super.state : "suspended";
      }
      override async resume() {
        if (!answering && !this.#allowed) return new Promise<void>((done) => waiting.push(done));
        this.#allowed = true;
        await super.resume();
        for (const done of waiting) done();
        waiting = [];
      }
    };
  };

  test("with the iPhone's rule, the pad sounds under the first finger", async ({ page }) => {
    await page.addInitScript(iPhoneRule);
    await openApp(page);
    await page.locator(".dock-pad").tap(); // this tap prepares the sound
    const hand = await fingers(page);
    await expect(glass(page)).toBeVisible();
    await hand.press(1, ...(await spot(page, 0.9, 0.9)));
    await expect.poll(() => pitch(page)).toBeGreaterThan(0); // the finger is still down
    await hand.lift(1);
    await expect(page.locator(".toast")).toHaveCount(0); // and nothing went wrong on the way
  });

  test("with the iPhone's rule and the pad in the address, a short tap is enough", async ({
    page,
  }) => {
    await page.addInitScript(iPhoneRule);
    await openApp(page, "&pad");
    await expect(glass(page)).toBeVisible();
    const hand = await fingers(page);
    await hand.press(1, ...(await spot(page, 0.5, 0.5)));
    await hand.lift(1);
    await expect.poll(() => pitch(page)).toBeGreaterThan(0);
  });

  test("nothing scrolls sideways and nothing is cut, down to 360 px and on its side", async ({
    page,
  }) => {
    for (const lang of ["en", "es"]) {
      await page.goto(`./?mute&nowelcome&pad&lang=${lang}`);
      for (const [width, height] of [
        [390, 844],
        [360, 640],
        [844, 390],
        [844, 340], // what the bars of a browser leave of it
        [667, 375],
        [640, 360],
      ] as const) {
        await page.setViewportSize({ width, height });
        await expect(glass(page)).toBeVisible();
        expect(await faultsOf(page), `${lang} ${width}×${height}`).toEqual([]);
      }
    }
  });

  test("after Keep the way back and the way out fit too, in both languages", async ({ page }) => {
    for (const [lang, keep] of [
      ["en", "Keep"],
      ["es", "Conservar"],
    ] as const) {
      for (const width of [412, 390, 360, 320]) {
        await page.setViewportSize({ width, height: 700 });
        await page.goto(`./?mute&nosw&nowelcome&pad&lang=${lang}`);
        await expect(glass(page)).toBeVisible();
        await page.touchscreen.tap(...(await spot(page, 0.9, 0.3)));
        await page.getByRole("button", { name: keep, exact: true }).tap();
        await expect(page.locator(".pad-kept button")).toBeVisible();
        expect(await faultsOf(page), `${lang} ${width} px`).toEqual([]);
      }
    }
  });
});

test("keys play it, and leaving gives the patch back without an undo step", async ({ page }) => {
  await openApp(page);
  await page.keyboard.press("Space");
  await expect.poll(() => pitch(page)).toBeGreaterThan(0);
  const own = await pitch(page);

  await page.keyboard.press("p");
  await expect(view(page)).toBeFocused();
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  await expect.poll(() => pitch(page)).toBeGreaterThan(own * 1.1);
  await page.keyboard.press("1");
  await expect(page.locator(".pad-switch").first()).toHaveAttribute("aria-pressed", "true");
  // The editor behind hears nothing: no box is added (A) or deleted.
  await page.keyboard.press("a");
  await page.keyboard.press("Delete");

  await page.keyboard.press("Escape");
  await expect(view(page)).toHaveCount(0);
  await expect(page.locator(".pad-button")).toBeFocused();
  await expect.poll(() => pitch(page)).toBeCloseTo(own, 0);
  await expect(undo(page)).toBeDisabled();
  await expect(page.locator(".quick-add")).toHaveCount(0);
});

test("Keep writes the sound into the patch: one undo step", async ({ page }) => {
  await openApp(page);
  await page.keyboard.press("p");
  const keep = view(page).getByRole("button", { name: "Keep" });
  await expect(view(page)).toBeVisible();
  await expect(keep).toHaveCount(0); // nothing moved yet

  // A drag with the mouse, over many places: still one step.
  await page.mouse.move(...(await spot(page, 0.5, 0.5)));
  await page.mouse.down();
  await page.mouse.move(...(await spot(page, 0.97, 0.2)), { steps: 12 });
  await page.mouse.up();
  await expect.poll(() => pitch(page)).toBeGreaterThan(0);
  await keep.click();
  await expect(view(page).getByText("Kept", { exact: true })).toBeVisible();
  await expect(keep).toHaveCount(0);
  const kept = await pitch(page);

  // The way back is beside it, and the light goes back with it. Then once more, for good.
  await view(page).getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => pitch(page)).toBeLessThan(kept * 0.9);
  await expect(view(page).getByText("Kept", { exact: true })).toHaveCount(0);
  await page.mouse.move(...(await spot(page, 0.5, 0.5)));
  await page.mouse.down();
  await page.mouse.move(...(await spot(page, 0.97, 0.2)), { steps: 12 });
  await page.mouse.up();
  await keep.click();
  await expect.poll(() => pitch(page)).toBeCloseTo(kept, 0);

  await page.keyboard.press("Escape");
  await expect(undo(page)).toBeEnabled();
  await page.waitForTimeout(300); // longer than any glide
  expect(await pitch(page)).toBeCloseTo(kept, 0);
  await undo(page).click();
  await expect(undo(page)).toBeDisabled();
  await expect.poll(() => pitch(page)).toBeLessThan(kept * 0.9);
});

test("the next preset is never drawn with the orbit of the one before", async ({ page }) => {
  // Many voices are called "osc". Moore–Spiegel's orbit is many times larger than Aizawa's: one
  // old frame after "next" and the new orbit stays a speck for seconds.
  await openApp(page, "&pad");
  const title = view(page).getByRole("heading");
  for (let i = 0; i < 60; i++) {
    if ((await title.textContent()) === "Moore–Spiegel Voice") break;
    await page.keyboard.press("]");
    await page.waitForTimeout(30);
  }
  await expect(title).toHaveText("Moore–Spiegel Voice");
  await page.keyboard.press("Space");
  const largest = () =>
    page.evaluate(() => {
      type Hook = { getProbe(id: string): { trail: Float32Array | null } | undefined };
      const hook = (globalThis as unknown as { chaoticSoundProbes: Hook }).chaoticSoundProbes;
      return Math.max(0, ...(hook.getProbe("osc")?.trail ?? []).map(Math.abs));
    });
  await expect.poll(largest).toBeGreaterThan(5);
  // From the moment that the patch is the new one, the largest number of every frame.
  await page.evaluate(() => {
    type Hook = {
      getProbe(id: string): { trail: Float32Array | null } | undefined;
      onProbeFrame(fn: () => void): () => void;
    };
    const hook = (globalThis as unknown as { chaoticSoundProbes: Hook }).chaoticSoundProbes;
    const seen: number[] = [];
    (globalThis as unknown as { seen: number[] }).seen = seen;
    hook.onProbeFrame(() => {
      if (document.querySelector(".pad-title")?.textContent !== "Aizawa Voice") return;
      const trail = hook.getProbe("osc")?.trail;
      if (trail) seen.push(Math.max(...trail.map(Math.abs)));
    });
  });
  await page.keyboard.press("]");
  await expect(title).toHaveText("Aizawa Voice");
  const seen = () => page.evaluate(() => (globalThis as unknown as { seen: number[] }).seen);
  await expect.poll(async () => (await seen()).length).toBeGreaterThan(10);
  expect(Math.max(...(await seen()))).toBeLessThan(4);
});

test("the next preset plays on, and the card opens the pad too", async ({ page }) => {
  await openApp(page);
  await page.keyboard.press("]");
  const card = page.getByRole("complementary", { name: "Now playing" });
  await card.getByRole("button", { name: "Play it on the Pad" }).click();
  const title = view(page).getByRole("heading");
  await expect(title).toHaveText("Butterfly Sings");
  await page.keyboard.press("Space");
  await expect(view(page).getByRole("button", { name: "Stop" })).toBeVisible();

  await view(page).getByRole("button", { name: "Next sound" }).click();
  await expect(title).not.toHaveText("Butterfly Sings");
  await expect(view(page).getByRole("button", { name: "Stop" })).toBeVisible();
  await view(page).getByRole("button", { name: "Previous sound" }).click();
  await expect(title).toHaveText("Butterfly Sings");

  // Moved and kept: the sound has the preset's name, and says that it is no longer the same.
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await view(page).getByRole("button", { name: "Keep" }).click();
  await expect(title).toHaveText("from Butterfly Sings, changed");
  await page.keyboard.press("Escape");
  await expect(card).toContainText("from Butterfly Sings, changed");
});

test("two sliders for who cannot see the light, and no serious problems", async ({ page }) => {
  for (const theme of ["phosphor", "neon", "paper"]) {
    await page.addInitScript((t) => localStorage.setItem("chaotic-sound:theme", t), theme);
    await openApp(page, "&pad");
    await expect(glass(page)).toBeVisible();
    expect(await seriousViolations(page), theme).toEqual([]);
  }
  const up = view(page).getByRole("slider", { name: "Bottom to top: calm to wild" });
  await expect(up).toHaveAttribute("aria-valuetext", "the original sound");
  await up.focus();
  await page.keyboard.press("ArrowUp");
  await expect(up).toHaveAttribute("aria-valuetext", /^\d+ % toward wild$/);
  // Tab stays in the view: what lies behind it cannot be reached.
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    const inside = await page.evaluate(
      () => document.activeElement === document.body || !!document.activeElement?.closest(".pad"),
    );
    expect(inside).toBe(true);
  }
});

test("in Spanish", async ({ page }) => {
  await page.goto("./?mute&nowelcome&pad&lang=es");
  const spanish = page.getByRole("region", { name: "Vista para tocar" });
  await expect(spanish).toBeVisible();
  await expect(spanish.locator(".pad-word-top")).toHaveText("salvaje");
  await expect(spanish.getByRole("button", { name: "Original" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(spanish).toHaveCount(0);
});
