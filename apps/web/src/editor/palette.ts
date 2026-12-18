/** The quick-add palette's list (pure): the order of box types and the search filter. */

import { BLOCK_SPECS, type BlockType } from "@chaotic-sound/engine";

/**
 * Box types in menu order: the familiar ones first, then every other type the engine knows
 * (new types appear on their own), Output last.
 */
export function boxTypeOrder(): BlockType[] {
  const first = ["dynamical", "modulator", "sum", "control_sum"];
  const all = Object.keys(BLOCK_SPECS) as BlockType[];
  const known = first.filter((x) => all.includes(x as BlockType)) as BlockType[];
  const rest = all.filter((x) => !first.includes(x) && x !== "output");
  return [...known, ...rest, ...(all.includes("output") ? (["output"] as BlockType[]) : [])];
}

export interface Searchable {
  type: BlockType;
  name: string;
  blurb: string;
}

/** Lower case without accents, so "rossler" finds "Rössler". */
export function fold(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

/**
 * Filter and rank by `query`. Every word of the query must appear in the name, the blurb or
 * the type's own name. Ranking: name starts with the query, then a word of the name starts
 * with it, then anything else; ties keep the menu order.
 */
export function searchBoxes<T extends Searchable>(items: readonly T[], query: string): T[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...items];
  const q = words.join(" ");
  const scored: { item: T; score: number; index: number }[] = [];
  items.forEach((item, index) => {
    const name = fold(item.name);
    const hay = `${name} ${fold(item.blurb)} ${fold(item.type.replace(/_/g, " "))}`;
    if (!words.every((w) => hay.includes(w))) return;
    const score = name.startsWith(q) ? 0 : name.split(/\s+/).some((w) => w.startsWith(q)) ? 1 : 2;
    scored.push({ item, score, index });
  });
  scored.sort((a, b) => a.score - b.score || a.index - b.index);
  return scored.map((s) => s.item);
}
