/**
 * The coupling faces' rules (ADR 0031): the lock lamp and its hysteresis, the meter, the
 * variable hints pinned to docs/studies/coupling.md, who leads whom, the stage's pairs and
 * the words for refused coupling loops.
 */

import type { PatchDocument } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { couplingLoop, refusal } from "../src/editor/refusal.ts";
import { syncPairs } from "../src/stage/links.ts";
import { blockSize, boxSize, DRIVE_OPEN_HEIGHT, STEP_ROW_HEIGHT } from "../src/store/patchStore.ts";
import { t } from "../src/strings.ts";
import { driveSource, ghostLeader } from "../src/ui/coupling.ts";
import {
  COUPLE_TABLE,
  coupleHint,
  formatError,
  knobForPulls,
  LOCK_HOLD_MS,
  LOCK_OFF,
  LOCK_ON,
  type LockState,
  lockStep,
  meterPosition,
  pullsText,
  UNLOCKED,
} from "../src/ui/lock.ts";
import { cs } from "../src/ui/strings-coupling.ts";

/** Feed a run of errors, one every `dt` ms; returns the lamp after each. */
function run(
  errors: (number | undefined)[],
  dt = 1000 / 30,
  from: LockState = UNLOCKED,
): boolean[] {
  let s = from;
  return errors.map((e) => {
    s = lockStep(s, e, dt);
    return s.locked;
  });
}

describe("the lock lamp", () => {
  const frames = Math.ceil(LOCK_HOLD_MS / (1000 / 30));

  test("lights after the error stays under LOCK_ON for the hold, not before", () => {
    const lit = run(Array(frames + 1).fill(0.003));
    expect(lit.slice(0, frames - 1).some(Boolean)).toBe(false);
    expect(lit[lit.length - 1]).toBe(true);
  });

  test("a single low frame among free ones never lights it", () => {
    const errs = Array.from({ length: 200 }, (_, i) => (i % 5 === 0 ? 0.01 : 0.4));
    expect(run(errs).some(Boolean)).toBe(false);
  });

  test("hysteresis: once lit, errors between LOCK_ON and LOCK_OFF keep it lit", () => {
    const lit = run([
      ...Array(frames + 1).fill(0.003),
      ...Array(100).fill((LOCK_ON + LOCK_OFF) / 2),
    ]);
    expect(lit[lit.length - 1]).toBe(true);
  });

  test("goes out after the error stays above LOCK_OFF for the hold", () => {
    const lit = run([...Array(frames + 1).fill(0.003), ...Array(frames + 1).fill(0.4)]);
    expect(lit[lit.length - 1]).toBe(false);
    expect(lit[frames + 1]).toBe(true); // a burst shorter than the hold does not put it out
  });

  test("no drive cable (no probe) puts it out at once", () => {
    const lit = run([...Array(frames + 1).fill(0.003), undefined]);
    expect(lit[lit.length - 1]).toBe(false);
    expect(lockStep({ locked: true, heldMs: 0 }, Number.NaN, 33).locked).toBe(false);
  });

  test("the levels sit where the study's numbers put them", () => {
    // A copy at A3 reads 0.003–0.005 and at C7 0.024 (Q2); a phase lock 0.1–0.2 (Q4, Q5).
    expect(LOCK_ON).toBeGreaterThan(0.024);
    expect(LOCK_OFF).toBeLessThan(0.1);
    expect(LOCK_OFF).toBeGreaterThan(LOCK_ON);
  });
});

describe("the meter and the readouts", () => {
  test("a log scale from 0.1 % to 100 %", () => {
    expect(meterPosition(1e-3)).toBe(0);
    expect(meterPosition(1e-4)).toBe(0);
    expect(meterPosition(1)).toBe(1);
    expect(meterPosition(0.03)).toBeCloseTo(Math.log10(30) / 3, 10);
    expect(meterPosition(undefined)).toBe(1);
  });

  test("errors in percent, pulls per loop", () => {
    expect(formatError(0.003)).toBe("0.3 %");
    expect(formatError(0.4)).toBe("40 %");
    expect(formatError(undefined)).toBe("–");
    expect(pullsText(0.5)).toBe("5.0");
    expect(pullsText(1)).toBe("20");
    expect(knobForPulls(1.8)).toBeCloseTo(0.3, 2);
    expect(cs.pulls(pullsText(0.5))).toMatch(/5\.0/);
  });
});

