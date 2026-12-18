/**
 * The presets' levels (ADR 0036): every patch the gallery shows (the presets of
 * `presets/patches/` and the demos of `examples/patches/`, ADR 0036 "Addendum: the demos")
 * sounds, does not clip, starts within a second, carries no DC, and sits in the loudness
 * window, so the gallery does not jump in level from one patch to the next.
 *
 * Fast: 8 s renders (the full audit, `npm run audit`, renders 30 s). Because 8 s of a slow
 * patch can differ from its 30 s loudness, the window here is 1 LU wider on each side.
 * A failure says what to change. A preset that cannot sit in the window without changing
 * its sound is listed in QUIET_BY_DESIGN, with the reason. The demos are written by the lab
 * (`lab/scripts/render_demos.py`): a demo's fix goes there, never into its JSON file.
 */

import type { PatchDocument } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { KNEE, LOUDNESS_WINDOW, measure, volumeDb } from "../scripts/audit/measure.ts";
import { renderPatch, waitsForKeys } from "../scripts/audit/render.ts";
import { EXAMPLES, OWN_PRESETS } from "../src/examples.ts";
import { catalogDocument } from "../src/store/catalog.ts";

const SECONDS = 8;
const SLACK = 1;

/**
 * Presets allowed under the window: already at Output volume 1 (or nearly), with no level
 * knob left to raise, so louder would mean another sound. The owner decides (see the
 * audit report, docs/studies/preset-audit.md).
 */
const QUIET_BY_DESIGN: Readonly<Record<string, string>> = {
  clock_and_trigger:
    "two short percussive voices at Output volume 1; peaks 24 dB over the loudness",
  dynamo_drummer: "one percussive voice at Output volume 1",
  melody_and_weather: "a sparse plucked melody at Output volume 1",
  play_me: "a filtered lead (resonance costs 4.7 dB); Output volume 0.9 → 1 gains only 1.5 dB",
  pendulum_swing: "its amp swings (linear curve, ramp) by design, at Output volume 1",
  // Demos (examples/patches/, written by lab/scripts/render_demos.py).
  "15_lorenz_drummer":
    "one percussive Chua voice (a 251 ms hit) at Output volume 1 and amp 1; peaks 18 dB " +
    "over the loudness, so the window would need a longer, other sound",
};

/** Every patch the gallery shows: the presets, then the demos. */
const GALLERY = [
  ...OWN_PRESETS.map((p) => ({ ...p, demo: false })),
  ...EXAMPLES.map((p) => ({ ...p, demo: true })),
];

/** The Output volume that moves the level by `db` (spec §4.4: gain = volume^(1/(2·log10 2))). */
function volumeFor(volume: number, db: number): number {
  return (10 ** ((volumeDb(volume) + db) / 20)) ** (2 * Math.log10(2));
}

function outputVolume(patch: PatchDocument): number {
  const out = (patch.blocks ?? []).find((b) => b.type === "output");
  const v = out?.params?.volume;
  return typeof v === "number" ? v : 0.8;
}

/** "turn its Output volume up by about 2.5 dB (0.80 → 0.95)", or what to do instead. */
function advice(patch: PatchDocument, db: number, demo = false): string {
  const v = outputVolume(patch);
  const next = volumeFor(v, db);
  const dir = db > 0 ? "up" : "down";
  if (next <= 1) {
    const where = demo ? " in lab/scripts/render_demos.py, then regenerate the demos" : "";
    return `turn its Output volume ${dir} by about ${Math.abs(db).toFixed(1)} dB (${v.toFixed(2)} → ${next.toFixed(2)})${where}`;
  }
  return (
    `it needs ${db.toFixed(1)} dB more but its Output volume (${v.toFixed(2)}) can give only ` +
    `${(-volumeDb(v)).toFixed(1)} dB: raise a level knob (a Sum's gain, a voice's amp), or, if ` +
    "louder would change its sound, add it to QUIET_BY_DESIGN in this file with the reason"
  );
}

describe("every gallery patch sits in the loudness window, without clipping or silence", () => {
  test.each(GALLERY.map((p) => [p.name, p.patch, p.demo] as const))("%s", (name, patch, demo) => {
    const keys = waitsForKeys(patch, catalogDocument);
    const r = renderPatch(patch, catalogDocument, { seconds: SECONDS, sampleRate: 48_000, keys });
    const m = measure(r.left, r.right, 48_000);
    const W = LOUDNESS_WINDOW;
    console.log(
      `${name.padEnd(26)} ${m.lufs === null ? "silent" : `${m.lufs.toFixed(1)} LUFS`}  peak ${m.peak.toFixed(3)}`,
    );

    expect(
      m.lufs,
      `${name} renders silence${keys ? " even when played" : ""}: check its cables`,
    ).not.toBeNull();
    const lufs = m.lufs!;
    expect(
      m.peak,
      `${name} reaches ${m.peak.toFixed(3)}, past the Output's soft-clip knee (0.9): ` +
        advice(patch, 20 * Math.log10((0.85 * KNEE) / m.peak), demo),
    ).toBeLessThan(KNEE);
    expect(
      lufs,
      `${name} is ${lufs.toFixed(1)} LUFS, over the window (${W.low} … ${W.high}): ` +
        advice(patch, W.target - lufs, demo),
    ).toBeLessThanOrEqual(W.high + SLACK);
    if (!(name in QUIET_BY_DESIGN)) {
      expect(
        lufs,
        `${name} is ${lufs.toFixed(1)} LUFS, under the window (${W.low} … ${W.high}): ` +
          advice(patch, W.target - lufs, demo),
      ).toBeGreaterThanOrEqual(W.low - SLACK);
    }
    if (!keys) {
      expect(
        m.firstSound ?? Number.POSITIVE_INFINITY,
        `${name} starts with ${m.firstSound?.toFixed(1)} s of silence: a visitor who presses Play ` +
          "hears nothing; make it start within a second",
      ).toBeLessThanOrEqual(1);
    }
    expect(
      m.dc,
      `${name} carries a DC offset of ${m.dc.toFixed(3)}: a control signal reaches the Output`,
    ).toBeLessThan(0.01);
  });

  test("every patch excused from the window still exists", () => {
    const names = new Set(GALLERY.map((p) => p.name));
    for (const name of Object.keys(QUIET_BY_DESIGN)) {
      expect(names.has(name), `QUIET_BY_DESIGN lists ${name}, which is gone: remove it`).toBe(true);
    }
  });
});
