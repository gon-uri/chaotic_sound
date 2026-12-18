/**
 * The shape of a teacher's plan (ADR 0035, docs/design/teaching.md). A plan is data, like a
 * lesson: one file per lesson in content/, in English, and its Spanish twin beside it.
 *
 * The English file holds the words and the structure (which lesson steps each part covers,
 * the minutes of the timeline). The Spanish file holds the words only: its type,
 * `Words<typeof plan>`, is computed from the English file, so a missing or extra field, or a
 * list of another length, is a compile error (as for the lessons' Spanish, ADR 0030).
 *
 * TypeScript note: `as const satisfies TeachPlan` (in the content files) checks the object
 * against this interface, and keeps its exact shape (a list of three parts stays a list of
 * three), which `Words` needs to demand three parts in Spanish too.
 */

/** One part of the lesson as the teacher runs it: one or more of the lesson's steps. */
export interface Moment {
  /** The lesson steps (their `id`s, in order) this part covers. Not translated. */
  readonly covers: readonly string[];
  /** What the teacher does (or lets the class do). */
  readonly do: string;
  /** The question to ask the class before showing it (predict, observe, explain). */
  readonly ask: string;
  /** What answers to expect. */
  readonly expect: string;
  /** The usual wrong idea. */
  readonly wrong: string;
  /** How to meet it. */
  readonly meet: string;
}

/** One line of the timeline. */
export interface Slot {
  readonly minutes: number;
  readonly what: string;
}

/** A question to check understanding, with its answer (the answer is for the teacher). */
export interface Check {
  readonly q: string;
  readonly a: string;
}

/** The student's sheet: one printed page, no answers. */
export interface Worksheet {
  /** One or two sentences that set the scene. */
  readonly intro: string;
  /** The predictions to write down before the experiment. */
  readonly predict: readonly string[];
  /** What to draw into the blank picture. */
  readonly draw: string;
  /** The questions after the experiment. */
  readonly questions: readonly string[];
}

/** The words a picture carries (its axes and its caption). */
export interface PictureWords {
  /** One sentence under the picture: what it shows. */
  readonly caption: string;
  /** Axis titles: horizontal, then vertical. */
  readonly x: string;
  readonly y: string;
  /** Short labels inside the picture (curves, panels), in the picture's own order. */
  readonly labels: readonly string[];
}

export interface TeachPlan {
  /** The lesson's id (lessons/catalog.ts). Not translated. */
  readonly lesson: string;
  /** What the class will have understood at the end: one sentence. */
  readonly goal: string;
  /** Who it suits. */
  readonly audience: string;
  /** What they should already know. */
  readonly prior: string;
  /** What you need in the room: with a projector, and with one device per pair. */
  readonly room: { readonly projector: string; readonly pairs: string };
  readonly timeline: readonly Slot[];
  readonly moments: readonly Moment[];
  /** One extension for a fast group. */
  readonly extension: string;
  /** Two or three questions to check understanding, with answers. */
  readonly checks: readonly Check[];
  /** The key picture: on the teacher's sheet computed, on the worksheet blank. */
  readonly picture: PictureWords;
  readonly worksheet: Worksheet;
}

/** Fields that are structure, not words: the Spanish file leaves them out. */
type Structural = "lesson" | "covers" | "minutes";

/**
 * The words of a plan: the same shape without the structural fields, any string where the
 * English has a string, lists of the same length. (A "mapped type": a function from types to
 * types, run by the compiler only.)
 */
export type Words<T> = T extends string
  ? string
  : T extends number
    ? T
    : T extends readonly unknown[]
      ? { readonly [K in keyof T]: Words<T[K]> }
      : T extends object
        ? { readonly [K in Exclude<keyof T, Structural>]: Words<T[K]> }
        : T;

/**
 * The English plan with the translated words put over it: objects key by key, lists item by
 * item, so the structure (covers, minutes, the lesson id) always comes from the English.
 */
export function mergeWords<T>(en: T, words: unknown): T {
  if (words === undefined || words === null) return en;
  if (typeof en === "function") return (typeof words === "function" ? words : en) as T;
  if (typeof en === "string") return (typeof words === "string" && words !== "" ? words : en) as T;
  if (Array.isArray(en)) {
    const list = Array.isArray(words) ? words : [];
    return en.map((item, i) => mergeWords(item, list[i])) as T;
  }
  if (typeof en === "object" && en !== null && typeof words === "object") {
    const out: Record<string, unknown> = { ...(en as Record<string, unknown>) };
    for (const [k, v] of Object.entries(words as Record<string, unknown>)) {
      if (k in out) out[k] = mergeWords(out[k], v);
    }
    return out as T;
  }
  return en;
}

/** Limits a plan respects (checked in test/teach.test.ts): a teacher reads it in minutes. */
export const TEACH_LIMITS = {
  goalChars: 200,
  lineChars: 220, // audience, prior, room, a timeline line, a caption
  momentChars: 320, // each field of a moment
  minMoments: 2,
  maxMoments: 5,
  minChecks: 2,
  maxChecks: 3,
  checkChars: 220,
  answerChars: 320,
  extensionChars: 320,
  minClassMinutes: 10,
  maxClassMinutes: 50,
  /** The worksheet must fit one printed page. */
  maxPredictions: 3,
  maxQuestions: 4,
  sheetLineChars: 200,
  labelChars: 24,
} as const;
