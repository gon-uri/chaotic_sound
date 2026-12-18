/**
 * Guided lessons (ADR 0027): the format's validator, every lesson file, the player's state
 * machine, each kind of condition, and the saved progress.
 */

import type { PatchDocument } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { LESSON_LIST } from "../src/lessons/catalog.ts";
import { paramValue, startWatch, tick, type World } from "../src/lessons/conditions.ts";
import { LESSONS } from "../src/lessons/content/index.ts";
import { type Condition, type Lesson, sentenceCount } from "../src/lessons/format.ts";
import {
  allDone,
  arriveActions,
  asks,
  back,
  curtainAt,
  goTo,
  isClosing,
  markDone,
  next,
  positions,
  setupActions,
  startPlace,
} from "../src/lessons/player.ts";
import { inProgress, parseProgress } from "../src/lessons/progress.ts";
import { rowsOf, validateLesson } from "../src/lessons/validate.ts";
import { validatePatch } from "../src/store/patchStore.ts";

describe("every lesson file", () => {
  test("the catalog and the lesson files match", () => {
    expect(Object.keys(LESSONS).sort()).toEqual(LESSON_LIST.map((l) => l.id).sort());
    for (const meta of LESSON_LIST) {
      expect(meta.promise.length, meta.id).toBeLessThanOrEqual(70);
      expect(meta.minutes).toBeGreaterThan(0);
    }
  });

  for (const lesson of Object.values(LESSONS)) {
    test(`${lesson.id} passes the validator`, () => {
      expect(validateLesson(lesson)).toEqual([]);
    });
    test(`${lesson.id}: its patch is accepted by the engine`, () => {
      expect(() => validatePatch(structuredClone(lesson.patch))).not.toThrow();
    });
  }

  test("the lessons chain: each offers the next", () => {
    const order = LESSON_LIST.map((l) => l.id);
    for (let i = 0; i + 1 < order.length; i++) expect(LESSONS[order[i]!]!.next).toBe(order[i + 1]);
  });
});

/** A small lesson to break on purpose. */
function sample(): Lesson {
  return structuredClone(LESSONS["in-tune"]!);
}

describe("the validator catches broken lessons", () => {
  test("a target that does not exist", () => {
    const l = sample();
    l.steps[1]!.target = { box: "nope" };
    expect(validateLesson(l).join()).toMatch(/no box nope/);
    l.steps[1]!.target = { box: "voice", row: "wobble" };
    expect(validateLesson(l).join()).toMatch(/no row wobble/);
  });

  test("a condition that is already met, or cannot be met", () => {
    const l = sample();
    l.steps[5]!.until = { when: "param", box: "voice", name: "tonality", above: 0.2 };
    expect(validateLesson(l).join()).toMatch(/already met/);
    l.steps[5]!.until = { when: "param", box: "voice", name: "tonality", above: 1.5 };
    expect(validateLesson(l).join()).toMatch(/rejects tonality/);
    l.steps[5]!.until = { when: "cable", from: "voice.out", to: "out.in" };
    expect(validateLesson(l).join()).toMatch(/already there/);
    l.steps[5]!.until = { when: "key" };
    expect(validateLesson(l).join()).toMatch(/no Keyboard/);
  });

  test("texts that are too long, and too many steps", () => {
    const l = sample();
    l.steps[0]!.text = "One. Two. Three.";
    l.steps[2]!.text = "x".repeat(300);
    l.steps.push(...l.steps.slice(0, 3).map((s) => ({ ...s, id: `${s.id}-copy` })));
    const problems = validateLesson(l).join("\n");
    expect(problems).toMatch(/more than 2 sentences/);
    expect(problems).toMatch(/300 characters/);
    expect(problems).toMatch(/10 steps/);
  });

  test("an invalid patch", () => {
    const l = sample();
    (l.patch as PatchDocument).cables.push({ from: "voice.out", to: "nowhere.in" });
    expect(validateLesson(l).join()).toMatch(/patch is invalid/);
  });

  test("sentences are counted, numbers are not ends", () => {
    expect(sentenceCount("One loop takes 0.55 units. Then c ≈ 5.5.")).toBe(2);
    expect(sentenceCount("Press Play")).toBe(1);
    expect(sentenceCount("Still one note! Yes? No.")).toBe(3);
  });

  test("rows are the input ports", () => {
    expect(rowsOf("dynamical")).toEqual(expect.arrayContaining(["pitch", "param", "tonality"]));
    expect(rowsOf("sample_hold")).toEqual(["in", "gate"]);
  });
});

