/**
 * The teachers' page (ADR 0035): every lesson has a plan and a worksheet in both languages,
 * a plan's parts point at real steps of its lesson (so a lesson cannot change without its
 * plan), the texts keep to their limits, the pictures are deterministic and show what the
 * plans say, and the curtain's letters are stable.
 */

import { describe, expect, test } from "vitest";
import { LESSON_LIST } from "../src/lessons/catalog.ts";
import { EN_LESSONS } from "../src/lessons/content/index.ts";
import { sentenceCount } from "../src/lessons/format.ts";
import { course } from "../src/teach/content/course.ts";
import * as ES from "../src/teach/content/index.es.ts";
import { EN_PLANS } from "../src/teach/content/index.ts";
import { curtainLetters, letter } from "../src/teach/curtain.ts";
import { TEACH_LIMITS as L, mergeWords, type TeachPlan } from "../src/teach/format.ts";
import {
  clockPitches,
  computeFigure,
  figureSvg,
  lockError,
  PICTURED,
  pairs,
  tunedWave,
  twinDistance,
} from "../src/teach/pictures.ts";
import { EN_STRINGS } from "../src/teach/strings.ts";
import { LOCK_ON } from "../src/ui/lock.ts";

const ES_PLANS = ES.plans as Readonly<Record<string, unknown>>;

/** Every string of a value, with its path. */
function strings(v: unknown, path: string, out: [string, string][] = []): [string, string][] {
  if (typeof v === "string") out.push([path, v]);
  else if (Array.isArray(v)) {
    for (const [i, x] of v.entries()) strings(x, `${path}[${i}]`, out);
  } else if (typeof v === "object" && v !== null) {
    for (const [k, x] of Object.entries(v)) strings(x, `${path}.${k}`, out);
  }
  return out;
}

/** The numbers in a text (as the i18n test reads them: "4.55", "220"). */
const numbers = (s: string): string[] => (s.match(/\d+(?:\.\d+)?/g) ?? []).sort();

/** Structural strings: ids, not words. */
const STRUCTURAL = /\.(lesson|covers)(\[\d+\])?$/;

describe("every lesson has a plan, in both languages", () => {
  test("the plans and the lessons match, one to one", () => {
    const ids = LESSON_LIST.map((l) => l.id).sort();
    expect(Object.keys(EN_PLANS).sort()).toEqual(ids);
    expect(Object.keys(ES_PLANS).sort()).toEqual(ids);
    expect([...PICTURED].sort()).toEqual(ids);
    for (const [id, p] of Object.entries(EN_PLANS)) expect(p.lesson).toBe(id);
  });

  for (const plan of Object.values(EN_PLANS)) {
    test(`${plan.lesson}: Spanish for every word, none empty, none left in English, numbers kept`, () => {
      const es = mergeWords(plan, ES_PLANS[plan.lesson]);
      const en = new Map(strings(plan, plan.lesson));
      const problems: string[] = [];
      for (const [path, text] of strings(es, plan.lesson)) {
        if (STRUCTURAL.test(path)) continue;
        const original = en.get(path)!;
        if (text.trim() === "") problems.push(`${path}: empty`);
        else if (text === original && !/^[A-Z0-9 ,.:%Hz]*$/.test(text)) {
          problems.push(`${path}: still English`);
        }
        const lost = numbers(original).filter((n) => !numbers(text).includes(n));
        if (lost.length > 0) problems.push(`${path}: lost ${lost.join(", ")}`);
      }
      expect(problems).toEqual([]);
    });
  }

  test("the course and the page's strings have Spanish too", () => {
    const es = mergeWords(course, ES.course);
    for (const [path, text] of strings(es, "course")) {
      if (STRUCTURAL.test(path)) continue;
      expect(text, path).not.toBe(strings(course, "course").find(([p]) => p === path)?.[1]);
    }
    expect(Object.keys(ES.strings).sort()).toEqual(Object.keys(EN_STRINGS).sort());
  });
});

