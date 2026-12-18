/**
 * The checks every lesson file must pass (run by test/lessons.test.ts). The idea: walk
 * through the lesson as the learner would, keeping the patch as it would be at each step,
 * and check at each step that what the text points at exists and that what it asks for
 * can be done (and is not already done when the step begins).
 */

import {
  applyEdit,
  BLOCK_SPECS,
  type PatchDocument,
  type PatchEdit,
  splitRef,
} from "@chaotic-sound/engine";
import { NAMED_ROWS } from "../nodes/rowNames.ts";
import { validatePatch } from "../store/patchStore.ts";
import { lessonMeta } from "./catalog.ts";
import { hasCable, paramMet, paramValue } from "./conditions.ts";
import {
  type Action,
  type Condition,
  type Lesson,
  LIMITS,
  type Step,
  sentenceCount,
  type Target,
  UI_TARGETS,
  type Widget,
} from "./format.ts";

/** Apply an edit and validate the result with the engine; null if the engine rejects it. */
function tryEdit(doc: PatchDocument, edit: PatchEdit): PatchDocument | null {
  try {
    return validatePatch(applyEdit(doc, edit));
  } catch {
    return null;
  }
}

function boxType(doc: PatchDocument, box: string): string | undefined {
  return doc.blocks.find((b) => b.id === box)?.type;
}

/**
 * The `data-row` names a box of this type has: its input ports (BoxFrame.tsx `Row`) and its
 * named rows (nodes/rowNames.ts).
 */
export function rowsOf(type: string): string[] {
  const spec = BLOCK_SPECS[type as keyof typeof BLOCK_SPECS];
  const ports = spec ? spec.inputs.map((p) => p.name) : [];
  return [...ports, ...(NAMED_ROWS[type] ?? [])];
}

function checkText(where: string, text: string, max: number, problems: string[]): void {
  if (text.trim().length === 0) problems.push(`${where}: empty text`);
  if (text.length > max) problems.push(`${where}: ${text.length} characters (max ${max})`);
  if (sentenceCount(text) > LIMITS.sentences) {
    problems.push(`${where}: more than ${LIMITS.sentences} sentences`);
  }
}

function checkTarget(where: string, t: Target, doc: PatchDocument, problems: string[]): void {
  if ("ui" in t) {
    if (!UI_TARGETS.includes(t.ui)) problems.push(`${where}: unknown ui target ${t.ui}`);
    return;
  }
  const type = boxType(doc, t.box);
  if (type === undefined) {
    problems.push(`${where}: no box ${t.box}`);
    return;
  }
  if (t.row !== undefined && !rowsOf(type).includes(t.row)) {
    problems.push(`${where}: a ${type} box has no row ${t.row}`);
  }
  if (t.css !== undefined && t.css.trim() === "") problems.push(`${where}: empty css`);
}

function checkWidget(where: string, w: Widget, doc: PatchDocument, problems: string[]): void {
  const need = (box: string, types: string[]): void => {
    const type = boxType(doc, box);
    if (type === undefined || !types.includes(type)) {
      problems.push(`${where}: ${w.kind} needs a ${types.join(" or ")} box ${box}`);
    }
  };
  switch (w.kind) {
    case "twinDistance":
      need(w.a, ["chaos"]);
      need(w.b, ["chaos"]);
      return;
    case "returnMap":
      if (w.chaos !== undefined) need(w.chaos, ["chaos"]);
      need(w.hold, ["sample_hold"]);
      return;
    case "returnMaps":
      if (w.maps.length < 2) problems.push(`${where}: returnMaps needs two maps or more`);
      for (const m of w.maps) {
        need(m.hold, ["sample_hold"]);
        if (m.title.trim() === "" || m.title.length > LIMITS.buttonChars) {
          problems.push(`${where}: a map title must be short and not empty`);
        }
      }
      return;
    case "syncError":
      need(w.box, ["dynamical"]);
      return;
    case "loopClock":
      need(w.box, ["dynamical"]);
      return;
    case "orbitStrip":
      need(w.box, ["dynamical", "chaos"]);
      if (!(w.from >= 0 && w.to <= 1 && w.from < w.to)) problems.push(`${where}: bad strip range`);
      return;
    case "burstRhythm":
      need(w.box, ["chaos"]);
      return;
    case "routeDiagram": {
      need(w.box, ["dynamical"]);
      // The picture is of the route: the box must be on it (its system must have one, which
      // the lesson tests check against the catalog).
      const range = doc.blocks.find((b) => b.id === w.box)?.params?.range;
      if (range !== "route") problems.push(`${where}: routeDiagram needs ${w.box} on its route`);
      return;
    }
    case "tongue": {
      need(w.a, ["dynamical"]);
      need(w.b, ["dynamical"]);
      // The picture is of a pair that pulls each other: a sync → drive cable both ways.
      const has = (from: string, to: string): boolean =>
        doc.cables.some((c) => c.from === `${from}.sync` && c.to === `${to}.drive`);
      if (!has(w.a, w.b) || !has(w.b, w.a)) {
        problems.push(`${where}: tongue needs ${w.a} and ${w.b} pulling each other`);
      }
      return;
    }
  }
}

