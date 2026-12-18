/// <reference types="node" />
/**
 * The preset audit (ADR 0036): `npm run audit` renders every patch of the editor's
 * presets, the lessons and the demos offline, measures it, and writes
 *
 * - docs/studies/preset-audit.md: the report (a table sorted by trouble, pictures);
 * - docs/figures/audit/: one SVG per patch and the loudness chart;
 * - apps/web/src/booth/audit.json: the same numbers for the listening booth (`?booth`).
 *
 * Nobody can listen during automated work, so this is the ear by numbers: it cannot say
 * whether a patch is beautiful, only where to listen first.
 *
 * Usage: npm run audit [-- --seconds 30] [-- --only preset/play_me]
 */

import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { REPO_ROOT, readCatalog } from "@chaotic-sound/engine/node";
import { PRESET_META } from "../../src/presets/meta.ts";
import { loudnessChart, patchSvg } from "./figures.ts";
import { type Flag, flagsOf, THRESHOLDS } from "./flags.ts";
import {
  AUDIT_RATE,
  CLICK,
  LOUDNESS_WINDOW,
  type Measures,
  measure,
  spectrogram,
} from "./measure.ts";
import { NOTES } from "./notes.ts";
import {
  type AuditPatch,
  collectPatches,
  expectedPitch,
  type Group,
  identical,
  renderPatch,
  waitsForKeys,
} from "./render.ts";

const { values } = parseArgs({
  options: {
    seconds: { type: "string", default: "30" },
    only: { type: "string" },
  },
});
/**
 * 30 s: one whole cycle of every modulator and Chaos clock in the patches except three
 * (40, 40 and 60 s), six bars of the key phrase, and long enough for a level that dies or
 * swells to show. A first listen is shorter than that.
 */
const SECONDS = Number(values.seconds);
const FS = AUDIT_RATE;

const FIG_DIR = join(REPO_ROOT, "docs/figures/audit");
const REPORT = join(REPO_ROOT, "docs/studies/preset-audit.md");
const JSON_OUT = join(REPO_ROOT, "apps/web/src/booth/audit.json");

