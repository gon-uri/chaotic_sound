/**
 * The patch store: the patch JSON (spec §5) is the single source of truth. Every action
 * goes through the engine's own validation (`applyEdit` + a trial `Engine.load`), so the UI
 * can never hold a patch the engine would reject. Each accepted change is also emitted as
 * a message for the audio worklet (see audio/engineBridge.ts).
 *
 * The engine needs the tables of every system a patch names, and those download on demand
 * (ADR 0032). So:
 * - A change that names a system not downloaded yet (a preset, a share link, a box switched
 *   to another system) waits for it, then runs; the patch on screen stays as it was until
 *   then. If the download fails, the change is dropped with a message.
 * - At start the saved patch shows at once (`ready: false`), checked only by the rules that
 *   need no catalog; the full check runs when its systems arrive. Until then the boxes show
 *   a calm loading screen, and Play, export and the poster wait (`patchReady()`).
 * Invariant: once `ready`, every system the patch names is downloaded.
 */

import {
  applyEdit,
  BLOCK_SPECS,
  type BlockJson,
  type BlockType,
  checkAndOrder,
  diffPatch,
  Engine,
  normalizePatch,
  type ParamValue,
  type PatchDocument,
  type PatchEdit,
} from "@chaotic-sound/engine";
import type { ToWorklet } from "@chaotic-sound/engine/worklet/protocol";
import { create } from "zustand";
import { xt } from "../i18n/strings.ts";
import {
  catalog,
  catalogDocument,
  isLoaded,
  loadSystems,
  missingSystems,
  onCatalogChange,
  requestSystems,
  systemsOf,
} from "./catalog.ts";
import { gesture } from "./gesture.ts";
import { afterLoad, HISTORY_LIMIT, type HistoryEntry, pushed, samePatch } from "./history.ts";
import { startParams } from "./newBox.ts";
import { keepRefused, savedEdited, savedText, savePatch, tell } from "./savedPatch.ts";
import { ks, systemLabel } from "./strings.ts";

export interface Position {
  x: number;
  y: number;
}

type Listener = (msg: ToWorklet) => void;
const listeners = new Set<Listener>();