describe("a plan follows its lesson", () => {
  for (const plan of Object.values(EN_PLANS)) {
    const lesson = EN_LESSONS[plan.lesson]!;
    test(`${plan.lesson}: its parts cover every step of the lesson, once, in order`, () => {
      // Change a lesson's steps (add, remove, rename, reorder) and this fails until its plan
      // says how the teacher runs the new step.
      expect(plan.moments.flatMap((m) => m.covers)).toEqual(lesson.steps.map((s) => s.id));
      for (const m of plan.moments) expect(m.covers.length).toBeGreaterThan(0);
    });

    test(`${plan.lesson}: within the limits a teacher can read in minutes`, () => {
      const problems: string[] = [];
      const max = (where: string, text: string, n: number): void => {
        if (text.trim() === "") problems.push(`${where}: empty`);
        if (text.length > n) problems.push(`${where}: ${text.length} characters (max ${n})`);
      };
      max("goal", plan.goal, L.goalChars);
      if (sentenceCount(plan.goal) !== 1) problems.push("goal: one sentence");
      for (const [k, v] of [
        ["audience", plan.audience],
        ["prior", plan.prior],
        ["projector", plan.room.projector],
        ["pairs", plan.room.pairs],
        ["caption", plan.picture.caption],
      ] as const) {
        max(k, v, L.lineChars);
      }
      for (const s of plan.timeline) max("timeline", s.what, L.lineChars);
      const minutes = plan.timeline.reduce((t, s) => t + s.minutes, 0);
      if (minutes < L.minClassMinutes || minutes > L.maxClassMinutes) {
        problems.push(`${minutes} minutes in class`);
      }
      if (plan.moments.length < L.minMoments || plan.moments.length > L.maxMoments) {
        problems.push(`${plan.moments.length} parts`);
      }
      for (const m of plan.moments) {
        for (const k of ["do", "ask", "expect", "wrong", "meet"] as const) {
          max(`${m.covers.join("+")}.${k}`, m[k], L.momentChars);
        }
      }
      max("extension", plan.extension, L.extensionChars);
      if (plan.checks.length < L.minChecks || plan.checks.length > L.maxChecks) {
        problems.push(`${plan.checks.length} checks`);
      }
      for (const c of plan.checks) {
        max("check", c.q, L.checkChars);
        max("answer", c.a, L.answerChars);
      }
      const w = plan.worksheet;
      max("worksheet intro", w.intro, L.sheetLineChars);
      max("worksheet draw", w.draw, L.sheetLineChars);
      if (w.predict.length < 1 || w.predict.length > L.maxPredictions) problems.push("predictions");
      if (w.questions.length < 2 || w.questions.length > L.maxQuestions) problems.push("questions");
      for (const q of [...w.predict, ...w.questions]) max("worksheet line", q, L.sheetLineChars);
      for (const l of plan.picture.labels) max("label", l, L.labelChars);
      expect(problems).toEqual([]);
    });

    test(`${plan.lesson}: the worksheet holds no answer`, () => {
      // The answers are on the teacher's sheet only: no check answer is copied to the sheet.
      const sheet = strings(plan.worksheet, "w").map(([, s]) => s);
      for (const c of plan.checks) expect(sheet).not.toContain(c.a);
    });
  }

  test("the Spanish texts keep to the same limits (Spanish runs longer: 20 % more room)", () => {
    for (const plan of Object.values(EN_PLANS)) {
      const es: TeachPlan = mergeWords(plan, ES_PLANS[plan.lesson]);
      for (const m of es.moments) {
        for (const k of ["do", "ask", "expect", "wrong", "meet"] as const) {
          expect(m[k].length, `${plan.lesson} ${k}`).toBeLessThanOrEqual(L.momentChars * 1.2);
        }
      }
      expect(es.goal.length).toBeLessThanOrEqual(L.goalChars * 1.2);
      for (const q of [...es.worksheet.predict, ...es.worksheet.questions]) {
        expect(q.length, q).toBeLessThanOrEqual(L.sheetLineChars * 1.2);
      }
    }
  });
});

describe("the course", () => {
  test("the page counts the lessons, in both languages", () => {
    // "Eight short lessons" stood above a list of nine: the number is filled in on the page.
    expect(course.intro).toContain("{n}");
    expect(mergeWords(course, ES.course).intro).toContain("{n}");
  });

  test("every class fits 50 minutes, and names real lessons", () => {
    const minutes = (p: (typeof course.cuts)[number]["classes"][number]["parts"][number]) =>
      "lesson" in p ? EN_PLANS[p.lesson]!.timeline.reduce((t, s) => t + s.minutes, 0) : p.minutes;
    for (const cut of course.cuts) {
      for (const c of cut.classes) {
        for (const p of c.parts)
          if ("lesson" in p) expect(EN_PLANS[p.lesson], p.lesson).toBeDefined();
        const total = c.parts.reduce((t, p) => t + minutes(p), 0);
        expect(total, c.title).toBeLessThanOrEqual(50);
        expect(total, c.title).toBeGreaterThanOrEqual(40);
      }
    }
    // The classes of the second cut go through the whole path, in order.
    const three = course.cuts[1]!.classes.flatMap((c) =>
      c.parts.flatMap((p) => ("lesson" in p ? [p.lesson] : [])),
    );
    expect(three).toEqual(LESSON_LIST.map((l) => l.id));
  });
});

