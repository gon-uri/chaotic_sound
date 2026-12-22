/**
 * The quick-add palette: a small search box with a list of box types, opened at the pointer
 * by a double-click on the canvas, the A key, or a cable dropped on empty canvas. Type to
 * filter, ↑↓ to choose, Enter to add, Esc to close. After a cable drop the list shows only
 * the boxes that can take that cable, and the box is added already plugged in.
 *
 * Accessibility: the input is a "combobox" that owns a "listbox"; the highlighted option is
 * announced through `aria-activedescendant`, so the focus can stay in the input.
 */

import { BLOCK_SPECS, type BlockType } from "@chaotic-sound/engine";
import { useReactFlow } from "@xyflow/react";
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { usePatchStore } from "../store/patchStore.ts";
import { boxName, labelOf, t } from "../strings.ts";
import { portName } from "../touch/portActions.ts";
import { addFromPalette } from "./actions.ts";
import { insertion, landingPort } from "./cableRules.ts";
import { useEditorStore } from "./editorStore.ts";
import { boxTypeOrder, searchBoxes } from "./palette.ts";
import { eds } from "./strings.ts";

interface Entry {
  type: BlockType;
  name: string;
  blurb: string;
  /** The port the dropped cable would plug into, or null for a plain add. */
  port: string | null;
  /** The ports used when the box goes into a cable, or null. */
  through: { input: string; output: string } | null;
}

const WIDTH = 300;
const MAX_HEIGHT = 340;

export function QuickAdd(): ReactNode {
  const palette = useEditorStore((s) => s.palette);
  // `key` makes React build a fresh palette (empty query) every time it opens.
  return palette ? (
    <PalettePanel key={`${palette.screen.x},${palette.screen.y},${palette.from?.ref}`} />
  ) : null;
}

