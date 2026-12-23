/**
 * The listening booth's pure parts (ADR 0036): the key phrase, the Markdown export of the
 * owner's verdicts, "listen again" (fingerprints, relisten.ts) and the player's order
 * (sequence.ts: systems first, then load, then play; never the previous patch). (The page itself is checked by eye with ?booth&mute.)
 */

import type { PatchDocument } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { PHRASE_BAR_SECONDS, phraseEvents } from "../src/booth/phrase.ts";
import { RELISTEN, RELISTEN_SINCE } from "../src/booth/relisten.ts";
import { makeSequencer, type PlayDeps } from "../src/booth/sequence.ts";
import {
  CHANGED,
  chooseVerdict,
  exportMarkdown,
  fingerprint,
  hearing,
  loadReviews,
  OLD_FINGERPRINTS,
  type Reviews,
  stampOldVerdicts,
} from "../src/booth/verdicts.ts";
import { OWN_PRESETS } from "../src/examples.ts";

describe("the key phrase", () => {
  test("bars repeat every 5 s, in time order, every key released", () => {
    const ev = phraseEvents(10);
    expect(ev.filter((e) => e.type === "noteOn")).toHaveLength(16);
    expect(ev.map((e) => e.at)).toEqual([...ev.map((e) => e.at)].sort((a, b) => a - b));
    const ons = ev.filter((e) => e.type === "noteOn").length;
    expect(ev.filter((e) => e.type === "noteOff")).toHaveLength(ons);
    expect(ev[0]!.at).toBeCloseTo(0.1);
    expect(ev.filter((e) => e.at >= PHRASE_BAR_SECONDS)[0]!.at).toBeCloseTo(5.1);
  });
});

describe("the export of the notes", () => {
  const items = [
    { key: "preset/a", title: "A", file: "a.json", flags: ["quiet"] },
    { key: "preset/b", title: "B", file: "b.json", flags: [] },
    { key: "demo/c", title: "C", file: "c.json", flags: ["clips"] },
  ];

  test("to fix first, then drop, fine and not heard; notes on one line", () => {
    const reviews: Reviews = {
      "preset/b": { verdict: "fine", note: "" },
      "demo/c": { verdict: "fix", note: "too loud\nat the end" },
    };
    const md = exportMarkdown(items, reviews);
    expect(md.indexOf("## To fix")).toBeLessThan(md.indexOf("## Fine"));
    expect(md.indexOf("## Fine")).toBeLessThan(md.indexOf("## Not heard yet"));
    expect(md).not.toContain("## To drop");
    expect(md).toContain("- **C** (`c.json`) [audit: clips]: too loud at the end");
    expect(md).toContain("2 of 3 patches heard");
  });

  test("unreadable storage starts empty", () => {
    expect(loadReviews({ getItem: () => "{not json" })).toEqual({});
    expect(loadReviews({ getItem: () => null })).toEqual({});
  });
});

