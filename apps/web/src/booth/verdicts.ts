/**
 * The owner's verdicts in the booth (ADR 0036): fine / fix / drop and a free note per patch,
 * kept in the browser's `localStorage` (it survives reloads, per site), and exported as
 * Markdown that a later agent can act on. Pure apart from the two storage functions.
 *
 * A verdict remembers when it was given (`at`) and the patch's fingerprint then (`fp`, a
 * short hash of its JSON without the boxes' places). When the patch changes later, its fingerprint changes, and the
 * booth asks to listen again (`hearing`). Verdicts stored before fingerprints existed are
 * matched against the hand-written list in relisten.ts instead, once: when the booth opens,
 * every old verdict that the list does not name gets the patch's fingerprint of that moment
 * (`stampOldVerdicts`), so from then on a change to it is caught by itself. A listed patch
 * keeps its old verdict unstamped (and shows "listen again") until the owner judges it again.
 */

export const VERDICTS = ["fine", "fix", "drop"] as const;
export type Verdict = (typeof VERDICTS)[number];

export interface Review {
  verdict: Verdict | null;
  note: string;
  /** When the verdict was given (ISO time); absent in verdicts stored before this existed. */
  at?: string;
  /** The patch's fingerprint when the verdict was given (`fingerprint`). */
  fp?: string;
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

/**
 * A patch without the places of its boxes on the canvas (`ui.x`, `ui.y`): moving a box does
 * not change the sound (ADR 0050). Anything else in `ui` stays (a mute is heard).
 */
function withoutPlaces(patch: unknown): unknown {
  const blocks = (patch as { blocks?: unknown } | null)?.blocks;
  if (!Array.isArray(blocks)) return patch;
  return {
    ...(patch as object),
    blocks: blocks.map((b: { ui?: { x?: unknown; y?: unknown } }) => {
      if (typeof b?.ui !== "object" || b.ui === null) return b;
      const { x: _x, y: _y, ...rest } = b.ui;
      const { ui: _ui, ...block } = b;
      return Object.keys(rest).length === 0 ? block : { ...block, ui: rest };
    }),
  };
}

/**
 * A short fingerprint of a patch: the 32-bit FNV-1a hash of its JSON text, in hex (8
 * characters). Not cryptographic: it only has to change when the sound may have changed, so
 * the places of the boxes are left out. (FNV-1a: for each character, XOR it into the hash,
 * then multiply by a fixed prime, modulo 2^32.)
 */
export function fingerprint(patch: unknown): string {
  const text = JSON.stringify(withoutPlaces(patch));
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0; // Math.imul: 32-bit multiply, as in C
  }
  return h.toString(16).padStart(8, "0");
}

/**
 * Until ADR 0050 the fingerprint also covered the places of the boxes. The owner's browser
 * holds verdicts with such fingerprints. For a patch file without places the old and the new
 * one are the same text, so those verdicts still match. These are the other files of that
 * day: old fingerprint -> the new one of the same sound. The list is complete and closed: a
 * verdict given from now on has a new fingerprint.
 */
export const OLD_FINGERPRINTS: Readonly<Record<string, string>> = {
  f2072765: "8bbd6764", // chaos_or_noise
  a9b815c7: "1af4f458", // in_tune
  "83ca007e": "c8ce4b9f", // neuron
  "6d436d91": "150e465e", // order
  "7fe40846": "a24b3cb3", // road_to_chaos
  f11a5f04: "34f640cf", // section
  b52e8e94: "3666ada8", // two_become_one
  "49bdfa63": "90f16475", // what_is_chaos
  "78ec0766": "e0829e9d", // butterfly_sings
};

/** Where a patch stands: not heard, heard, or to hear again (and why). */
export type Hearing =
  | { state: "unheard" }
  | { state: "heard" }
  | { state: "again"; reason: string };

export interface RelistenList {
  /** Verdicts given before this (ISO date or time) count as old. */
  since: string;
  /** Patch key → why to listen again. */
  reasons: Readonly<Record<string, string>>;
}

export const CHANGED = "changed since you heard it";

/**
 * Has the owner heard this patch as it is now? A verdict with a fingerprint: heard if the
 * fingerprint still matches, else "changed since you heard it". A verdict without one (older
 * than fingerprints): "listen again" if relisten.ts lists the patch and the verdict has no
 * time or is older than the list's date. (The booth itself never stores a time without a
 * fingerprint, so in practice the date matters only for a hand-edited verdict.)
 */
export function hearing(
  key: string,
  review: Review | undefined,
  fp: string,
  list: RelistenList,
): Hearing {
  if (review?.verdict == null) return { state: "unheard" };
  if (review.fp !== undefined) {
    const then = OLD_FINGERPRINTS[review.fp] ?? review.fp;
    return then === fp ? { state: "heard" } : { state: "again", reason: CHANGED };
  }
  const reason = list.reasons[key];
  if (reason === undefined) return { state: "heard" };
  const old = review.at === undefined || Date.parse(review.at) < Date.parse(list.since);
  return old ? { state: "again", reason } : { state: "heard" };
}

