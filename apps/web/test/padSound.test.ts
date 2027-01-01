/**
 * The pads sound everywhere (ADR 0053, point 11): at the corners of its pad and with each of
 * its switches, no preset goes silent, clips, or jumps more than 5 LU over its own sound.
 *
 * Fast: one short render per preset in which the finger jumps from place to place (about 1.6 s
 * each). A chaotic voice wanders, so a strange second and a half is no verdict: a place that
 * looks wrong is rendered again, alone and longer, and only that one counts. The full
 * measurement, with the edges, the sweep and "can it be heard?", is `npm run pad`.
 */

import { describe, expect, test } from "vitest";
import { guardPad } from "../scripts/audit/pad.ts";
import { PAD_SPECS } from "../src/pad/specs/index.ts";
import { PRESETS } from "../src/presets/catalog.ts";
import { catalogDocument } from "../src/store/catalog.ts";

/** Presets that may break a rule, each with the reason. */
const EXCUSED: Readonly<Record<string, string>> = {};

describe("no pad goes silent, clips or jumps in level", () => {
  test.each(PRESETS.map((p) => [p.id, p.patch] as const))("%s", (id, patch) => {
    const faults = guardPad(patch, PAD_SPECS[id], catalogDocument);
    if (id in EXCUSED) return;
    expect(faults, `see: npm run pad -- ${id}`).toEqual([]);
  });

  test("every excused preset still exists", () => {
    const ids = new Set(PRESETS.map((p) => p.id));
    expect(Object.keys(EXCUSED).filter((id) => !ids.has(id))).toEqual([]);
  });
});
