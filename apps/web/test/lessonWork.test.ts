/**
 * Lessons never lose the visitor's work (ADR 0027 point 7, ADR 0049): the cases that did,
 * then random walks through everything that replaces a patch.
 */

import type { PatchDocument } from "@chaotic-sound/engine";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

/** A small stand-in for the browser's localStorage. */
class FakeStorage {
  data = new Map<string, string>();
  full = false;
  getItem(k: string): string | null {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    if (this.full) throw new Error("QuotaExceededError");
    this.data.set(k, v);
  }
  removeItem(k: string): void {
    this.data.delete(k);
  }
}

let storage: FakeStorage;

/** The app's stores as a page that opens now has them (`vi.resetModules`: fresh modules). */
async function visit() {
  vi.stubGlobal("localStorage", storage);
  vi.resetModules();
  const { loadAllSystems } = await import("../src/store/catalog.ts");
  await loadAllSystems();
  const patch = await import("../src/store/patchStore.ts");
  const lesson = await import("../src/lessons/lessonStore.ts");
  return driver(patch, lesson);
}

function driver(
  patch: typeof import("../src/store/patchStore.ts"),
  lesson: typeof import("../src/lessons/lessonStore.ts"),
) {
  const s = patch.usePatchStore.getState;
  const l = lesson.useLessonStore.getState;
  const voice = (system: string, param?: number): PatchDocument => {
    const doc = patch.defaultPatch();
    doc.blocks[0] = {
      ...doc.blocks[0]!,
      params: { system, ...(param !== undefined && { param }) },
    };
    return doc;
  };
  return {
    s,
    l,
    turn: (v: number) => {
      s().setParam("osc1", "param", v);
      s().setParam("osc1", "amp", v); // another knob: the next turn is a new step
    },
    preset: (n: number) => s().load(voice("lorenz", n / 10), { kind: "preset", id: `p${n}` }),
    /** Open a lesson as the rail does: its patch, then a change that a step makes. */
    lesson: (id: "in-tune" | "section") => {
      l().open(id, "start");
      s().load(voice(id === "in-tune" ? "chua" : "aizawa"), { kind: "lesson", id });
      s().setParam("osc1", "tonality", 0.4);
    },
    text: () => JSON.stringify(s().doc),
    /** "Start" on the welcome: code that loads the default patch without a source. */
    start: () => s().load(patch.defaultPatch()),
    startAgain: () => {
      s().load(patch.defaultPatch(), { kind: "new" });
      patch.usePatchStore.setState({ past: [], future: [], aside: null, edited: false });
    },
  };
}
type App = Awaited<ReturnType<typeof visit>>;

/** Press Undo until nothing changes: every patch seen on the way. */
function undoAll(app: App): string[] {
  const seen = [app.text()];
  while (app.s().past.length > 0) {
    app.s().undo();
    seen.push(app.text());
  }
  return seen;
}

