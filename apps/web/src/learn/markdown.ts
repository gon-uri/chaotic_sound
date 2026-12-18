/**
 * Splitting a system page (docs/systems/<name>.md) into the exhibit's tabs. Pure string work,
 * no React, so it is tested in apps/web/test/learn.test.ts. The pages themselves are never
 * changed: this only cuts them at their `##` headings and regroups the pieces.
 */

export interface PageSections {
  /** The `# ` title. */
  title: string;
  /** The `> ` one-line summary under the title. */
  lead: string;
  /** `##` heading → its Markdown body (without the heading line). */
  sections: Map<string, string>;
  /**
   * A translated page (`localizePage`) keeps the English headings as the keys of `sections`,
   * since the app looks sections up by them, and shows these headings instead.
   */
  labels?: Map<string, string>;
}

/** Cut a page at its `##` headings. HTML comments (the draft notes) are dropped. */
export function splitPage(md: string): PageSections {
  const text = md.replace(/<!--[\s\S]*?-->/g, "").trim();
  const lines = text.split("\n");
  let title = "";
  const leadLines: string[] = [];
  const sections = new Map<string, string>();
  let current: string | null = null;
  let body: string[] = [];
  const flush = (): void => {
    if (current !== null) sections.set(current, body.join("\n").trim());
  };
  for (const line of lines) {
    const h2 = /^##\s+(.*)$/.exec(line);
    if (h2) {
      flush();
      current = h2[1]!.trim();
      body = [];
    } else if (current === null) {
      const h1 = /^#\s+(.*)$/.exec(line);
      if (h1) title = h1[1]!.trim();
      else if (line.startsWith(">")) leadLines.push(line.replace(/^>\s?/, ""));
    } else {
      body.push(line);
    }
  }
  flush();
  return { title, lead: leadLines.join(" ").trim(), sections };
}

/** The first section whose heading starts with `prefix` (headings carry extras like ": $c$"). */
export function section(page: PageSections, prefix: string): string | null {
  for (const [heading, body] of page.sections) {
    if (heading.toLowerCase().startsWith(prefix.toLowerCase())) return body;
  }
  return null;
}

/** "Sound notes" are hidden while they only say that they are still to be written. */
export function soundNotesReady(body: string | null): boolean {
  return body !== null && body.trim() !== "" && !/to be filled/i.test(body);
}

/**
 * A page in another language (ADR 0030; docs/systems/es/) laid over the English one. The two
 * have the same sections in the same order (test/systemPages.test.ts checks it), so section
 * i of the translation goes under the English heading i: the app still finds "Equations" or
 * "References", and shows the translated heading. A translation out of step with its English
 * page is not shown at all (the English is). Sound notes that are still to be written stay
 * hidden, as in English.
 */
export function localizePage(en: PageSections, tr: PageSections): PageSections {
  const keys = [...en.sections.keys()];
  const translated = [...tr.sections.entries()];
  if (keys.length !== translated.length) return en;
  const sections = new Map<string, string>();
  const labels = new Map<string, string>();
  keys.forEach((key, i) => {
    const [label, body] = translated[i]!;
    const enBody = en.sections.get(key) ?? "";
    const hidden = key.startsWith("Sound notes") && !soundNotesReady(enBody);
    sections.set(key, hidden ? enBody : body);
    labels.set(key, label);
  });
  return { title: tr.title || en.title, lead: tr.lead || en.lead, sections, labels };
}

/** One item of the "In chaotic_sound" list: its bold lead-in and its Markdown body. */
export interface SynthItem {
  title: string;
  body: string;
}

/**
 * Split the "In chaotic_sound" section into its intro (text before the list) and its
 * top-level `- ` items, each titled by its bold lead-in ("**What you hear:** …"). When the
 * lead-in ends with ":" or "." it is a label and is removed from the body; otherwise
 * ("**The knob** sweeps …") it is part of the sentence and the body keeps it.
 */
