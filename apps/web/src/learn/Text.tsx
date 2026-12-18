/**
 * The system's page, cut at its headings into tabs: Story, Equations, In the synth, Deep
 * dive, (Sound notes, once written) and References (with the page's Sources under them). The Markdown is the fact-checked page,
 * unchanged; only its layout differs.
 */

import { type ReactNode, useEffect, useMemo, useRef } from "react";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import {
  highlightParam,
  type PageSections,
  references,
  section,
  soundNotesReady,
  sourcesList,
  splitTables,
  synthItems,
} from "./markdown.ts";
import { ls } from "./strings.ts";

export type TabId = "story" | "equations" | "synth" | "deep" | "sound" | "references";

// KaTeX may run \htmlClass (used to colour the knob's parameter) and nothing else "trusted".
const katexOptions = {
  trust: (ctx: { command: string }) => ctx.command === "\\htmlClass",
  strict: "ignore" as const,
};
const remark = [remarkMath];
// A plugin with options is passed as [plugin, options].
const rehype: Parameters<typeof ReactMarkdown>[0]["rehypePlugins"] = [[rehypeKatex, katexOptions]];

/** A reference: Markdown text, with its bare URLs as links (which may contain < and >). */
function Reference({ text }: { text: string }): ReactNode {
  // Pieces with their character offsets (stable keys for React).
  let at = 0;
  const parts = text.split(/(https?:\/\/\S+)/).map((part) => {
    const item = { part, at };
    at += part.length;
    return item;
  });
  return (
    <>
      {parts.map(({ part, at }) =>
        /^https?:\/\//.test(part) ? (
          <a
            key={at}
            href={encodeURI(part.replace(/[.,;]$/, ""))}
            target="_blank"
            rel="noreferrer noopener"
          >
            {part}
          </a>
        ) : (
          // Markdown drops the spaces at the ends of a piece; keep the ones beside a link.
          <span key={at}>
            {/^\s/.test(part) && " "}
            <Inline text={part} />
            {/\s$/.test(part) && " "}
          </span>
        ),
      )}
    </>
  );
}

/** Links leave the app in a new tab. */
const linkComponents = {
  a: ({ href, children }: { href?: string; children?: ReactNode }) => (
    <a href={href} target="_blank" rel="noreferrer noopener">
      {children}
    </a>
  ),
};

/** Inline Markdown (a table cell): no paragraph around it. */
function Inline({ text }: { text: string }): ReactNode {
  return (
    <ReactMarkdown
      remarkPlugins={remark}
      rehypePlugins={rehype}
      components={{ ...linkComponents, p: ({ children }) => <>{children}</> }}
    >
      {text}
    </ReactMarkdown>
  );
}

