/**
 * Contrast (ADR 0028): every text/background pair the app uses, in each theme, against
 * WCAG AA (4.5:1 for text, 3:1 for large text and for the outlines of controls).
 * The tokens are read from theme.css itself, so a change there is checked here.
 */

import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { THEMES } from "../src/theme.ts";
import { contrast, failures, parseHex, themeTokens } from "../src/touch/contrast.ts";

const css = readFileSync(new URL("../src/theme.css", import.meta.url), "utf8");
const themes = themeTokens(css);

test("the contrast formula: black on white is 21, a colour on itself is 1", () => {
  expect(contrast(parseHex("#000"), parseHex("#fff"))).toBeCloseTo(21, 5);
  expect(contrast(parseHex("#ffb238"), parseHex("#ffb238"))).toBe(1);
});

describe.each(THEMES)("theme %s", (name) => {
  test("is found in theme.css", () => {
    expect(themes.get(name)?.size).toBeGreaterThan(10);
  });
  test("passes WCAG AA for every pair it uses", () => {
    const failed = failures(themes.get(name)!).map(
      ({ pair, ratio }) => `${pair.fg} on ${pair.bg} (${pair.where}): ${ratio.toFixed(2)}`,
    );
    expect(failed).toEqual([]);
  });
});
