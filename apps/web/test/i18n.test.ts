/**
 * Languages (ADR 0030): the rule that picks the language, the overlay of a translation on the
 * English table, and the Spanish pack checked against the English, string by string.
 *
 * The compiler already refuses a Spanish table with a missing or misspelled key (each is
 * typed `Shape<typeof en>`). These tests catch what types cannot: an empty string, a string
 * left in English, a placeholder or number lost in translation, a lesson step that no longer
 * fits its limits, a preset or lesson with no Spanish, and a pack file that would pull app
 * code into the Spanish chunk.
 *
 * The tests run in Node, where the app is always English (i18n/language.ts): `t`, `cs`… are
 * the English tables, and the Spanish pack is imported directly.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { ex } from "../src/audio/strings.ts";
import { eds as editing } from "../src/editor/strings.ts";
import { tg } from "../src/guard/strings.ts";
import { PACK as ES } from "../src/i18n/es.ts";
import { LANG } from "../src/i18n/index.ts";
import { baseLanguage, chooseLanguage, LANGUAGES } from "../src/i18n/language.ts";
import type { Pack } from "../src/i18n/pack.ts";
import { overlay } from "../src/i18n/shape.ts";
import { xt } from "../src/i18n/strings.ts";
import { ls as learnStrings } from "../src/learn/strings.ts";
import { LESSON_LIST } from "../src/lessons/catalog.ts";
import { EN_LESSONS } from "../src/lessons/content/index.ts";
import { localizeLesson } from "../src/lessons/localize.ts";
import { ls as lessonMenu } from "../src/lessons/strings.ts";
import { rs } from "../src/lessons/strings-rail.ts";
import { validateLesson } from "../src/lessons/validate.ts";
import { ns } from "../src/nowplaying/strings.ts";
import { pt as padText } from "../src/pad/strings.ts";
import { localizeMeta } from "../src/presets/catalog.ts";
import { PRESET_META, TAGS } from "../src/presets/meta.ts";
import { ps } from "../src/presets/strings.ts";
import { tp } from "../src/pwa/strings.ts";
import { ss } from "../src/share/strings.ts";
import { ts } from "../src/stage/strings.ts";
import { t } from "../src/strings.ts";
import { tt } from "../src/touch/strings.ts";
import { cs } from "../src/ui/strings-coupling.ts";
import { ws } from "../src/welcome/strings.ts";

describe("which language", () => {
  test("the address flag, then the saved choice, then the browser, then English", () => {
    expect(chooseLanguage("es", "en", ["en-US"])).toBe("es");
    expect(chooseLanguage(null, "es", ["en-US"])).toBe("es");
    expect(chooseLanguage(null, null, ["es-AR", "en"])).toBe("es");
    expect(chooseLanguage(null, null, ["fr-FR", "es-MX"])).toBe("es"); // first one it has
    expect(chooseLanguage(null, null, ["fr-FR", "de"])).toBe("en");
    expect(chooseLanguage(null, null, [])).toBe("en");
  });

  test("an unknown flag or saved value is ignored", () => {
    expect(chooseLanguage("fr", null, ["es"])).toBe("es");
    expect(chooseLanguage(null, "klingon", ["en-GB"])).toBe("en");
  });

  test("language tags reduce to the base language", () => {
    expect(baseLanguage("es-419")).toBe("es");
    expect(baseLanguage("EN_us")).toBe("en");
    expect(baseLanguage("pt-BR")).toBeNull();
  });

  test("the tests themselves run in English", () => {
    expect(LANG).toBe("en");
    expect(t.play).toBe("Play");
  });
});

describe("overlay", () => {
  const en = { a: "A", b: { c: "C", d: "D" }, list: ["x", "y"], f: (n: number) => `${n} en` };

  test("objects merge key by key; strings, lists and functions are replaced whole", () => {
    const out = overlay(en, {
      a: "Á",
      b: { c: "Ç" },
      list: ["equis"],
      f: (n: number) => `${n} es`,
    });
    expect(out.a).toBe("Á");
    expect(out.b).toEqual({ c: "Ç", d: "D" });
    expect(out.list).toEqual(["equis"]);
    expect(out.f(2)).toBe("2 es");
  });

  test("an empty or missing translation keeps the English", () => {
    expect(overlay(en, { a: "" }).a).toBe("A");
    expect(overlay(en, undefined)).toBe(en);
    expect(overlay(en, { b: undefined }).b).toEqual({ c: "C", d: "D" });
  });
});

/** The English table of each part of a pack. */
const ENGLISH = {
  app: t,
  coupling: cs,
  learn: learnStrings,
  touch: tt,
  welcome: ws,
  pwa: tp,
  exporting: ex,
  guard: tg,
  lessonMenu,
  rail: rs,
  stage: ts,
  pad: padText,
  nowPlaying: ns,
  presetUi: ps,
  share: ss,
  more: xt,
  editing,
} as const;

