/**
 * The system pages and fact cards in Spanish (ADR 0030; docs/systems/es/), checked against the
 * English ones (docs/systems/*.md, docs/systems/facts.json), which stay the source of truth.
 *
 * A translation may change words, never content: the same sections in the same order, the
 * same equations (every LaTeX block byte for byte), the same numbers, the same citations and
 * references, and the same "needs checking" marks. A test cannot read a translation for
 * meaning; it can catch a dropped sentence that held a number, an edited formula, a lost
 * citation or a mark that disappeared.
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { SYSTEMS } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import {
  type FactsText,
  factsFor,
  localizeFacts,
  type SystemFacts,
  wordCount,
} from "../src/learn/facts.ts";
import {
  localizePage,
  type PageSections,
  section,
  sourcesList,
  splitPage,
} from "../src/learn/markdown.ts";

const DOCS = join(import.meta.dirname, "../../../docs/systems");
const read = (path: string): string => readFileSync(join(DOCS, path), "utf8");

/** Display math ($$…$$), in order. */
function displayMath(md: string): string[] {
  return [...md.matchAll(/\$\$([\s\S]+?)\$\$/g)].map((m) => m[1]!);
}

/** Inline math ($…$), sorted: a translation may reorder a sentence. */
function inlineMath(md: string): string[] {
  const text = md.replace(/\$\$[\s\S]+?\$\$/g, "");
  return [...text.matchAll(/\$([^$\n]+?)\$/g)].map((m) => m[1]!).sort();
}

/** Citations: every [n] or [n, m, …] group, sorted. */
function citations(md: string): string[] {
  return [...md.matchAll(/\[(\d+(?:\s*[,–-]\s*\d+)*)\]/g)].map((m) => m[1]!).sort();
}

/**
 * The numbers of the text outside math and links, sorted. Thousands groups are joined
 * ("10 000", "10,000" → 10000) and a decimal comma would show up as two numbers, which is
 * the point: the decimal point stays.
 */
function numbers(md: string): string[] {
  const text = md
    .replace(/\$\$[\s\S]+?\$\$/g, " ")
    .replace(/\$[^$\n]+?\$/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\[(\d+(?:\s*[,–-]\s*\d+)*)\]/g, " ")
    .replace(/(\d)[   ,](?=\d{3}\b)/g, "$1");
  return (text.match(/\d+(?:\.\d+)?/g) ?? []).sort();
}

function urls(md: string): string[] {
  return (md.match(/https?:\/\/[^\s)>]+/g) ?? []).sort();
}

/** How many times a mark occurs (case ignored). */
function count(md: string, mark: RegExp): number {
  return (md.match(new RegExp(mark.source, "gi")) ?? []).length;
}

/** The marks an English page uses, and what the Spanish page must say instead. */
const MARKS: readonly [en: RegExp, es: RegExp][] = [
  [/needs checking/, /por comprobar/],
  [/unverified/, /sin verificar/],
  [/\*Hypothesis:\*/, /\*Hipótesis:\*/],
];

const NAMES = SYSTEMS.map((s) => s.name);

