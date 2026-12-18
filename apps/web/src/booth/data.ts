/**
 * The booth's data (ADR 0036): the audit's results (audit.json, written by `npm run audit`),
 * the patch documents of the three folders, and the URLs of the audit's pictures.
 *
 * Developer-only: this module is reached only through the dynamic import in main.tsx that
 * `import.meta.env.DEV` guards, so none of it (patches, pictures) enters the production
 * build.
 *
 * `import.meta.glob` (a Vite feature) lists files at build time; `eager: true` imports them
 * at once; `query: "?url"` gives each file's URL instead of its content.
 */

import type { PatchDocument } from "@chaotic-sound/engine";
import { type About, aboutPatch } from "./about.ts";
import audit from "./audit.json";
import { placeVariants, type VariantOf, variantItems } from "./compare.ts";
import { VARIANTS } from "./variants/index.ts";
import { fingerprint } from "./verdicts.ts";

export type Group = "preset" | "lesson" | "demo";
/** A booth item's group: a real patch's, or "variant" (variants/index.ts, compare.ts). */
export type ItemGroup = Group | "variant";

export interface BoothFlag {
  code: string;
  weight: number;
  text: string;
}

/** One row of the audit, as the script writes it (only the fields the booth reads). */
export interface AuditRow {
  key: string;
  group: Group;
  name: string;
  file: string;
  title: string;
  waitsForKeys: boolean;
  trouble: number;
  flags: BoothFlag[];
  note: string | null;
  figure: string;
  m: {
    lufs: number | null;
    lra: number;
    peak: number;
    firstSound: number | null;
    silentShare: number;
    clicks: number;
    balanceDb: number;
    correlation: number;
    centroidHz: number;
    trendLu: number | null;
    pitch: { cents: number | null; prominence: number } | null;
  };
}

/** A patch the booth can play: its audit row (null if the audit has not seen it yet). */
export interface BoothItem {
  key: string;
  group: ItemGroup;
  title: string;
  file: string;
  patch: PatchDocument;
  row: AuditRow | null;
  figureUrl: string | null;
  /** The patch's fingerprint (verdicts.ts): it changes when the patch file changes. */
  fp: string;
  /** What a visitor reads about it (about.ts); for a variant, its entry's text. */
  about: About;
  /** Only on a variant or an earlier version: the patch it is compared with (compare.ts). */
  variantOf?: VariantOf;
}

const byGroup: Record<Group, Record<string, PatchDocument>> = {
  preset: import.meta.glob<PatchDocument>("../presets/patches/*.json", {
    eager: true,
    import: "default",
  }),
  lesson: import.meta.glob<PatchDocument>("../lessons/patches/*.json", {
    eager: true,
    import: "default",
  }),
  demo: import.meta.glob<PatchDocument>("../../../../examples/patches/*.json", {
    eager: true,
    import: "default",
  }),
};

/** The variants and earlier versions (variants/index.ts), by file name. */
const variantDocs: Record<string, PatchDocument> = Object.fromEntries(
  Object.entries(
    import.meta.glob<PatchDocument>("./variants/*.json", { eager: true, import: "default" }),
  ).map(([path, patch]) => [path.split("/").pop()!, patch]),
);

const figures = import.meta.glob<string>("../../../../docs/figures/audit/*.svg", {
  eager: true,
  query: "?url",
  import: "default",
});

const fileName = (path: string) =>
  path
    .split("/")
    .pop()!
    .replace(/\.json$|\.svg$/, "");

export const AUDIT = audit as unknown as {
  seconds: number;
  window: { target: number; low: number; high: number };
  rows: AuditRow[];
};

/**
 * Every real patch, in the audit's order ("listen to this first"), each followed by its
 * variants and earlier versions (compare.ts); patches the audit has not seen (added after
 * the last `npm run audit`) come last, so a stale audit never hides one.
 */
export function boothItems(): BoothItem[] {
  const real = realBoothItems();
  return placeVariants(real, variantItems(VARIANTS, variantDocs, real));
}

/** The real patches (presets, lessons, demos), without variants. */
function realBoothItems(): BoothItem[] {
  const figureUrl = new Map(Object.entries(figures).map(([p, url]) => [fileName(p), url]));
  const docs = new Map<string, { group: Group; name: string; patch: PatchDocument }>();
  for (const group of ["preset", "lesson", "demo"] as const) {
    for (const [path, patch] of Object.entries(byGroup[group])) {
      const name = fileName(path);
      docs.set(`${group}/${name}`, { group, name, patch });
    }
  }
  const out: BoothItem[] = [];
  for (const row of AUDIT.rows) {
    const d = docs.get(row.key);
    if (d === undefined) continue; // the file is gone since the audit
    out.push({
      key: row.key,
      group: row.group,
      title: row.title,
      file: row.file,
      patch: d.patch,
      row,
      figureUrl: figureUrl.get(fileName(row.figure)) ?? null,
      fp: fingerprint(d.patch),
      about: aboutPatch(d.group, d.name),
    });
    docs.delete(row.key);
  }
  for (const [key, d] of docs) {
    out.push({
      key,
      group: d.group,
      title: d.name,
      file: key,
      patch: d.patch,
      row: null,
      figureUrl: null,
      fp: fingerprint(d.patch),
      about: aboutPatch(d.group, d.name),
    });
  }
  return out;
}
