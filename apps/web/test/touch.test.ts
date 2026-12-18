/** Touch, narrow screens and keyboard cables (ADR 0028): the pure rules. */

import { readFileSync } from "node:fs";
import type { PatchDocument } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { candidatePorts } from "../src/editor/cableRules.ts";
import { defaultPatch } from "../src/store/patchStore.ts";
import { cablesAt, portChoices, portSignal, tapPort } from "../src/touch/connect.ts";
import {
  COMPACT_MAX_WIDTH,
  COMPACT_QUERY,
  COMPACT_TOUCH_MAX_WIDTH,
  isCompact,
} from "../src/touch/layout.ts";
import { DOUBLE_TAP_MS, isDoubleTap } from "../src/touch/useFocusGesture.ts";

/** The default patch (osc1 → out) with a Modulator that is not plugged in yet. */
function patchWithModulator(): PatchDocument {
  const doc = defaultPatch();
  return { ...doc, blocks: [...doc.blocks, { id: "mod1", type: "modulator", params: {} }] };
}

describe("tap to connect", () => {
  const out = { ref: "mod1.out", side: "source" } as const;
  const param = { ref: "osc1.param", side: "target" } as const;

  test("a first tap starts a cable", () => {
    expect(tapPort(null, out, new Set())).toEqual({ kind: "start", start: out });
  });
  test("a tap on a lit port makes the cable, output → input in either order", () => {
    expect(tapPort(out, param, new Set(["osc1.param"]))).toEqual({
      kind: "connect",
      from: "mod1.out",
      to: "osc1.param",
    });
    expect(tapPort(param, out, new Set(["mod1.out"]))).toEqual({
      kind: "connect",
      from: "mod1.out",
      to: "osc1.param",
    });
  });
  test("the same port again cancels; a port that is not lit starts over from it", () => {
    expect(tapPort(out, out, new Set())).toEqual({ kind: "cancel" });
    expect(tapPort(out, param, new Set())).toEqual({ kind: "start", start: param });
  });
});

describe("compatible ports and the Connect-to menu", () => {
  const doc = patchWithModulator();

  test("a control output lights the control inputs, never an audio one", () => {
    const lit = candidatePorts(doc, { ref: "mod1.out", side: "source" });
    expect(lit.has("osc1.param")).toBe(true);
    expect(lit.has("out.in")).toBe(false);
    for (const ref of lit) expect(portSignal(doc, ref, "target")).toBe("control");
  });

  test("a port's menu lists its cables first, then where it can go", () => {
    const start = { ref: "osc1.out", side: "source" } as const;
    const plugged = cablesAt(doc, start);
    expect(plugged).toEqual([{ ref: "out.in", from: "osc1.out", to: "out.in", connected: true }]);
    const menu = portChoices(doc, start, candidatePorts(doc, start));
    expect(menu[0]?.connected).toBe(true);
    // The Output's input is listed once (as a cable to remove), not twice.
    expect(menu.filter((c) => c.ref === "out.in")).toHaveLength(1);
  });

  test("an input's menu offers outputs, oriented output → input", () => {
    const start = { ref: "osc1.param", side: "target" } as const;
    const menu = portChoices(doc, start, candidatePorts(doc, start));
    expect(menu.map((c) => c.from)).toContain("mod1.out");
    for (const c of menu) expect(c.to).toBe("osc1.param");
  });
});

describe("break points", () => {
  test("phones are compact; a desktop window is not; a finger widens the rule", () => {
    expect(isCompact(390, true)).toBe(true); // phone, portrait
    expect(isCompact(844, true)).toBe(true); // phone, landscape
    expect(isCompact(820, true)).toBe(true); // tablet, portrait
    expect(isCompact(1280, false)).toBe(false);
    expect(isCompact(1000, false)).toBe(false); // a narrow desktop window keeps its tools
    expect(isCompact(COMPACT_MAX_WIDTH, false)).toBe(true);
    expect(isCompact(COMPACT_TOUCH_MAX_WIDTH + 1, true)).toBe(false);
  });

  test("the CSS uses the same compact query as touch/layout.ts", () => {
    const css = readFileSync(new URL("../src/styles/touch.css", import.meta.url), "utf8");
    expect(css).toContain(`@media ${COMPACT_QUERY} {`);
  });

  test("no stylesheet sets a fixed text size under 12 px on compact screens", () => {
    // The size tokens are raised to at least 12 px inside the compact query.
    const css = readFileSync(new URL("../src/styles/touch.css", import.meta.url), "utf8");
    const block = css.slice(css.indexOf(`@media ${COMPACT_QUERY}`));
    for (const token of ["--text-xs", "--text-sm"]) {
      const m = new RegExp(`${token}:\\s*(\\d+)px`).exec(block);
      expect(Number(m?.[1]), token).toBeGreaterThanOrEqual(12);
    }
  });
});

describe("double tap", () => {
  const a = { t: 0, x: 100, y: 100, target: "osc1" };
  test("two quick, close taps on the same thing", () => {
    expect(isDoubleTap(a, { ...a, t: DOUBLE_TAP_MS - 1, x: 110 })).toBe(true);
    expect(isDoubleTap(a, { ...a, t: DOUBLE_TAP_MS + 1 })).toBe(false);
    expect(isDoubleTap(a, { ...a, t: 50, x: 200 })).toBe(false);
    expect(isDoubleTap(a, { ...a, t: 50, target: "out" })).toBe(false);
    expect(isDoubleTap(null, a)).toBe(false);
  });
});
