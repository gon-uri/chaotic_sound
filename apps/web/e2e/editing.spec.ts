/**
 * Editing safety and comfort (ADR 0049): a load is one Undo away, a cable dropped on a box
 * finds its port (mouse and finger), and a box goes into a cable.
 */

import type { Page } from "@playwright/test";
import { boxCount, expect, openApp, test } from "./fixtures.ts";

const node = (page: Page, id: string) => page.locator(`.react-flow__node[data-id="${id}"]`);
const port = (page: Page, ref: string) => {
  const [id, name] = ref.split(".");
  return page.locator(`.react-flow__handle[data-nodeid="${id}"][data-handleid="${name}"]`);
};
const undo = (page: Page) => page.locator(".tools").getByRole("button", { name: /^undo$/i });

/** The cables of the saved patch, as "from->to". */
const cables = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    (JSON.parse(localStorage.getItem("chaotic-sound:patch") ?? '{"cables":[]}').cables ?? []).map(
      (c: { from: string; to: string }) => `${c.from}->${c.to}`,
    ),
  );

async function centre(page: Page, ref: string): Promise<{ x: number; y: number }> {
  const b = await port(page, ref).boundingBox();
  if (!b) throw new Error(`no port ${ref}`);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

/** A spot on the title of a box: far from its ports. */
async function title(page: Page, id: string): Promise<{ x: number; y: number }> {
  const b = await node(page, id).locator(".box-title").boundingBox();
  if (!b) throw new Error(`no box ${id}`);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

/** Add a box from the quick-add palette with the keyboard. */
async function quickAdd(page: Page, name: string): Promise<void> {
  await page.keyboard.press("a");
  const input = page.getByRole("combobox", { name: "Quick add" });
  await expect(input).toBeFocused();
  await input.fill(name);
  await page.keyboard.press("Enter");
  await expect(input).toBeHidden();
}

test("New replaces an edited patch: a notice with Undo brings it back, playing", async ({
  page,
}) => {
  await openApp(page);
  await quickAdd(page, "filter");
  await expect.poll(() => boxCount(page)).toBe(3);
  await page.getByRole("button", { name: /^play$/i }).click();
  await expect(page.getByText(/\d{4,6} Hz/)).toBeVisible();

  await page.getByRole("button", { name: /^file/i }).click();
  await page.getByRole("menuitem", { name: /new patch/i }).click();
  await expect.poll(() => boxCount(page)).toBe(2);
  const notice = page.locator(".toast", { hasText: /one undo away/i });
  await notice.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => boxCount(page)).toBe(3);
  await expect(page.getByRole("button", { name: /^stop$/i })).toBeVisible(); // still playing
  await expect(node(page, "flt1")).toBeInViewport();
  await page
    .locator(".tools")
    .getByRole("button", { name: /^redo$/i })
    .click();
  await expect.poll(() => boxCount(page)).toBe(2);
});

test("a saved patch from a newer version is kept, and can be downloaded", async ({ page }) => {
  const text = JSON.stringify({
    format: "chaotic-sound-patch",
    version: 0,
    blocks: [
      { id: "mk", type: "markov", params: {} },
      { id: "out", type: "output", params: {} },
    ],
    cables: [],
  });
  await page.addInitScript((t) => {
    if (sessionStorage.getItem("once")) return; // only before the first load
    sessionStorage.setItem("once", "1");
    localStorage.setItem("chaotic-sound:patch", t);
  }, text);
  await openApp(page);
  await expect(page.getByText(/could not be read/i)).toBeVisible();
  await quickAdd(page, "filter");
  await page.reload();
  await expect.poll(() => boxCount(page)).toBe(3);
  await page.getByRole("button", { name: /^file/i }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: /unreadable patch/i }).click();
  const stream = await (await downloading).createReadStream();
  let got = "";
  for await (const chunk of stream) got += String(chunk);
  expect(got).toBe(text);
});

test("a cable dropped on a box finds its port, asks, or says why not", async ({ page }) => {
  await openApp(page);
  await quickAdd(page, "filter");
  await quickAdd(page, "modulator");
  await page.keyboard.press("Escape");
  await page.keyboard.press("f");
  await page.waitForTimeout(400); // the view's own animation

  // One port fits: the box lights and names it while the cable is over it.
  const drag = async (ref: string, box: string): Promise<void> => {
    const a = await centre(page, ref);
    const b = await title(page, box);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 6 });
  };
  await drag("osc1.out", "flt1");
  await expect(node(page, "flt1")).toHaveAttribute("data-cable-over", "In");
  await page.mouse.up();
  await expect(node(page, "flt1")).not.toHaveAttribute("data-cable-over");
  await expect.poll(() => cables(page)).toContain("osc1.out->flt1.in");

  // Several fit: a menu of that box's ports, by keyboard from here.
  await drag("mod1.out", "flt1");
  await expect(node(page, "flt1")).toHaveAttribute("data-cable-over", /2/);
  await page.mouse.up();
  const items = page.getByRole("menu", { name: /connect/i }).getByRole("menuitem");
  await expect(items).toHaveCount(2);
  await expect(items.first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect.poll(() => cables(page)).toContain("mod1.out->flt1.resonance");

  // None fits: why.
  await drag("osc1.out", "mod1");
  await page.mouse.up();
  await expect(page.locator(".toast")).toContainText(/has no inputs/i);
});