describe("the Spanish system pages", () => {
  test("every system of the catalog has one", () => {
    expect(NAMES.filter((n) => !existsSync(join(DOCS, "es", `${n}.md`)))).toEqual([]);
  });

  for (const name of NAMES) {
    const path = join(DOCS, "es", `${name}.md`);
    if (!existsSync(path)) continue;

    test(`${name}: same sections, equations, numbers, citations, references and marks`, () => {
      const enMd = read(`${name}.md`);
      const esMd = read(`es/${name}.md`);
      const en = splitPage(enMd);
      const es = splitPage(esMd);
      const problems: string[] = [];

      if (es.title === "" || es.lead === "") problems.push("no title or summary line");
      const enHeads = [...en.sections.keys()];
      const esHeads = [...es.sections.keys()];
      if (esHeads.length !== enHeads.length) {
        problems.push(`sections: ${esHeads.length}, English ${enHeads.length}`);
      }
      const parts: [string, string, string][] = [
        ["title", en.title, es.title],
        ["summary line", en.lead, es.lead],
        ...enHeads.map((h, i): [string, string, string] => [
          h,
          `${h}\n${en.sections.get(h) ?? ""}`,
          `${esHeads[i] ?? ""}\n${es.sections.get(esHeads[i] ?? "") ?? ""}`,
        ]),
      ];
      for (const [where, a, b] of parts) {
        if (b.trim() === "") problems.push(`${where}: empty`);
        const same = (what: string, f: (s: string) => string[]): void => {
          const x = JSON.stringify(f(a));
          const y = JSON.stringify(f(b));
          if (x !== y) problems.push(`${where}: ${what} differ:\n  en ${x}\n  es ${y}`);
        };
        same("equations", displayMath);
        same("inline math", inlineMath);
        same("citations", citations);
        same("numbers", numbers);
        same("links", urls);
        for (const [enMark, esMark] of MARKS) {
          if (count(a, enMark) !== count(b, esMark)) {
            problems.push(
              `${where}: ${count(a, enMark)} × "${enMark.source}", ${count(b, esMark)} × "${esMark.source}"`,
            );
          }
        }
      }
      // The references: the same numbers, each with the same years, pages and links.
      const refs = (p: PageSections): string[] =>
        (section(p, "References") ?? section(p, "Referencias") ?? "")
          .split("\n")
          .filter((l) => /^\d+\.\s/.test(l.trim()))
          .map((l) => l.trim().split(".")[0]!);
      if (JSON.stringify(refs(en)) !== JSON.stringify(refs(es))) problems.push("reference numbers");
      expect(problems.join("\n")).toBe("");
    });

    test(`${name}: laid over the English page, it is found under the English headings`, () => {
      const en = splitPage(read(`${name}.md`));
      const page = localizePage(en, splitPage(read(`es/${name}.md`)));
      expect([...page.sections.keys()]).toEqual([...en.sections.keys()]);
      expect(page.labels?.size).toBe(en.sections.size);
      expect(section(page, "Equations")).not.toBe(section(en, "Equations"));
    });
  }
});

describe("laying a translation over a page", () => {
  const en = splitPage(
    "# Title\n\n> Lead.\n\n## In plain words\n\nWords.\n\n## Sound notes\n\nTo be filled in after listening tests.\n",
  );

  test("sections go under the English headings, by position; headings become labels", () => {
    const es = splitPage(
      "# Título\n\n> Entrada.\n\n## En pocas palabras\n\nPalabras.\n\n## Notas de sonido\n\nPor completar.\n",
    );
    const page = localizePage(en, es);
    expect(page.title).toBe("Título");
    expect(page.sections.get("In plain words")).toBe("Palabras.");
    expect(page.labels?.get("In plain words")).toBe("En pocas palabras");
    // Still to be written in English: hidden in Spanish too (the English placeholder stays).
    expect(page.sections.get("Sound notes")).toMatch(/to be filled/i);
  });

  test("a translation with other sections is not used", () => {
    expect(localizePage(en, splitPage("# T\n\n## Solo una\n\nx\n"))).toBe(en);
  });
});

describe("the Spanish fact cards", () => {
  const es = JSON.parse(read("es/facts.json")) as { systems: Record<string, FactsText> };

  test("every system has one, with lists as long as the English", () => {
    const problems: string[] = [];
    for (const name of NAMES) {
      const f = factsFor(name) as SystemFacts;
      const t = es.systems[name];
      if (t === undefined) {
        problems.push(`${name}: none`);
        continue;
      }
      if (t.numbers.length !== f.numbers.length) problems.push(`${name}: numbers`);
      if (t.experiments.length !== f.experiments.length) problems.push(`${name}: experiments`);
    }
    expect(problems).toEqual([]);
  });

  for (const name of NAMES) {
    test(`${name}: every text translated, its numbers kept, the summary within 40 words`, () => {
      const f = factsFor(name) as SystemFacts;
      const t = es.systems[name];
      if (t === undefined) return; // reported above
      const problems: string[] = [];
      const pairs: [string, string, string | undefined][] = [
        ["who", f.who, t.who],
        ["field", f.field, t.field],
        ["summary", f.summary, t.summary],
        ...f.numbers.map((n, i): [string, string, string | undefined] => [
          `numbers[${i}]`,
          n.label,
          t.numbers[i]?.label,
        ]),
        ...f.experiments.flatMap((e, i): [string, string, string | undefined][] => [
          [`experiments[${i}].label`, e.label, t.experiments[i]?.label],
          [`experiments[${i}].text`, e.text, t.experiments[i]?.text],
          ...(e.prediction === undefined
            ? []
            : [
                [`experiments[${i}].prediction`, e.prediction, t.experiments[i]?.prediction] as [
                  string,
                  string,
                  string | undefined,
                ],
              ]),
        ]),
      ];
      for (const [where, a, b] of pairs) {
        if (b === undefined || b.trim() === "") {
          problems.push(`${where}: missing`);
          continue;
        }
        if (b === a && where !== "who") problems.push(`${where}: still English`);
        if (JSON.stringify(numbers(a)) !== JSON.stringify(numbers(b))) {
          problems.push(`${where}: numbers ${numbers(a)} → ${numbers(b)}`);
        }
      }
      if (wordCount(t.summary) > 40) problems.push(`summary: ${wordCount(t.summary)} words`);
      expect(problems.join("\n")).toBe("");
    });
  }

  test("only the words change", () => {
    for (const name of NAMES) {
      const f = factsFor(name) as SystemFacts;
      const strip = (x: SystemFacts) =>
        JSON.stringify(x, (k, v) =>
          ["who", "field", "summary", "label", "text", "prediction"].includes(k) ? "" : v,
        );
      expect(strip(localizeFacts(f, es.systems[name])), name).toBe(strip(f));
    }
  });
});