function PalettePanel(): ReactNode {
  const palette = useEditorStore((s) => s.palette)!;
  const close = useEditorStore((s) => s.closePalette);
  const doc = usePatchStore((s) => s.doc);
  const { screenToFlowPosition } = useReactFlow();
  const into = palette.into ?? null;
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const listId = useId();
  // Either `top` (the panel hangs below the point) or `bottom` (it stands on the point).
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number }>({
    left: palette.screen.x,
    top: palette.screen.y,
  });

  // Every box type the engine knows (minus a second Output), with the port a cable would use.
  const entries: Entry[] = useMemo(() => {
    const hasOutput = doc.blocks.some((b) => b.type === "output");
    const all: Entry[] = [];
    for (const type of boxTypeOrder()) {
      if (type === "output" && hasOutput) continue;
      const port = palette.from ? landingPort(doc, palette.from, type) : null;
      if (palette.from && port === null) continue;
      const through = into && insertion(doc, into, type);
      if (into && through === null) continue;
      all.push({ type, name: boxName(type), blurb: t.boxBlurbs[type] ?? "", port, through });
    }
    // Into a cable, a second voice fits (through its Drive) but is rarely meant: it goes last.
    if (into) all.sort((a, b) => Number(a.type === "dynamical") - Number(b.type === "dynamical"));
    return all;
  }, [doc, palette.from, into]);
  const shown = useMemo(() => searchBoxes(entries, query), [entries, query]);
  const current = Math.min(active, Math.max(0, shown.length - 1));

  // Keep the panel inside the window (measured before the first paint). When it does not fit
  // below the point, it stands on the point instead (CSS `bottom`), so its bottom edge stays
  // there while typing shortens the list: it never floats away above the click.
  useLayoutEffect(() => {
    const r = panel.current?.getBoundingClientRect();
    if (!r) return;
    const left = Math.max(8, Math.min(palette.screen.x, window.innerWidth - r.width - 8));
    const y = palette.screen.y;
    if (y + r.height + 8 <= window.innerHeight) setPos({ left, top: y });
    else setPos({ left, bottom: Math.max(8, window.innerHeight - Math.max(y, r.height + 8)) });
  }, [palette.screen]);

  useEffect(() => input.current?.focus(), []);

  // A press outside closes the palette (capture phase: before the canvas sees it).
  useEffect(() => {
    const onDown = (e: PointerEvent): void => {
      if (!panel.current?.contains(e.target as Node)) close();
    };
    window.addEventListener("pointerdown", onDown, true);
    return () => window.removeEventListener("pointerdown", onDown, true);
  }, [close]);

  // Keep the highlighted option in view.
  useEffect(() => {
    document.getElementById(`${listId}-${current}`)?.scrollIntoView({ block: "nearest" });
  }, [current, listId]);

  const choose = (entry: Entry | undefined): void => {
    if (!entry) return;
    close();
    // The part of the patch on screen, in the patch's own units.
    const r = document.querySelector(".canvas")?.getBoundingClientRect();
    const a = r && screenToFlowPosition({ x: r.left, y: r.top });
    const b = r && screenToFlowPosition({ x: r.right, y: r.bottom });
    const view = a && b && { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y };
    addFromPalette(entry.type, palette.flow, palette.from, into, view);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>): void => {
    const go = (i: number): void => {
      e.preventDefault();
      if (shown.length > 0) setActive((i + shown.length) % shown.length);
    };
    if (e.key === "ArrowDown") go(current + 1);
    else if (e.key === "ArrowUp") go(current - 1);
    else if (e.key === "Home" && query === "") go(0);
    else if (e.key === "End" && query === "") go(shown.length - 1);
    else if (e.key === "Enter") {
      e.preventDefault();
      choose(shown[current]);
    } else if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };

  const label = into ? eds.intoCable(portName(into.from), portName(into.to)) : t.paletteLabel;
  const empty = into ? eds.noneFitsCable : palette.from ? t.paletteNoFit : t.paletteEmpty;
  return createPortal(
    <div
      ref={panel}
      className="quick-add popover"
      role="dialog"
      aria-label={label}
      style={{ ...pos, width: WIDTH, maxHeight: MAX_HEIGHT }}
    >
      {into && <p className="quick-add-into">{label}</p>}
      <input
        ref={input}
        className="quick-add-input"
        type="text"
        role="combobox"
        aria-expanded="true"
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={shown.length > 0 ? `${listId}-${current}` : undefined}
        aria-label={t.paletteLabel}
        placeholder={t.palettePlaceholder}
        spellCheck={false}
        autoComplete="off"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={onKeyDown}
      />
      <div className="quick-add-list" id={listId} role="listbox" aria-label={t.paletteLabel}>
        {shown.length === 0 && <div className="quick-add-empty">{empty}</div>}
        {shown.map((entry, i) => {
          const spec = BLOCK_SPECS[entry.type];
          return (
            // A listbox option is chosen with the pointer here and with Enter in the input.
            // biome-ignore lint/a11y/useKeyWithClickEvents: keys are handled by the combobox
            <div
              key={entry.type}
              id={`${listId}-${i}`}
              role="option"
              tabIndex={-1}
              aria-selected={i === current}
              className={`quick-add-option${i === current ? " active" : ""}`}
              onPointerEnter={() => setActive(i)}
              onClick={() => choose(entry)}
            >
              <span className="add-name">{entry.name}</span>
              <span className="add-blurb">
                {entry.through !== null
                  ? eds.through(labelOf(entry.through.input), labelOf(entry.through.output))
                  : entry.port !== null
                    ? `${t.paletteFor}: ${labelOf(entry.port)}`
                    : entry.blurb}
              </span>
              <span className="add-ports" aria-hidden="true">
                {spec.inputs.map((p) => (
                  <i key={`i${p.name}`} className={`dot dot-${p.type}`} />
                ))}
                <b>→</b>
                {spec.outputs.map((p) => (
                  <i key={`o${p.name}`} className={`dot dot-${p.type}`} />
                ))}
              </span>
            </div>
          );
        })}
      </div>
      <div className="quick-add-hint" aria-hidden="true">
        {t.paletteHint}
      </div>
    </div>,
    document.body,
  );
}
