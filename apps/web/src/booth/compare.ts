/**
 * Comparing by ear (ADR 0044): the booth's variants and earlier versions (variants/index.ts)
 * as booth items, placed directly under the real patch they are compared with (their
 * "parent"), and their verdicts side by side in the export. Pure functions, so the unit
 * tests can call them without a browser (test/booth.test.ts).
 *
 * A variant is an item like any other (it plays through the same path, takes a verdict and
 * a note), with three differences: the audit never measured it (`row` is null), it does not
 * count in "N / 69 heard", and it plays the key phrase exactly when its parent does.
 */

import type { PatchDocument } from "@chaotic-sound/engine";
import type { BoothItem } from "./data.ts";
import type { VariantEntry, VariantKind } from "./variants/index.ts";
import { fingerprint, type Hearing, type Reviews } from "./verdicts.ts";

/** What a variant item knows about its parent. */
export interface VariantOf {
  /** The parent's booth key. */
  parent: string;
  kind: VariantKind;
  /** Short name on the "Compare with" buttons and in the export ("before", "B"). */
  label: string;
  /** Does the parent get the audit's key phrase? Then so does the variant. */
  withKeys: boolean;
}

/** The booth key of a variant file ("variant/butterfly_sings.variant_b"). */
export const variantKey = (file: string): string => `variant/${file.replace(/\.json$/, "")}`;

/** Does this patch get the key phrase? (The audit decided; unaudited: has a Keyboard.) */
export function withKeys(it: BoothItem): boolean {
  if (it.variantOf !== undefined) return it.variantOf.withKeys;
  return it.row?.waitsForKeys ?? (it.patch.blocks ?? []).some((b) => b.type === "keyboard");
}

/**
 * The variant items, in the index's order. Left out: an entry whose file or parent is
 * missing, and a "before" that is identical to its parent now (the change was reverted:
 * nothing to compare). Identical means the same fingerprint, so formatting does not count.
 * `docs`: file name in variants/ -> its patch.
 */
export function variantItems(
  entries: readonly VariantEntry[],
  docs: Readonly<Record<string, PatchDocument>>,
  parents: readonly BoothItem[],
): BoothItem[] {
  const byKey = new Map(parents.map((p) => [p.key, p]));
  const out: BoothItem[] = [];
  for (const e of entries) {
    const patch = docs[e.file];
    const parent = byKey.get(e.parent);
    if (patch === undefined || parent === undefined) continue;
    const fp = fingerprint(patch);
    if (e.kind === "before" && fp === parent.fp) continue;
    out.push({
      key: variantKey(e.file),
      group: "variant",
      title: e.title,
      file: `apps/web/src/booth/variants/${e.file}`,
      patch,
      row: null,
      figureUrl: null,
      fp,
      about: { title: null, description: e.about, tryThis: null, steps: [], link: null },
      variantOf: { parent: e.parent, kind: e.kind, label: e.label, withKeys: withKeys(parent) },
    });
  }
  return out;
}

/**
 * The list with every variant directly after its parent (in the index's order), whatever
 * order the real patches are in (for example after the "listen again" sort). A variant
 * whose parent is not in `real` is left out.
 */
export function placeVariants(
  real: readonly BoothItem[],
  variants: readonly BoothItem[],
): BoothItem[] {
  const out: BoothItem[] = [];
  for (const it of real) {
    out.push(it, ...variants.filter((v) => v.variantOf?.parent === it.key));
  }
  return out;
}

/** The real patches only (what "N / 69 heard" counts). */
export const realItems = (items: readonly BoothItem[]): BoothItem[] =>
  items.filter((it) => it.variantOf === undefined);

/** One entry of a comparison: the parent or one of its variants. */
export interface ComparisonEntry {
  label: string;
  title: string;
  file: string;
  key: string;
  hearing: Hearing;
}

export interface Comparison {
  parent: ComparisonEntry;
  others: ComparisonEntry[];
}

/** A parent and its variants, for the "Compare with" line and the export. */
export function comparisons(
  items: readonly BoothItem[],
  parentLabel: Readonly<Record<string, string>>,
  hearingOf: (it: BoothItem) => Hearing,
): Comparison[] {
  const out: Comparison[] = [];
  for (const it of items) {
    if (it.variantOf !== undefined) continue;
    const vs = items.filter((v) => v.variantOf?.parent === it.key);
    if (vs.length === 0) continue;
    const entry = (x: BoothItem, label: string): ComparisonEntry => ({
      label,
      title: x.title,
      file: x.file,
      key: x.key,
      hearing: hearingOf(x),
    });
    out.push({
      parent: entry(it, parentLabel[it.key] ?? "now"),
      others: vs.map((v) => entry(v, v.variantOf!.label)),
    });
  }
  return out;
}

/**
 * The export's group "Comparisons" (Markdown lines, empty when there is nothing to compare):
 * per parent, one summary line ("A fix, B fine, C drop") and one line per version with its
 * note, so the reader sees the owner's choice.
 */
export function comparisonsMarkdown(list: readonly Comparison[], reviews: Reviews): string[] {
  if (list.length === 0) return [];
  const lines = [
    `## Comparisons (${list.length})`,
    "",
    "The real patch and its earlier version or variants (apps/web/src/booth/variants/), " +
      "heard side by side. Keep the one marked fine, then empty the variants folder.",
    "",
  ];
  const verdictOf = (e: ComparisonEntry): string => {
    const v = reviews[e.key]?.verdict ?? null;
    if (v === null) return "not heard";
    return e.hearing.state === "again" ? `${v} (old, to hear again)` : v;
  };
  for (const c of list) {
    const all = [c.parent, ...c.others];
    lines.push(
      `- **${c.parent.title}**: ${all.map((e) => `${e.label} ${verdictOf(e)}`).join(", ")}`,
    );
    for (const e of all) {
      const note = reviews[e.key]?.note.trim().replace(/\s*\n\s*/g, " ") ?? "";
      lines.push(
        `  - ${e.label}: ${e.title} (\`${e.file}\`): ${verdictOf(e)}${note ? `: ${note}` : ""}`,
      );
    }
  }
  lines.push("");
  return lines;
}
