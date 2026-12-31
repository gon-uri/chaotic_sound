/** Work is never lost (ADR 0049): loads as undo steps, one step per gesture, refused patches. */

import type { PatchDocument } from "@chaotic-sound/engine";
import type { ToWorklet } from "@chaotic-sound/engine/worklet/protocol";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { startWorkNotices } from "../src/editor/workNotices.ts";
import { useLessonStore } from "../src/lessons/lessonStore.ts";
import { endGesture, Gesture } from "../src/store/gesture.ts";
import { defaultPatch, onEngineMessage, usePatchStore } from "../src/store/patchStore.ts";
import { onWorkNews, type WorkNews } from "../src/store/savedPatch.ts";
import { useUiStore } from "../src/store/uiStore.ts";
import { useWelcomeStore } from "../src/welcome/welcomeStore.ts";

const store = usePatchStore.getState;
const system = (): unknown => store().doc.blocks[0]?.params?.system;
const param = (): unknown => store().doc.blocks[0]?.params?.param;

function voice(name: string): PatchDocument {
  const doc = defaultPatch();
  doc.blocks[0] = { ...doc.blocks[0]!, params: { system: name } };
  return doc;
}

const news: WorkNews[] = [];
const sent: ToWorklet[] = [];
const listen = () => onWorkNews((n) => news.push(n));
listen();
onEngineMessage((m) => sent.push(m));

beforeEach(() => {
  useWelcomeStore.setState({ open: false }); // the notices wait for its end
  store().load(defaultPatch());
  usePatchStore.setState({ past: [], future: [], aside: null, source: null, edited: false });
  endGesture();
  news.length = 0;
  sent.length = 0;
});

