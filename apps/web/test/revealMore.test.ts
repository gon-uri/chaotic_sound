/** Opening "More" on a box: how far the canvas moves so that the new rows show. */

import { expect, test } from "vitest";
import { revealShift } from "../src/nodes/revealMore.ts";

const canvas = { left: 0, right: 1440, top: 60, bottom: 870 };
const card = { left: 60, right: 640, top: 750, bottom: 860 };
const box = (left: number, bottom: number) => ({ left, right: left + 270, top: 200, bottom });

test("a section behind the card moves up until the card is clear of it", () => {
  expect(revealShift(box(400, 850), 600, canvas, card)).toBe(110);
});

test("a section in the clear stays: above the card, or beside it", () => {
  expect(revealShift(box(400, 700), 500, canvas, card)).toBe(0);
  expect(revealShift(box(700, 850), 600, canvas, card)).toBe(0);
});

test("without a card only the canvas's lower edge counts", () => {
  expect(revealShift(box(400, 850), 600, canvas, null)).toBe(0);
  expect(revealShift(box(400, 900), 600, canvas, null)).toBe(40);
});

test("the More button never leaves the canvas, however long the section is", () => {
  expect(revealShift(box(400, 2000), 600, canvas, card)).toBe(530);
});