describe("the pictures", () => {
  for (const id of PICTURED) {
    const plan = EN_PLANS[id]!;
    test(`${id}: computed from the engine, the same every time, and printable`, {
      timeout: 180_000,
    }, async () => {
      const f = await computeFigure(id);
      const a = figureSvg(f, plan.picture);
      // A second, independent computation gives the same drawing to the last digit.
      const again = figureSvg(await computeFigure(id, true), plan.picture);
      expect(again).toBe(a);
      expect(a.startsWith("<svg")).toBe(true);
      expect(a).not.toMatch(/NaN|Infinity|undefined/);
      // Black on white only (prints whatever the theme).
      const colours = new Set(a.match(/#[0-9a-f]{3,6}\b/gi));
      for (const c of colours) expect(["#fff", "#000", "#d0d0d0", "#e6e6e6"]).toContain(c);
      // The blank version for the worksheet has the axes and no data.
      const blank = figureSvg(
        { ...f, panels: f.panels.map((p) => ({ ...p, lines: [], dots: [] })) },
        plan.picture,
        true,
      );
      expect(blank).not.toMatch(/<circle|<path/);
      expect(blank).toContain(plan.picture.x);
    });
  }

  test("lesson 1: the twins' distance climbs a straight line on the log scale, then saturates", async () => {
    const d = await twinDistance();
    const at = (t: number): number => d.find(([s]) => s >= t)![1];
    expect(at(1)).toBeLessThan(1e-4);
    expect(Math.max(...d.filter(([t]) => t >= 10).map(([, v]) => v))).toBeGreaterThan(0.1);
    // Exponential growth: log10 of the distance against time is close to a straight line
    // between 2 s and 8 s (the fit explains most of the variation).
    const pts = d.filter(([t]) => t >= 2 && t <= 8).map(([t, v]) => [t, Math.log10(v)] as const);
    const n = pts.length;
    const mt = pts.reduce((s, [t]) => s + t, 0) / n;
    const my = pts.reduce((s, [, y]) => s + y, 0) / n;
    const sxy = pts.reduce((s, [t, y]) => s + (t - mt) * (y - my), 0);
    const sxx = pts.reduce((s, [t]) => s + (t - mt) ** 2, 0);
    const syy = pts.reduce((s, [, y]) => s + (y - my) ** 2, 0);
    expect(sxy / sxx).toBeGreaterThan(0.4); // about half a decade a second
    expect((sxy * sxy) / (sxx * syy)).toBeGreaterThan(0.7);
  });

  test("lesson 2: the A4 trace is the A3 trace twice as fast", () => {
    const a3 = tunedWave(220, 13.6);
    const a4 = tunedWave(440, 6.8);
    // Sample k of A4 is sample k of A3, at half the time.
    for (let k = 0; k < a4.length; k += 7) {
      expect(a4[k]![1]).toBe(a3[k]![1]);
      expect(a4[k]![0]).toBeCloseTo(a3[k]![0] / 2, 9);
    }
  });

  test("lesson 5: the error falls below the lamp's level after 50 %, and rises again at 15 %", async () => {
    const e = await lockError();
    const between = (a: number, b: number) => e.filter(([t]) => t > a && t < b).map(([, v]) => v);
    expect(Math.min(...between(0.5, 2))).toBeGreaterThan(0.1); // free
    expect(Math.max(...between(3, 5))).toBeLessThan(LOCK_ON); // locked a second after
    expect(Math.max(...between(6.5, 9))).toBeGreaterThan(0.1); // apart again
  });

  test("Huygens' clocks: apart, then left moves to right, they meet between, right moves to left", {
    timeout: 180_000,
  }, async () => {
    const p = await clockPitches();
    const mean = (xs: [number, number][], a: number, b: number) => {
      const v = xs.filter(([t]) => t > a && t < b).map(([, c]) => c);
      return v.reduce((x, y) => x + y, 0) / v.length;
    };
    // Free: about 15 cents apart.
    expect(mean(p.right, 1, 2) - mean(p.left, 1, 2)).toBeGreaterThan(12);
    // Left pulled: left at right's pitch.
    expect(Math.abs(mean(p.left, 4, 5) - mean(p.right, 4, 5))).toBeLessThan(1);
    expect(mean(p.left, 4, 5)).toBeGreaterThan(13);
    // Both pulling: together, in between.
    expect(Math.abs(mean(p.left, 7, 8) - mean(p.right, 7, 8))).toBeLessThan(1);
    expect(mean(p.left, 7, 8)).toBeGreaterThan(2);
    expect(mean(p.left, 7, 8)).toBeLessThan(13);
    // Right pulled: both at left's note.
    expect(Math.abs(mean(p.right, 10, 11))).toBeLessThan(2);
  });

  test("return-map pairs", () => {
    expect(pairs([1, 2, 3])).toEqual([
      [1, 2],
      [2, 3],
    ]);
  });
});

describe("the curtain's letters", () => {
  test("A, B, … Z, then AA, AB", () => {
    expect([0, 1, 25, 26, 27, 51, 52].map(letter)).toEqual(["A", "B", "Z", "AA", "AB", "AZ", "BA"]);
  });

  test("stable, shuffled, and pins respected", () => {
    const ids = ["clock", "dice", "env", "hold_a", "hold_b", "notes_a", "notes_b", "voice_a"];
    const a = curtainLetters(ids);
    expect(curtainLetters([...ids].reverse())).toEqual(a); // the order of the file is no clue
    expect(new Set(a.values()).size).toBe(ids.length);
    expect([...a.values()].sort()).toEqual(ids.map((_, i) => letter(i)));
    // Not simply the order on the canvas or in the file.
    expect(ids.map((id) => a.get(id))).not.toEqual(ids.map((_, i) => letter(i)));
    const pinned = curtainLetters(ids, { voice_a: "A", hold_b: "B" });
    expect(pinned.get("voice_a")).toBe("A");
    expect(pinned.get("hold_b")).toBe("B");
    expect(new Set(pinned.values()).size).toBe(ids.length);
  });
});
