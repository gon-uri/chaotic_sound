/**
 * The system pages and fact cards in the reader's language (ADR 0030).
 *
 * The English pages (docs/systems/*.md) and cards (docs/systems/facts.json) are part of the
 * Learn-more chunk, as before. A translation lives beside them in docs/systems/<lang>/: one
 * page per system plus a facts.json with the cards' words. Only its readers fetch it, and only
 * when Learn more opens: the cards then (all at once, they are small), each page when its
 * exhibit opens. A system with no translated page shows its English page.
 */

import { useEffect, useMemo, useState } from "react";
import { TEXT_LANG } from "../i18n/index.ts";
import type { Lang } from "../i18n/language.ts";
import { type FactsText, setLocalFacts } from "./facts.ts";
import { localizePage, type PageSections, splitPage } from "./markdown.ts";

interface Translation {
  /** File path → loader. Not `eager`: the build makes each page a small file of its own. */
  pages: Record<string, () => Promise<string>>;
  facts: () => Promise<{ systems: Record<string, FactsText> }>;
}

const TRANSLATIONS: Partial<Record<Lang, Translation>> = {
  es: {
    pages: import.meta.glob<string>("../../../../docs/systems/es/*.md", {
      query: "?raw",
      import: "default",
    }),
    // A JSON file imported dynamically: its own small file, typed by its literal shape.
    facts: () =>
      import("../../../../docs/systems/es/facts.json").then(
        (m) => m.default as unknown as { systems: Record<string, FactsText> },
      ),
  },
};

const translation = TRANSLATIONS[TEXT_LANG];

/**
 * Load the fact cards' words. Called by App.tsx before Learn more is first drawn, so the
 * Atlas and the cards never show English first. Does nothing for English; a failed load
 * leaves the cards in English.
 */
export async function loadLocalFacts(): Promise<void> {
  if (translation === undefined) return;
  try {
    setLocalFacts((await translation.facts()).systems);
  } catch {
    // offline and never fetched: the English cards stay
  }
}

function loaderOf(system: string): (() => Promise<string>) | undefined {
  if (translation === undefined) return undefined;
  const entry = Object.entries(translation.pages).find(([path]) => path.endsWith(`/${system}.md`));
  return entry?.[1];
}

/** An empty page, shown for the moment a translated page takes to arrive. */
const LOADING: PageSections = { title: "", lead: "", sections: new Map() };

/**
 * A system's page, cut into sections, in the reader's language. `english` is the English
 * Markdown (null: the system has no page at all).
 */
export function useLocalPage(system: string, english: string | null): PageSections | null {
  // `useState` keeps the translated Markdown between renders; the effect fetches it.
  const [local, setLocal] = useState<{ system: string; md: string | null } | null>(null);
  useEffect(() => {
    const load = loaderOf(system);
    if (load === undefined) return;
    let current = true; // a later system cancels this one's answer
    load()
      .then((md) => current && setLocal({ system, md }))
      .catch(() => current && setLocal({ system, md: null }));
    return () => {
      current = false;
    };
  }, [system]);

  return useMemo(() => {
    if (english === null) return null;
    const en = splitPage(english);
    if (loaderOf(system) === undefined) return en;
    if (local?.system !== system) return LOADING;
    return local.md === null ? en : localizePage(en, splitPage(local.md));
  }, [system, english, local]);
}