describe("the player", () => {
  const lesson = LESSONS["in-tune"]!;

  test("Next and Back walk the steps and the closing card", () => {
    expect(positions(lesson)).toBe(lesson.steps.length + 1);
    let p = startPlace();
    p = next(lesson, p);
    expect(p.index).toBe(1);
    expect(p.done).toEqual([]); // step 1 waits for Play: skipping it does not count
    p = next(lesson, p); // step 2 waits for a note: skipped
    p = next(lesson, p); // step 3 has no condition: read
    expect(p.done).toEqual([2]);
    p = back(lesson, p);
    expect(p.index).toBe(2);
    expect(p.reached).toBe(3);
    p = goTo(lesson, p, 99);
    expect(isClosing(lesson, p.index)).toBe(true);
    expect(next(lesson, p).index).toBe(p.index); // nothing after the closing card
    expect(back(lesson, goTo(lesson, p, 0)).index).toBe(0);
  });

  test("a lesson is finished when every step that asks for something is done", () => {
    let p = startPlace();
    lesson.steps.forEach((s, i) => {
      if (s.until) p = markDone(p, i);
    });
    expect(allDone(lesson, p)).toBe(true);
    expect(allDone(lesson, startPlace())).toBe(false);
    expect(markDone(markDone(p, 1), 1).done.filter((i) => i === 1)).toHaveLength(1);
  });

  test("resuming rebuilds the patch: load, then every earlier change", () => {
    const section = LESSONS.section!;
    const yStep = section.steps.findIndex((s) => s.id === "y");
    expect(setupActions(section, 0)).toEqual([{ do: "load" }]);
    expect(setupActions(section, yStep)).toEqual([
      { do: "load" },
      { do: "set", box: "composer", name: "threshold", value: 0.5 },
    ]);
  });
});

/** A world to test conditions in: the in-tune patch, stopped, at time 0. */
function world(over: Partial<World> = {}): World {
  return {
    doc: structuredClone(LESSONS["in-tune"]!.patch),
    playing: false,
    probe: () => undefined,
    keys: 0,
    starts: 0,
    now: 0,
    ...over,
  };
}

/** Run a condition through a list of worlds; return whether it was met after each. */
function run(cond: Condition, worlds: World[]): boolean[] {
  let watch = startWatch(cond, worlds[0]!);
  return worlds.map((w) => {
    const r = tick(cond, watch, w);
    watch = r.watch;
    return r.met;
  });
}

function withParam(name: string, value: unknown): PatchDocument {
  const doc = structuredClone(LESSONS["in-tune"]!.patch);
  doc.blocks[0]!.params = { ...doc.blocks[0]!.params, [name]: value as never };
  return doc;
}

