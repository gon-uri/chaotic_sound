/**
 * The preset catalog: the bundled patches joined with their metadata (meta.ts). Pure, so the
 * tests can build it from any lists. It tolerates change on both sides:
 * - a patch file without metadata still shows, titled from its file name;
 * - metadata without a patch file is skipped.
 */

import type { PatchDocument, RangeName } from "@chaotic-sound/engine";
import { EXAMPLES, type NamedPatch, OWN_PRESETS } from "../examples.ts";
import { deferred, PACK } from "../i18n/index.ts";
import type { PresetText } from "../i18n/pack.ts";
import { PRESET_META, type PresetMeta, TAGS, type Tag } from "./meta.ts";

export interface Preset {
  /** The file name without ".json": a stable id. */
  id: string;
  title: string;
  description: string;
  tags: readonly Tag[];
  /** The system the miniature shows. */
  system: string;
  /** The knob position of that system's box in the patch (for the miniature). */
  u: number | null;
  /** That box's range (spec v0.9 §4.2): the miniature reads the route's tables on a route. */
  range: RangeName;
  tryThis: string;
  /** `tryThis` for a touch screen (the same text when it names no keys). */
  tryTouch: string;
  /** The longer text, or "" (nothing more to say). */
  more: string;
  featured: number | null;
  /** Silent until someone plays its Keyboard box (meta.ts). */
  needsKeys: boolean;
  patch: PatchDocument;
}

/** "15_lorenz_drummer" → "Lorenz drummer": drop a leading number, underscores to spaces. */
export function titleFromFile(name: string): string {
  const words = name
    .replace(/^\d+[_-]*/, "")
    .replace(/[_-]+/g, " ")
    .trim();
  const text = words.length > 0 ? words : name;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The first dynamical box of a patch: its system (default "rossler") and its knob. */
export function featuredVoice(patch: PatchDocument): { system: string; u: number | null } {
  const box = patch.blocks.find((b) => b.type === "dynamical");
  const params = box?.params ?? {};
  const system = typeof params.system === "string" ? params.system : "rossler";
  const u = typeof params.param === "number" ? params.param : null;
  return { system, u };
}

/** The knob and range of the first box playing `system`, as far as the patch sets them. */
function knobOf(patch: PatchDocument, system: string): { u: number | null; range: RangeName } {
  for (const b of patch.blocks) {
    if (b.type !== "dynamical") continue;
    const s = typeof b.params?.system === "string" ? b.params.system : "rossler";
    if (s === system) {
      return {
        u: typeof b.params?.param === "number" ? b.params.param : null,
        range: b.params?.range === "route" ? "route" : "chaos",
      };
    }
  }
  return { u: null, range: "chaos" };
}

/** Join patches and metadata: entries first, in catalog order, then the rest by name. */
export function buildCatalog(
  patches: readonly NamedPatch[],
  meta: readonly PresetMeta[],
): Preset[] {
  const byName = new Map(patches.map((p) => [p.name, p.patch]));
  const out: Preset[] = [];
  const used = new Set<string>();
  for (const m of meta) {
    const patch = byName.get(m.file);
    if (patch === undefined || used.has(m.file)) continue; // no file (or a repeated entry)
    used.add(m.file);
    const voice = featuredVoice(patch);
    const system = m.system ?? voice.system;
    out.push({
      id: m.file,
      title: m.title,
      description: m.description,
      tags: m.tags,
      system,
      ...knobOf(patch, system),
      tryThis: m.tryThis,
      tryTouch: m.tryTouch ?? m.tryThis,
      more: m.more ?? "",
      featured: m.featured ?? null,
      needsKeys: m.needsKeys ?? false,
      patch,
    });
  }
  for (const p of patches) {
    if (used.has(p.name)) continue;
    used.add(p.name);
    const voice = featuredVoice(p.patch);
    out.push({
      id: p.name,
      title: titleFromFile(p.name),
      description: "",
      tags: [],
      system: voice.system,
      ...knobOf(p.patch, voice.system),
      tryThis: "",
      tryTouch: "",
      more: "",
      featured: null,
      needsKeys: false,
      patch: p.patch,
    });
  }
  return out;
}

/**
 * The metadata with its words in the reader's language: the pack's text for each preset id
 * (i18n/pack.ts), or the English of meta.ts for an id the pack does not know.
 */
export function localizeMeta(
  meta: readonly PresetMeta[],
  texts: Readonly<Record<string, PresetText>> | undefined = PACK?.presets,
): PresetMeta[] {
  return meta.map((m) => {
    const tr = texts?.[m.file];
    return tr === undefined ? m : { ...m, ...tr };
  });
}

/** A tag's name in the reader's language. */
export function tagLabel(tag: Tag): string {
  return PACK?.tags[tag] ?? tag;
}

/** Every preset: the gallery's own first, then the examples. */
export const PRESETS: readonly Preset[] = deferred(
  buildCatalog([...OWN_PRESETS, ...EXAMPLES], PRESET_META),
  () => buildCatalog([...OWN_PRESETS, ...EXAMPLES], localizeMeta(PRESET_META)),
  "presets",
);

/** The featured presets, in their `featured` order. */
export function featured(presets: readonly Preset[] = PRESETS): Preset[] {
  return presets
    .filter((p) => p.featured !== null)
    .sort((a, b) => (a.featured ?? 0) - (b.featured ?? 0));
}

/** The tags in use, in the order of TAGS. */
export function tagsInUse(presets: readonly Preset[] = PRESETS): Tag[] {
  const used = new Set(presets.flatMap((p) => p.tags));
  return TAGS.filter((t) => used.has(t));
}

/** The presets that carry `tag` (all of them for null). */
export function withTag(presets: readonly Preset[], tag: Tag | null): Preset[] {
  return tag === null ? [...presets] : presets.filter((p) => p.tags.includes(tag));
}