describe("a load is an undo step", () => {
  const preset = { kind: "preset", id: "p" } as const;

  test("undo and redo restore the patch and its source, with a full engine load", () => {
    store().load(voice("lorenz"), preset);
    store().setParam("osc1", "param", 0.7);
    store().moveBlock("osc1", { x: 999, y: 5 });
    store().load(voice("chua"), { kind: "file", id: "f" });
    const { loads } = store();
    sent.length = 0;
    store().undo();
    expect([system(), param()]).toEqual(["lorenz", 0.7]);
    expect(store().source).toEqual(preset);
    expect(store().doc.blocks[0]!.ui).toEqual({ x: 999, y: 5 }); // as it was left
    expect(store().loads).toBe(loads + 1); // the canvas fits the view
    expect(sent.map((m) => m.type)).toEqual(["load"]);
    store().redo();
    expect(system()).toBe("chua");
    expect(store().source).toEqual({ kind: "file", id: "f" });
    expect(sent.map((m) => m.type)).toEqual(["load", "load"]);
    store().undo();
    store().undo(); // the knob
    expect(param()).toBeUndefined();
    store().undo(); // the first load
    expect(system()).toBe("rossler");
    expect(store().past).toHaveLength(0);
  });

  test("the visitor hears about it only when it replaced their own changes", () => {
    store().load(voice("lorenz"), preset);
    store().load(voice("chua"), preset);
    expect(news).toEqual([]);
    store().setParam("osc1", "param", 0.7);
    store().load(defaultPatch(), { kind: "new" });
    expect(news).toMatchObject([{ kind: "replaced", entry: { source: preset, edited: true } }]);
    store().undo();
    store().redo(); // no new notice
    expect(news).toHaveLength(1);
  });

  test("the notice's Undo goes back to that patch, even after more changes", () => {
    store().setParam("osc1", "param", 0.7);
    store().load(voice("chua"), preset);
    store().setParam("osc1", "param", 0.1);
    store().setParam("osc1", "amp", 0.1);
    store().undoTo(replaced());
    expect([system(), param()]).toEqual(["rossler", 0.7]);
  });

  /** The undo step that the last "replaced" news speaks of. */
  function replaced() {
    const last = news.at(-1);
    if (last?.kind !== "replaced") throw new Error("no such news");
    return last.entry;
  }

  test("the notice's Undo finds the changed patch behind a second preset", () => {
    store().setParam("osc1", "param", 0.7);
    store().load(voice("chua"), preset);
    store().load(voice("lorenz"), preset);
    expect(news).toHaveLength(1);
    store().undoTo(replaced());
    expect([system(), param()]).toEqual(["rossler", 0.7]);
  });

  test("the notice's Undo does nothing once the patch is back", () => {
    store().load(voice("lorenz"), preset);
    store().setParam("osc1", "param", 0.7);
    store().load(voice("chua"), preset);
    const entry = replaced();
    store().undo();
    store().undoTo(entry);
    expect([system(), param()]).toEqual(["lorenz", 0.7]);
  });

  test("the notice leaves with its undo step, and stays while the step is there", () => {
    vi.useFakeTimers();
    const stop = startWorkNotices();
    const toast = () => useUiStore.getState().toast;
    try {
      store().setParam("osc1", "param", 0.7);
      store().load(voice("chua"), preset);
      vi.runAllTimers();
      expect(toast()).not.toBeNull();
      store().load(voice("lorenz"), preset);
      expect(toast()).not.toBeNull();
      store().undo();
      expect(toast()).not.toBeNull();
      store().undo(); // the changed patch is back
      expect(param()).toBe(0.7);
      expect(toast()).toBeNull();
      // Another notice that took its place is not touched.
      store().load(voice("chua"), preset);
      vi.runAllTimers();
      useUiStore.getState().notify("something else");
      store().undo();
      expect(toast()).toBe("something else");
    } finally {
      stop();
      listen();
      useUiStore.getState().notify(null);
      vi.useRealTimers();
    }
  });

  test("the same patch loaded without a source is still the changed preset", () => {
    store().load(voice("lorenz"), preset);
    store().setParam("osc1", "param", 0.7);
    store().load(structuredClone(store().doc)); // "bring back" before the lesson's patch came
    expect(store().source).toEqual(preset);
    expect(store().edited).toBe(true);
    expect(store().past).toHaveLength(2);
  });

  test("the same patch again, and patches loaded by code, are not steps", () => {
    store().load(defaultPatch(), { kind: "new" });
    store().load(voice("lorenz"));
    store().load(voice("chua"));
    expect(store().past).toHaveLength(0);
  });

  test("code that replaces a changed patch without a source still keeps it", () => {
    store().setParam("osc1", "param", 0.7);
    store().load(voice("chua"));
    store().undo();
    expect(param()).toBe(0.7);
  });

  const lesson = { kind: "lesson", id: "x" } as const;
  test("a lesson keeps out of the history; the visitor's steps come back with the patch", () => {
    store().load(voice("lorenz"), preset);
    store().setParam("osc1", "param", 0.7);
    const mine = store().doc;
    store().load(voice("chua"), lesson);
    store().load(voice("aizawa"), lesson);
    store().setParam("osc1", "param", 0.2);
    expect(store().past).toHaveLength(1); // only the knob
    expect(news).toEqual([]);
    store().load(structuredClone(mine), null, true); // "bring back my patch"
    expect(store().source).toEqual(preset);
    expect(store().past).toHaveLength(2);
    store().undo();
    expect(param()).toBeUndefined();
  });

  test("a patch loaded by code from inside a lesson: the visitor's patch is in the history", () => {
    store().load(voice("rikitake"), preset);
    store().load(voice("chua"), lesson);
    store().load(voice("lorenz")); // nothing changed, no step yet: still the work is aside
    store().undo();
    store().undo();
    expect(system()).toBe("rikitake");
    expect(store().source).toEqual(preset);
  });

  test("a preset chosen from inside a lesson: the visitor's patch is still in the history", () => {
    store().setParam("osc1", "param", 0.7);
    store().load(voice("chua"), lesson);
    store().load(voice("lorenz"), preset);
    store().undo();
    expect(system()).toBe("chua");
    store().undo();
    expect([system(), param()]).toEqual(["rossler", 0.7]);
  });
});

describe("one undo step per gesture", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  test("two turns of a knob are two steps: a release, or a pause", () => {
    const turn = (...values: number[]): void => {
      for (const v of values) store().setParam("osc1", "param", v);
    };
    turn(0.1, 0.2);
    endGesture(); // the knob is let go
    turn(0.3, 0.4);
    expect(store().past).toHaveLength(2);
    vi.advanceTimersByTime(500);
    turn(0.5);
    expect(store().past).toHaveLength(2);
    vi.advanceTimersByTime(601);
    turn(0.6);
    expect(store().past).toHaveLength(3);
    store().undo();
    expect(param()).toBe(0.5);
  });

  test("while the pointer is down a pause does not cut the turn", () => {
    const g = new Gesture();
    g.press();
    expect(g.continues("k", 0)).toBe(false);
    expect(g.continues("k", 5000)).toBe(true);
    expect(g.continues("other", 5001)).toBe(false);
    g.release();
    expect(g.continues("other", 5100)).toBe(true);
    expect(g.continues("other", 9000)).toBe(false);
    g.press();
    expect(g.continues("other", 9001)).toBe(false);
  });

  test("setting the value it has is not a step", () => {
    store().setParam("osc1", "param", 0.4);
    endGesture();
    store().setParam("osc1", "param", 0.4);
    expect(store().past).toHaveLength(1);
  });

  test("resetting a parameter that was never set is not a step, and keeps Redo", () => {
    store().setParam("osc1", "param", 0.4);
    store().undo();
    store().setParam("osc1", "amp", null);
    expect([store().past.length, store().future.length, store().edited]).toEqual([0, 1, false]);
    store().redo();
    store().setParam("osc1", "param", null); // this one does change something
    expect(param()).toBeUndefined();
    expect(store().past).toHaveLength(2);
  });
});