describe("the variable hints", () => {
  test("the table is the study's first table (Q1, κ at the default knob)", () => {
    expect(COUPLE_TABLE).toEqual({
      lorenz: {
        x: { kind: "locks", from: 6.8 },
        y: { kind: "locks", from: 1.8 },
        z: { kind: "band", from: 1, to: 5, mirror: true },
      },
      rossler: {
        x: { kind: "locks", from: 1.0 },
        y: { kind: "locks", from: 1.0 },
        z: { kind: "never" },
      },
      chua: {
        x: { kind: "late", from: 20 },
        y: { kind: "locks", from: 2.1 },
        z: { kind: "band", from: 2, to: 7 },
      },
      rikitake: {
        x: { kind: "locks", from: 3.8 },
        y: { kind: "locks", from: 1.2 },
        z: { kind: "locks", from: 0.2, mirror: true },
      },
      duffing: {
        x: { kind: "locks", from: 1.8 },
        y: { kind: "locks", from: 1.9 },
      },
      // "Four more systems": where all 6 followers lock.
      moorespiegel: {
        x: { kind: "escapes" },
        y: { kind: "locks", from: 10 },
        z: { kind: "locks", from: 20 },
      },
      aizawa: {
        x: { kind: "fades", from: 3, to: 10, half: 15 },
        y: { kind: "fades", from: 3, to: 10, half: 15 },
        z: { kind: "locks", from: 1.5 },
      },
      rucklidge: {
        x: { kind: "locks", from: 5 },
        y: { kind: "locks", from: 3 },
        z: { kind: "never" },
      },
      sprottjerk: {
        x: { kind: "band", from: 1, to: 5 },
        y: { kind: "locks", from: 1 },
        z: { kind: "late", from: 7 },
      },
    });
  });

  test("one line per variable, suggesting y when a variable is poor", () => {
    const hint = (s: string, v: string) => coupleHint(s, s, v, "y", cs.hint);
    expect(hint("lorenz", "y")).toBe("lorenz · y: copies from about 30 %");
    expect(hint("lorenz", "x")).toBe(
      "lorenz · x: copies from about 58 %, more than the default 50 %",
    );
    expect(hint("lorenz", "z")).toBe(
      "lorenz · z: may copy between 22 % and 50 %, never above, sometimes onto its mirror image (the lamp stays dark); try y",
    );
    expect(hint("rossler", "z")).toBe("rossler · z: never copies; try y");
    expect(hint("chua", "x")).toBe("chua · x: throws the voice out below 100 %; try y");
    expect(hint("duffing", "z")).toBeNull();
    // The four systems of ADR 0029, as the study found them.
    expect(hint("moorespiegel", "y")).toBe(
      "moorespiegel · y: copies from about 71 %, more than the default 50 %",
    );
    expect(hint("moorespiegel", "x")).toBe(
      "moorespiegel · x: throws the voice out at any pull; try y",
    );
    expect(hint("moorespiegel", "z")).toBe(
      "moorespiegel · z: copies only with the knob at the top; try y",
    );
    expect(coupleHint("aizawa", "Aizawa", "x", "z", cs.hint)).toBe(
      "Aizawa · x: copies between 39 % and 71 %; from 87 % only half the voices do; try z",
    );
    expect(coupleHint("aizawa", "Aizawa", "z", "z", cs.hint)).toBe(
      "Aizawa · z: copies from about 27 %",
    );
    expect(hint("rucklidge", "y")).toBe("rucklidge · y: copies from about 39 %");
    expect(hint("rucklidge", "z")).toBe("rucklidge · z: never copies; try y");
    expect(hint("sprottjerk", "y")).toBe(
      "sprottjerk · y: copies from about 22 %. It follows only a leader of its own kind through Sync: any other drive keeps throwing it out, with clicks",
    );
    expect(hint("sprottjerk", "z")).toMatch(
      /^sprottjerk · z: throws the voice out below 59 %; try y\. /,
    );
    expect(hint("a_new_system", "x")).toBeNull();
  });
});

const voice = (id: string, system = "lorenz") => ({
  id,
  type: "dynamical" as const,
  params: { system },
});

function doc(blocks: PatchDocument["blocks"], cables: [string, string][]): PatchDocument {
  return {
    format: "chaotic-sound-patch",
    version: 0,
    blocks,
    cables: cables.map(([from, to]) => ({ from, to })),
  } as PatchDocument;
}

