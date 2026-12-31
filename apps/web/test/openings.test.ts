/**
 * How a patch opens (ADR 0050): large enough to read on a desktop, clear of the now-playing
 * card, whole on a phone, and there one box a finger can use. Computed from the boxes'
 * positions and planned sizes (`blockSize`), without a browser.
 */

import type { PatchDocument } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { OWN_PRESETS } from "../src/examples.ts";
import { cardRect, isFolded } from "../src/nowplaying/nowPlayingStore.ts";
import { featured, PRESETS } from "../src/presets/catalog.ts";
import { blockSize, layout } from "../src/store/patchStore.ts";
import { signalOrder } from "../src/touch/boxOrder.ts";
import {
  boundsOf,
  compactInsets,
  fitInside,
  onScreen,
  openingView,
  type Rect,
  readableView,
  sideWidth,
  sidewaysInsets,
  sidewaysOverview,
  touches,
} from "../src/touch/viewFit.ts";

/** The canvas of a window: without the toolbar (60 px) and the status bar (26 px). */
const canvasOf = (width: number, height: number) => ({ width, height: height - 86 });
const DESKTOP = canvasOf(1440, 900);
const LAPTOP = canvasOf(1280, 800);
/** A 390 × 844 phone: its header is 57 px and its status bar 28 px. */
const PHONE = { width: 390, height: 759 };

function rectsOf(doc: PatchDocument): Map<string, Rect> {
  const at = layout(doc);
  return new Map(doc.blocks.map((b) => [b.id, { ...at.get(b.id)!, ...blockSize(doc, b) }]));
}

/** The zoom buttons of a desktop: four of 28 px and a border, 15 px from the corner. */
const buttonsOf = (canvas: { height: number }): Rect => ({
  x: 15,
  y: canvas.height - 15 - 118,
  width: 30,
  height: 118,
});

/** Presets the gallery made (not the engine's demos), and the welcome's cards. */
const OWN = PRESETS.filter(
  (p) => OWN_PRESETS.some((o) => o.name === p.id) || featured().includes(p),
);

describe("on a desktop", () => {
  test("every preset opens at 0.55 or more at 1440 × 900, the gallery's own at 0.6", () => {
    for (const p of PRESETS) {
      const boxes = [...rectsOf(p.patch).values()];
      const zoom = openingView(boxes, DESKTOP, cardRect(DESKTOP, false), buttonsOf(DESKTOP)).zoom;
      expect(zoom, p.id).toBeGreaterThanOrEqual(OWN.includes(p) ? 0.6 : 0.55);
    }
  });

  test("no box lies under the now-playing card, open or folded, or the zoom buttons", () => {
    const windows = [DESKTOP, LAPTOP, canvasOf(1280, 720), canvasOf(1024, 700), canvasOf(950, 560)];
    for (const canvas of windows) {
      const card = cardRect(canvas, isFolded(null, canvas));
      const buttons = buttonsOf(canvas);
      for (const p of PRESETS) {
        const boxes = [...rectsOf(p.patch).values()];
        const view = openingView(boxes, canvas, card, buttons);
        for (const b of boxes) {
          expect(touches(onScreen(b, view), card), p.id).toBe(false);
          expect(touches(onScreen(b, view), buttons), p.id).toBe(false);
        }
      }
    }
  });
});

describe("the presets' own positions", () => {
  test("no two boxes overlap, and audio flows left to right", () => {
    for (const p of PRESETS) {
      const boxes = rectsOf(p.patch);
      const list = [...boxes.entries()];
      for (const [i, [a, ra]] of list.entries()) {
        for (const [b, rb] of list.slice(i + 1)) {
          expect(touches(ra, rb), `${p.id}: ${a} on ${b}`).toBe(false);
        }
      }
      for (const c of p.patch.cables) {
        // `out` is the audio output of every box that has one except Noise's `rand`…; a
        // Drive cable may go back (voices that pull each other).
        if (!c.to.endsWith(".in") || c.to.startsWith("bright")) continue;
        const from = p.patch.blocks.find((b) => b.id === c.from.split(".")[0])!;
        const audio = ["dynamical", "filter", "delay", "reverb", "sum", "ringmod"];
        if (!audio.includes(from.type)) continue;
        const a = boxes.get(from.id)!;
        const b = boxes.get(c.to.split(".")[0]!)!;
        expect(b.x, `${p.id}: ${c.from} → ${c.to}`).toBeGreaterThanOrEqual(a.x + a.width);
      }
    }
  });
});