type Part = keyof typeof ENGLISH;

/**
 * Strings that are the same in Spanish on purpose: names, units, symbols, words Spanish
 * takes from English in music and electronics (see docs/design/spanish-glossary.md). Listed
 * by value, so a new English string that is left untranslated still fails.
 */
const SAME_IN_SPANISH = new Set<string>([
  // Names: the app, the Atlas, the module types kept in English (glossary).
  "chaotic_sound",
  "Pad",
  "Original",
  "Chaotic Sound",
  "CHAOTIC SOUND",
  "Atlas",
  "Delay",
  "Reverb",
  "Sample & hold",
  "Presets",
  "Presets…",
  "Patch",
  // Words Spanish shares with English, or takes from it in music and electronics.
  "Error",
  "Color",
  "Variable",
  "Perceptual",
  "Solo",
  "Blues",
  "cable",
  "cables",
  "Cables",
  "audio",
  "control",
  "Param",
  "Amp",
  "Cents",
  "Gate",
  "Glide",
  "Feedback",
  "Ping-pong",
  "Sync",
  "MIDI",
  // Units, letters and symbols.
  "Hz",
  "s",
  "ms",
  "A",
  "B",
  "D",
  "S",
  "R",
  "A × B",
  "Esc",
  "…",
  "–",
]);

/**
 * Functions whose arguments the samples cannot stand for: the reason each is skipped by the
 * number and placeholder check.
 */
const ARGUMENTS_TRANSLATED: Readonly<Record<string, string>> = {
  "touch.portLabel": "its first argument is the word input or output, said in Spanish",
};

/** Every leaf of a table: [path, value], with functions called on sample arguments. */
function leaves(value: unknown, path: string, out: [string, unknown][]): [string, unknown][] {
  if (typeof value === "object" && value !== null) {
    for (const [k, v] of Object.entries(value)) leaves(v, `${path}.${k}`, out);
  } else {
    out.push([path, value]);
  }
  return out;
}

/** Sample arguments to call a strings function with: numbers first, then words. */
const SAMPLE_NUMBERS = [3, 7, 11, 13, 17];
const SAMPLE_WORDS = ["Qx1", "Qx2", "Qx3", "Qx4", "Qx5"];

/** Call a strings function on samples; null when it needs arguments of another kind. */
function callWith(f: (...args: unknown[]) => unknown, args: readonly unknown[]): string | null {
  try {
    const r = f(...args.slice(0, Math.max(f.length, 1)));
    return typeof r === "string" ? r : null;
  } catch {
    return null;
  }
}

/** The numbers in a text, sorted (thousands groups joined: "1 234" and "1,234" are 1234). */
function numbersIn(s: string): string[] {
  const joined = s.replace(/(\d)[  ,](?=\d{3}\b)/g, "$1");
  return (joined.match(/\d+(?:\.\d+)?/g) ?? []).sort();
}