describe("who leads whom", () => {
  const pair = doc(
    [voice("a"), voice("b"), voice("c", "chua"), { id: "n", type: "noise", params: {} }],
    [
      ["a.sync", "b.drive"],
      ["a.sync", "c.drive"],
    ],
  );

  test("the drive source and the ghost (same system only)", () => {
    expect(driveSource(pair, "b")).toEqual({ box: "a", port: "sync" });
    expect(driveSource(pair, "a")).toBeNull();
    expect(ghostLeader(pair, "b")).toBe("a");
    expect(ghostLeader(pair, "c")).toBeNull(); // another system: no shared picture
    const fromNoise = doc(
      [voice("a"), { id: "n", type: "noise", params: {} }],
      [["n.out", "a.drive"]],
    );
    expect(ghostLeader(fromNoise, "a")).toBeNull(); // a drive that is not a voice's sync
  });

  test("the stage pairs every sync cable into a drive", () => {
    expect(syncPairs(pair)).toEqual([
      { leader: "a", follower: "b" },
      { leader: "a", follower: "c" },
    ]);
  });

  test("two voices that pull each other make one link on the stage (ADR 0041)", () => {
    const loop = doc(
      [voice("a"), voice("b"), voice("c")],
      [
        ["a.sync", "b.drive"],
        ["b.sync", "a.drive"],
        ["b.sync", "c.drive"],
      ],
    );
    expect(syncPairs(loop)).toEqual([
      { leader: "a", follower: "b", mutual: true },
      { leader: "b", follower: "c" },
    ]);
  });

  test("a voice with a drive cable is laid out taller (its Drive row is open)", () => {
    const b = pair.blocks[1]!;
    // Driven by a voice's Sync: the Step row too (ADR 0041).
    expect(blockSize(pair, b).height).toBe(
      boxSize("dynamical").height + DRIVE_OPEN_HEIGHT + STEP_ROW_HEIGHT,
    );
    expect(blockSize(pair, pair.blocks[0]!).height).toBe(boxSize("dynamical").height);
  });
});

describe("refused coupling loops, in words", () => {
  test("a voice driving itself", () => {
    const d = doc([voice("a")], []);
    expect(couplingLoop(d, "a.sync", "a.drive")).toBe("self");
    expect(refusal(d, "a.sync", "a.drive")).toBe(t.couplingLoopSelf);
  });

  test("two voices may drive each other (a drive loop, ADR 0039): no words", () => {
    const out = { id: "out", type: "output" as const, params: {} };
    const d = doc(
      [voice("a"), voice("b"), out],
      [
        ["a.sync", "b.drive"],
        ["a.out", "out.in"],
      ],
    );
    expect(refusal(d, "b.sync", "a.drive")).toBeNull();
  });

  test("a voice's sound back into its leader's drive through other boxes", () => {
    const d = doc(
      [voice("a"), voice("b"), voice("c")],
      [
        ["a.sync", "b.drive"],
        ["b.sync", "c.drive"],
      ],
    );
    // c.out → a.drive closes a → b → c → a, but through c's out: not a drive loop.
    expect(couplingLoop(d, "c.out", "a.drive")).toBe("feedback");
    expect(refusal(d, "c.out", "a.drive")).toBe(t.couplingLoopFeedback);
  });

  test("a loop through other boxes says why; a cable refused for another reason does not", () => {
    const sum = (id: string) => ({ id, type: "sum" }) as PatchDocument["blocks"][number];
    const filter = { id: "f", type: "filter" } as PatchDocument["blocks"][number];
    const d = doc(
      [voice("a"), sum("m"), sum("n"), filter, { id: "out", type: "output" }],
      [
        ["a.out", "m.in"],
        ["m.out", "n.in"],
        ["a.out", "f.in"],
        ["n.out", "out.in"],
      ],
    );
    expect(couplingLoop(d, "n.out", "m.in")).toBe("cycle");
    expect(refusal(d, "n.out", "m.in")).toBe(t.cableLoop);
    expect(refusal(d, "m.out", "m.in")).toBe(t.cableLoop);
    // f.in already has its cable: refused for that, so no words about loops.
    expect(refusal(d, "n.out", "f.in")).toBeNull();
  });

  test("an allowed cable has no words", () => {
    const d = doc([voice("a"), voice("b"), voice("c")], [["a.sync", "b.drive"]]);
    expect(refusal(d, "b.sync", "c.drive")).toBeNull();
    expect(couplingLoop(d, "b.sync", "c.drive")).toBeNull();
  });
});
