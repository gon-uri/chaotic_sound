/**
 * Editor state that is not part of the patch (ADR 0022): the selection, solo, the quick-add
 * palette, the minimap, the ports a dragged cable can land on, and short "flash" marks on
 * boxes a shortcut acted on. Nothing here is saved with the patch; the minimap switch is
 * remembered in localStorage.
 */

import type { CableJson } from "@chaotic-sound/engine";
import { create } from "zustand";
import { setOverlayOpen } from "../store/overlays.ts";
import { usePatchStore } from "../store/patchStore.ts";

const MINIMAP_KEY = "chaotic-sound:minimap";
/** Below this window width the minimap starts hidden (it would cover the boxes). */
const MINIMAP_MIN_WIDTH = 1000;
/** How long a box stays marked after a shortcut acted on it (the CSS animation's length). */
export const FLASH_MS = 700;

export interface Point {
  x: number;
  y: number;
}

/** Where a dragged cable started: an output (`source`) or an input (`target`) port. */
export interface CableStart {
  /** "block.port" */
  ref: string;
  side: "source" | "target";
}

export interface PaletteState {
  /** Where the palette opens on the screen (CSS pixels). */
  screen: Point;
  /** Where the new box lands in the patch (flow units). */
  flow: Point;
  /** Set when the palette was opened by dropping a cable on empty canvas. */
  from: CableStart | null;
  /** The cable the new box goes into (selected, or double-clicked), or absent. */
  into?: CableJson | null;
}

/** The "Connect to…" menu: a port's, or that of a cable dropped on a box with a choice. */
export interface PortMenuState extends CableStart {
  /** Set after a drop: only this box's ports, in a menu at this point of the screen. */
  drop?: { readonly box: string; readonly at: Point };
}

export interface EditorState {
  /** Selected boxes (block ids) and cables (edge ids "from->to"). */
  selection: ReadonlySet<string>;
  /** Soloed voices (transient, not saved). */
  solo: ReadonlySet<string>;
  palette: PaletteState | null;
  minimap: boolean;
  /** Ports where the cable being dragged may land: "block.port" refs. */
  candidates: ReadonlySet<string>;
  /** Boxes marked for a moment after a shortcut acted on them. */
  flashing: ReadonlySet<string>;
  /** Boxes whose "More" section is open: they are drawn above their neighbours. */
  expanded: ReadonlySet<string>;
  /** Offline render (WAV export) in progress: its progress in [0, 1], or null when idle. */
  exportProgress: number | null;
  /** The Help panel (with the cheat sheet), opened by its button or the ? key. */
  helpOpen: boolean;
  /**
   * Tap to connect (touch/connect.ts): the port tapped first, waiting for a second tap.
   * Its candidates are in `candidates`.
   */
  pending: CableStart | null;
  /** The port whose "Connect to…" menu is open (keyboard and screen readers), or null. */
  portMenu: PortMenuState | null;
  setPending: (start: CableStart | null, candidates?: ReadonlySet<string>) => void;
  setPortMenu: (start: PortMenuState | null) => void;
  setHelpOpen: (open: boolean) => void;
  setSelection: (ids: Iterable<string>) => void;
  /** Add or remove one id (React Flow reports selection changes one at a time). */
  toggleSelected: (id: string, on: boolean) => void;
  toggleSolo: (id: string) => void;
  openPalette: (p: PaletteState) => void;
  closePalette: () => void;
  setMinimap: (on: boolean) => void;
  setCandidates: (refs: ReadonlySet<string>) => void;
  flash: (ids: Iterable<string>) => void;
  setExpanded: (id: string, open: boolean) => void;
  setExportProgress: (p: number | null) => void;
}

function savedMinimap(): boolean {
  try {
    const v = globalThis.localStorage?.getItem(MINIMAP_KEY);
    if (v === "on") return true;
    if (v === "off") return false;
  } catch {
    // storage unavailable: use the default below
  }
  return (globalThis.innerWidth ?? 0) >= MINIMAP_MIN_WIDTH;
}

/** A copy of `set` with `id` added or removed. */
function withMember(set: ReadonlySet<string>, id: string, on: boolean): ReadonlySet<string> {
  if (set.has(id) === on) return set;
  const next = new Set(set);
  if (on) next.add(id);
  else next.delete(id);
  return next;
}

/**
 * The cable that is the whole selection ("from->to", fragment.ts `cableId`), or null. The
 * selection may still name a box that an undo took away: only what is in the patch counts.
 */
function selectedCable(selection: ReadonlySet<string>): CableJson | null {
  const { blocks, cables } = usePatchStore.getState().doc;
  if (blocks.some((b) => selection.has(b.id))) return null;
  const chosen = cables.filter((c) => selection.has(`${c.from}->${c.to}`));
  return chosen.length === 1 ? chosen[0]! : null;
}

let flashTimer: ReturnType<typeof setTimeout> | undefined;

export const useEditorStore = create<EditorState>((set, get) => ({
  selection: new Set(),
  solo: new Set(),
  palette: null,
  minimap: savedMinimap(),
  candidates: new Set(),
  flashing: new Set(),
  expanded: new Set(),
  exportProgress: null,
  helpOpen: false,
  pending: null,
  portMenu: null,
  setPending: (start, candidates) => set({ pending: start, candidates: candidates ?? new Set() }),
  setPortMenu: (start) => set({ portMenu: start }),
  setHelpOpen: (open) => set({ helpOpen: open }),
  setSelection: (ids) => set({ selection: new Set(ids) }),
  toggleSelected: (id, on) => set((s) => ({ selection: withMember(s.selection, id, on) })),
  toggleSolo: (id) => set((s) => ({ solo: withMember(s.solo, id, !s.solo.has(id)) })),
  openPalette: (p) => {
    setOverlayOpen("quick-add", true); // the global shortcuts stay quiet while it is open
    // While one cable is the whole selection, the new box goes into it.
    const into = p.from !== null ? null : (p.into ?? selectedCable(get().selection));
    set({ palette: { ...p, into } });
  },
  closePalette: () => {
    setOverlayOpen("quick-add", false);
    set({ palette: null });
  },
  setMinimap: (on) => {
    try {
      globalThis.localStorage?.setItem(MINIMAP_KEY, on ? "on" : "off");
    } catch {
      // remembering is a convenience only
    }
    set({ minimap: on });
  },
  setCandidates: (refs) => set({ candidates: refs }),
  flash: (ids) => {
    // Clear first, then set on the next frame, so the same box can flash twice in a row.
    set({ flashing: new Set() });
    const next = new Set(ids);
    const later = globalThis.requestAnimationFrame ?? ((f: () => void) => setTimeout(f, 16));
    later(() => set({ flashing: next }));
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      if (get().flashing === next) set({ flashing: new Set() });
    }, FLASH_MS);
  },
  setExpanded: (id, open) => set((s) => ({ expanded: withMember(s.expanded, id, open) })),
  setExportProgress: (p) => set({ exportProgress: p }),
}));

// A new patch (New, Open, a preset, a shared link) starts with nothing selected or soloed.
usePatchStore.subscribe((s, prev) => {
  if (s.loads !== prev.loads) {
    useEditorStore.setState({
      selection: new Set(),
      solo: new Set(),
      pending: null,
      portMenu: null,
      candidates: new Set(),
    });
  }
});