export function synthItems(body: string): { intro: string; items: SynthItem[] } {
  const lines = body.split("\n");
  const intro: string[] = [];
  const raw: string[][] = [];
  for (const line of lines) {
    if (/^- /.test(line)) raw.push([line.slice(2)]);
    else if (raw.length === 0) intro.push(line);
    else raw[raw.length - 1]!.push(line);
  }
  const items = raw.map((itemLines) => {
    const text = itemLines.join("\n").trim();
    const m = /^\*\*(.+?)\*\*\s*/.exec(text);
    if (!m) return { title: text.split(/[.:]/)[0]!.slice(0, 40), body: text };
    const lead = m[1]!.trim();
    const isLabel = /[:.]$/.test(lead);
    const title = lead.replace(/[:.]$/, "").trim();
    // Indented continuation lines (nested lists) are un-indented by two spaces.
    const rest = isLabel ? text.slice(m[0].length) : text;
    return { title, body: rest.replace(/\n {2}/g, "\n") };
  });
  return { intro: intro.join("\n").trim(), items };
}

/** The LaTeX symbol of a parameter name ("rho" → "\rho", "c" → "c"). */
export function latexSymbol(param: string): string {
  const greek = ["alpha", "beta", "gamma", "delta", "epsilon", "mu", "nu", "rho", "sigma", "omega"];
  return greek.includes(param) ? `\\${param}` : param;
}

/**
 * Wrap every occurrence of the knob's parameter inside the math of `md` ($…$ and $$…$$) in
 * `\htmlClass{knob-param}{…}`, so CSS can colour it. Only whole symbols match: `\rho` but not
 * `\rhox`; `c` but not the c of `\cos` or `\cdot`.
 */
export function highlightParam(md: string, param: string): string {
  const sym = latexSymbol(param);
  const escaped = sym.replace(/\\/g, "\\\\");
  const re = sym.startsWith("\\")
    ? new RegExp(`${escaped}(?![A-Za-z])`, "g")
    : new RegExp(`(?<![\\\\A-Za-z])${escaped}(?![A-Za-z])`, "g");
  const wrap = (math: string): string => math.replace(re, `\\htmlClass{knob-param}{${sym}}`);
  // $$…$$ first (display math), then $…$ (inline), never across a blank line.
  return md
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, m: string) => `$$${wrap(m)}$$`)
    .replace(/(?<!\$)\$(?!\$)([^$\n]+?)\$(?!\$)/g, (_, m: string) => `$${wrap(m)}$`);
}

/** Numbered references: "1. Author …" lines of the References section, by number. */
export function references(body: string | null): Map<number, string> {
  const out = new Map<number, string>();
  if (!body) return out;
  for (const line of body.split("\n")) {
    const m = /^(\d+)\.\s+(.*)$/.exec(line.trim());
    if (m) out.set(Number(m[1]), m[2]!);
  }
  return out;
}

/**
 * The "Sources" section (ADR 0037): an intro paragraph, then one "- " line per work that the
 * history was checked against. Returns the intro and the works, in order.
 */
export function sourcesList(body: string | null): { intro: string; items: string[] } {
  const intro: string[] = [];
  const items: string[] = [];
  for (const line of (body ?? "").split("\n")) {
    const t = line.trim();
    if (t.startsWith("- ")) items.push(t.slice(2).trim());
    else if (items.length === 0 && t) intro.push(t);
  }
  return { intro: intro.join(" "), items };
}

/** A piece of a Markdown body: plain Markdown, or a pipe table already split into cells. */
export type Chunk =
  | { kind: "md"; text: string }
  | { kind: "table"; header: string[]; rows: string[][] };

/** Split a pipe-table row into its cells ("| a | b |" → ["a", "b"]). */
function cells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
}

/**
 * Cut pipe tables out of a Markdown body. react-markdown only renders tables with the GFM
 * plugin, which the app does not bundle; the exhibit renders these chunks as <table>s and
 * every cell as inline Markdown (so the math in cells still works).
 */
export function splitTables(md: string): Chunk[] {
  const lines = md.split("\n");
  const out: Chunk[] = [];
  let buf: string[] = [];
  const flushMd = (): void => {
    const text = buf.join("\n").trim();
    if (text) out.push({ kind: "md", text });
    buf = [];
  };
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    const sep = lines[i + 1];
    if (line.trim().startsWith("|") && sep !== undefined && /^\s*\|[\s|:-]+\|\s*$/.test(sep)) {
      flushMd();
      const header = cells(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i]!.trim().startsWith("|")) {
        rows.push(cells(lines[i]!));
        i++;
      }
      out.push({ kind: "table", header, rows });
    } else {
      buf.push(line);
      i++;
    }
  }
  flushMd();
  return out;
}