describe("listen again: fingerprints and the relisten list", () => {
  const list = {
    since: "2026-12-18",
    reasons: { "preset/old": "the booth played the previous sound" },
  };
  const fp = fingerprint({ blocks: [{ id: "a" }] });

  test("the fingerprint is short, stable, and changes with the patch", () => {
    expect(fp).toMatch(/^[0-9a-f]{8}$/);
    expect(fingerprint({ blocks: [{ id: "a" }] })).toBe(fp);
    expect(fingerprint({ blocks: [{ id: "b" }] })).not.toBe(fp);
  });

  test("moving a box keeps the verdict; a knob or a mute does not", () => {
    const box = { id: "a", type: "sum", params: { gain: 0.5 } };
    const at = (ui: object, params: object = box.params) =>
      fingerprint({ version: 0, blocks: [{ ...box, params, ui }], cables: [] });
    const plain = fingerprint({ version: 0, blocks: [box], cables: [] });
    expect(at({ x: 1, y: 2 })).toBe(plain);
    expect(at({ x: 300, y: 4 })).toBe(plain);
    expect(at({ x: 1, y: 2, muted: true })).not.toBe(plain);
    expect(at({ x: 1, y: 2 }, { gain: 0.6 })).not.toBe(plain);
  });

  test("the verdicts stored before ADR 0050 still hold for every patch that had places", () => {
    // The fingerprint as it was: the hash of the whole JSON, places included. The lessons'
    // patches still have the places they had that day, so their old value can be computed.
    const before = (patch: unknown): string => {
      let h = 0x811c9dc5;
      for (const c of JSON.stringify(patch)) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
      return h.toString(16).padStart(8, "0");
    };
    const files = import.meta.glob<PatchDocument>("../src/lessons/patches/*.json", {
      eager: true,
      import: "default",
    });
    for (const [file, patch] of Object.entries(files)) {
      const review = { verdict: "fine" as const, note: "", fp: before(patch) };
      expect(hearing(file, review, fingerprint(patch), list), file).toEqual({ state: "heard" });
    }
    // Butterfly Sings has moved since: its old value, from the file of that day.
    const sings = OWN_PRESETS.find((p) => p.name === "butterfly_sings")!.patch;
    const old = { verdict: "fine" as const, note: "", fp: "78ec0766" };
    expect(OLD_FINGERPRINTS["78ec0766"]).toBe(fingerprint(sings));
    expect(hearing("preset/butterfly_sings", old, fingerprint(sings), list).state).toBe("heard");
  });

  test("a verdict with a fingerprint: heard while it matches, again when the patch changed", () => {
    const r = { verdict: "fine" as const, note: "", at: "2026-12-19T10:00:00Z", fp };
    expect(hearing("preset/x", r, fp, list)).toEqual({ state: "heard" });
    expect(hearing("preset/x", r, "deadbeef", list)).toEqual({ state: "again", reason: CHANGED });
    // A listed patch heard after the fix (with a fingerprint) is heard.
    expect(hearing("preset/old", r, fp, list).state).toBe("heard");
  });

  test("an old verdict (no fingerprint): again only if listed and older than the date", () => {
    const old = { verdict: "fix" as const, note: "wrong sound" };
    expect(hearing("preset/old", old, fp, list)).toEqual({
      state: "again",
      reason: "the booth played the previous sound",
    });
    expect(hearing("preset/other", old, fp, list).state).toBe("heard");
    expect(hearing("preset/old", { ...old, at: "2026-12-17T09:00:00Z" }, fp, list).state).toBe(
      "again",
    );
    expect(hearing("preset/old", { ...old, at: "2026-12-19T09:00:00Z" }, fp, list).state).toBe(
      "heard",
    );
    expect(hearing("preset/old", undefined, fp, list).state).toBe("unheard");
    expect(hearing("preset/old", { verdict: null, note: "x" }, fp, list).state).toBe("unheard");
  });

  test("on opening, old verdicts not on the list get today's fingerprint; listed ones wait", () => {
    const reviews: Reviews = {
      "preset/x": { verdict: "fine", note: "" }, // old, not listed: stamped
      "preset/old": { verdict: "fix", note: "wrong sound" }, // old, listed: left alone
      "preset/y": { verdict: null, note: "draft" }, // no verdict: left alone
      "preset/z": { verdict: "fine", note: "", fp: "11111111" }, // already has one
    };
    const fps = { "preset/x": fp, "preset/old": fp, "preset/y": fp, "preset/z": fp };
    const next = stampOldVerdicts(reviews, fps, list)!;
    expect(next["preset/x"]).toEqual({ verdict: "fine", note: "", fp });
    expect(next["preset/old"]).toEqual(reviews["preset/old"]);
    expect(next["preset/y"]).toEqual(reviews["preset/y"]);
    expect(next["preset/z"]!.fp).toBe("11111111");
    // From then on, a change to preset/x is caught; preset/old still asks to be heard again.
    expect(hearing("preset/x", next["preset/x"], "deadbeef", list)).toEqual({
      state: "again",
      reason: CHANGED,
    });
    expect(hearing("preset/old", next["preset/old"], fp, list).state).toBe("again");
    // A second opening changes nothing (nothing to save).
    expect(stampOldVerdicts(next, fps, list)).toBeNull();
  });

  test("choosing a verdict stamps time and fingerprint; the same one clears it, unless to hear again", () => {
    const now = new Date("2026-12-20T12:00:00Z");
    const r = chooseVerdict({ verdict: null, note: "n" }, "fine", { state: "unheard" }, fp, now);
    expect(r).toEqual({ verdict: "fine", note: "n", at: now.toISOString(), fp });
    expect(chooseVerdict(r, "fine", { state: "heard" }, fp, now)).toEqual({
      verdict: null,
      note: "n",
    });
    const again = chooseVerdict(r, "fine", { state: "again", reason: CHANGED }, "00000000", now);
    expect(again).toMatchObject({ verdict: "fine", fp: "00000000", note: "n" });
  });

  test("the export lists the patches to hear again first, with the old verdict and note", () => {
    const items = [
      {
        key: "preset/old",
        title: "Old",
        file: "old.json",
        flags: [],
        hearing: { state: "again" as const, reason: "fixed" },
      },
      {
        key: "preset/b",
        title: "B",
        file: "b.json",
        flags: [],
        hearing: { state: "heard" as const },
      },
    ];
    const reviews: Reviews = {
      "preset/old": { verdict: "fix", note: "wrong sound" },
      "preset/b": { verdict: "fine", note: "" },
    };
    const md = exportMarkdown(items, reviews);
    expect(md.indexOf("## To listen again (1)")).toBeLessThan(md.indexOf("## Fine"));
    expect(md).toContain("- **Old** (`old.json`) (fixed; old verdict: fix): wrong sound");
    expect(md).not.toContain("## To fix");
    expect(md).toContain("1 of 2 patches heard");
  });

  test("the hand-written list names the two patches the owner chose a variant of", () => {
    // After the second pass (ADR 0044): every other old verdict was given again or stamped.
    expect(Object.keys(RELISTEN).sort()).toEqual([
      "demo/15_lorenz_drummer",
      "preset/butterfly_sings",
    ]);
    expect(Number.isNaN(Date.parse(RELISTEN_SINCE))).toBe(false);
  });
});

