/**
 * The listening booth (ADR 0036): a developer-only page (`?booth`, development server only)
 * for the owner's listening pass. Every preset, lesson patch and demo, in the audit's order
 * ("listen to this first"), with its picture, numbers and flags; one key to play, one to go
 * on; a verdict (fine / fix / drop) and a note per patch, kept in localStorage; an export
 * of the notes as Markdown. English only (developer pages are not translated).
 *
 * React notes for a Python reader: a component is a function that returns markup (JSX);
 * `useState` keeps a value between renders and re-renders when it is set; `useEffect`
 * runs code after a render (here: the keyboard listener), and its returned function
 * cleans up; `useMemo` caches a computed value; `useSyncExternalStore` re-renders when an
 * outside value changes (here: the systems' downloads).
 *
 * On opening, the booth downloads every system (so a later stop of the development server
 * cannot matter), and a patch plays only once its systems are here (sequence.ts). A verdict
 * remembers the patch's fingerprint: a patch changed since then is "to listen again"
 * (verdicts.ts, relisten.ts). Variants and earlier versions of a patch (variants/,
 * compare.ts) sit directly under it, indented, for comparing by ear.
 */

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useAudioStore } from "../audio/engineBridge.ts";
import {
  catalogChanges,
  isLoaded,
  loadAllSystems,
  onCatalogChange,
  SYSTEM_NAMES,
  systemStatus,
} from "../store/catalog.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { systemLabel } from "../store/strings.ts";
import { LESSON_NOTE } from "./about.ts";
import {
  type Comparison,
  comparisons,
  comparisonsMarkdown,
  placeVariants,
  realItems,
  withKeys,
} from "./compare.ts";
import { AUDIT, type BoothItem, boothItems } from "./data.ts";
import { playPatch, stopPatch, useBoothPlayer } from "./player.ts";
import { RELISTEN, RELISTEN_SINCE } from "./relisten.ts";
import { downloadFailedMessage } from "./sequence.ts";
import { PARENT_LABEL } from "./variants/index.ts";
import {
  chooseVerdict,
  exportMarkdown,
  type Hearing,
  hearing,
  loadReviews,
  type Review,
  type Reviews,
  saveReviews,
  stampOldVerdicts,
  VERDICTS,
  type Verdict,
} from "./verdicts.ts";

const MUTED = new URLSearchParams(location.search).has("mute");
const VERDICT_LABEL: Record<Verdict, string> = { fine: "Fine", fix: "Fix", drop: "Drop" };
const EMPTY: Review = { verdict: null, note: "" };
const RELISTEN_LIST = { since: RELISTEN_SINCE, reasons: RELISTEN };

/** Where a patch stands for the owner (heard as it is now, not heard, to hear again). */
const hearingOf = (it: BoothItem, reviews: Reviews): Hearing =>
  hearing(it.key, reviews[it.key], it.fp, RELISTEN_LIST);

/**
 * The booth's systems: download them all on opening, and say how far it got ("loading the
 * systems: 7 of 10"), or which failed (with a Retry).
 */
function useAllSystems() {
  // Re-render on every change of a download (the value itself is not needed).
  useSyncExternalStore(onCatalogChange, catalogChanges);
  useEffect(() => {
    loadAllSystems().catch(() => undefined); // a failure shows below, by its status
  }, []);
  return {
    loaded: SYSTEM_NAMES.filter(isLoaded).length,
    total: SYSTEM_NAMES.length,
    failed: SYSTEM_NAMES.filter((n) => systemStatus(n) === "failed"),
    retry: () => loadAllSystems().catch(() => undefined),
  };
}

const fmt = (x: number | null | undefined, d = 1, unit = "") =>
  x === null || x === undefined ? "–" : `${x.toFixed(d)}${unit}`;