describe("conditions", () => {
  test("playing", () => {
    expect(run({ when: "playing" }, [world(), world({ playing: true })])).toEqual([false, true]);
  });

  test("restarted: a start since the step began, even between two checks", () => {
    const c: Condition = { when: "restarted" };
    const on = (starts: number): World => world({ playing: true, starts });
    const off = (starts: number): World => world({ playing: false, starts });
    expect(run(c, [on(1), on(1), off(1), on(2)])).toEqual([false, false, false, true]);
    // A Stop and a Play faster than the checks: the count still moved.
    expect(run(c, [on(1), on(2)])).toEqual([false, true]);
    // Arriving while stopped, a start counts.
    expect(run(c, [off(3), on(4)])).toEqual([false, true]);
  });

  test("played: seconds of sound, not of waiting", () => {
    const c: Condition = { when: "played", seconds: 2 };
    const at = (now: number, playing: boolean): World => world({ now, playing });
    expect(
      run(c, [at(0, true), at(1000, true), at(5000, false), at(5100, true), at(6200, true)]),
    ).toEqual([false, false, false, false, true]);
  });

  test("param: above, below, between, is, changed", () => {
    const tone = (v: number): World => world({ doc: withParam("tonality", v) });
    expect(
      run({ when: "param", box: "voice", name: "tonality", above: 0.9 }, [tone(0.5), tone(0.95)]),
    ).toEqual([false, true]);
    expect(
      run({ when: "param", box: "voice", name: "tonality", below: 0.05 }, [tone(0.5), tone(0)]),
    ).toEqual([false, true]);
    const between: Condition = {
      when: "param",
      box: "voice",
      name: "tonality",
      above: 0.2,
      below: 0.3,
    };
    expect(run(between, [tone(0.1), tone(0.25), tone(0.4)])).toEqual([false, true, false]);
    const note = (n: string): World => world({ doc: withParam("note", n) });
    expect(
      run({ when: "param", box: "voice", name: "note", changed: true }, [
        note("A3"),
        note("A3"),
        note("C4"),
      ]),
    ).toEqual([false, false, true]);
    expect(
      run({ when: "param", box: "voice", name: "note", is: "C4" }, [note("A3"), note("C4")]),
    ).toEqual([false, true]);
    const by: Condition = { when: "param", box: "voice", name: "tonality", changed: true, by: 0.1 };
    expect(run(by, [tone(0.5), tone(0.55), tone(0.38)])).toEqual([false, false, true]);
  });

  test("param defaults: Param is the catalog's default, settings their spec default", () => {
    const doc = structuredClone(LESSONS["in-tune"]!.patch);
    doc.blocks[0]!.params = { system: "lorenz" };
    expect(paramValue(doc, "voice", "param")).toBeCloseTo(0.5203, 3);
    expect(paramValue(doc, "voice", "note")).toBe("A3");
    expect(paramValue(doc, "nobody", "note")).toBeUndefined();
  });

  test("cable", () => {
    const c: Condition = { when: "cable", from: "voice.out", to: "out.in" };
    const none = structuredClone(LESSONS["in-tune"]!.patch);
    none.cables = [];
    expect(run(c, [world({ doc: none }), world()])).toEqual([false, true]);
  });

  test("key: notes played since the step began", () => {
    const c: Condition = { when: "key", count: 2 };
    expect(run(c, [world({ keys: 5 }), world({ keys: 6 }), world({ keys: 7 })])).toEqual([
      false,
      false,
      true,
    ]);
  });

  test("probe: a value rising past a level, counted", () => {
    const c: Condition = { when: "probe", box: "voice", name: "gate", above: 0.5, times: 2 };
    const g = (v: number | undefined): World => world({ probe: () => v });
    // Already high when the step begins: that is not a rise.
    expect(run(c, [g(1), g(1), g(0), g(1), g(0), g(undefined), g(1)])).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
      true,
    ]);
  });

  test("distance: two boxes' probe values apart (or together)", () => {
    const at = (a: number, b: number | undefined): World =>
      world({ probe: (box, name) => (box === "a" ? a : name === "x" ? b : a) });
    const apart: Condition = { when: "distance", a: "a", b: "b", above: 0.1 };
    expect(run(apart, [at(0.5, undefined), at(0.5, 0.55), at(0.5, 0.7)])).toEqual([
      false,
      false,
      true,
    ]);
    const together: Condition = { when: "distance", a: "a", b: "b", names: ["x"], below: 0.01 };
    expect(run(together, [at(0.5, 0.7), at(0.5, 0.505)])).toEqual([false, true]);
  });

  test("muted", () => {
    const doc = structuredClone(LESSONS["in-tune"]!.patch);
    doc.blocks[0]!.ui = { ...(doc.blocks[0]!.ui as object), muted: true };
    expect(run({ when: "muted", box: "voice" }, [world(), world({ doc })])).toEqual([false, true]);
  });

  test("no condition is never met (the step has a Next button)", () => {
    expect(tick(undefined, startWatch(undefined, world()), world()).met).toBe(false);
  });
});

