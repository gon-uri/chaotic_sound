/**
 * The preset catalog (presets/): every preset is a valid patch that sounds, below clipping,
 * and the catalog tolerates files without metadata and metadata without files.
 *
 * Nobody can listen during automated checks, so the presets are checked by numbers: an
 * offline render with the engine core (the same code as the browser's audio worklet).
 */

import type { PatchDocument, RouteJson } from "@chaotic-sound/engine";
import { type KeyEvent, renderOffline } from "@chaotic-sound/engine/offline";
import { describe, expect, test } from "vitest";
import { OWN_PRESETS } from "../src/examples.ts";
import { PACK as ES } from "../src/i18n/es.ts";
import {
  buildCatalog,
  featured,
  localizeMeta,
  PRESETS,
  tagsInUse,
  titleFromFile,
  withTag,
} from "../src/presets/catalog.ts";
import { PRESET_META, TAGS } from "../src/presets/meta.ts";
import { catalogDocument } from "../src/store/catalog.ts";
import { boxSize, layout, validatePatch } from "../src/store/patchStore.ts";
import { app as ES_LABELS } from "../src/strings.es.ts";
import { t as EN_LABELS } from "../src/strings.ts";

const SECONDS = 4;

interface Level {
  peak: number;
  /** RMS of the last two seconds (both channels). */
  rms: number;
  nan: number;
  resets: number;
}

/**
 * A scripted phrase for every Keyboard box of a patch: eight notes around A3, each held for
 * half a second, and the last one held to the end (the level is measured on the last two
 * seconds). Offline renders have no performance state except such scripted key events
 * (spec §6), so a patch that waits for keys is played this way, honestly marked in meta.ts.
 */
function phrase(patch: PatchDocument, fs = 48_000): KeyEvent[] {
  const events: KeyEvent[] = [];
  const tune = [57, 60, 64, 62, 60, 67, 65, 64];
  for (const b of patch.blocks.filter((x) => x.type === "keyboard")) {
    tune.forEach((note, i) => {
      events.push({
        frame: Math.round((0.1 + 0.45 * i) * fs),
        type: "noteOn",
        blockId: b.id,
        note,
      });
      if (i < tune.length - 1) {
        const off = Math.round((0.5 + 0.45 * i) * fs);
        events.push({ frame: off, type: "noteOff", blockId: b.id, note });
      }
    });
  }
  return events;
}

function level(patch: PatchDocument, events: readonly KeyEvent[] = []): Level {
  const r = renderOffline(validatePatch(patch), catalogDocument, { seconds: SECONDS, events });
  let peak = 0;
  let nan = 0;
  let sum = 0;
  let n = 0;
  const tail = r.left.length - 2 * r.sampleRate;
  for (const ch of [r.left, r.right]) {
    for (let i = 0; i < ch.length; i++) {
      const v = ch[i]!;
      if (!Number.isFinite(v)) nan++;
      peak = Math.max(peak, Math.abs(v));
      if (i >= tail) {
        sum += v * v;
        n++;
      }
    }
  }
  let resets = 0;
  for (const d of Object.values(r.diagnostics)) resets += d.safety_resets ?? 0;
  return { peak, rms: Math.sqrt(sum / n), nan, resets };
}

describe("every preset sounds, below clipping", () => {
  test.each(PRESETS.map((p) => [p.id, p] as const))("%s", (id, preset) => {
    const patch = preset.patch;
    // A patch that waits for keys is played a phrase (and must be silent without one).
    const l = level(patch, preset.needsKeys ? phrase(patch) : []);
    console.log(
      `${id.padEnd(26)} peak ${l.peak.toFixed(3)}  rms ${l.rms.toFixed(3)} (${(20 * Math.log10(l.rms)).toFixed(1)} dBFS)  resets ${l.resets}`,
    );
    expect(l.nan).toBe(0);
    // The Output box soft-clips above 0.9 (spec §4.4): stay below the knee.
    expect(l.peak).toBeLessThan(0.9);
    // Not silent: at least -40 dBFS over the last two seconds.
    expect(l.rms).toBeGreaterThan(0.01);
  });

  test("a preset is marked 'needs keys' exactly when it is silent without them", () => {
    for (const p of PRESETS) {
      const hasKeys = p.patch.blocks.some((b) => b.type === "keyboard");
      if (!hasKeys) {
        expect(p.needsKeys, p.id).toBe(false);
        continue;
      }
      const silent = level(p.patch).peak === 0;
      expect(p.needsKeys, `${p.id}: silent without keys = ${silent}`).toBe(silent);
    }
    // These two tests render every preset in one loop: give them 30 s, not Vitest's 5 s
    // (the loop takes about 4 s alone and more when the machine is busy).
  }, 180_000);

  test("the gallery's own presets never need a safety reset", () => {
    for (const p of PRESETS.filter((x) => OWN_PRESETS.some((o) => o.name === x.id))) {
      expect(level(p.patch, p.needsKeys ? phrase(p.patch) : []).resets, p.id).toBe(0);
    }
  }, 180_000);
});

