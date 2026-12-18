/**
 * The owner's verdicts in the booth (ADR 0036): fine / fix / drop and a free note per patch,
 * kept in the browser's `localStorage` (it survives reloads, per site), and exported as
 * Markdown that a later agent can act on. Pure apart from the two storage functions.
 */

export const VERDICTS = ["fine", "fix", "drop"] as const;
export type Verdict = (typeof VERDICTS)[number];

export interface Review {
  verdict: Verdict | null;
  note: string;
}

export type Reviews = Record<string, Review>;

const KEY = "chaotic-sound.booth.v1";

export function loadReviews(storage: Pick<Storage, "getItem"> = localStorage): Reviews {
  try {
    const raw = storage.getItem(KEY);
    const parsed = raw === null ? {} : (JSON.parse(raw) as unknown);
    return typeof parsed === "object" && parsed !== null ? (parsed as Reviews) : {};
  } catch {
    return {}; // unreadable: start again rather than break the page
  }
}

export function saveReviews(r: Reviews, storage: Pick<Storage, "setItem"> = localStorage): void {
  storage.setItem(KEY, JSON.stringify(r));
}

export interface ExportItem {
  key: string;
  title: string;
  file: string;
  /** The audit's flag codes, to remind the reader what the numbers suspected. */
  flags: readonly string[];
}

/**
 * The verdicts as Markdown: "to fix" first (what an agent should act on), then "to drop",
 * then "fine", then the patches not heard yet. Notes are quoted as the owner wrote them.
 */
export function exportMarkdown(items: readonly ExportItem[], reviews: Reviews): string {
  const heard = items.filter((i) => reviews[i.key]?.verdict != null);
  const lines: string[] = [
    "# Listening notes (the booth)",
    "",
    `${heard.length} of ${items.length} patches heard. Verdicts by the owner; flags by the ` +
      "audit (docs/studies/preset-audit.md).",
    "",
  ];
  const section = (verdict: Verdict | null, title: string, intro: string) => {
    const these = items.filter((i) => (reviews[i.key]?.verdict ?? null) === verdict);
    if (these.length === 0) return;
    lines.push(`## ${title} (${these.length})`, "", intro, "");
    for (const i of these) {
      const note = reviews[i.key]?.note.trim() ?? "";
      const flags = i.flags.length > 0 ? ` [audit: ${i.flags.join(", ")}]` : "";
      lines.push(
        `- **${i.title}** (\`${i.file}\`)${flags}${note ? `: ${note.replace(/\s*\n\s*/g, " ")}` : ""}`,
      );
    }
    lines.push("");
  };
  section("fix", "To fix", "Change these as the note says, then render and listen again.");
  section("drop", "To drop", "Remove these (and their metadata, both languages).");
  section("fine", "Fine", "Heard and kept as they are.");
  section(null, "Not heard yet", "No verdict yet.");
  return `${lines.join("\n").trimEnd()}\n`;
}