/**
 * The history stays sourced (ADR 0037). A page carries no "needs checking" or "unverified"
 * mark: a claim is sourced, the project's own ("ours"), or gone. Every page ends with a
 * Sources section listing the works its history was checked against, each with a stable
 * address and a note on what was read; the Spanish page lists the same works.
 */
const OPEN_MARKS = /needs checking|unverified|not checked/i;
const OPEN_MARKS_ES = /por comprobar|sin verificar|no comprobad[oa]|sin comprobar/i;
const NOTES = /\((full text|abstract|excerpt|catalogue record)\)$/;
const NOTES_ES = /\((texto completo|resumen|fragmento|ficha de catálogo)\)$/;

/** The last `##` heading of a page and its body. */
function lastSection(p: PageSections): [string, string] {
  const entries = [...p.sections.entries()];
  return entries[entries.length - 1] ?? ["", ""];
}

describe("the history is sourced", () => {
  for (const name of NAMES) {
    test(`${name}: no open marks, a Sources section, the same sources in both languages`, () => {
      const enMd = read(`${name}.md`).replace(/<!--[\s\S]*?-->/g, "");
      const esMd = read(`es/${name}.md`).replace(/<!--[\s\S]*?-->/g, "");
      const problems: string[] = [];
      const marks = (md: string, re: RegExp): string[] =>
        md
          .split("\n")
          .filter((l) => re.test(l))
          .map((l) => l.trim().slice(0, 80));
      for (const l of marks(enMd, OPEN_MARKS)) problems.push(`en mark: ${l}`);
      for (const l of marks(esMd, OPEN_MARKS_ES)) problems.push(`es mark: ${l}`);

      const [enHead, enBody] = lastSection(splitPage(enMd));
      const [esHead, esBody] = lastSection(splitPage(esMd));
      if (enHead !== "Sources") problems.push(`en: last section is "${enHead}", not "Sources"`);
      if (esHead !== "Fuentes") problems.push(`es: last section is "${esHead}", not "Fuentes"`);
      const en = sourcesList(enBody).items;
      const es = sourcesList(esBody).items;
      if (en.length === 0) problems.push("en: no sources listed");
      if (en.length !== es.length) problems.push(`sources: ${en.length} in en, ${es.length} in es`);
      en.forEach((item, i) => {
        if (!NOTES.test(item)) problems.push(`en source ${i + 1}: no note on what was read`);
        if (urls(item).length === 0) problems.push(`en source ${i + 1}: no address`);
        const twin = es[i] ?? "";
        if (!NOTES_ES.test(twin)) problems.push(`es source ${i + 1}: no note on what was read`);
        // Titles are not translated: the entry is the same but for its note.
        if (item.replace(NOTES, "").trim() !== twin.replace(NOTES_ES, "").trim()) {
          problems.push(`source ${i + 1} differs:\n  en ${item}\n  es ${twin}`);
        }
      });
      expect(problems.join("\n")).toBe("");
    });
  }

  test("a Sources section is read as its intro and its works", () => {
    const { intro, items } = sourcesList(
      "Checked against these.\n\n- A, B. (1963). T. https://doi.org/x (full text)\n- C. (2001). U. https://e.org (abstract)\n",
    );
    expect(intro).toBe("Checked against these.");
    expect(items).toEqual([
      "A, B. (1963). T. https://doi.org/x (full text)",
      "C. (2001). U. https://e.org (abstract)",
    ]);
    expect(sourcesList(null)).toEqual({ intro: "", items: [] });
  });
});