export function Booth() {
  const [reviews, setReviews] = useState<Reviews>(() => {
    // Old verdicts (before fingerprints) of patches the relisten list does not name: stamp
    // them with today's fingerprint, so a later change is caught (verdicts.ts).
    const loaded = loadReviews();
    const fps = Object.fromEntries(boothItems().map((it) => [it.key, it.fp]));
    const stamped = stampOldVerdicts(loaded, fps, RELISTEN_LIST);
    if (stamped === null) return loaded;
    saveReviews(stamped);
    return stamped;
  });
  // The patches to hear again first, then the audit's order; each patch's variants stay
  // directly under it. Sorted once, when the page opens: a patch heard again stays where it
  // is until the next reload (so the list does not jump under the owner's hands).
  // biome-ignore lint/correctness/useExhaustiveDependencies: sorted once, on purpose
  const items = useMemo(() => {
    const all = boothItems();
    const real = realItems(all);
    const again = real.filter((it) => hearingOf(it, reviews).state === "again");
    const sorted = [...again, ...real.filter((it) => !again.includes(it))];
    return placeVariants(
      sorted,
      all.filter((it) => it.variantOf !== undefined),
    );
  }, []);
  /** The real patches (variants do not count in "N / 69 heard"), and each one's rank. */
  const real = useMemo(() => realItems(items), [items]);
  const [index, setIndex] = useState(0);
  const [onlyUnheard, setOnlyUnheard] = useState(false);
  const [exported, setExported] = useState<string | null>(null);
  const playing = useAudioStore((s) => s.playing);
  const audioError = useAudioStore((s) => s.error);
  const patchError = usePatchStore((s) => s.error);
  const player = useBoothPlayer();
  const systems = useAllSystems();
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const exportRef = useRef<HTMLTextAreaElement>(null);

  const item = items[index]!;
  const review = reviews[item.key] ?? EMPTY;
  const itemHearing = hearingOf(item, reviews);
  const isHeard = (it: BoothItem) => hearingOf(it, reviews).state === "heard";
  const heard = real.filter(isHeard).length;
  const again = real.filter((i) => hearingOf(i, reviews).state === "again").length;
  const compared = comparisons(items, PARENT_LABEL, (it) => hearingOf(it, reviews));
  /** The comparison this item belongs to (as the parent or as a variant), if any. */
  const comparison =
    compared.find((c) => c.parent.key === item.key || c.others.some((o) => o.key === item.key)) ??
    null;
  const parentItem =
    item.variantOf === undefined
      ? null
      : (items.find((i) => i.key === item.variantOf!.parent) ?? null);
  const shown = onlyUnheard ? items.filter((i) => !isHeard(i) || i.key === item.key) : items;
  /** Busy: a patch is getting ready, or sounds (the transport button then says Stop). */
  const busy = player.loading || playing;
  const soundingItem = items.find((i) => i.key === player.sounding) ?? null;
  const askedItem = items.find((i) => i.key === player.asked) ?? null;

  /** Change a patch's review (`replace`: the whole review, else only the fields given). */
  function update(key: string, change: Partial<Review>, replace = false): void {
    setReviews((r) => {
      const next = {
        ...r,
        [key]: replace ? { ...EMPTY, ...change } : { ...(r[key] ?? EMPTY), ...change },
      };
      saveReviews(next);
      return next;
    });
  }

  /** Go to the item with this key; keep playing if we were. */
  function goKey(key: string): void {
    const i = items.findIndex((it) => it.key === key);
    if (i >= 0) go(i);
  }

  /** Go to item `i`; keep playing if we were. */
  function go(i: number, andPlay = busy): void {
    const j = Math.max(0, Math.min(items.length - 1, i));
    setIndex(j);
    const it = items[j]!;
    if (andPlay) void playPatch(it.key, it.patch, withKeys(it));
  }

  /** The next item in the shown order (skipping heard ones when "only unheard" is on). */
  function step(dir: 1 | -1, andPlay = busy): void {
    for (let j = index + dir; j >= 0 && j < items.length; j += dir) {
      if (!onlyUnheard || !isHeard(items[j]!)) {
        go(j, andPlay);
        return;
      }
    }
  }

  function toggle(): void {
    if (busy) stopPatch();
    else void playPatch(item.key, item.patch, withKeys(item));
  }

  function setVerdict(v: Verdict): void {
    update(item.key, chooseVerdict(review, v, itemHearing, item.fp), true);
  }

  // Keyboard shortcuts (ignored while typing in the note, except Escape).
  // (No dependency list: the listener is replaced after every render, so it always reads
  // the latest state.)
  useEffect(() => {
    function onKey(e: KeyboardEvent): void {
      const typing =
        e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement;
      if (typing) {
        if (e.key === "Escape") (e.target as HTMLElement).blur();
        return;
      }
      if (exported !== null) {
        if (e.key === "Escape") setExported(null);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      const act = (f: () => void) => {
        e.preventDefault();
        f();
      };
      if (k === " ") act(toggle);
      else if (k === "arrowdown" || k === "j") act(() => step(1));
      else if (k === "arrowup" || k === "k") act(() => step(-1));
      else if (k === "n" || k === "enter") act(() => step(1, true));
      else if (k === "1" || k === "2" || k === "3") act(() => setVerdict(VERDICTS[Number(k) - 1]!));
      else if (k === "e") act(() => noteRef.current?.focus());
      else if (k === "x") act(openExport);
    }
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  // Keep the current row in view inside the list, when the list scrolls on its own (wide
  // screens). Scrolling the list box itself, not the page, keeps the current patch still.
  // biome-ignore lint/correctness/useExhaustiveDependencies: index is the trigger, not an input
  useEffect(() => {
    const box = listRef.current?.parentElement;
    const row = listRef.current?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!box || !row || box.scrollHeight <= box.clientHeight) return;
    const r = row.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    if (r.top < b.top) box.scrollTop += r.top - b.top - 8;
    else if (r.bottom > b.bottom) box.scrollTop += r.bottom - b.bottom + 8;
  }, [index]);

  // The export dialog takes the focus when it opens (for a screen reader and the keyboard).
  useEffect(() => {
    if (exported !== null) exportRef.current?.focus();
  }, [exported]);

  // Stop the sound when the page goes away (a reload, another address).
  useEffect(() => () => stopPatch(), []);

  function openExport(): void {
    setExported(
      exportMarkdown(
        real.map((i) => ({
          key: i.key,
          title: i.title,
          file: i.file,
          flags: i.row?.flags.map((f) => f.code) ?? [],
          hearing: hearingOf(i, reviews),
        })),
        reviews,
        comparisonsMarkdown(compared, reviews),
      ),
    );
  }

  function download(text: string): void {
    // A Blob is an in-memory file; an <a download> link to it saves it.
    const url = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "listening-notes.md";
    a.click();
    URL.revokeObjectURL(url);
  }

  const m = item.row?.m;
  return (
    <div className="booth">
      <header className="booth-bar">
        <h1>Listening booth</h1>
        <span className="booth-progress" aria-live="polite">
          {heard} / {real.length} heard
          {again > 0 && <span className="booth-again-count"> · {again} to hear again</span>}
        </span>
        <span className="booth-now" aria-live="polite">
          {player.loading && askedItem !== null ? (
            <>
              <span className="booth-dot booth-dot-loading" aria-hidden="true" /> loading{" "}
              <b>{askedItem.title}</b>…
            </>
          ) : playing && soundingItem !== null ? (
            <>
              <span className="booth-dot booth-dot-on" aria-hidden="true" /> sounding:{" "}
              <b>{soundingItem.title}</b>
              {soundingItem.key !== item.key && " (not the one shown)"}
            </>
          ) : (
            "silent"
          )}
        </span>
        {systems.loaded < systems.total && (
          <span
            className={
              systems.failed.length > 0 ? "booth-systems booth-systems-failed" : "booth-systems"
            }
          >
            {systems.failed.length > 0 ? (
              <>
                {downloadFailedMessage(systems.failed.map(systemLabel))}{" "}
                <button type="button" className="booth-btn" onClick={systems.retry}>
                  Retry
                </button>
              </>
            ) : (
              `loading the systems: ${systems.loaded} of ${systems.total}`
            )}
          </span>
        )}
        {MUTED && (
          <span
            className="booth-muted"
            title="?mute in the address: the engine runs, the speakers stay silent"
          >
            muted (?mute)
          </span>
        )}
        <label className="booth-check">
          <input
            type="checkbox"
            checked={onlyUnheard}
            onChange={(e) => setOnlyUnheard(e.target.checked)}
          />
          only unheard
        </label>
        <button type="button" className="booth-btn" onClick={openExport}>
          Export notes <kbd>X</kbd>
        </button>
      </header>

      <main className="booth-main">
        <section className="booth-current" aria-label={`Current patch: ${item.title}`}>
          <p className="booth-rank">
            {parentItem !== null ? (
              <>
                {item.variantOf!.kind === "before" ? "earlier version" : "variant"} of{" "}
                <b>{parentItem.title}</b>
              </>
            ) : (
              <>
                #{real.indexOf(item) + 1} of {real.length} · {item.group}
              </>
            )}{" "}
            · <code>{item.file}</code>
            {withKeys(item) && " · played the key phrase"}
          </p>
          <h2>{item.title}</h2>
          {comparison !== null && (
            <CompareLine comparison={comparison} current={item.key} onGo={goKey} />
          )}
          {itemHearing.state === "again" && (
            <p className="booth-again">
              <b>Listen again:</b> {itemHearing.reason}. Your old verdict:{" "}
              <b>{review.verdict === null ? "none" : VERDICT_LABEL[review.verdict]}</b>
              {review.note.trim() !== "" && " (its note is kept below)"}. Give a verdict again to
              confirm or change it.
            </p>
          )}

          <div className="booth-transport">
            <button type="button" className="booth-play" aria-pressed={busy} onClick={toggle}>
              {busy ? "■ Stop" : "▶ Play"} <kbd>Space</kbd>
            </button>
            <button
              type="button"
              className="booth-btn"
              onClick={() => step(-1)}
              aria-label="Previous patch"
            >
              ↑ Prev <kbd>K</kbd>
            </button>
            <button
              type="button"
              className="booth-btn"
              onClick={() => step(1)}
              aria-label="Next patch"
            >
              ↓ Next <kbd>J</kbd>
            </button>
            <button type="button" className="booth-btn" onClick={() => step(1, true)}>
              Next &amp; play <kbd>N</kbd>
            </button>
          </div>
          {player.loading && player.asked === item.key && (
            <p className="booth-loading">Loading… (waiting for its system, then it plays)</p>
          )}
          {player.error !== null && <p className="booth-error">{player.error}</p>}
          {audioError !== null && <p className="booth-error">Audio: {audioError}</p>}
          {patchError !== null && <p className="booth-error">Patch store: {patchError}</p>}

          <fieldset className="booth-verdicts">
            <legend>Verdict</legend>
            {VERDICTS.map((v, i) => (
              <button
                key={v}
                type="button"
                className={`booth-verdict booth-${v}`}
                aria-pressed={review.verdict === v}
                onClick={() => setVerdict(v)}
              >
                {VERDICT_LABEL[v]} <kbd>{i + 1}</kbd>
              </button>
            ))}
          </fieldset>
          <label className="booth-note">
            <span>
              Note <kbd>E</kbd> (Esc to leave)
            </span>
            <textarea
              ref={noteRef}
              rows={3}
              value={review.note}
              placeholder="What you heard, what to change…"
              onChange={(e) => update(item.key, { note: e.target.value })}
            />
          </label>

          {item.row === null ? (
            <>
              <p className="booth-flagtext">
                {item.variantOf !== undefined ? (
                  "Not measured by the audit (it measures only the real patches)."
                ) : (
                  <>
                    Not in the audit yet: run <code>npm run audit</code>.
                  </>
                )}
              </p>
              <AboutBox item={item} />
            </>
          ) : (
            <>
              {item.row.flags.length > 0 ? (
                <ul className="booth-flags">
                  {item.row.flags.map((f) => (
                    <li key={f.code}>
                      <b className="booth-chip">{f.code}</b> {f.text}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="booth-flagtext">No flag.</p>
              )}
              {item.row.note !== null && (
                <p className="booth-closer">
                  <b>Listen for (the audit's note):</b> {item.row.note}
                </p>
              )}
              <AboutBox item={item} />
              {item.figureUrl !== null && (
                <img
                  className="booth-figure"
                  src={item.figureUrl}
                  alt={`Level over ${AUDIT.seconds} s and spectrogram of ${item.title}`}
                />
              )}
              {m !== undefined && (
                <dl className="booth-numbers">
                  <dt>Loudness</dt>
                  <dd>{fmt(m.lufs, 1, " LUFS")}</dd>
                  <dt>Range</dt>
                  <dd>{fmt(m.lra, 1, " LU")}</dd>
                  <dt>Peak</dt>
                  <dd>{fmt(20 * Math.log10(Math.max(m.peak, 1e-9)), 1, " dBFS")}</dd>
                  <dt>First sound</dt>
                  <dd>{fmt(m.firstSound, 2, " s")}</dd>
                  <dt>Silent</dt>
                  <dd>{fmt(100 * m.silentShare, 0, " %")}</dd>
                  <dt>Clicks</dt>
                  <dd>{m.clicks}</dd>
                  <dt>Pitch</dt>
                  <dd>
                    {m.pitch?.cents == null
                      ? "–"
                      : `${m.pitch.cents >= 0 ? "+" : ""}${m.pitch.cents.toFixed(0)} cents`}
                  </dd>
                  <dt>L/R</dt>
                  <dd>
                    {fmt(m.balanceDb, 1, " dB")}, r = {fmt(m.correlation, 2)}
                  </dd>
                  <dt>Centroid</dt>
                  <dd>{fmt(m.centroidHz, 0, " Hz")}</dd>
                  <dt>Trend</dt>
                  <dd>{fmt(m.trendLu, 1, " LU")}</dd>
                </dl>
              )}
            </>
          )}
        </section>

        <nav className="booth-list-wrap" aria-label="All patches, listen to the first ones first">
          <ol className="booth-list" ref={listRef}>
            {shown.map((it) => {
              const i = items.indexOf(it);
              const tag = it.variantOf?.kind;
              const v = reviews[it.key]?.verdict ?? null;
              const h = hearingOf(it, reviews);
              const now =
                player.sounding === it.key && playing
                  ? "♪"
                  : player.loading && player.asked === it.key
                    ? "…"
                    : "";
              return (
                <li key={it.key}>
                  <button
                    type="button"
                    aria-current={i === index}
                    onClick={() => go(i)}
                    className={tag === undefined ? "booth-row" : "booth-row booth-row-variant"}
                  >
                    <span className="booth-row-rank">
                      {now !== "" ? (
                        <b className="booth-row-now">{now}</b>
                      ) : tag === undefined ? (
                        real.indexOf(it) + 1
                      ) : (
                        <span aria-hidden="true">↳</span>
                      )}
                    </span>
                    <span className="booth-row-title">
                      {it.title}
                      {tag === undefined ? (
                        <small>{it.group}</small>
                      ) : (
                        <small className={`booth-tag booth-tag-${tag}`}>{tag}</small>
                      )}
                    </span>
                    <span className="booth-row-flags">
                      {it.row?.flags.map((f) => (
                        <b key={f.code} className="booth-chip">
                          {f.code}
                        </b>
                      ))}
                    </span>
                    <span
                      className={`booth-row-verdict booth-${h.state === "again" ? "again" : (v ?? "none")}`}
                      title={h.state === "again" ? `Listen again: ${h.reason}` : undefined}
                    >
                      {h.state === "again" ? "again" : v === null ? "·" : VERDICT_LABEL[v]}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      </main>

      {exported !== null && (
        <div
          className="booth-export"
          role="dialog"
          aria-modal="true"
          aria-label="Listening notes as Markdown"
        >
          <div className="booth-export-box">
            <h2>Listening notes</h2>
            <textarea
              ref={exportRef}
              readOnly
              value={exported}
              rows={18}
              aria-label="The notes, in Markdown"
            />
            <div className="booth-transport">
              <button
                type="button"
                className="booth-btn"
                onClick={() => void navigator.clipboard?.writeText(exported)}
              >
                Copy
              </button>
              <button type="button" className="booth-btn" onClick={() => download(exported)}>
                Download .md
              </button>
              <button type="button" className="booth-btn" onClick={() => setExported(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * "Compare with: now, (before), variant B…": buttons that jump between a patch and its
 * variants and earlier versions (the one shown is marked, not a button).
 */
function CompareLine({
  comparison,
  current,
  onGo,
}: {
  comparison: Comparison;
  current: string;
  onGo: (key: string) => void;
}) {
  const all = [comparison.parent, ...comparison.others];
  const name = (e: (typeof all)[number]) =>
    e === comparison.parent
      ? `${e.label === "now" ? "the patch now" : `${e.label} (the patch now)`}`
      : e.label === "before"
        ? "(before)"
        : `variant ${e.label}`;
  return (
    <p className="booth-compare">
      <b>Compare with:</b>{" "}
      {all.map((e, i) => (
        <span key={e.key}>
          {i > 0 && " "}
          {e.key === current ? (
            <span className="booth-compare-here" aria-current="true">
              {name(e)}
            </span>
          ) : (
            <button type="button" className="booth-btn" onClick={() => onGo(e.key)} title={e.title}>
              {name(e)}
            </button>
          )}
        </span>
      ))}
    </p>
  );
}

/** "What this is": the words a visitor reads with this patch (about.ts). */
function AboutBox({ item }: { item: BoothItem }) {
  const a = item.about;
  return (
    <section className="booth-about" aria-label="What this is">
      <h3>What this is</h3>
      {item.group === "lesson" && <p className="booth-about-lesson">{LESSON_NOTE}</p>}
      {a.title !== null && a.title !== item.title && (
        <p>
          <b>{a.title}</b>
        </p>
      )}
      {a.description !== "" && <p>{a.description}</p>}
      {a.tryThis !== null && (
        <p>
          <b>Try this:</b> {a.tryThis}
        </p>
      )}
      {a.steps.length > 0 && (
        <>
          <p>
            <b>The learner's first steps:</b>
          </p>
          <ol className="booth-about-steps">
            {a.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </>
      )}
      {a.link !== null && (
        <p>
          <a href={a.link} target="_blank" rel="noreferrer">
            Open the lesson
          </a>{" "}
          (in a new tab; it replaces the editor's current patch)
        </p>
      )}
    </section>
  );
}