/** The patch after an action (a "set" or "mute"); null if the engine rejects it. */
function afterAction(lesson: Lesson, doc: PatchDocument, a: Action): PatchDocument | null {
  switch (a.do) {
    case "load":
      return validatePatch(structuredClone(lesson.patch));
    case "set":
      return tryEdit(doc, { op: "setParams", id: a.box, params: { [a.name]: a.value } });
    case "mute":
    case "exhibit":
      return boxType(doc, a.box) === undefined ? null : doc;
    case "curtain": {
      // Pinned letters: real boxes, one capital letter each, no letter twice.
      const pins = Object.entries(a.labels ?? {});
      const letters = pins.map(([, l]) => l);
      const ok =
        pins.every(([box, l]) => boxType(doc, box) !== undefined && /^[A-Z]$/.test(l)) &&
        new Set(letters).size === letters.length &&
        (a.down || pins.length === 0);
      return ok ? doc : null;
    }
    default:
      return doc;
  }
}

/** A value of the parameter that meets a `param` condition, to try with the engine. */
function satisfying(cond: Extract<Condition, { when: "param" }>, start: unknown): unknown {
  if (cond.is !== undefined) return cond.is;
  if (cond.above !== undefined && cond.below !== undefined) return (cond.above + cond.below) / 2;
  if (cond.above !== undefined) return cond.above;
  if (cond.below !== undefined) return cond.below;
  if (typeof start === "number") return start + (cond.by ?? 0.1) * (start > 0.5 ? -1 : 1);
  return undefined; // "changed" on a setting: any other valid value; not tried here
}

/**
 * Check a condition at the start of its step, and return the patch after the learner has
 * done what it asks (so the next steps are checked against the patch they will really see).
 */
function checkCondition(
  where: string,
  c: Condition,
  doc: PatchDocument,
  problems: string[],
): PatchDocument {
  switch (c.when) {
    case "param": {
      const type = boxType(doc, c.box);
      if (type === undefined) {
        problems.push(`${where}: no box ${c.box}`);
        return doc;
      }
      const spec = BLOCK_SPECS[type as keyof typeof BLOCK_SPECS];
      if (!(c.name in spec.params)) problems.push(`${where}: ${type} has no parameter ${c.name}`);
      const start = paramValue(doc, c.box, c.name);
      if (paramMet(c, start, start)) problems.push(`${where}: already met when the step begins`);
      const v = satisfying(c, start);
      if (v !== undefined) {
        const after = tryEdit(doc, {
          op: "setParams",
          id: c.box,
          params: { [c.name]: v as never },
        });
        if (after === null) problems.push(`${where}: the engine rejects ${c.name} = ${String(v)}`);
        else if (!paramMet(c, paramValue(after, c.box, c.name), start)) {
          problems.push(`${where}: ${c.name} = ${String(v)} does not meet the condition`);
        } else return after;
      }
      return doc;
    }
    case "cable": {
      if (hasCable(doc, c.from, c.to)) problems.push(`${where}: the cable is already there`);
      const [fromBox] = splitRef(c.from);
      const [toBox] = splitRef(c.to);
      if (boxType(doc, fromBox) === undefined || boxType(doc, toBox) === undefined) {
        problems.push(`${where}: a box of the cable is missing`);
      } else {
        const after = tryEdit(doc, { op: "connect", from: c.from, to: c.to });
        if (after === null)
          problems.push(`${where}: the engine rejects the cable ${c.from} → ${c.to}`);
        else return after;
      }
      return doc;
    }
    case "distance":
      if (boxType(doc, c.a) === undefined || boxType(doc, c.b) === undefined) {
        problems.push(`${where}: a box of the distance is missing`);
      }
      if (c.above === undefined && c.below === undefined) problems.push(`${where}: no level`);
      checkHold(where, c.for, problems);
      return doc;
    case "probe":
      if (boxType(doc, c.box) === undefined) problems.push(`${where}: no box ${c.box}`);
      if (c.above === undefined && c.below === undefined) problems.push(`${where}: no level`);
      if (c.for === undefined && c.above !== undefined && c.below !== undefined) {
        problems.push(`${where}: a probe range needs \`for\` (how long it must hold)`);
      }
      if (c.times !== undefined && (c.for !== undefined || c.above === undefined)) {
        problems.push(`${where}: \`times\` counts rises past \`above\` only`);
      }
      checkHold(where, c.for, problems);
      return doc;
    case "muted":
      if (boxType(doc, c.box) === undefined) problems.push(`${where}: no box ${c.box}`);
      return doc;
    case "key":
      if (!doc.blocks.some((b) => b.type === "keyboard")) problems.push(`${where}: no Keyboard`);
      return doc;
    case "played":
      if (!(c.seconds > 0 && c.seconds <= LIMITS.maxPlayedSeconds)) {
        problems.push(`${where}: ${c.seconds} s of playing is too long`);
      }
      return doc;
    case "playing":
    case "restarted":
      return doc;
  }
}

