/**
 * The listening booth's pure parts (ADR 0036): the key phrase and the Markdown export of
 * the owner's verdicts. (The page itself is checked by eye with ?booth&mute.)
 */

import { describe, expect, test } from "vitest";
import { PHRASE_BAR_SECONDS, phraseEvents } from "../src/booth/phrase.ts";
import { exportMarkdown, loadReviews, type Reviews } from "../src/booth/verdicts.ts";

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