describe("the saved patch", () => {
  /** A small stand-in for the browser's localStorage. */
  function fakeStorage(start: Record<string, string>) {
    const data = new Map(Object.entries(start));
    return {
      full: false,
      data,
      getItem: (k: string) => data.get(k) ?? null,
      setItem(k: string, v: string) {
        if (this.full) throw new Error("QuotaExceededError");
        data.set(k, v);
      },
      removeItem: (k: string) => void data.delete(k),
    };
  }
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });
  /** The store's modules as a page that opens now would have them. */
  async function visit(storage: ReturnType<typeof fakeStorage>) {
    vi.stubGlobal("localStorage", storage);
    vi.resetModules();
    const { loadAllSystems } = await import("../src/store/catalog.ts");
    await loadAllSystems();
    const saved = await import("../src/store/savedPatch.ts");
    const { usePatchStore: s } = await import("../src/store/patchStore.ts");
    const heard: WorkNews[] = [];
    saved.onWorkNews((n) => heard.push(n));
    return { saved, s: s.getState, heard };
  }
  const KEY = "chaotic-sound:patch";
  const newer = (id: string): string =>
    JSON.stringify({
      ...defaultPatch(),
      blocks: [...defaultPatch().blocks, { id, type: "markov", params: {} }],
    });

  test("a patch with an unknown box is kept as it was, through edits and a second one", async () => {
    const storage = fakeStorage({ [KEY]: newer("a") });
    const one = await visit(storage);
    expect(one.s().doc.blocks).toHaveLength(2); // the default
    expect(one.heard).toMatchObject([{ kind: "refused", copy: { text: newer("a") } }]);
    one.s().setParam("osc1", "param", 0.3);
    expect(storage.data.get(KEY)).not.toContain("markov");
    expect(one.saved.refusedCopies().map((c) => c.text)).toEqual([newer("a")]);

    storage.data.set(KEY, newer("b"));
    const two = await visit(storage);
    expect(two.saved.refusedCopies().map((c) => c.text)).toEqual([newer("a"), newer("b")]);
    const three = await visit(storage); // the default was saved: nothing more to say
    expect(three.heard).toEqual([]);
    expect(three.saved.refusedCopies()).toHaveLength(2);
  });

  test("a full storage is said once, and does not lose a refused patch", async () => {
    const storage = fakeStorage({ [KEY]: "{ damaged" });
    storage.full = true;
    const { s, heard, saved } = await visit(storage);
    expect(heard.map((n) => n.kind)).toEqual(["refused"]);
    expect(storage.data.get(KEY)).toBe("{ damaged"); // still there
    expect(saved.refusedCopies()).toHaveLength(1);
    s().setParam("osc1", "param", 0.3);
    s().setParam("osc1", "amp", 0.3);
    expect(heard.map((n) => n.kind)).toEqual(["refused", "saveFailed"]);
  });

  test("a restored patch counts as the visitor's own only if they changed it", async () => {
    const storage = fakeStorage({});
    const a = await visit(storage);
    expect(a.s().edited).toBe(false);
    a.s().load(voice("lorenz"), { kind: "preset" });
    expect((await visit(storage)).s().edited).toBe(false);
    a.s().setParam("osc1", "param", 0.3);
    expect((await visit(storage)).s().edited).toBe(true);
  });
});

test("the lesson menu still brings back the visitor's patch", () => {
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  });
  store().setParam("osc1", "param", 0.7);
  useLessonStore.getState().open("in-tune", "start");
  store().load(voice("chua"), { kind: "lesson", id: "in-tune" });
  useLessonStore.getState().leave();
  useLessonStore.getState().restoreStash();
  expect([system(), param()]).toEqual(["rossler", 0.7]);
  expect(store().past).toHaveLength(1); // the knob, as before the lesson
  vi.unstubAllGlobals();
});