/** "15_lorenz_drummer" → "Lorenz drummer" (as the gallery titles a file without metadata). */
function titleFromFile(name: string): string {
  const words = name
    .replace(/^\d+[_-]*/, "")
    .replace(/[_-]+/g, " ")
    .trim();
  const t = words.length > 0 ? words : name;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export interface AuditRow {
  key: string;
  group: Group;
  name: string;
  file: string;
  title: string;
  waitsForKeys: boolean;
  trouble: number;
  flags: Flag[];
  note: string | null;
  figure: string;
  deterministic: boolean;
  safetyResets: number;
  realtime: number;
  m: Omit<Measures, "curve">;
}

const catalog = readCatalog();
let patches: AuditPatch[] = collectPatches(REPO_ROOT);
if (values.only !== undefined) patches = patches.filter((p) => p.key === values.only);

mkdirSync(FIG_DIR, { recursive: true });
if (values.only === undefined) {
  for (const f of readdirSync(FIG_DIR)) rmSync(join(FIG_DIR, f));
}

const rows: AuditRow[] = [];
const t0 = performance.now();
for (const p of patches) {
  const keys = waitsForKeys(p.patch, catalog);
  const r = renderPatch(p.patch, catalog, { seconds: SECONDS, sampleRate: FS, keys });
  // Determinism (spec §6): the same render with another chunk size must be bit-identical.
  const again = renderPatch(p.patch, catalog, {
    seconds: SECONDS,
    sampleRate: FS,
    keys,
    blockSize: 128,
  });
  const deterministic = identical(r, again, r.left.length);
  const m = measure(r.left, r.right, FS, expectedPitch(p.patch));
  let safetyResets = 0;
  for (const d of Object.values(r.diagnostics)) safetyResets += d.safety_resets ?? 0;
  // The faster of the two renders: a busy machine slows one, rarely both.
  const realtime = Math.min(r.ms, again.ms) / 1000 / SECONDS;
  const title = PRESET_META.find((x) => x.file === p.name)?.title ?? titleFromFile(p.name);
  const flags = flagsOf({
    group: p.group,
    waitsForKeys: keys,
    m,
    deterministic,
    safetyResets,
    realtime,
  });
  const figure = `${p.group}__${p.name}.svg`;
  const spec = spectrogram(r.left, r.right, FS, 0.25, 40);
  writeFileSync(join(FIG_DIR, figure), patchSvg(title, m, spec, LOUDNESS_WINDOW));
  const { curve: _curve, ...numbers } = m;
  rows.push({
    key: p.key,
    group: p.group,
    name: p.name,
    file: p.file,
    title,
    waitsForKeys: keys,
    trouble: flags.reduce((a, f) => a + f.weight, 0),
    flags,
    note: NOTES[p.key] ?? null,
    figure,
    deterministic,
    safetyResets,
    realtime,
    m: numbers,
  });
  const lufs = m.lufs === null ? "silent" : `${m.lufs.toFixed(1)} LUFS`;
  console.log(
    `${p.key.padEnd(36)} ${lufs.padStart(12)}  peak ${m.peak.toFixed(3)}  ` +
      `${flags.map((f) => f.code).join(", ") || "-"}`,
  );
}

/** Sorted by trouble, then by distance from the loudness target (the rest by name). */
const distance = (r: AuditRow) =>
  r.m.lufs === null ? 99 : Math.abs(r.m.lufs - LOUDNESS_WINDOW.target);
rows.sort(
  (a, b) => b.trouble - a.trouble || distance(b) - distance(a) || a.key.localeCompare(b.key),
);

if (values.only !== undefined) process.exit(0);

// ---------------------------------------------------------------------------------------
// The loudness chart: grouped, each group sorted by loudness.

const groupOrder: Group[] = ["preset", "lesson", "demo"];
const chartRows = groupOrder.flatMap((g) =>
  rows
    .filter((r) => r.group === g)
    .sort((a, b) => (b.m.lufs ?? -999) - (a.m.lufs ?? -999))
    .map((r) => ({
      label: `${r.title} (${g})`,
      group: g,
      lufs: r.m.lufs,
      flagged: r.flags.length > 0,
    })),
);
writeFileSync(join(FIG_DIR, "loudness.svg"), loudnessChart(chartRows, LOUDNESS_WINDOW));

// ---------------------------------------------------------------------------------------
// The booth's JSON.

writeFileSync(
  JSON_OUT,
  `${JSON.stringify(
    {
      seconds: SECONDS,
      sampleRate: FS,
      window: LOUDNESS_WINDOW,
      rows: rows.map((r) => ({ ...r, m: roundNumbers(r.m) })),
    },
    null,
    1,
  )}\n`,
);

// The repository's formatter, so that `npm run check` accepts the file as written.
// (`process.execPath` is this Node, so the call does not depend on the PATH.)
const biome = join(REPO_ROOT, "node_modules/@biomejs/biome/bin/biome");
execFileSync(process.execPath, [biome, "format", "--write", JSON_OUT], { stdio: "ignore" });

/** Numbers to 4 significant digits (smaller, stable diffs); −∞ and NaN to null. */
function roundNumbers<T>(x: T): T {
  return JSON.parse(
    JSON.stringify(x, (_k, v) =>
      typeof v === "number" ? (Number.isFinite(v) ? Number(v.toPrecision(4)) : null) : v,
    ),
  ) as T;
}

// ---------------------------------------------------------------------------------------
// The report.

const f = (x: number | null | undefined, d = 1) =>
  x === null || x === undefined ? "–" : x.toFixed(d);
const db = (x: number) => (x > 0 ? (20 * Math.log10(x)).toFixed(1) : "−∞");
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length === 0 ? Number.NaN : s[Math.floor(s.length / 2)]!;
};
const groupLufs = (g: Group) =>
  rows.filter((r) => r.group === g && r.m.lufs !== null).map((r) => r.m.lufs!);

const flagged = rows.filter((r) => r.flags.length > 0);
const top = rows.slice(0, 10);
const W = LOUDNESS_WINDOW;
const minutes = ((performance.now() - t0) / 60000).toFixed(1);