/**
 * Give a fingerprint to every old verdict (one without `fp`) of a patch that the relisten
 * list does not name: it counts as heard as the patch is now, so a later change to the patch
 * shows "changed since you heard it". Listed patches are left alone: they must be heard again.
 * `fps`: patch key -> its fingerprint now. Returns null when nothing changed (nothing to
 * save). The stamped verdict gets no time (`at`): it was not given now.
 *
 * Note: this trusts the list. A patch changed after an old verdict but missing from the list
 * would be stamped as heard; relisten.ts must name every such patch before the booth opens.
 */
export function stampOldVerdicts(
  reviews: Reviews,
  fps: Readonly<Record<string, string>>,
  list: RelistenList,
): Reviews | null {
  let next: Reviews | null = null;
  for (const [key, review] of Object.entries(reviews)) {
    const fp = fps[key];
    if (review.verdict == null || review.fp !== undefined || fp === undefined) continue;
    if (list.reasons[key] !== undefined) continue;
    next ??= { ...reviews };
    next[key] = { ...review, fp };
  }
  return next;
}

/**
 * The review after the owner chose verdict `v` (clicked a verdict button or pressed 1/2/3).
 * Pressing the verdict already shown clears it, unless the patch is to be heard again:
 * then it confirms it (with the new time and fingerprint).
 */
export function chooseVerdict(
  review: Review,
  v: Verdict,
  h: Hearing,
  fp: string,
  now: Date = new Date(),
): Review {
  if (review.verdict === v && h.state !== "again") {
    return { note: review.note, verdict: null };
  }
  return { note: review.note, verdict: v, at: now.toISOString(), fp };
}

export interface ExportItem {
  key: string;
  title: string;
  file: string;
  /** The audit's flag codes, to remind the reader what the numbers suspected. */
  flags: readonly string[];
  /** Where the patch stands (from `hearing`); absent: from its verdict alone. */
  hearing?: Hearing;
}

/**
 * The verdicts as Markdown: "to listen again" first (with the old verdict and note), then
 * `comparisons` (ready-made lines: the variants' group, compare.ts), "to fix" (what an
 * agent should act on), "to drop", "fine", and the patches not heard yet. Notes are quoted
 * as the owner wrote them.
 */
export function exportMarkdown(
  items: readonly ExportItem[],
  reviews: Reviews,
  comparisons: readonly string[] = [],
): string {
  const stateOf = (i: ExportItem): Hearing["state"] =>
    i.hearing?.state ?? (reviews[i.key]?.verdict != null ? "heard" : "unheard");
  const heard = items.filter((i) => stateOf(i) === "heard");
  const lines: string[] = [
    "# Listening notes (the booth)",
    "",
    `${heard.length} of ${items.length} patches heard. Verdicts by the owner; flags by the ` +
      "audit (docs/studies/preset-audit.md).",
    "",
  ];
  const line = (i: ExportItem, prefix = "") => {
    const note = reviews[i.key]?.note.trim() ?? "";
    const flags = i.flags.length > 0 ? ` [audit: ${i.flags.join(", ")}]` : "";
    return `- **${i.title}** (\`${i.file}\`)${flags}${prefix}${note ? `: ${note.replace(/\s*\n\s*/g, " ")}` : ""}`;
  };
  const again = items.filter((i) => stateOf(i) === "again");
  if (again.length > 0) {
    lines.push(
      `## To listen again (${again.length})`,
      "",
      "Changed since the owner's verdict: the old verdict and note are kept below.",
      "",
    );
    for (const i of again) {
      const reason = i.hearing?.state === "again" ? i.hearing.reason : "";
      const old = reviews[i.key]?.verdict ?? "none";
      lines.push(line(i, ` (${reason}; old verdict: ${old})`));
    }
    lines.push("");
  }
  lines.push(...comparisons);
  const section = (verdict: Verdict | null, title: string, intro: string) => {
    const these = items.filter(
      (i) => stateOf(i) !== "again" && (reviews[i.key]?.verdict ?? null) === verdict,
    );
    if (these.length === 0) return;
    lines.push(`## ${title} (${these.length})`, "", intro, "");
    for (const i of these) lines.push(line(i));
    lines.push("");
  };
  section("fix", "To fix", "Change these as the note says, then render and listen again.");
  section("drop", "To drop", "Remove these (and their metadata, both languages).");
  section("fine", "Fine", "Heard and kept as they are.");
  section(null, "Not heard yet", "No verdict yet.");
  return `${lines.join("\n").trimEnd()}\n`;
}