describe("the catalog", () => {
  test("every own preset file has an entry, and every entry's text is filled in", () => {
    const entries = new Set(PRESET_META.map((m) => m.file));
    for (const p of OWN_PRESETS) expect(entries.has(p.name), p.name).toBe(true);
    for (const m of PRESET_META) {
      expect(m.title.length, m.file).toBeGreaterThan(0);
      expect(m.description.length, m.file).toBeGreaterThan(0);
      expect(m.description.length, `${m.file}: one line`).toBeLessThanOrEqual(90);
      expect(m.tryThis.length, m.file).toBeGreaterThan(0);
      expect(m.tags.length, m.file).toBeGreaterThan(0);
    }
  });

  test("Try this: at most 14 words, for every preset, in both languages and by touch", () => {
    /** Words: runs of characters with a letter or a digit in them ("%" and "–" are none). */
    const words = (s: string): number =>
      s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
    const problems: string[] = [];
    for (const [lang, meta] of [
      ["en", PRESET_META],
      ["es", localizeMeta(PRESET_META, ES.presets)],
    ] as const) {
      for (const m of meta) {
        for (const text of [m.tryThis, m.tryTouch ?? ""]) {
          if (words(text) > 14) problems.push(`${m.file} (${lang}): ${words(text)} words`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  /** Every hint and longer text of a preset, in both languages, with that language's labels. */
  function* hints() {
    for (const [lang, meta, labels] of [
      ["en", PRESET_META, EN_LABELS],
      ["es", localizeMeta(PRESET_META, ES.presets), ES_LABELS],
    ] as const) {
      for (const m of meta) {
        for (const text of [m.tryThis, m.more ?? ""]) yield { lang, id: m.file, text, labels };
      }
    }
  }

  test("a hint that names a control folded away under More says so", () => {
    const problems: string[] = [];
    for (const { lang, id, text, labels: l } of hints()) {
      const folded = [l.heardLeft, l.heardRight, l.pitchLock, l.cents];
      const lower = text.toLowerCase();
      const named = folded.filter((f) => lower.includes(f.toLowerCase()));
      if (named.length > 0 && !text.includes(l.advanced))
        problems.push(`${id} (${lang}): ${named}`);
    }
    expect(problems).toEqual([]);
  });

  test("a hint never asks for the section the Chaos box already has", () => {
    let checked = 0;
    for (const { lang, id, text } of hints()) {
      // "Section to x", "Sección … en x": the letter the text asks for.
      const asked = /secti?[oó]n\b[^.:,;]*? (?:to|en) ([xyz])\b/i.exec(text)?.[1];
      if (asked === undefined) continue;
      checked++;
      const boxes = PRESETS.find((p) => p.id === id)!.patch.blocks.filter(
        (b) => b.type === "chaos",
      );
      // An unset section is the first variable, x (spec §4.12).
      const has = boxes.map((b) => b.params?.section ?? "x");
      expect(has, `${id} (${lang})`).not.toEqual(has.map(() => asked));
    }
    expect(checked).toBeGreaterThan(8);
  });

  test("Chord on the Route: the c in the text is the knob's number, in chaos", () => {
    const route = (catalogDocument.systems.rossler as { route: RouteJson }).route;
    const { chaos, period3 } = route.landmarks;
    let checked = 0;
    for (const { lang, id, text } of hints()) {
      if (id !== "chord_on_the_route") continue;
      const c = Number(/c = ([\d.]+?)[.:,]?(?:\s|$)/.exec(text)?.[1]);
      expect(c, lang).toBeGreaterThan(chaos.p); // chaos has begun …
      expect(c, lang).toBeLessThan(period3!.p[0]); // … and the window with the low D is left
      checked++;
    }
    expect(checked).toBe(4);
  });

  test("a preset with keys says what a finger does", () => {
    for (const p of PRESETS) {
      if (!p.patch.blocks.some((b) => b.type === "keyboard")) continue;
      expect(p.tryTouch, p.id).toMatch(/piano/);
    }
  });

  test("ids are unique", () => {
    const ids = PRESETS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("six featured presets, in order: the first sounds at one press, another is played", () => {
    const f = featured();
    expect(f.map((p) => p.featured)).toEqual([1, 2, 3, 4, 5, 6]);
    // ADR 0043: the first card sounds at once (no keys to find), composes with a Chaos box,
    // answers the keys, and waits for one system's download only.
    const first = f[0]!;
    expect(first.id).toBe("butterfly_sings");
    expect(first.needsKeys).toBe(false);
    expect(first.patch.blocks.some((b) => b.type === "chaos")).toBe(true);
    expect(first.patch.blocks.some((b) => b.type === "keyboard")).toBe(true);
    const systems = new Set(
      first.patch.blocks.map((b) => b.params?.system).filter((s) => s !== undefined),
    );
    expect([...systems]).toEqual(["lorenz"]);
    // (How it opens on a desktop and on a phone: test/openings.test.ts, ADR 0050.)
    // One card still waits for the visitor's own playing (Play Me).
    expect(f.some((p) => p.needsKeys)).toBe(true);
  });

  test("the featured system is played by the patch (a voice or a Chaos box)", () => {
    for (const p of PRESETS) {
      const systems = p.patch.blocks
        .filter((b) => b.type === "dynamical" || b.type === "chaos")
        .map(
          (b) =>
            (b.params?.system as string | undefined) ?? (b.type === "chaos" ? "lorenz" : "rossler"),
        );
      expect(systems, p.id).toContain(p.system);
    }
  });

  test("a file without an entry still shows, titled from its name", () => {
    const patch = PRESETS[0]!.patch;
    const out = buildCatalog([{ name: "15_lorenz_drummer", patch }], []);
    expect(out).toHaveLength(1);
    expect(out[0]!.title).toBe("Lorenz drummer");
    expect(out[0]!.tags).toEqual([]);
    expect(titleFromFile("17_keyboard_voice")).toBe("Keyboard voice");
    expect(titleFromFile("42")).toBe("42");
  });

  test("an entry without a file is skipped", () => {
    const patch = PRESETS[0]!.patch;
    const out = buildCatalog(
      [{ name: "a", patch }],
      [
        { file: "missing", title: "Gone", description: "d", tags: ["voice"], tryThis: "t" },
        { file: "a", title: "A", description: "d", tags: ["voice"], tryThis: "t" },
      ],
    );
    expect(out.map((p) => p.id)).toEqual(["a"]);
  });

  test("tag filter", () => {
    const tags = tagsInUse();
    expect(tags.length).toBeGreaterThan(3);
    expect(tags.every((t) => (TAGS as readonly string[]).includes(t))).toBe(true);
    expect(withTag(PRESETS, null)).toHaveLength(PRESETS.length);
    for (const p of withTag(PRESETS, "stereo")) expect(p.tags).toContain("stereo");
  });

  test("the presets' automatic layout never overlaps boxes", () => {
    for (const p of OWN_PRESETS) {
      const pos = layout(p.patch);
      const r = p.patch.blocks.map((b) => ({ ...pos.get(b.id)!, ...boxSize(b.type), id: b.id }));
      for (let i = 0; i < r.length; i++) {
        for (let j = i + 1; j < r.length; j++) {
          const a = r[i]!;
          const b = r[j]!;
          const hit =
            a.x < b.x + b.width &&
            b.x < a.x + a.width &&
            a.y < b.y + b.height &&
            b.y < a.y + a.height;
          expect(hit, `${p.name}: ${a.id} overlaps ${b.id}`).toBe(false);
        }
      }
    }
  });
});
