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
import { openingBox, signalOrder } from "../src/touch/boxOrder.ts";
import {
  boundsOf,
  compactInsets,
  fitInside,
  onScreen,
  openingView,
  type Rect,
  readableView,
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

/** Presets the gallery made (not the engine's demos), and the welcome's cards. */
const OWN = PRESETS.filter(
  (p) => OWN_PRESETS.some((o) => o.name === p.id) || featured().includes(p),
);

describe("on a desktop", () => {
  test("every preset opens at 0.55 or more at 1440 × 900, the gallery's own at 0.6", () => {
    for (const p of PRESETS) {
      const boxes = [...rectsOf(p.patch).values()];
      const zoom = openingView(boxes, DESKTOP, cardRect(DESKTOP, false)).zoom;
      expect(zoom, p.id).toBeGreaterThanOrEqual(OWN.includes(p) ? 0.6 : 0.55);
    }
  });

  test("no box lies under the now-playing card, open or folded", () => {
    for (const canvas of [DESKTOP, LAPTOP, canvasOf(1024, 700), canvasOf(950, 560)]) {
      const card = cardRect(canvas, isFolded(null, canvas));
      for (const p of PRESETS) {
        const boxes = [...rectsOf(p.patch).values()];
        const view = openingView(boxes, canvas, card);
        for (const b of boxes) expect(touches(onScreen(b, view), card), p.id).toBe(false);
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
    const insets = compactInsets(PHONE, true);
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

  test("the opening box is at least life size and starts below the chips", () => {
    const insets = compactInsets(PHONE, true);
    for (const p of PRESETS) {
      const box = rectsOf(p.patch).get(openingBox(p.patch)!)!;
      const view = readableView(box, PHONE, insets);
      const r = onScreen(box, view);
      expect(view.zoom, p.id).toBeGreaterThanOrEqual(1);
      expect(r.x, p.id).toBeGreaterThanOrEqual(0);
      expect(r.x + r.width, p.id).toBeLessThanOrEqual(PHONE.width);
      expect(r.y, p.id).toBeGreaterThanOrEqual(insets.top - 1);
    }
  });

  test("it is the piano if there is one, else a voice", () => {
    for (const p of PRESETS) {
      const type = p.patch.blocks.find((b) => b.id === openingBox(p.patch))!.type;
      const keys = p.patch.blocks.some((b) => b.type === "keyboard");
      expect(type, p.id).toBe(keys ? "keyboard" : "dynamical");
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