function placeholdersIn(s: string): string[] {
  return (s.match(/Qx\d/g) ?? []).sort();
}

describe("the Spanish tables", () => {
  for (const part of Object.keys(ENGLISH) as Part[]) {
    const en = ENGLISH[part] as unknown;
    const es = ES[part] as unknown;

    test(`${part}: the same keys as the English, and lists of the same length`, () => {
      const shape = (v: unknown): unknown =>
        Array.isArray(v)
          ? v.map(shape)
          : typeof v === "object" && v !== null
            ? Object.fromEntries(
                Object.entries(v)
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([k, x]) => [k, shape(x)]),
              )
            : typeof v;
      expect(shape(es)).toEqual(shape(en));
    });

    test(`${part}: no empty text, nothing left in English, no number or placeholder lost`, () => {
      const enLeaves = new Map(leaves(en, part, []));
      const problems: string[] = [];
      for (const [path, esValue] of leaves(es, part, [])) {
        const enValue = enLeaves.get(path);
        if (typeof esValue === "string" && typeof enValue === "string") {
          if (enValue === "") continue; // only some languages need it (aboutLicenseNote)
          if (esValue.trim() === "") problems.push(`${path}: empty`);
          else if (esValue === enValue && !SAME_IN_SPANISH.has(enValue)) {
            problems.push(`${path}: still English: ${JSON.stringify(enValue)}`);
          }
          const lost = numbersIn(enValue).filter((n) => !numbersIn(esValue).includes(n));
          if (lost.length > 0) problems.push(`${path}: lost ${lost.join(", ")}`);
        } else if (
          typeof esValue === "function" &&
          typeof enValue === "function" &&
          ARGUMENTS_TRANSLATED[path] === undefined
        ) {
          for (const samples of [SAMPLE_NUMBERS, SAMPLE_WORDS]) {
            const a = callWith(enValue as (...x: unknown[]) => unknown, samples);
            const b = callWith(esValue as (...x: unknown[]) => unknown, samples);
            if (a === null || b === null) continue;
            if (b.trim() === "" && a.trim() !== "") problems.push(`${path}(): empty`);
            const lostP = placeholdersIn(a).filter((p) => !placeholdersIn(b).includes(p));
            const lostN = numbersIn(a).filter((n) => !numbersIn(b).includes(n));
            if (lostP.length + lostN.length > 0) {
              problems.push(`${path}(${samples.join(", ")}): lost ${[...lostP, ...lostN]}`);
            }
          }
        }
      }
      expect(problems.join("\n")).toBe("");
    });
  }

  test("every tag has a Spanish name", () => {
    for (const tag of TAGS) expect(ES.tags[tag].trim(), tag).not.toBe("");
  });
});

describe("the Spanish presets", () => {
  test("every preset has Spanish words, none empty, its numbers kept", () => {
    const problems: string[] = [];
    for (const m of PRESET_META) {
      const es = ES.presets[m.file];
      if (es === undefined) {
        problems.push(`${m.file}: no Spanish`);
        continue;
      }
      for (const key of ["title", "description", "tryThis"] as const) {
        if (es[key].trim() === "") problems.push(`${m.file}.${key}: empty`);
        const lost = numbersIn(m[key]).filter((n) => !numbersIn(es[key]).includes(n));
        if (lost.length > 0) problems.push(`${m.file}.${key}: lost ${lost.join(", ")}`);
      }
      // The optional texts: there in Spanish exactly when they are in English.
      for (const key of ["tryTouch", "more"] as const) {
        if ((m[key] === undefined) !== (es[key] === undefined)) {
          problems.push(`${m.file}.${key}: in one language only`);
        }
        const lost = numbersIn(m[key] ?? "").filter((n) => !numbersIn(es[key] ?? "").includes(n));
        if (lost.length > 0) problems.push(`${m.file}.${key}: lost ${lost.join(", ")}`);
      }
    }
    expect(problems).toEqual([]);
  });

  test("the pack has no preset the catalog lacks (a renamed file)", () => {
    const files = new Set(PRESET_META.map((m) => m.file));
    expect(Object.keys(ES.presets).filter((f) => !files.has(f))).toEqual([]);
  });

  test("localized metadata keeps everything but the words", () => {
    const es = localizeMeta(PRESET_META, ES.presets);
    for (const [i, m] of PRESET_META.entries()) {
      const blank = { title: "", description: "", tryThis: "", tryTouch: "", more: "" };
      expect({ ...es[i], ...blank }).toEqual({ ...m, ...blank });
    }
  });
});

