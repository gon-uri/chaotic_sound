/// <reference types="node" />
/**
 * The performance budget (ADR 0024): fails when the editor's initial load grows too much.
 *
 * "Initial load" = the JavaScript and CSS that dist/index.html asks for before anything
 * else (its <script>, its stylesheets and any modulepreload links). Lazy chunks (Learn
 * more, the Stage, Three.js…) are not counted: the browser fetches them only when opened.
 * Sizes are compared after gzip, as they travel over the network.
 *
 * Runs after every `vite build` (see apps/web/package.json). To raise a budget, change it
 * here on purpose, and say why in the commit.
 */

import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

/**
 * Budgets in kB (1000 bytes) after gzip. Measured at batch 2: JS 270, CSS 10.5. Batch 3
 * raised the CSS budget from 14 to 16: the touch layout and the accessibility rules added
 * 3 kB that every visitor needs (they are media queries, not a feature to load later).
 * ADR 0029 raised the JS budget from 300 to 385: the four new systems add about 20 kB gzip
 * each to the catalog, which the first load bundles (372.7 kB measured). Proposed, for review:
 * loading the catalog after the first paint would bring it back under 300.
 */
const BUDGET_KB = { js: 385, css: 16 };

const dist = new URL("../dist/", import.meta.url);
const html = readFileSync(new URL("index.html", dist), "utf8");

/** Every local asset the page links to directly, by kind. */
const refs = [...html.matchAll(/(?:src|href)="\.?\/?(assets\/[^"]+\.(js|css))"/g)].map((m) => ({
  file: m[1]!,
  kind: m[2] as "js" | "css",
}));

const totals = { js: { raw: 0, gz: 0 }, css: { raw: 0, gz: 0 } };
for (const { file, kind } of refs) {
  const bytes = readFileSync(new URL(file, dist));
  totals[kind].raw += bytes.length;
  totals[kind].gz += gzipSync(bytes, { level: 9 }).length;
}

const kb = (n: number): string => (n / 1000).toFixed(1);
let failed = false;
for (const kind of ["js", "css"] as const) {
  const t = totals[kind];
  const over = t.gz / 1000 > BUDGET_KB[kind];
  failed ||= over;
  console.log(
    `initial ${kind}: ${kb(t.raw)} kB (${kb(t.gz)} kB gzip), budget ${BUDGET_KB[kind]} kB gzip${over ? "  OVER BUDGET" : ""}`,
  );
}
if (refs.length === 0) {
  console.error("check-budget: found no scripts or stylesheets in dist/index.html");
  failed = true;
}
if (failed) process.exit(1);