/** A `for` (seconds a level must hold) is positive and not too long. */
function checkHold(where: string, seconds: number | undefined, problems: string[]): void {
  if (seconds === undefined) return;
  if (!(seconds > 0 && seconds <= LIMITS.maxPlayedSeconds)) {
    problems.push(`${where}: holding for ${seconds} s is not possible or too long`);
  }
}

/** A choice step: 2 to 4 short answers with replies, no condition beside it. */
function checkChoice(where: string, step: Step, problems: string[]): void {
  const options = step.choice;
  if (options === undefined) return;
  if (step.until !== undefined) problems.push(`${where}: a choice step has no condition`);
  if (options.length < LIMITS.minChoices || options.length > LIMITS.maxChoices) {
    problems.push(
      `${where}: ${options.length} answers (${LIMITS.minChoices}–${LIMITS.maxChoices})`,
    );
  }
  for (const o of options) {
    if (o.label.trim() === "" || o.label.length > LIMITS.buttonChars) {
      problems.push(`${where}: answer "${o.label}" must be short and not empty`);
    }
    checkText(`${where} reply`, o.reply, LIMITS.afterChars, problems);
  }
}

/** Every problem of a lesson file, as readable lines (empty: the lesson is fine). */
export function validateLesson(lesson: Lesson): string[] {
  const problems: string[] = [];
  const meta = lessonMeta(lesson.id);
  if (meta === undefined) problems.push(`${lesson.id}: not in catalog.ts`);
  if (lesson.next !== undefined && lessonMeta(lesson.next) === undefined) {
    problems.push(`${lesson.id}: next lesson ${lesson.next} does not exist`);
  }
  const n = lesson.steps.length;
  if (n < LIMITS.minSteps || n > LIMITS.maxSteps) {
    problems.push(`${lesson.id}: ${n} steps (${LIMITS.minSteps}–${LIMITS.maxSteps})`);
  }
  checkText(`${lesson.id} learned`, lesson.learned, LIMITS.textChars, problems);
  const ids = new Set<string>();
  let doc: PatchDocument;
  try {
    doc = validatePatch(structuredClone(lesson.patch));
  } catch (e) {
    return [...problems, `${lesson.id}: the patch is invalid: ${(e as Error).message}`];
  }
  if (lesson.exhibit !== undefined && boxType(doc, lesson.exhibit) === undefined) {
    problems.push(`${lesson.id}: no box ${lesson.exhibit} for the exhibit`);
  }
  let curtain = false; // is the curtain down at this step (teach/curtain.ts)?
  lesson.steps.forEach((step, i) => {
    const where = `${lesson.id} step ${i + 1} (${step.id})`;
    if (ids.has(step.id)) problems.push(`${where}: duplicate id`);
    ids.add(step.id);
    if (i === 0 && step.enter?.[0]?.do !== "load") problems.push(`${where}: must load the patch`);
    for (const a of step.enter ?? []) {
      const next = afterAction(lesson, doc, a);
      if (next === null) problems.push(`${where}: the action ${JSON.stringify(a)} fails`);
      else doc = next;
      if (a.do === "curtain") curtain = a.down;
    }
    for (const a of step.button?.actions ?? []) {
      if (a.do === "curtain") problems.push(`${where}: a button cannot move the curtain`);
    }
    // Under the curtain a box is a cover: there is no row or control inside it to point at.
    const t = step.target;
    if (curtain && t !== undefined && "box" in t && (t.row ?? t.css) !== undefined) {
      problems.push(`${where}: the curtain is down, so the target can only be a whole box`);
    }
    checkText(where, step.text, LIMITS.textChars, problems);
    if (step.after !== undefined)
      checkText(`${where} after`, step.after, LIMITS.afterChars, problems);
    if (step.target) checkTarget(where, step.target, doc, problems);
    checkChoice(where, step, problems);
    if (step.widget) checkWidget(where, step.widget, doc, problems);
    const before = doc;
    if (step.button) {
      if (step.button.label.length > LIMITS.buttonChars) problems.push(`${where}: long button`);
      let d: PatchDocument | null = doc;
      for (const a of step.button.actions) d = d === null ? null : afterAction(lesson, d, a);
      const u = step.until;
      if (d === null) problems.push(`${where}: the button's actions fail`);
      else if (u?.when === "param") {
        const start = paramValue(before, u.box, u.name);
        if (!paramMet(u, paramValue(d, u.box, u.name), start)) {
          problems.push(`${where}: the button does not meet the condition`);
        }
      }
    }
    if (step.until) doc = checkCondition(where, step.until, before, problems);
  });
  return problems;
}