/** Subscribe to engine messages (the audio bridge does). Returns an unsubscribe function. */
export function onEngineMessage(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit(msg: ToWorklet): void {
  for (const fn of listeners) fn(msg);
}

/**
 * A trial engine that only validates (it never renders). `Engine.load` is atomic, so one
 * engine can be reused for every check: a rejected patch leaves it unchanged.
 */
const trial = new Engine({ maxFrames: 1 });

/** Full validation, exactly as the engine does it (throws PatchError). */
export function validatePatch(doc: PatchDocument): PatchDocument {
  const normalized = normalizePatch(doc);
  trial.load(normalized, catalog, 48_000);
  return normalized;
}

/**
 * The same verdict as `validatePatch(doc)` when `doc` differs from a valid patch only in
 * the parameters of block `blockId` (a knob tick). Cables and the graph do not depend on
 * parameters, so the engine only needs to build that block: we load it alone with an
 * Output box. The document rules still run on the whole patch (`normalizePatch`). About
 * 20× cheaper than `validatePatch` with 16 voices (0.06 ms instead of 1.1 ms in Chrome).
 */
export function validateParamChange(doc: PatchDocument, blockId: string): PatchDocument {
  const normalized = normalizePatch(doc);
  const block = normalized.blocks.find((b) => b.id === blockId);
  if (block === undefined) return validatePatch(doc);
  const blocks: BlockJson[] = [block];
  if (block.type !== "output") {
    // The patch's own Output id never equals blockId (ids are unique).
    const out = normalized.blocks.find((b) => b.type === "output");
    blocks.push({ id: out?.id ?? `${blockId}_out`, type: "output" });
  }
  trial.load({ format: doc.format, version: doc.version, blocks, cables: [] }, catalog, 48_000);
  return normalized;
}

/**
 * Can the engine apply `edits` one after the other, starting from `from`? Each step must be
 * a valid graph, because the worklet applies (and validates) every edit on its own.
 */
function stepsAreValid(from: PatchDocument, edits: readonly PatchEdit[]): boolean {
  try {
    let doc = from;
    for (const e of edits) {
      doc = applyEdit(doc, e);
      checkAndOrder(doc);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * The editor's own data of each block (`ui`: position, mute) is not an undo step, like the
 * position of a box: an undo restores the patch, but blocks that exist before and after keep
 * their current `ui`. So undoing a knob turn never moves a box back or unmutes it.
 */
function keepUi(current: PatchDocument, restored: PatchDocument): PatchDocument {
  const uiOf = new Map(current.blocks.map((b) => [b.id, b.ui]));
  const blocks = restored.blocks.map((b) => {
    if (!uiOf.has(b.id)) return b;
    const ui = uiOf.get(b.id);
    const { ui: _old, ...rest } = b; // `_old` is dropped: `rest` is the block without `ui`
    return ui === undefined ? rest : { ...rest, ui };
  });
  return { ...restored, blocks };
}

/**
 * Tell the engine to go from `from` to `to` (undo, redo). If every intermediate patch is
 * valid, send the few edits that differ, so unchanged boxes keep playing; otherwise reload.
 */
function emitTransition(from: PatchDocument, to: PatchDocument): void {
  const edits = diffPatch(from, to);
  if (!stepsAreValid(from, edits)) {
    emit({ type: "load", patch: to, catalog: catalogDocument });
    return;
  }
  for (const edit of edits) emit({ type: "edit", edit });
}

export function defaultPatch(): PatchDocument {
  return {
    format: "chaotic-sound-patch",
    version: 0,
    blocks: [
      { id: "osc1", type: "dynamical", params: { system: "rossler" }, ui: { x: 80, y: 120 } },
      { id: "out", type: "output", params: {}, ui: { x: 460, y: 140 } },
    ],
    cables: [{ from: "osc1.out", to: "out.in" }],
  };
}

/**
 * Id prefixes for new boxes ("osc1", "mod2", …). A type without an entry (for example one
 * added to the engine later) uses its own name without underscores ("filter1").
 */
const ID_PREFIX: Readonly<Record<string, string>> = {
  modulator: "mod",
  dynamical: "osc",
  sum: "mix",
  control_sum: "csum",
  output: "out",
  filter: "flt",
  delay: "dly",
  reverb: "rev",
  keyboard: "keys",
  envelope: "env",
  chaos: "chaos",
  sample_hold: "hold",
  quantizer: "quant",
  noise: "noise",
  ringmod: "ring",
};

export function freshId(doc: PatchDocument, type: BlockType): string {
  const prefix = ID_PREFIX[type] ?? type.replace(/_/g, "");
  for (let i = 1; ; i++) {
    const id = `${prefix}${i}`;
    if (!doc.blocks.some((b) => b.id === id)) return id;
  }
}

/** A block's `ui` as an object we can spread (`ui` is free-form JSON in the patch format). */
export function uiObject(ui: unknown): Record<string, unknown> {
  return ui !== null && typeof ui === "object" && !Array.isArray(ui)
    ? (ui as Record<string, unknown>)
    : {};
}

/** The text of the saved patch, until it passed the engine's full check (`settle`). */
let uncheckedText: string | null = savedText();

/**
 * The saved patch (else the default one), checked by the document rules only: the full check
 * needs the tables of its systems, which arrive later (see `settle`). A patch the rules refuse
 * is kept aside (savedPatch.ts), never lost.
 */
function loadSaved(): PatchDocument {
  if (uncheckedText !== null) {
    try {
      return normalizePatch(JSON.parse(uncheckedText) as PatchDocument);
    } catch (e) {
      return replaceRefused(uncheckedText, e);
    }
  }
  return normalizePatch(defaultPatch());
}

/** Keep the text of a refused patch, and start again from the default one. */
function replaceRefused(text: string, why: unknown): PatchDocument {
  uncheckedText = null;
  const fresh = normalizePatch(defaultPatch());
  // Not kept (storage full): the saved text stays where it is until the first change.
  if (keepRefused(text, (why as Error).message)) savePatch(fresh, false);
  return fresh;
}

/** Where a whole patch came from: the "now playing" card reads it (batch 5). */
export interface PatchSource {
  readonly kind: "preset" | "lesson" | "file" | "link" | "new";
  /** The preset's or lesson's id, or the file's name. */
  readonly id?: string;
}

export interface PatchState {
  doc: PatchDocument;
  /** Where the patch came from, or null (restored from the last visit). */
  source: PatchSource | null;
  /**
   * False at start, until the tables of the patch's systems have arrived and the patch
   * passed the engine's full check. See the comment at the top of this file.
   */
  ready: boolean;
  /** Systems that a change waits for (downloading); the status bar names them. */
  waitingFor: readonly string[];
  /** Incremented when a whole patch is loaded (the canvas re-fits the view). */
  loads: number;
  /** Has the visitor changed the patch since it was loaded? */
  edited: boolean;
  /** Undo steps, oldest first, and redo steps, next first (history.ts). */
  past: readonly HistoryEntry[];
  future: readonly HistoryEntry[];
  /** The visitor's own undo steps while a lesson has the patch. */
  aside: readonly HistoryEntry[] | null;
  error: string | null;
  /**
   * Load a whole patch (validated). It is an undo step that brings back the patch it
   * replaces, with its source (ADR 0049); lessons keep out of the history. `own`: it is
   * the visitor's own patch, brought back after a lesson.
   */
  load: (doc: PatchDocument, source?: PatchSource | null, own?: boolean) => void;
  /** Apply a structural edit (validated). Returns false and sets `error` if rejected. */
  edit: (edit: PatchEdit) => boolean;
  /**
   * Apply several edits as one change: validated as a whole (all or nothing), one undo
   * step, and the engine receives the edits in order (or one reload if a step in between
   * would not be a valid patch). Paste, duplicate and "drop a cable on empty space" use it.
   */
  editMany: (edits: readonly PatchEdit[]) => boolean;
  /** Change one parameter (knob or setting). */
  setParam: (blockId: string, name: string, value: ParamValue | null) => void;
  /** Add a block of `type` at `pos`, with the editor's start settings; returns its id. */
  addBlock: (type: BlockType, pos: Position) => string | null;
  /** Move a block in the editor (UI only; not sent to the engine). */
  moveBlock: (blockId: string, pos: Position) => void;
  /** Move several blocks at once (UI only), e.g. nudging the selection with the arrows. */
  moveBlocks: (positions: ReadonlyMap<string, Position>) => void;
  /**
   * Merge `fields` into a block's `ui` object (UI only, saved, not an undo step and not sent
   * to the engine). The mute switch lives there (`ui.muted`, see editor/mutes.ts).
   */
  setBlockUi: (blockId: string, fields: Readonly<Record<string, unknown>>) => void;
  undo: () => void;
  redo: () => void;
  /** Undo as far as `entry`, a step of `past`, and that step too. Nothing if it is gone. */
  undoTo: (entry: HistoryEntry) => void;
  /**
   * The visitor went on working on a patch that a lesson left: from now on it is theirs, so
   * the history that was put aside continues with it.
   */
  adopt: () => void;
  clearError: () => void;
}

export const usePatchStore = create<PatchState>((set, get) => {
  const commit = (next: PatchDocument, msg: ToWorklet | null, coalesceKey?: string): void => {
    const { doc, source, edited, past } = get();
    // Date.now(): milliseconds since 1970, like Python's time.time() * 1000.
    const coalesce = gesture.continues(coalesceKey, Date.now()) && past.length > 0;
    set({
      doc: next,
      ready: true, // `next` passed the full check
      past: coalesce ? past : pushed(past, { doc, source, edited, step: "edit" }),
      edited: true,
      future: [],
      error: null,
    });
    savePatch(next, true);
    if (msg) emit(msg);
  };

  /** One step back (`past` → `future`) or forward: the same work in the two directions. */
  const travel = (direction: "undo" | "redo"): void => {
    if (waitForSystems(null, () => travel(direction))) return;
    const { doc, source, edited, past, future } = get();
    const entry = direction === "undo" ? past[past.length - 1] : future[0];
    if (entry === undefined) return;
    // The systems of a replaced patch may never have arrived (it was left while loading).
    if (waitForSystems(entry.doc, () => travel(direction))) return;
    gesture.end();
    const isLoad = entry.step === "load";
    // The step seen from its other side: it leads back to the patch on screen now.
    const here: HistoryEntry = { doc, source, edited, step: entry.step };
    const steps =
      direction === "undo"
        ? { past: past.slice(0, -1), future: [here, ...future] }
        : { past: [...past, here], future: future.slice(1) };
    let next: PatchDocument;
    try {
      // Across a load the two patches have nothing in common, even where box ids agree.
      next = isLoad ? validatePatch(entry.doc) : keepUi(doc, entry.doc);
    } catch (e) {
      // Only a patch that was replaced before its first full check can fail here: keep its
      // text, and take the step out of the history.
      keepRefused(JSON.stringify(entry.doc), (e as Error).message);
      set(direction === "undo" ? { past: steps.past } : { future: steps.future });
      return;
    }
    set((st) => ({
      ...steps,
      doc: next,
      source: entry.source,
      edited: entry.edited,
      ready: true,
      error: null,
      loads: isLoad ? st.loads + 1 : st.loads, // the canvas fits the view to the patch
    }));
    savePatch(next, entry.edited);
    if (isLoad) emit({ type: "load", patch: next, catalog: catalogDocument });
    else emitTransition(doc, next);
  };

  /** Counts `load` calls, so that a patch whose systems arrive late never replaces a newer one. */
  let loadCount = 0;

  // Changes that wait for systems run later, in the order they were asked for: while one
  // waits, every later change waits behind it (a lesson's "load this patch, then turn that
  // knob" must not turn the knob of the old patch). `queue` is the chain of waiting
  // changes; it never rejects, so one failure does not block the ones after it.
  let queue: Promise<void> = Promise.resolve();
  let queued = 0;
  /** True while a waiting change runs, so it does not queue behind the ones after it. */
  let replaying = false;
  /** Systems that the waiting change which runs now turned out to need as well. */
  let unmet: readonly string[] | null = null;

  /** Run a waiting change. Returns the systems it still needs, or null when it is done. */
  const replay = (retry: () => void): readonly string[] | null => {
    unmet = null;
    replaying = true;
    try {
      retry();
    } finally {
      replaying = false;
    }
    return unmet;
  };

  /**
   * If `doc` names systems that are not downloaded yet, or other changes are waiting: queue
   * `retry` (which runs the whole action again, on the patch as it is then) behind them,
   * download the systems, and return true. Otherwise return false: the caller goes on at
   * once. `doc` null: the action needs no system (moving a box), only its turn.
   */
  const waitForSystems = (doc: PatchDocument | null, retry: () => void): boolean => {
    const missing = doc === null ? [] : missingSystems(doc);
    if (missing.length === 0 && (queued === 0 || replaying)) return false;
    if (replaying) {
      // It keeps its turn: its place in the queue downloads these and runs it again.
      unmet = missing;
      return true;
    }
    queued++;
    const show = (names: readonly string[]): void =>
      set((st) => ({ waitingFor: [...new Set([...st.waitingFor, ...names])] }));
    const hide = (names: readonly string[]): void =>
      set((st) => ({ waitingFor: st.waitingFor.filter((n) => !names.includes(n)) }));
    show(missing);
    // `async () => {…}` is a function that may `await`; `queue.then(f)` runs it after the
    // previous waiting change.
    queue = queue.then(async () => {
      try {
        let needed: readonly string[] | null = missing;
        while (needed !== null) {
          const names: readonly string[] = needed;
          show(names);
          try {
            await loadSystems(names);
          } catch {
            const failed = names.filter((n) => !isLoaded(n));
            set({ error: ks.changeFailed(failed.map(systemLabel).join(", ")) });
            return;
          } finally {
            hide(names);
          }
          needed = replay(retry);
        }
      } finally {
        queued--;
      }
    });
    return true;
  };

  const first = loadSaved();
  return {
    doc: first,
    source: null,
    edited: savedEdited() && !samePatch(first, normalizePatch(defaultPatch())),
    ready: false,
    waitingFor: [],
    loads: 0,
    past: [],
    future: [],
    aside: null,
    error: null,

    load: (doc, source = null, own = false) => {
      const mine = ++loadCount;
      try {
        if (
          waitForSystems(
            normalizePatch(doc),
            () => mine === loadCount && get().load(doc, source, own),
          )
        ) {
          return;
        }
        const next = validatePatch(doc);
        gesture.end();
        const { replacedWork, ...history } = afterLoad(get(), get(), next, source, own);
        set((st) => ({ ...history, doc: next, ready: true, error: null, loads: st.loads + 1 }));
        savePatch(next, history.edited);
        emit({ type: "load", patch: next, catalog: catalogDocument });
        const entry = history.past.at(-1); // `at(-1)`: the last one, like `past[-1]` in Python
        if (replacedWork && entry) tell({ kind: "replaced", entry });
      } catch (e) {
        set({ error: (e as Error).message });
      }
    },

    edit: (e) => {
      if (waitForSystems(null, () => get().edit(e))) return true; // others are waiting
      try {
        const applied = applyEdit(get().doc, e);
        if (waitForSystems(applied, () => get().edit(e))) return true;
        const next = validatePatch(applied);
        commit(next, { type: "edit", edit: e });
        return true;
      } catch (err) {
        set({ error: (err as Error).message });
        return false;
      }
    },

    editMany: (edits) => {
      if (edits.length === 0) return true;
      if (waitForSystems(null, () => get().editMany(edits))) return true;
      const before = get().doc;
      try {
        let doc = before;
        for (const e of edits) doc = applyEdit(doc, e);
        if (waitForSystems(doc, () => get().editMany(edits))) return true;
        const next = validatePatch(doc);
        commit(next, null);
        if (stepsAreValid(before, edits)) {
          for (const edit of edits) emit({ type: "edit", edit });
        } else {
          emit({ type: "load", patch: next, catalog: catalogDocument });
        }
        return true;
      } catch (err) {
        set({ error: (err as Error).message });
        return false;
      }
    },

    setParam: (blockId, name, value) => {
      if (waitForSystems(null, () => get().setParam(blockId, name, value))) return;
      const { doc } = get();
      const block = doc.blocks.find((b) => b.id === blockId);
      if (block === undefined) return;
      // Nothing changes: no undo step that undoes nothing.
      // (null puts back the default: nothing to do for a parameter that was never set.)
      if (block.params?.[name] === (value ?? undefined)) return;
      try {
        const applied = applyEdit(doc, { op: "setParams", id: blockId, params: { [name]: value } });
        if (waitForSystems(applied, () => get().setParam(blockId, name, value))) return;
        const next = validateParamChange(applied, blockId);
        commit(next, { type: "setParam", blockId, name, value }, `${blockId}.${name}`);
      } catch (err) {
        set({ error: (err as Error).message });
      }
    },

    addBlock: (type, pos) => {
      // Waiting changes first; the id is then chosen on the patch as it will be.
      if (waitForSystems(null, () => get().addBlock(type, pos))) return null;
      const { doc } = get();
      if (type === "output" && doc.blocks.some((b) => b.type === "output")) {
        set({ error: xt.oneOutput });
        return null;
      }
      const id = freshId(doc, type);
      const block: BlockJson = { id, type, params: startParams(type), ui: { x: pos.x, y: pos.y } };
      return get().edit({ op: "addBlock", block }) ? id : null;
    },

    moveBlock: (blockId, pos) => get().moveBlocks(new Map([[blockId, pos]])),

    moveBlocks: (positions) => {
      if (waitForSystems(null, () => get().moveBlocks(positions))) return;
      const { doc } = get();
      const blocks = doc.blocks.map((b) => {
        const pos = positions.get(b.id);
        // Keep the other fields of `ui` (the mute switch): spread the old object first.
        return pos ? { ...b, ui: { ...uiObject(b.ui), x: pos.x, y: pos.y } } : b;
      });
      const next = { ...doc, blocks };
      set({ doc: next });
      savePatch(next, get().edited);
    },

    setBlockUi: (blockId, fields) => {
      if (waitForSystems(null, () => get().setBlockUi(blockId, fields))) return;
      const { doc } = get();
      if (!doc.blocks.some((b) => b.id === blockId)) return;
      const blocks = doc.blocks.map((b) =>
        b.id === blockId ? { ...b, ui: { ...uiObject(b.ui), ...fields } } : b,
      );
      const next = { ...doc, blocks };
      set({ doc: next });
      savePatch(next, get().edited);
    },

    undo: () => travel("undo"),
    redo: () => travel("redo"),

    undoTo: (entry) => {
      if (waitForSystems(null, () => get().undoTo(entry))) return;
      const at = get().past.indexOf(entry); // -1 when it is not there: then nothing
      const steps = at < 0 ? 0 : get().past.length - at;
      for (let i = 0; i < steps; i++) get().undo();
    },

    adopt: () => {
      const { source, past, aside } = get();
      if (source?.kind !== "lesson" || aside === null) return;
      set({ past: [...aside, ...past].slice(-HISTORY_LIMIT), aside: null, edited: true });
    },

    clearError: () => set({ error: null }),
  };
});

/**
 * The full check of the patch shown at start, once its systems are here (it was shown
 * before, checked by the document rules only). A patch the engine refuses is replaced by
 * the default one and kept aside, as a corrupt saved patch is. Runs whenever a system arrives.
 */
function settle(): void {
  const { doc, ready } = usePatchStore.getState();
  if (ready || missingSystems(doc).length > 0) return;
  let next: PatchDocument;
  try {
    next = validatePatch(doc);
  } catch (e) {
    next = replaceRefused(uncheckedText ?? JSON.stringify(doc), e);
    usePatchStore.setState((st) => ({ doc: next, edited: false, loads: st.loads + 1 }));
    requestSystems(systemsOf(next));
    settle(); // at once if its systems are here already
    return;
  }
  uncheckedText = null;
  // No message for the engine: it receives the patch when Play starts (after patchReady).
  usePatchStore.setState({ doc: next, ready: true });
}

onCatalogChange(settle);
requestSystems(systemsOf(usePatchStore.getState().doc)); // the first download starts here
settle(); // at once when they are here already (in tests, which load every system first)

/**
 * Download `names`, naming those not here yet in the status bar meanwhile ("Loading
 * Aizawa…"). For a change that must wait outside the store's actions (a share link).
 */
export async function loadSystemsShown(names: readonly string[]): Promise<void> {
  const missing = names.filter((n) => !isLoaded(n));
  const add = (st: PatchState) => ({ waitingFor: [...new Set([...st.waitingFor, ...missing])] });
  const remove = (st: PatchState) => ({
    waitingFor: st.waitingFor.filter((n) => !missing.includes(n)),
  });
  usePatchStore.setState(add);
  try {
    await loadSystems(names);
  } finally {
    usePatchStore.setState(remove);
  }
}

/**
 * Resolves when the patch is `ready` (its systems downloaded and the patch checked); rejects
 * if a download fails. Play, export and the poster wait for it.
 */
export async function patchReady(): Promise<void> {
  for (;;) {
    const { doc, ready } = usePatchStore.getState();
    if (ready) return;
    await loadSystems(systemsOf(doc));
    settle();
    if (usePatchStore.getState().ready) return;
    // The patch changed meanwhile (the default one replaced a refused patch): go again.
  }
}

/**
 * The size of a box on the canvas, in flow units (pixels at zoom 1), as the automatic
 * layout assumes it. The faces in `nodes/` have fixed row heights, so these numbers are
 * close to the real ones; `test/layout.test.ts` checks that boxes never overlap.
 * Unknown types (the generic face) grow with their number of parameters and inputs.
 */
export function boxSize(type: BlockType): { width: number; height: number } {
  switch (type) {
    case "dynamical":
      return { width: 272, height: 495 };
    case "modulator":
      return { width: 232, height: 224 };
    case "sum":
    case "control_sum":
      return { width: 212, height: 190 };
    case "output":
      return { width: 248, height: 284 };
    case "filter":
      return { width: 236, height: 340 };
    case "delay":
      return { width: 236, height: 392 };
    case "reverb":
      return { width: 236, height: 408 };
    case "keyboard":
      return { width: 280, height: 400 };
    case "envelope":
      return { width: 236, height: 290 };
    case "chaos":
      return { width: 280, height: 470 };
    case "sample_hold":
      return { width: 236, height: 220 };
    case "quantizer":
      return { width: 236, height: 330 };
    case "noise":
      return { width: 236, height: 270 };
    case "ringmod":
      return { width: 236, height: 285 };
    default: {
      // Looked up by name, so this branch also covers types added to the engine later.
      const specs: Readonly<Record<string, (typeof BLOCK_SPECS)[BlockType] | undefined>> =
        BLOCK_SPECS;
      const spec = specs[type as string];
      const params = spec ? Object.keys(spec.params).length : 0;
      const inputs = spec ? spec.inputs.length : 0;
      return { width: 236, height: 96 + 50 * (params + inputs) };
    }
  }
}

/**
 * Extra height of a voice whose drive input has a cable: the Coupling knob, the variable
 * with its hint and the lock meter open under the Drive row (nodes/couplingFace.tsx).
 */
export const DRIVE_OPEN_HEIGHT = 155;

/**
 * Extra height when that cable comes from another voice's Sync: the Step row (two pendulums,
 * the interval and a hint, nodes/stepFace.tsx, ADR 0041).
 */
export const STEP_ROW_HEIGHT = 52;

/**
 * Extra height of a voice on its route to chaos (range "route"): the diagram, its words and
 * the ladder under the Param row (nodes/routeFace.tsx, ADR 0040). A system without a route
 * shows none, but the layout cannot tell before its tables arrive: it keeps the room.
 */
export const ROUTE_OPEN_HEIGHT = 150;

/** The size of one box of a patch: its type's size, plus what its cables and range open. */
export function blockSize(doc: PatchDocument, b: BlockJson): { width: number; height: number } {
  const size = boxSize(b.type);
  if (b.type !== "dynamical") return size;
  let height = size.height;
  const drive = doc.cables.find((c) => c.to === `${b.id}.drive`);
  if (drive !== undefined) {
    height += DRIVE_OPEN_HEIGHT;
    const [from, port] = drive.from.split(".");
    const voice = doc.blocks.some((x) => x.id === from && x.type === "dynamical");
    if (port === "sync" && voice) height += STEP_ROW_HEIGHT;
  }
  if (b.params?.range === "route") height += ROUTE_OPEN_HEIGHT;
  return { width: size.width, height };
}

/** Horizontal and vertical gaps between automatically placed boxes. */
const GAP_X = 90;
const GAP_Y = 40;
/** A column of boxes taller than this wraps into a second column (two dynamical boxes fit). */
const MAX_COLUMN = 1040; // two voices (2 × 495 + 40)

const isLoopCable = (x: { from: string; to: string }): boolean =>
  x.from.endsWith(".sync") && x.to.endsWith(".drive");

/**
 * Is cable `c` part of a drive loop (spec v0.9, ADR 0039): a `sync → drive` cable whose
 * leader is driven, through a chain of such cables, by its follower? A `drive` takes one
 * cable, so the chain is followed backward from the leader without branching.
 */
export function inDriveLoop(doc: PatchDocument, c: { from: string; to: string }): boolean {
  if (!isLoopCable(c)) return false;
  const follower = c.to.slice(0, c.to.indexOf("."));
  let at = c.from.slice(0, c.from.indexOf("."));
  for (let k = 0; k < doc.blocks.length; k++) {
    const into = doc.cables.find((x) => isLoopCable(x) && x.to === `${at}.drive`);
    if (into === undefined) return false;
    at = into.from.slice(0, into.from.indexOf("."));
    if (at === follower) return true;
  }
  return false;
}

/**
 * Positions for every block: its saved `ui` position, or an automatic left-to-right layout
 * by signal flow (column = longest path from a source block), for patches without positions.
 * Boxes in a column are stacked by their real heights (`boxSize`), a column is as wide as
 * its widest box, and a column that gets too tall wraps, so boxes never overlap.
 */
export function layout(doc: PatchDocument): Map<string, Position> {
  const depth = new Map<string, number>();
  const parents = new Map<string, string[]>(doc.blocks.map((b) => [b.id, []]));
  for (const c of doc.cables) {
    if (inDriveLoop(doc, c)) continue; // voices that pull each other share a column
    const src = c.from.slice(0, c.from.indexOf("."));
    const dst = c.to.slice(0, c.to.indexOf("."));
    parents.get(dst)?.push(src);
  }
  const visit = (id: string, seen: Set<string>): number => {
    const known = depth.get(id);
    if (known !== undefined) return known;
    if (seen.has(id)) return 0; // cycles are rejected elsewhere (drive loops are skipped); be safe
    seen.add(id);
    const d = Math.max(-1, ...(parents.get(id) ?? []).map((p) => visit(p, seen))) + 1;
    depth.set(id, d);
    return d;
  };
  const out = new Map<string, Position>();
  // Pass 1: the column (depth in the signal flow) of every block that needs a position.
  const columns = new Map<number, BlockJson[]>();
  for (const b of doc.blocks) {
    const ui = b.ui as Partial<Position> | undefined;
    if (ui && typeof ui.x === "number" && typeof ui.y === "number") {
      out.set(b.id, { x: ui.x, y: ui.y });
      continue;
    }
    const col = visit(b.id, new Set());
    columns.set(col, [...(columns.get(col) ?? []), b]);
  }
  // Pass 2: a column taller than MAX_COLUMN is split into side-by-side sub-columns, so a
  // chord of many voices becomes a grid instead of a tower. Boxes of one column never feed
  // each other (they have the same depth), so the signal still flows left to right.
  const nCols = Math.max(-1, ...columns.keys()) + 1;
  const stacks: BlockJson[][] = [];
  for (let c = 0; c < nCols; c++) {
    let current: BlockJson[] = [];
    let h = 0;
    for (const b of columns.get(c) ?? []) {
      const bh = blockSize(doc, b).height;
      if (current.length > 0 && h + GAP_Y + bh > MAX_COLUMN) {
        stacks.push(current);
        current = [];
        h = 0;
      }
      h += (current.length > 0 ? GAP_Y : 0) + bh;
      current.push(b);
    }
    if (current.length > 0) stacks.push(current);
  }
  const heightOf = (stack: BlockJson[]): number =>
    stack.reduce((h, b) => h + blockSize(doc, b).height + GAP_Y, -GAP_Y);
  const tallest = Math.max(0, ...stacks.map(heightOf));
  // Pass 3: place the stacks left to right, each centred vertically on the tallest.
  let x = 40;
  for (const stack of stacks) {
    let y = 40 + Math.max(0, (tallest - heightOf(stack)) / 2);
    for (const b of stack) {
      out.set(b.id, { x, y: Math.round(y) });
      y += blockSize(doc, b).height + GAP_Y;
    }
    x += Math.max(...stack.map((b) => boxSize(b.type).width)) + GAP_X;
  }
  return out;
}

/** Free space kept around a box that the Add menu places. */
const ADD_MARGIN = 24;
/** The Add menu looks for a free spot on a grid of this pitch (flow units). */
const ADD_STEP = 40;

/** A rectangle in flow units (the part of the canvas that is on screen, for `freeSpot`). */
export interface ViewRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Where to put a new box of `type`: the free spot nearest to `wanted` (its top-left corner),
 * so a box from the Add menu never lands on top of another. Candidates lie on a grid around
 * `wanted`, up to 1200 units away. A spot where the whole box is inside `view` (what the
 * user sees) wins over a nearer one outside it. If every candidate is taken: `wanted`.
 * `size`: for a box that will be larger than its type's size (`blockSize`).
 */
export function freeSpot(
  doc: PatchDocument,
  type: BlockType,
  wanted: Position,
  view?: ViewRect,
  size: { width: number; height: number } = boxSize(type),
): Position {
  const placed = layout(doc);
  const taken = doc.blocks.map((b) => ({
    ...(placed.get(b.id) ?? { x: 0, y: 0 }),
    ...blockSize(doc, b),
  }));
  const free = (p: Position): boolean =>
    taken.every(
      (r) =>
        p.x + size.width + ADD_MARGIN <= r.x ||
        r.x + r.width + ADD_MARGIN <= p.x ||
        p.y + size.height + ADD_MARGIN <= r.y ||
        r.y + r.height + ADD_MARGIN <= p.y,
    );
  const visible = (p: Position): boolean =>
    view !== undefined &&
    p.x >= view.x &&
    p.y >= view.y &&
    p.x + size.width <= view.x + view.width &&
    p.y + size.height <= view.y + view.height;
  /** The nearest free candidate that passes `also`, or null. */
  const nearest = (also: (p: Position) => boolean): Position | null => {
    let best: Position | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (let i = -30; i <= 30; i++) {
      for (let j = -30; j <= 30; j++) {
        const distance = i * i + j * j;
        if (distance >= bestDistance) continue;
        const p = { x: wanted.x + i * ADD_STEP, y: wanted.y + j * ADD_STEP };
        if (also(p) && free(p)) {
          best = p;
          bestDistance = distance;
        }
      }
    }
    return best;
  };
  return nearest(visible) ?? nearest(() => true) ?? wanted;
}