describe("saved progress", () => {
  test("anything odd in storage is ignored", () => {
    expect(parseProgress(null)).toEqual({});
    expect(parseProgress("not json")).toEqual({});
    expect(parseProgress("[1,2]")).toEqual({});
    expect(
      parseProgress('{"a": {"index": -3, "done": [1, "x", 2.5, 4], "finished": "yes"}}'),
    ).toEqual({
      a: { index: 0, done: [1, 4], reached: 0, finished: false },
    });
  });

  test("in progress: started and not finished", () => {
    expect(inProgress(undefined)).toBe(false);
    expect(inProgress({ index: 2, done: [], reached: 2, finished: false })).toBe(true);
    expect(inProgress({ index: 2, done: [], reached: 2, finished: true })).toBe(false);
    expect(inProgress({ index: 0, done: [], reached: 0, finished: false })).toBe(false);
  });
});

// ---------------------------------------------------------------------------------------
// Format extensions of lessons 5 and 6 (ADR 0031).

describe("levels that must hold, and choices", () => {
  const probeAt = (v: number | undefined, now: number, playing = true) =>
    world({ playing, now, probe: (_b, n) => (n === "sync_error" ? v : undefined) });

  test("probe below, at once", () => {
    const c: Condition = { when: "probe", box: "voice", name: "sync_error", below: 0.03 };
    expect(run(c, [probeAt(0.4, 0), probeAt(0.02, 100), probeAt(undefined, 200)])).toEqual([
      false,
      true,
      false,
    ]);
  });

  test("probe below for a second: counts only while playing and in range", () => {
    const c: Condition = { when: "probe", box: "voice", name: "sync_error", below: 0.03, for: 1 };
    const ws = [0, 300, 600, 900, 1200].map((t) => probeAt(0.01, t));
    expect(run(c, ws)).toEqual([false, false, false, false, true]);
    // A burst out of range starts the count again.
    const burst = [
      probeAt(0.01, 0),
      probeAt(0.01, 600),
      probeAt(0.2, 700),
      probeAt(0.01, 800),
      probeAt(0.01, 1500),
      probeAt(0.01, 1900),
    ];
    expect(run(c, burst)).toEqual([false, false, false, false, false, true]);
    // Stopped: the time does not count.
    expect(
      run(
        c,
        [0, 600, 1200].map((t) => probeAt(0.01, t, false)),
      ),
    ).toEqual([false, false, false]);
  });

  test("probe above for a second (letting go)", () => {
    const c: Condition = { when: "probe", box: "voice", name: "sync_error", above: 0.1, for: 1 };
    expect(
      run(
        c,
        [0, 500, 1000].map((t) => probeAt(0.3, t)),
      ),
    ).toEqual([false, false, true]);
  });

  test("distance for a time", () => {
    const at = (d: number, now: number) =>
      world({ playing: true, now, probe: (b, n) => (b === "a" && n === "x" ? d : 0) });
    const c: Condition = { when: "distance", a: "a", b: "b", names: ["x"], above: 0.5, for: 0.5 };
    expect(run(c, [at(1, 0), at(1, 300), at(1, 600)])).toEqual([false, false, true]);
  });

  test("the validator: a range needs `for`, and `for` must be sensible", () => {
    const l = structuredClone(LESSONS["two-become-one"]!);
    const lock = l.steps.find((s) => s.id === "lock")!;
    lock.until = { when: "probe", box: "follower", name: "sync_error", above: 0.01, below: 0.03 };
    expect(validateLesson(l).join()).toMatch(/needs `for`/);
    lock.until = { when: "probe", box: "follower", name: "sync_error", below: 0.03, for: -1 };
    expect(validateLesson(l).join()).toMatch(/not possible/);
    lock.until = { when: "probe", box: "ghost", name: "sync_error", below: 0.03 };
    expect(validateLesson(l).join()).toMatch(/no box ghost/);
  });

  test("the validator: choices", () => {
    const l = structuredClone(LESSONS["chaos-or-noise"]!);
    const guess = l.steps.find((s) => s.id === "guess")!;
    guess.choice = [guess.choice![0]!];
    expect(validateLesson(l).join()).toMatch(/1 answers/);
    guess.choice = [
      { label: "", reply: "No." },
      { label: "B", reply: "Yes.", correct: true },
    ];
    expect(validateLesson(l).join()).toMatch(/must be short and not empty/);
    guess.choice = [
      { label: "A", reply: "No." },
      { label: "B", reply: "Yes.", correct: true },
    ];
    guess.until = { when: "playing" };
    expect(validateLesson(l).join()).toMatch(/a choice step has no condition/);
  });

  test("the validator: the new pictures need the right boxes", () => {
    const l = structuredClone(LESSONS["chaos-or-noise"]!);
    l.steps[3]!.widget = { kind: "returnMaps", maps: [{ hold: "notes_a", title: "A" }] };
    const problems = validateLesson(l).join();
    expect(problems).toMatch(/two maps or more/);
    expect(problems).toMatch(/notes_a/);
    l.steps[3]!.widget = { kind: "syncError", box: "clock" };
    expect(validateLesson(l).join()).toMatch(/clock/);
  });

  test("a choice step asks: skipping it leaves it undone, answering marks it", () => {
    const l = LESSONS["chaos-or-noise"]!;
    const i = l.steps.findIndex((s) => s.choice !== undefined);
    expect(asks(l.steps[i]!)).toBe(true);
    const skipped = next(l, goTo(l, startPlace(), i));
    expect(skipped.done).not.toContain(i);
    expect(l.steps[i]!.choice!.filter((o) => o.correct)).toHaveLength(1);
  });
});