describe("the player's order", () => {
  const patch = {
    format: "chaotic-sound/patch",
    version: 1,
    blocks: [],
  } as unknown as PatchDocument;

  /** A fake store and audio that write down what happened, in order. */
  function fakes(opts: { failDownload?: boolean; refuse?: boolean; slow?: Promise<void> } = {}) {
    const log: string[] = [];
    let loads = 0;
    let playing = false;
    const deps: PlayDeps = {
      systemsOf: () => ["aizawa"],
      loadSystems: async () => {
        log.push("download");
        if (opts.slow) await opts.slow;
        if (opts.failDownload) throw new Error("offline");
        log.push("downloaded");
      },
      isLoaded: () => !opts.failDownload,
      label: (n) => (n === "aizawa" ? "Aizawa" : n),
      load: () => {
        log.push("load");
        if (!opts.refuse) loads++;
      },
      loads: () => loads,
      storeError: () => (opts.refuse ? "bad patch" : null),
      play: async () => {
        log.push("play");
        playing = true;
      },
      stop: () => {
        log.push("stop");
        playing = false;
      },
      playing: () => playing,
      audioError: () => null,
    };
    return { deps, log, isPlaying: () => playing };
  }

  test("stop, download the systems, then load, then play", async () => {
    const f = fakes();
    expect(await makeSequencer(f.deps).play(patch)).toEqual({ kind: "playing" });
    expect(f.log).toEqual(["stop", "stop", "download", "downloaded", "load", "play"]);
  });

  test("a failed download: nothing loads, nothing plays, the message names the system", async () => {
    const f = fakes({ failDownload: true });
    const out = await makeSequencer(f.deps).play(patch);
    expect(out.kind).toBe("failed");
    expect(out.kind === "failed" && out.message).toContain("Could not download Aizawa");
    expect(f.log).not.toContain("load");
    expect(f.log).not.toContain("play");
    expect(f.isPlaying()).toBe(false);
  });

  test("a patch the store refuses never plays (the store would keep the old one)", async () => {
    const f = fakes({ refuse: true });
    const out = await makeSequencer(f.deps).play(patch);
    expect(out.kind === "failed" && out.message).toContain("bad patch");
    expect(f.log).not.toContain("play");
  });

  test("Stop while one downloads: it gives way and never loads", async () => {
    let release!: () => void;
    const slow = new Promise<void>((r) => {
      release = r;
    });
    const f = fakes({ slow });
    const seq = makeSequencer(f.deps);
    const first = seq.play(patch);
    await Promise.resolve();
    seq.cancel(); // Stop pressed while it downloads
    release();
    expect(await first).toEqual({ kind: "superseded" });
    expect(f.log).not.toContain("load");
    expect(f.isPlaying()).toBe(false);
  });

  /**
   * Two patches, A and B, each with its own system and its own gates: a test opens a gate
   * (`open.download.a()`) when it wants that step to finish. The log names the patch.
   */
  function twoPatches() {
    const log: string[] = [];
    let loads = 0;
    let playing = false;
    const gate = () => {
      let open!: () => void;
      const p = new Promise<void>((r) => {
        open = r;
      });
      return { p, open };
    };
    const download = { a: gate(), b: gate() };
    const start = { a: gate(), b: gate() };
    let current = "";
    const name = (doc: PatchDocument) => (doc as unknown as { name: string }).name;
    const deps: PlayDeps = {
      systemsOf: (doc) => [name(doc)],
      loadSystems: async ([n]) => {
        await download[n as "a" | "b"].p;
      },
      isLoaded: () => true,
      label: (n) => n,
      load: (doc) => {
        current = name(doc);
        log.push(`load ${current}`);
        loads++;
      },
      loads: () => loads,
      storeError: () => null,
      play: async () => {
        const n = current;
        await start[n as "a" | "b"].p;
        log.push(`sound ${n}`);
        playing = true;
      },
      stop: () => {
        if (playing) log.push(`silence ${current}`);
        playing = false;
      },
      playing: () => playing,
      audioError: () => null,
    };
    const doc = (n: string) => ({ ...patch, name: n }) as unknown as PatchDocument;
    return { deps, log, download, start, doc, isPlaying: () => playing };
  }

  test("two quick presses (N twice): A, still downloading, gives way; B loads and plays", async () => {
    const f = twoPatches();
    const seq = makeSequencer(f.deps);
    const a = seq.play(f.doc("a"));
    const b = seq.play(f.doc("b"));
    f.download.b.open();
    f.start.b.open();
    expect(await b).toEqual({ kind: "playing" });
    f.download.a.open(); // A's download arrives late: it must not load
    expect(await a).toEqual({ kind: "superseded" });
    expect(f.log).toEqual(["load b", "sound b"]);
    expect(f.isPlaying()).toBe(true);
  });

  test("a new press while the audio of A is starting: A is silenced, then B plays", async () => {
    const f = twoPatches();
    const seq = makeSequencer(f.deps);
    f.download.a.open();
    f.download.b.open();
    const a = seq.play(f.doc("a"));
    // Let A reach deps.play() (its audio is starting, and waits on start.a).
    await new Promise((r) => setTimeout(r, 0));
    expect(f.log).toEqual(["load a"]);
    const b = seq.play(f.doc("b")); // B waits until A's start has settled
    f.start.a.open();
    f.start.b.open();
    expect(await a).toEqual({ kind: "superseded" });
    expect(await b).toEqual({ kind: "playing" });
    expect(f.log).toEqual(["load a", "sound a", "silence a", "load b", "sound b"]);
    expect(f.isPlaying()).toBe(true);
  });

  test("Stop while the audio is starting: it ends silent", async () => {
    const f = twoPatches();
    const seq = makeSequencer(f.deps);
    f.download.a.open();
    const a = seq.play(f.doc("a"));
    await new Promise((r) => setTimeout(r, 0));
    seq.cancel(); // Stop pressed while deps.play() runs
    f.start.a.open();
    expect(await a).toEqual({ kind: "superseded" });
    expect(f.log).toEqual(["load a", "sound a", "silence a"]);
    expect(f.isPlaying()).toBe(false);
  });
});