/** Markdown with its pipe tables rendered as real tables. */
export function Md({ text }: { text: string }): ReactNode {
  return (
    <>
      {splitTables(text).map((chunk, i) =>
        chunk.kind === "md" ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: chunks never reorder
          <ReactMarkdown key={i} remarkPlugins={remark} rehypePlugins={rehype}>
            {chunk.text}
          </ReactMarkdown>
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: chunks never reorder
          <div className="lx-table-wrap" key={i}>
            <table>
              <thead>
                <tr>
                  {chunk.header.map((h) => (
                    <th key={h}>
                      <Inline text={h} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {chunk.rows.map((r) => (
                  <tr key={r.join("|")}>
                    {r.map((cell, j) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: cells never reorder
                      <td key={j}>
                        <Inline text={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ),
      )}
    </>
  );
}

export function Text({
  system,
  page,
  param,
  tab,
  setTab,
  focusRef,
}: {
  system: string;
  page: PageSections | null;
  param: string;
  tab: TabId;
  setTab: (t: TabId) => void;
  /** A reference number to scroll to (set by a citation on the fact card). */
  focusRef: number | null;
}): ReactNode {
  const refsBox = useRef<HTMLOListElement>(null);
  const tabs = useMemo(() => {
    if (!page) return [];
    const list: { id: TabId; label: string }[] = [
      { id: "story", label: ls.tabs.story },
      { id: "equations", label: ls.tabs.equations },
      { id: "synth", label: ls.tabs.synth },
      { id: "deep", label: ls.tabs.deep },
    ];
    if (soundNotesReady(section(page, "Sound notes")))
      list.push({ id: "sound", label: ls.tabs.sound });
    list.push({ id: "references", label: ls.tabs.references });
    return list;
  }, [page]);

  useEffect(() => {
    if (tab !== "references" || focusRef === null) return;
    const li = refsBox.current?.querySelector<HTMLElement>(`[data-ref="${focusRef}"]`);
    li?.scrollIntoView({ block: "center", behavior: "smooth" });
    li?.focus();
  }, [tab, focusRef]);

  if (!page) return <p>{ls.noPage}</p>;

  // Arrow keys move between tabs (the WAI-ARIA tabs pattern).
  const onKey = (e: React.KeyboardEvent): void => {
    const i = tabs.findIndex((t) => t.id === tab);
    let j = i;
    if (e.key === "ArrowRight") j = (i + 1) % tabs.length;
    else if (e.key === "ArrowLeft") j = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") j = 0;
    else if (e.key === "End") j = tabs.length - 1;
    else return;
    e.preventDefault();
    setTab(tabs[j]!.id);
    document.getElementById(`lx-tab-${tabs[j]!.id}`)?.focus();
  };

  const body = (): ReactNode => {
    switch (tab) {
      case "story":
        return (
          <>
            <h3>{ls.plainWords}</h3>
            <Md text={section(page, "In plain words") ?? ""} />
            <h3>{ls.history}</h3>
            <Md text={section(page, "History") ?? ""} />
          </>
        );
      case "equations": {
        const heading = [...page.sections.keys()].find((k) =>
          k.startsWith("The parameter you control"),
        );
        return (
          <>
            <Md text={highlightParam(section(page, "Equations") ?? "", param)} />
            {heading && (
              <>
                <h3>
                  <Inline text={highlightParam(page.labels?.get(heading) ?? heading, param)} />
                </h3>
                <Md text={highlightParam(section(page, heading) ?? "", param)} />
              </>
            )}
          </>
        );
      }
      case "synth": {
        const { intro, items } = synthItems(section(page, "In chaotic_sound") ?? "");
        return (
          <>
            {intro && <Md text={intro} />}
            <div className="lx-accordion">
              {items.map((it, i) => (
                <details key={it.title} open={i === 0}>
                  <summary>{it.title}</summary>
                  <Md text={it.body} />
                </details>
              ))}
            </div>
          </>
        );
      }
      case "deep":
        return <Md text={section(page, "Properties") ?? ""} />;
      case "sound":
        return <Md text={section(page, "Sound notes") ?? ""} />;
      case "references": {
        const refs = references(section(page, "References"));
        // The works the history was checked against (ADR 0037), under the numbered list.
        const sources = sourcesList(section(page, "Sources"));
        return (
          <>
            <ol className="lx-refs" ref={refsBox}>
              {[...refs].map(([n, text]) => (
                <li key={n} value={n} data-ref={n} tabIndex={-1} id={`lx-ref-${system}-${n}`}>
                  <Reference text={text} />
                </li>
              ))}
            </ol>
            {sources.items.length > 0 && (
              <>
                <h3 id={`lx-sources-${system}`}>{ls.sources}</h3>
                {sources.intro && <Md text={sources.intro} />}
                <ul className="lx-refs lx-sources" aria-labelledby={`lx-sources-${system}`}>
                  {sources.items.map((text) => {
                    // The closing note says how much of the work was read: shown muted.
                    const note = /\s*(\([^()]*\))$/.exec(text);
                    return (
                      <li key={text}>
                        <Reference text={note ? text.slice(0, note.index) : text} />
                        {note && <span className="lx-source-note"> {note[1]}</span>}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </>
        );
      }
    }
  };

  return (
    <section className="lx-text" aria-label={page.title}>
      <div className="lx-tabs" role="tablist" aria-label={page.title} onKeyDown={onKey}>
        {tabs.map((t) => (
          <button
            key={t.id}
            id={`lx-tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls="lx-tabpanel"
            tabIndex={tab === t.id ? 0 : -1}
            className="lx-tab"
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div id="lx-tabpanel" role="tabpanel" aria-labelledby={`lx-tab-${tab}`} className="lx-prose">
        {body()}
      </div>
    </section>
  );
}