test("a box goes into a cable: double-click, or select it and press A", async ({ page }) => {
  await openApp(page);
  const cable = page.locator(".react-flow__edge").first();
  const middle = async () => {
    // The middle of the drawn curve, in screen pixels.
    return cable.locator(".cable-core").evaluate((el) => {
      const path = el as unknown as SVGPathElement;
      const p = path.getPointAtLength(path.getTotalLength() / 2);
      const m = path.getScreenCTM()!;
      return { x: p.x * m.a + m.e, y: p.y * m.d + m.f };
    });
  };
  const at = await middle();
  await page.mouse.dblclick(at.x, at.y);
  await expect(page.getByRole("dialog", { name: /between osc1 out and out in/i })).toBeVisible();
  await expect(page.getByRole("option", { name: /modulator/i })).toHaveCount(0); // does not fit
  await page.keyboard.type("filter");
  await page.keyboard.press("Enter");
  await expect.poll(() => cables(page)).toEqual(["osc1.out->flt1.in", "flt1.out->out.in"]);
  await undo(page).click(); // one step
  await expect.poll(() => cables(page)).toEqual(["osc1.out->out.in"]);
  await expect.poll(() => boxCount(page)).toBe(2);

  // Only with the keyboard: focus the cable, Enter selects it, A opens the palette.
  await cable.focus();
  await page.keyboard.press("Enter");
  await quickAdd(page, "reverb");
  await expect.poll(() => cables(page)).toEqual(["osc1.out->rev1.in", "rev1.out->out.in"]);
});

test("a pause in the middle of a drag is one undo step, also when another knob had the focus", async ({
  page,
}) => {
  await openApp(page);
  const knob = (name: RegExp) => node(page, "osc1").getByRole("slider", { name }).first();
  await knob(/^amp/i).focus();
  const b = (await knob(/^param/i).boundingBox())!;
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 25, { steps: 5 });
  await page.waitForTimeout(900); // listening, the button still down
  await page.mouse.move(x, y - 50, { steps: 5 });
  await page.mouse.up();
  await undo(page).click();
  await expect(undo(page)).toBeDisabled(); // that was all
});

test("the notice's Undo finds the visitor's patch behind a second one, and leaves with it", async ({
  page,
}) => {
  await openApp(page);
  await quickAdd(page, "filter");
  await expect.poll(() => boxCount(page)).toBe(3);
  await page.keyboard.press("Escape");
  const notice = page.locator(".toast", { hasText: /one undo away/i });
  await page.keyboard.press("]"); // the next preset
  await expect(notice).toBeVisible();
  // With the card's button: this preset has a Keyboard box, which takes the key ].
  await page.locator(".now-playing").getByRole("button", { name: /next/i }).click();
  await expect(node(page, "keys")).toBeAttached();
  await notice.getByRole("button", { name: "Undo" }).click();
  await expect(node(page, "flt1")).toBeVisible();
  await expect.poll(() => boxCount(page)).toBe(3);

  await page.keyboard.press("]");
  await expect(notice).toBeVisible();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(node(page, "flt1")).toBeVisible();
  await expect(notice).toHaveCount(0);
});

test.describe("with a finger", () => {
  test.use({ viewport: { width: 820, height: 1100 }, hasTouch: true, isMobile: true });

  test("a cable dragged by touch lands on a box's body", async ({ page }) => {
    await openApp(page);
    await page.getByRole("button", { name: /add a box/i }).tap();
    await page.getByRole("option", { name: /filter/i }).tap();
    await expect.poll(() => boxCount(page)).toBe(3);
    // On a touch screen the "All" chip shows the whole patch (ADR 0050).
    await page.getByRole("button", { name: "All boxes in view" }).tap();
    await page.waitForTimeout(600);
    const a = await centre(page, "osc1.out");
    const b = await title(page, "flt1");
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", x: number, y: number) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x, y }],
      });
    await touch("touchStart", a.x, a.y);
    for (let i = 1; i <= 8; i++) {
      await touch("touchMove", a.x + ((b.x - a.x) * i) / 8, a.y + ((b.y - a.y) * i) / 8);
    }
    await expect(node(page, "flt1")).toHaveAttribute("data-cable-over", "In");
    await touch("touchEnd", b.x, b.y);
    await expect.poll(() => cables(page)).toContain("osc1.out->flt1.in");
  });
});