describe("on a phone", () => {
  test("the overview shows every box of every preset at 390 × 844", () => {
    const insets = compactInsets(true, false);
    for (const p of PRESETS) {
      const boxes = [...rectsOf(p.patch).values()];
      const view = fitInside(boundsOf(boxes), PHONE, insets, 1);
      for (const b of boxes) {
        const r = onScreen(b, view);
        expect(r.x, p.id).toBeGreaterThanOrEqual(0);
        expect(r.x + r.width, p.id).toBeLessThanOrEqual(PHONE.width);
        expect(r.y, p.id).toBeGreaterThanOrEqual(insets.top - 1);
        expect(r.y + r.height, p.id).toBeLessThanOrEqual(PHONE.height - insets.bottom + 1);
      }
    }
  });

  test("a box a tap opens is at least life size and starts below the chips", () => {
    const insets = compactInsets(true, false);
    for (const p of PRESETS) {
      for (const box of rectsOf(p.patch).values()) {
        const view = readableView(box, PHONE, insets);
        const r = onScreen(box, view);
        expect(view.zoom, p.id).toBeGreaterThanOrEqual(1);
        expect(r.x, p.id).toBeGreaterThanOrEqual(0);
        expect(r.x + r.width, p.id).toBeLessThanOrEqual(PHONE.width);
        expect(r.y, p.id).toBeGreaterThanOrEqual(insets.top - 1);
      }
    }
  });

  test("on its side, a box stands between the now-playing line and the dock, at life size", () => {
    // Phones of 667 to 932 px; the last two have a notch of 47 and 59 px at each side.
    for (const [width, side] of [
      [667, 0],
      [740, 0],
      [844, 0],
      [844, 47],
      [932, 59],
    ] as const) {
      const canvas = { width, height: 314 };
      const notch = { left: side, right: side };
      const line = Math.max(8, side) + sideWidth(canvas, notch);
      const insets = sidewaysInsets(canvas, true, notch);
      for (const p of PRESETS) {
        for (const box of rectsOf(p.patch).values()) {
          const view = readableView(box, canvas, insets);
          const r = onScreen(box, view);
          expect(view.zoom, `${p.id} at ${width}`).toBeGreaterThanOrEqual(1);
          expect(r.x, `${p.id} at ${width}`).toBeGreaterThanOrEqual(line);
          expect(r.x + r.width).toBeLessThanOrEqual(width - 144 - Math.max(16, side));
        }
      }
    }
  });

  test("on its side, the overview shows every box, none under the now-playing line", () => {
    for (const [width, side] of [
      [667, 0],
      [844, 0],
      [932, 59],
    ] as const) {
      const canvas = { width, height: 314 };
      const notch = { left: side, right: side };
      const line = {
        x: Math.max(8, side),
        y: 314 - 24 - 46,
        width: sideWidth(canvas, notch),
        height: 46,
      };
      for (const p of PRESETS) {
        const boxes = [...rectsOf(p.patch).values()];
        const view = sidewaysOverview(boxes, canvas, true, notch);
        for (const b of boxes) {
          const r = onScreen(b, view);
          expect(touches(r, line), `${p.id} at ${width}`).toBe(false);
          expect(r.y, `${p.id} at ${width}`).toBeGreaterThanOrEqual(55);
          expect(r.x + r.width, `${p.id} at ${width}`).toBeLessThanOrEqual(width - 159);
        }
      }
    }
  });
});

describe("signal order", () => {
  test("every box comes after what feeds it, the Output last, none lost", () => {
    for (const p of PRESETS) {
      const order = signalOrder(p.patch);
      expect([...order].sort()).toEqual(p.patch.blocks.map((b) => b.id).sort());
      expect(order.at(-1)).toBe(p.patch.blocks.find((b) => b.type === "output")!.id);
      for (const c of p.patch.cables) {
        if (c.to.endsWith(".drive")) continue; // voices may pull each other in a ring
        const [a, b] = [c.from, c.to].map((r) => order.indexOf(r.split(".")[0]!));
        expect(a, `${p.id}: ${c.from} → ${c.to}`).toBeLessThan(b!);
      }
    }
  });
});