beforeEach(() => {
  storage = new FakeStorage();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("the patch from before the lesson", () => {
  test("comes back after two lessons with a small change in between", async () => {
    const app = await visit();
    app.turn(0.7);
    const mine = app.text();
    app.lesson("in-tune");
    app.l().leave();
    app.turn(0.2);
    const changed = app.text();
    app.lesson("section");
    app.l().leave();
    app.l().restoreStash();
    expect(app.text()).toBe(mine);
    expect(app.s().edited).toBe(true);
    expect(app.l().stashed).toBe(false);
    expect(undoAll(app)).toContain(changed); // and the changed lesson patch is there too
  });

  test("work on a lesson's patch after leaving it is one Undo away from 'bring back'", async () => {
    const app = await visit();
    app.turn(0.7);
    const mine = app.text();
    app.lesson("in-tune");
    app.l().leave();
    app.turn(0.2);
    const changed = app.text();
    app.l().restoreStash();
    expect(app.text()).toBe(mine);
    app.s().undo();
    expect(app.text()).toBe(changed);
  });

  test("survives a reload in the middle of a lesson, and after leaving one", async () => {
    for (const leave of [false, true]) {
      storage = new FakeStorage();
      const one = await visit();
      one.turn(0.7);
      const mine = one.text();
      one.lesson("in-tune");
      if (leave) one.l().leave();
      const two = await visit(); // the page again
      if (leave) two.turn(0.2);
      two.lesson("section");
      const three = await visit();
      three.lesson("in-tune");
      three.l().leave();
      three.l().restoreStash();
      expect(three.text()).toBe(mine);
    }
  });

  test("is replaced by a newer patch of the visitor's, not by a preset seen in a lesson", async () => {
    const app = await visit();
    app.turn(0.7);
    const mine = app.text();
    app.lesson("in-tune");
    app.preset(1); // looked at, from inside the lesson
    app.lesson("section");
    app.l().leave();
    app.l().restoreStash();
    expect(app.text()).toBe(mine);

    app.lesson("in-tune");
    app.preset(2);
    app.turn(0.3); // now it is work
    const newer = app.text();
    app.lesson("section");
    app.l().restoreStash();
    expect(app.text()).toBe(newer);
  });

  test("comes back when the storage is full", async () => {
    const app = await visit();
    storage.full = true;
    app.turn(0.7);
    const mine = app.text();
    app.lesson("in-tune");
    app.l().leave();
    app.l().restoreStash();
    expect(app.text()).toBe(mine);
  });

  test("the mark that the published version left counts only for the patch it was", async () => {
    const one = await visit();
    one.turn(0.7);
    const mine = one.text();
    one.lesson("in-tune");
    one.l().leave();
    storage.data.delete("chaotic-sound:lesson-patch");
    storage.data.set("chaotic-sound:lesson-left", one.text());
    const two = await visit();
    two.lesson("section"); // the lesson's patch, untouched: the stash stays
    two.l().restoreStash();
    expect(two.text()).toBe(mine);
  });
});

/** Seeded random numbers in [0, 1) (mulberry32): a walk that fails can be repeated. */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A patch as text, without box positions: an Undo leaves the boxes where they are now. */
const bare = (doc: PatchDocument): string =>
  JSON.stringify({ ...doc, blocks: doc.blocks.map(({ ui: _ui, ...rest }) => rest) });

/** Every patch the visitor can get back: all Undos, all Redos, then "bring back" and all Undos. */
function everythingReachable(app: App): Set<string> {
  const { s, l } = app;
  const seen = new Set([bare(s().doc)]);
  const press = (what: "undo" | "redo", list: "past" | "future"): void => {
    while (s()[list].length > 0) {
      s()[what]();
      seen.add(bare(s().doc));
    }
  };
  const steps = s().past.length;
  press("undo", "past");
  press("redo", "future");
  while (s().past.length > steps) s().undo(); // where we were
  l().restoreStash();
  seen.add(bare(s().doc));
  press("undo", "past");
  return seen;
}

const OPS = [
  ...["turn", "turn", "turn", "preset", "preset", "lesson", "lesson", "leave", "leave"],
  ...["bringBack", "undo", "undo", "redo", "move", "start"],
] as const;

/**
 * Walk at random and return what went wrong, or null. The visitor's work, by this test's own
 * account: `last`, the patch they changed last, and `own`, the last one that did not start
 * as a lesson's. What a lesson's patch goes through while the lesson runs is not theirs.
 */
async function walk(seed: number, start: App, reloads: boolean): Promise<string | null> {
  const next = random(seed);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)]!;
  let app = start;
  let last: string | null = null;
  let own: string | null = null;
  /** After a reload the store has no source: does the patch still come from a lesson? */
  let lessonBefore: number | null = null;
  const trace: string[] = [];
  const length = 2 + Math.floor(next() * 16);
  for (let i = 0; i < length; i++) {
    const { s, l } = app;
    const op = reloads && next() < 0.12 ? "reload" : pick(OPS);
    trace.push(op);
    if (["turn", "preset", "lesson", "bringBack", "start"].includes(op)) {
      // As in every editor, a new change ends what could be redone: work that the visitor
      // undid themselves is given up here.
      const kept = [s().doc, ...[...s().past, ...(s().aside ?? [])].map((e) => e.doc)].map(bare);
      const undone = s().future.map((e) => bare(e.doc));
      const givenUp = (t: string | null) => t !== null && undone.includes(t) && !kept.includes(t);
      if (givenUp(last)) last = null;
      if (givenUp(own)) own = null;
    }
    if (op === "turn") {
      app.turn((1 + i + Math.floor(next() * 40) * 20) / 1000);
      const fromLesson: boolean = s().source?.kind === "lesson" || lessonBefore === s().loads;
      if (!(fromLesson && l().active !== null)) {
        last = bare(s().doc);
        if (!fromLesson) own = last;
      }
    } else if (op === "preset") app.preset(1 + Math.floor(next() * 9));
    else if (op === "lesson") app.lesson(pick(["in-tune", "section"]));
    else if (op === "start") app.start();
    else if (op === "leave") l().leave();
    else if (op === "bringBack") l().restoreStash();
    else if (op === "undo") s().undo();
    else if (op === "redo") s().redo();
    else if (op === "move") s().moveBlock("osc1", { x: Math.round(next() * 900), y: 10 });
    else {
      // The history lives in memory (ADR 0049): the page keeps its patch and the stash.
      const fromLesson: boolean = s().source?.kind === "lesson" || lessonBefore === s().loads;
      const stash = storage.getItem("chaotic-sound:lesson-stash");
      const kept = [bare(s().doc), stash && bare(JSON.parse(stash) as PatchDocument)];
      if (!kept.includes(last)) last = null;
      if (!kept.includes(own)) own = null;
      app = await visit();
      lessonBefore = fromLesson ? app.s().loads : null;
    }
  }
  const seen = everythingReachable(app);
  const lost = [
    last !== null && !seen.has(last) && "last",
    own !== null && !seen.has(own) && "own",
  ];
  const names = lost.filter(Boolean).join(" and ");
  return names === "" ? null : `seed ${seed}: lost ${names} after ${trace.join(", ")}`;
}

describe("random walks: the visitor's work is always within reach", () => {
  test("presets, lessons, bring back, changes, undo and redo", async () => {
    const app = await visit();
    const lost: string[] = [];
    for (let seed = 1; seed <= 300; seed++) {
      // A clean start on the same page: no stash, no history, the default patch.
      app.l().restoreStash();
      app.startAgain();
      const why = await walk(seed, app, false);
      if (why !== null) lost.push(why);
    }
    expect(lost).toEqual([]);
  }, 60_000); // about a second; a busy computer needs more

  test("and with reloads of the page", async () => {
    const lost: string[] = [];
    for (let seed = 1; seed <= 25; seed++) {
      storage = new FakeStorage();
      const why = await walk(seed, await visit(), true);
      if (why !== null) lost.push(why);
    }
    expect(lost).toEqual([]);
  }, 60_000);
});