const md: string[] = [];
md.push(
  "# The preset audit: an ear by numbers",
  "",
  "<!-- Generated by `npm run audit` (apps/web/scripts/audit/audit.ts). Do not edit by hand:",
  "     change the script, its notes (notes.ts) or its thresholds (flags.ts) and run it again. -->",
  "",
  `Every patch of the editor's presets (${groupLufs("preset").length}), the guided lessons ` +
    `(${rows.filter((r) => r.group === "lesson").length}) and the demos ` +
    `(${rows.filter((r) => r.group === "demo").length}), rendered offline for ${SECONDS} s at ` +
    `${FS / 1000} kHz by the engine core and measured. Nobody has listened to most of them: ` +
    "this report says where to listen first. Decisions and definitions: ADR 0036 " +
    "(`docs/decisions/0036-an-ear-by-numbers.md`). The listening booth (`npm run web`, then " +
    "`http://localhost:5174/?booth`) plays them in this order and keeps your verdicts.",
  "",
  `${flagged.length} of ${rows.length} patches carry a flag.`,
  "",
  "## For the owner: listen to these first",
  "",
);
top.forEach((r, i) => {
  const why =
    r.flags.length > 0 ? r.flags.map((x) => x.text).join(" ") : "No flag: listed for its numbers.";
  md.push(`${i + 1}. **${r.title}** (${r.group}, \`${r.file}\`). ${why}`);
  if (r.note !== null) md.push(`   *A closer look:* ${r.note}`);
});
md.push(
  "",
  "### What the numbers cannot tell",
  "",
  "- **Whether it is beautiful**, or interesting, or worth a visitor's minute. Every patch " +
    "below could pass every check and still be dull; the measurements only find faults.",
  '- **Whether it does what its title and its description promise**: that a "drummer" ' +
    'grooves, that "two become one" is heard to lock, that a lesson\'s sound makes its point.',
  "- **Harshness and fatigue.** Loudness and brightness are averages; a thin, buzzy or " +
    "nasal tone can sit at a perfect level. Chaotic voices are rich in partials and may " +
    "tire the ear over minutes; a 30 s render does not show that.",
  "- **Balance inside a patch**: whether the melody sits over the drone, whether a voice " +
    "is buried. The audit hears the sum only.",
  "- **Tuning between voices** of a chord (beats, the intended detuning) and the musical " +
    "sense of a melody. Pitch is checked only for patches with one voice.",
  "- **Live play.** The key phrase is one fixed phrase; a player's touch, the editor's " +
    "knobs and the browser's audio (another sample rate, a slow phone) are not measured.",
  "- **Patches longer than 30 s**: three patches have modulators of 40–60 s; what " +
    "happens after 30 s is unheard and unmeasured.",
  "",
  "## Loudness",
  "",
  "![Integrated loudness of every patch](../figures/audit/loudness.svg)",
  "",
  `The presets' window is **${W.low} … ${W.high} LUFS** (target ${W.target}; ADR 0036 ` +
    '"The loudness window"). Medians: presets ' +
    `${f(median(groupLufs("preset")))}, lessons ${f(median(groupLufs("lesson")))}, demos ` +
    `${f(median(groupLufs("demo")))} LUFS. The gallery shows the presets and the demos ` +
    "together, so a patch outside the window makes the gallery jump. The demos are " +
    "generated by the lab (`lab/scripts/render_demos.py` writes their Output volume); the " +
    "guard test (`apps/web/test/presetLevels.test.ts`) holds both to the window.",
  "",
  "## Every patch, sorted by trouble",
  "",
  "LUFS: integrated loudness (BS.1770-4). LRA: loudness range (EBU 3342), LU. Peak: dBFS. " +
    "First: seconds to the first sound. Silent: share of 50 ms windows under −60 dBFS. " +
    "Pitch: cents from the note, for patches with one voice (prominence in brackets). " +
    "Bal: left over right, dB. Corr: left–right correlation. Centroid: Hz. Trend: last third " +
    "minus first third, LU. RT: render time over audio time (Node). ⌨: played the key phrase.",
  "",
  "| # | Patch | Group | Flags | LUFS | LRA | Peak | First | Silent | Clicks | Pitch | Bal | Corr | Centroid | Trend | RT |",
  "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|",
);
rows.forEach((r, i) => {
  const m = r.m;
  const pitch =
    m.pitch === null || m.pitch.cents === null
      ? "–"
      : `${m.pitch.cents >= 0 ? "+" : ""}${m.pitch.cents.toFixed(0)} (${m.pitch.prominence.toFixed(2)})`;
  md.push(
    `| ${i + 1} | [${r.title}](#${r.key.replace("/", "-")})${r.waitsForKeys ? " ⌨" : ""} | ${r.group} | ` +
      `${r.flags.map((x) => `**${x.code}**`).join(", ")} | ${f(m.lufs)} | ${f(m.lra)} | ${db(m.peak)} | ` +
      `${f(m.firstSound, 2)} | ${(100 * m.silentShare).toFixed(0)} % | ${m.clicks} | ${pitch} | ` +
      `${f(m.balanceDb)} | ${m.correlation.toFixed(2)} | ${m.centroidHz.toFixed(0)} | ` +
      `${f(m.trendLu)} | ${(100 * r.realtime).toFixed(1)} % |`,
  );
});
md.push(
  "",
  `Every render was bit-identical with chunks of 512 and 128 samples: ${rows.every((r) => r.deterministic) ? "**yes**" : "**NO** (see the flags)"}. ` +
    `Largest DC offset: ${Math.max(...rows.map((r) => r.m.dc)).toExponential(1)} (sample value). ` +
    `Largest share of power above 16 kHz: ${(100 * Math.max(...rows.map((r) => r.m.above16k))).toFixed(3)} %. ` +
    `Slowest render: ${(100 * Math.max(...rows.map((r) => r.realtime))).toFixed(1)} % of real time.`,
  "",
  "## The pictures",
  "",
  "Each picture: above, the momentary loudness (400 ms, LUFS, −60…0) over the 30 s, the " +
    "presets' window shaded green, clicks as red lines; below, a spectrogram (40 Hz … 20 kHz " +
    "on a log scale, −90 … −10 dB, dark to bright).",
  "",
);
for (const r of rows) {
  md.push(
    `### ${r.title} <a id="${r.key.replace("/", "-")}"></a>`,
    "",
    `\`${r.file}\`${r.waitsForKeys ? " (played the key phrase)" : ""}. ` +
      (r.flags.length > 0 ? r.flags.map((x) => `**${x.code}**: ${x.text}`).join(" ") : "No flag."),
    "",
  );
  if (r.note !== null) md.push(`*A closer look:* ${r.note}`, "");
  md.push(`![${r.title}](../figures/audit/${r.figure})`, "");
}
md.push(
  "## How it measures",
  "",
  `- **Renders**: ${SECONDS} s at ${FS} Hz, chunks of 512, with the editor's mute switches ` +
    "(`ui.muted`) applied as the engine's performance mute. A patch with a Keyboard box that " +
    "is silent for its first 2 s *waits for keys* and is played the key phrase " +
    "(`apps/web/src/booth/phrase.ts`: A3 C4 E4 D4 C4 G4 F4 E4, 0.45 s apart, the last three " +
    "legato, repeated every 5 s). A second render with chunks of 128 checks determinism.",
  "- **Loudness**: ITU-R BS.1770-4 K-weighting (the 48 kHz coefficients of the " +
    "Recommendation), 400 ms blocks every 100 ms, absolute gate −70 LUFS, relative gate " +
    "−10 LU. Loudness range: EBU Tech 3342 (3 s windows, gates −70 LUFS and −20 LU, 10th to " +
    "95th percentile). Checked against a 1 kHz sine at 0 dBFS in one channel: −3.00 LUFS " +
    "(the standard says −3.01).",
  `- **Clicks**: the second difference c[n] = x[n+1] − 2x[n] + x[n−1] (a kink); a click ` +
    `is a kink over ${CLICK.floor} that is more than ${CLICK.ratio}× the RMS of the kinks ` +
    `within ±10 ms and more than ${CLICK.isolation}× every kink 2–3 samples away. Events ` +
    "within 20 ms are one. A 0.1 step on a 220 Hz sine is found; the steep but smooth " +
    "reversals of Rikitake at 880 Hz are not (the first difference flagged them).",
  "- **Pitch** (patches with one Dynamical box whose pitch no cable moves, no Keyboard, no " +
    "Ring modulator): Welch spectrum (32768-point Hann), the strongest bin within ±1.5 " +
    "semitones of the note, its ±10 % power centroid (the lab's tuning estimator), and the " +
    "share of power within ±3 % (prominence). Effects and tonality change the spectrum, so a " +
    "reading with a prominence under 0.3 is not flagged.",
  "- **Silence**: 50 ms windows of the RMS of both channels, under −60 dBFS.",
  "- **Flags** and their thresholds (apps/web/scripts/audit/flags.ts): " +
    Object.entries(THRESHOLDS)
      .map(([k, v]) => `${k} ${v}`)
      .join(", ") +
    ".",
  "",
);
writeFileSync(REPORT, `${md.join("\n")}\n`);
console.log(
  `\n${rows.length} patches, ${flagged.length} flagged; wrote ${REPORT}, ${JSON_OUT} and ${FIG_DIR} in ${minutes} min`,
);