describe("the Spanish lessons", () => {
  test("every lesson has Spanish, in the menu and in its steps", () => {
    for (const meta of LESSON_LIST) {
      const es = ES.lessonList[meta.id];
      expect(es, meta.id).toBeDefined();
      expect(es?.title.trim(), meta.id).not.toBe("");
      expect(es?.promise.length ?? 999, meta.id).toBeLessThanOrEqual(70);
      expect(ES.lessons[meta.id], meta.id).toBeDefined();
    }
    expect(Object.keys(ES.lessons).sort()).toEqual(Object.keys(EN_LESSONS).sort());
  });

  for (const lesson of Object.values(EN_LESSONS)) {
    test(`${lesson.id}: every step translated, field by field, within the limits`, () => {
      const text = ES.lessons[lesson.id] as Pack["lessons"][string];
      expect(Object.keys(text.steps).sort()).toEqual(lesson.steps.map((s) => s.id).sort());
      for (const step of lesson.steps) {
        const es = text.steps[step.id];
        const where = `${lesson.id}/${step.id}`;
        expect(es?.text.trim(), where).not.toBe("");
        expect(es?.after !== undefined, `${where} after`).toBe(step.after !== undefined);
        expect(es?.button !== undefined, `${where} button`).toBe(step.button !== undefined);
        expect(es?.choice?.length, `${where} choice`).toBe(step.choice?.length);
        const maps = step.widget?.kind === "returnMaps" ? step.widget.maps.length : undefined;
        expect(es?.maps?.length, `${where} maps`).toBe(maps);
        // The numbers a step says (seconds, percentages, notes' octaves) stay.
        const lost = numbersIn(step.text).filter((n) => !numbersIn(es?.text ?? "").includes(n));
        expect(lost, `${where}: numbers`).toEqual([]);
      }
      const localized = localizeLesson(lesson, text);
      expect(validateLesson(localized)).toEqual([]);
      // Nothing but words changed.
      const strip = (l: typeof lesson) =>
        JSON.stringify(l, (k, v) =>
          ["text", "after", "learned", "label", "reply", "title"].includes(k) ? "" : v,
        );
      expect(strip(localized)).toBe(strip(lesson));
    });
  }
});

describe("the pack files", () => {
  const SRC = join(import.meta.dirname, "../src");

  function packFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return packFiles(path);
      return name.endsWith(".es.ts") || path.endsWith(join("i18n", "es.ts")) ? [path] : [];
    });
  }

  test("import values only from other Spanish files, and types only from the app", () => {
    const problems: string[] = [];
    for (const file of packFiles(SRC)) {
      const source = readFileSync(file, "utf8");
      for (const m of source.matchAll(/^import\s+(type\s+)?[^;]*?from\s+"([^"]+)";/gms)) {
        const [, isType, from] = m;
        if (isType === undefined && !from?.endsWith(".es.ts")) {
          problems.push(`${file.slice(SRC.length)}: imports ${from}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  test("every language the app lists has a pack (or is English)", () => {
    const i18n = readFileSync(join(SRC, "i18n/index.ts"), "utf8");
    for (const lang of LANGUAGES) {
      if (lang !== "en") expect(i18n, lang).toContain(`${lang}: () => import("./${lang}.ts")`);
    }
  });
});
