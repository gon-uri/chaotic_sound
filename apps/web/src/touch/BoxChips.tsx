/**
 * The strip of box chips at the top of a phone's canvas (ADR 0050): one chip per box, in the
 * order the signal meets them, and "All" for the overview. A tap zooms the canvas to that
 * box, as a double tap on the box does. A lazy chunk: only compact screens load it.
 */

import "./chips.css";
import { type ReactNode, useEffect, useMemo, useRef } from "react";
import { usePatchStore } from "../store/patchStore.ts";
import { systemLabel } from "../store/strings.ts";
import { boxName } from "../strings.ts";
import { signalOrder } from "./boxOrder.ts";
import { tt } from "./strings.ts";
import { ALL_BOXES, useBoxView, useFocusStore } from "./useFocusGesture.ts";

interface Chip {
  id: string;
  /** "Lorenz" for a voice, else the kind of box: "Envelope". */
  name: string;
  /** Two boxes share the name: the chip shows the box's own id too. */
  twin: boolean;
}

export function BoxChips(): ReactNode {
  const doc = usePatchStore((s) => s.doc);
  const focused = useFocusStore((s) => s.focused);
  const { focusBox, showAll } = useBoxView();
  const strip = useRef<HTMLElement>(null);

  const chips = useMemo((): Chip[] => {
    const named = signalOrder(doc).map((id) => {
      const b = doc.blocks.find((x) => x.id === id)!;
      const voice = b.type === "dynamical";
      const system = typeof b.params?.system === "string" ? b.params.system : "rossler";
      return { id, name: voice ? systemLabel(system) : boxName(b.type) };
    });
    return named.map((c) => ({ ...c, twin: named.some((d) => d !== c && d.name === c.name) }));
  }, [doc]);

  // A box added on a phone is born beside the others, out of sight: go to it. A new patch
  // (another `loads`) is not an added box; Canvas.tsx opens it.
  const loads = usePatchStore((s) => s.loads);
  const before = useRef({ ids: doc.blocks.map((b) => b.id), loads });
  useEffect(() => {
    const ids = doc.blocks.map((b) => b.id);
    const added = ids.filter((id) => !before.current.ids.includes(id));
    const edit = before.current.loads === loads;
    before.current = { ids, loads };
    if (edit && added.length === 1) focusBox(added[0]!);
  }, [doc, loads, focusBox]);

  // Keep the chip of the box on screen in sight (the strip scrolls sideways).
  // biome-ignore lint/correctness/useExhaustiveDependencies: `focused` and `chips` are the triggers
  useEffect(() => {
    const on = strip.current?.querySelector<HTMLElement>("[aria-current]");
    const el = strip.current;
    if (!on || !el) return;
    el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [focused, chips]);

  const current = (id: string) => (focused === id ? ("true" as const) : undefined);
  return (
    <nav ref={strip} className="box-chips" aria-label={tt.chips}>
      <button
        type="button"
        className="box-chip"
        aria-current={current(ALL_BOXES)}
        aria-label={tt.allBoxesLabel}
        onClick={() => showAll()}
      >
        <span>{tt.allBoxes}</span>
      </button>
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          className="box-chip"
          aria-current={current(c.id)}
          onClick={() => focusBox(c.id)}
        >
          <span>
            {c.name}
            {c.twin && <small> {c.id}</small>}
          </span>
        </button>
      ))}
    </nav>
  );
}
