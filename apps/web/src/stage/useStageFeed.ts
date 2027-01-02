/**
 * What the 3D scene (StageScene.tsx) needs to draw the live orbits of the patch on screen.
 * Two views show that scene and feed it the same way: the Stage (Stage.tsx) and the Play view,
 * which plays on top of it (pad/PlayView.tsx, ADR 0053).
 */

import { defaultParam, getSystem } from "@chaotic-sound/engine";
import { type ComponentProps, useEffect, useMemo, useState } from "react";
import { getProbe, onProbeFrame } from "../audio/probes.ts";
import { systemName as localSystemName } from "../i18n/strings.ts";
import { useReducedMotion, useTokens } from "../learn/look.ts";
import { isKnownSystem } from "../store/catalog.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { curtainLetters, useCurtainStore } from "../teach/curtain.ts";
import { gateLinks } from "./gateLinks.ts";
import { type Cell, layoutWithRing, ringOf } from "./layout.ts";
import { syncPairs } from "./links.ts";
import type { BoxPlace, StageScene } from "./StageScene.tsx";
import { labelParts, stageVoices } from "./voices.ts";

function systemName(name: string): string {
  try {
    return localSystemName(getSystem(name));
  } catch {
    return name;
  }
}

/**
 * The ids of boxes whose probe has carried a trail since the view opened. A new Set is
 * made each time an id joins, so React sees the change and recomputes the voices.
 */
function useTrailIds(): ReadonlySet<string> {
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(
    () =>
      onProbeFrame(() => {
        const blocks = usePatchStore.getState().doc.blocks;
        const fresh = blocks.filter((b) => getProbe(b.id)?.trail).map((b) => b.id);
        setSeen((old) => (fresh.every((id) => old.has(id)) ? old : new Set([...old, ...fresh])));
      }),
    [],
  );
  return seen;
}

/** Where every box of the editor is on the screen now, by its id (React Flow's `data-id`). */
function boxPlaces(): Map<string, BoxPlace> {
  const places = new Map<string, BoxPlace>();
  for (const el of document.querySelectorAll<HTMLElement>(".react-flow__node[data-id]")) {
    const r = el.getBoundingClientRect();
    const place = { x: r.left + r.width / 2, y: r.top + r.height / 2, width: r.width };
    if (r.width > 0) places.set(el.dataset.id ?? "", place);
  }
  return places;
}

export interface StageFeed {
  /** The props of `<StageScene>`, ready to spread: `<StageScene {...feed.scene} />`. */
  scene: ComponentProps<typeof StageScene>;
  /** The index of the one voice shown, or -1 for all of them. */
  focused: number;
  /** Under the curtain: the letter that stands for each voice; otherwise null. */
  letters: ReadonlyMap<string, string> | null;
}

/** `focus`: the one voice to show, or -1. `named`: write each voice's name under its orbit. */
export function useStageFeed(focus: number, named: boolean): StageFeed {
  const tokens = useTokens();
  const reduced = useReducedMotion();
  const doc = usePatchStore((s) => s.doc);
  const seen = useTrailIds();
  // Under the curtain (teach/curtain.ts) a voice is named by its cover's letter only.
  const curtain = useCurtainStore((s) => s.phase === "down");
  const pins = useCurtainStore((s) => s.pins);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });

  const voices = useMemo(
    () =>
      stageVoices(
        doc,
        (id) => seen.has(id),
        isKnownSystem,
        (type, name) => defaultParam(type as never, name),
      ),
    [doc, seen],
  );
  const focused = focus >= 0 && focus < voices.length ? focus : -1;
  // Leader → follower pairs, drawn as links that brighten with the lock (StageScene.tsx).
  // Under the curtain no wiring is drawn (ADR 0035): no links, no ring, no arcs.
  const pairs = useMemo(() => (curtain ? [] : syncPairs(doc)), [doc, curtain]);

  // The layout: every voice, or just the one in focus.
  const aspect = size.w / Math.max(1, size.h);
  const ring = useMemo(() => ringOf(pairs), [pairs]);
  const layout = useMemo(
    () =>
      focused >= 0
        ? layoutWithRing(["one"], [], aspect)
        : layoutWithRing(
            voices.map((v) => v.id),
            ring,
            aspect,
          ),
    [focused, voices, ring, aspect],
  );
  // Gate → voice pairs: arcs that throw a spark at each gate (Sparks.tsx).
  const gates = useMemo(() => (curtain ? [] : gateLinks(doc)), [doc, curtain]);
  // Read once, on the first render, while the editor behind still has its boxes in place.
  const [boxes] = useState(boxPlaces);
  const cells: (Cell | null)[] = voices.map((_, i) =>
    focused >= 0 ? (i === focused ? layout.cells[0]! : null) : layout.cells[i]!,
  );
  // Many small orbits: the short system id ("rikitake") keeps the labels apart.
  const nameOf = voices.length > 8 ? (id: string) => id : systemName;
  const letters = curtain
    ? curtainLetters(
        doc.blocks.map((b) => b.id),
        pins,
      )
    : null;
  const labels = voices.map((v) =>
    !named ? null : letters !== null ? (letters.get(v.id) ?? "?") : labelParts(v, nameOf),
  );

  useEffect(() => {
    const onResize = (): void => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return {
    scene: { voices, cells, layout, labels, pairs, gates, boxes, tokens, reduced },
    focused,
    letters,
  };
}