describe("the curtain in a lesson (ADR 0035)", () => {
  const l = LESSONS["chaos-or-noise"]!;
  const at = (id: string): number => l.steps.findIndex((s) => s.id === id);

  test("lesson 6 hides the wiring until the maps, with the voices lettered A and B", () => {
    expect(curtainAt(l, at("a"))).toEqual({
      do: "curtain",
      down: true,
      labels: { voice_a: "A", voice_b: "B" },
    });
    expect(curtainAt(l, at("guess"))?.down).toBe(true);
    expect(curtainAt(l, at("maps"))?.down).toBe(false);
    expect(curtainAt(l, l.steps.length)?.down).toBe(false); // the closing card
    // A lesson without the curtain leaves it alone.
    expect(curtainAt(LESSONS["in-tune"]!, 3)).toBeNull();
  });

  test("going Back over the reveal drops the curtain again; a resume puts it as the step expects", () => {
    const back = arriveActions(l, at("guess"));
    expect(back.filter((a) => a.do === "curtain")).toEqual([curtainAt(l, at("guess"))]);
    expect(setupActions(l, at("b")).at(-1)).toMatchObject({ do: "curtain", down: true });
    expect(setupActions(l, at("shape")).at(-1)).toMatchObject({ do: "curtain", down: false });
    // Arriving on a step runs its own curtain action once, not twice.
    expect(arriveActions(l, at("maps")).filter((a) => a.do === "curtain")).toHaveLength(1);
  });

  test("the validator: pinned letters on real boxes, once each; no rows under the curtain", () => {
    const bad = structuredClone(l);
    bad.steps[0]!.enter = [
      { do: "load" },
      { do: "curtain", down: true, labels: { voice_a: "A", ghost: "B" } },
    ];
    expect(validateLesson(bad).join()).toMatch(/fails/);
    bad.steps[0]!.enter = [
      { do: "load" },
      { do: "curtain", down: true, labels: { voice_a: "A", voice_b: "A" } },
    ];
    expect(validateLesson(bad).join()).toMatch(/fails/);
    const rows = structuredClone(l);
    rows.steps[1]!.target = { box: "voice_b", row: "pitch" };
    expect(validateLesson(rows).join()).toMatch(/only be a whole box/);
  });
});
