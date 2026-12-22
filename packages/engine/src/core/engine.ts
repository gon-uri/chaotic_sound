/**
 * The engine: implements the driving port `EnginePort` (ADR 0011). Pure TypeScript — it
 * receives the patch and catalog as data and writes audio into caller-provided buffers.
 */

import type { Diagnostics, EnginePort, ProbeLayout, ProbeSlot } from "../ports.ts";
import { type BlockRuntime, createBlock } from "./blocks/index.ts";
import {
  CATALOG_FORMAT,
  CATALOG_VERSION,
  Catalog,
  type CatalogDocument,
  type CatalogEntry,
} from "./catalog.ts";
import { getSystem } from "./dsp/systems.ts";
import { cableFadeFrames, fadingRoute, liveLinks, type Route } from "./fades.ts";
import { compileGraph, type LoopStep, linkLeaders, prepareInput } from "./graph.ts";
import {
  applyEdit,
  type BlockJson,
  normalizePatch,
  type ParamValue,
  type PatchDocument,
  type PatchEdit,
  PatchError,
  validateParams,
} from "./patch.ts";
import { probeSize } from "./probe.ts";

export interface EngineOptions {
  /** Largest chunk processed at once (buffer size). 128 matches the AudioWorklet quantum. */
  readonly maxFrames?: number;
}

export class Engine implements EnginePort {
  readonly maxFrames: number;
  private doc: PatchDocument | null = null;
  private catalog: Catalog | null = null;
  private sampleRate = 48_000;
  private blocks = new Map<string, BlockRuntime>();
  /** What is played now: usually `plain`; for 10 ms after an edit, a route with ghosts. */
  private route: Route | null = null;
  /** The route of the patch itself, without cable fades (spec §6, core/fades.ts). */
  private plain: Route | null = null;
  private sink: BlockRuntime | null = null;
  /** Length of a cable fade, and samples left until the engine returns to `plain`. */
  private fadeFrames = 1;
  private fadeLeft = 0;
  /** Has anything been rendered since the last load or reset? (Else nothing has to fade.) */
  private sounding = false;
  private blockKeys = new Map<string, string>();
  // Live probes (ADR 0017).
  private probing = false;
  private layout: ProbeLayout = { version: 0, length: 0, blocks: [] };
  /** The blocks of `layout.blocks`, in the same order. */
  private probed: BlockRuntime[] = [];
  /**
   * Mutes (spec §6, "Performance state"): per block id, [gain now, gain wanted]. Only blocks
   * with an audio output have an entry. Numbers live in typed arrays so that process() can
   * update them without allocating.
   */
  private mutes = new Map<string, Float64Array>();

  constructor(options: EngineOptions = {}) {
    this.maxFrames = options.maxFrames ?? 1024;
    if (!(this.maxFrames >= 1)) throw new RangeError("maxFrames must be ≥ 1");
  }

  /** The current (normalized) patch document. */
  get patch(): PatchDocument | null {
    return this.doc;
  }

  /**
   * Replace the patch. Atomic: if the patch, the catalog or the sample rate is invalid, it
   * throws and the engine keeps playing the previous patch unchanged.
   */
  load(patch: PatchDocument, catalog: CatalogDocument | Catalog, sampleRate: number): void {
    if (!(Number.isFinite(sampleRate) && sampleRate > 0)) {
      throw new RangeError(`sampleRate must be a positive number, got ${sampleRate}`);
    }
    const cat = catalog instanceof Catalog ? catalog : new Catalog(catalog);
    this.install(normalizePatch(patch), cat, sampleRate, false);
  }

  /**
   * Grow the catalog of a loaded engine with the systems of `part` (ADR 0034). Only the
   * catalog changes: no block, graph, mute or probe layout is touched, so the sound goes on
   * exactly as before; the edit that names the new system comes afterwards, as usual.
   * Atomic: everything is checked before the new catalog replaces the old one.
   */
  addSystems(part: CatalogDocument): void {
    if (this.doc === null || this.catalog === null) throw new PatchError("no patch loaded");
    this.catalog = grownCatalog(this.catalog, part);
  }

  /**
   * Apply a structural edit. Blocks that the edit does not touch keep their state. A
   * `setParams` edit that only changes live settings (knobs, pitch settings) is applied
   * inside the running block, exactly like {@link setParam}. Atomic, like {@link load}.
   */
  edit(e: PatchEdit): void {
    if (this.doc === null || this.catalog === null) throw new PatchError("no patch loaded");
    if (e.op === "setParams" && this.setLive(e.id, e.params)) return;
    this.install(applyEdit(this.doc, e), this.catalog, this.sampleRate, true);
  }

  /**
   * Change one parameter (spec §6). Knobs (param, amp, gain, volume) and pitch settings are
   * applied live inside the running block, which keeps its state; any other setting
   * recreates the block. `null` restores the default.
   */
  setParam(blockId: string, name: string, value: ParamValue | null): void {
    this.edit({ op: "setParams", id: blockId, params: { [name]: value } });
  }

  /**
   * Try to apply `params` inside the running block. Returns false (changing nothing) when a
   * setting needs a new block. Throws PatchError on an invalid value, changing nothing.
   */
  private setLive(blockId: string, params: Readonly<Record<string, ParamValue | null>>): boolean {
    const doc = this.doc!;
    const index = doc.blocks.findIndex((b) => b.id === blockId);
    const entry = doc.blocks[index];
    const block = this.blocks.get(blockId);
    if (entry === undefined || block === undefined || block.setParam === undefined) return false;
    const old = (entry.params ?? {}) as Record<string, ParamValue>;
    const clean = validateParams(blockId, entry.type, { ...old, ...params }); // throws if invalid
    const names = Object.keys(params).filter((k) => clean[k] !== old[k]);
    const applied: string[] = [];
    try {
      for (const name of names) {
        if (!block.setParam(name, clean[name])) {
          rollback(block, applied, old);
          return false; // e.g. `system` or `seed`: the caller recreates the block
        }
        applied.push(name);
      }
    } catch {
      // A value was rejected against the block's partly updated settings (e.g. pitch_min
      // above the old pitch_max, or a note above Nyquist). Undo, then let the caller rebuild
      // the block from the final settings: that accepts a valid final document whatever the
      // key order, and rejects an invalid one with the block's own error, changing nothing.
      rollback(block, applied, old);
      return false;
    }
    const updated: BlockJson = { ...entry, params: clean };
    const blocks = doc.blocks.slice();
    blocks[index] = updated;
    this.doc = { ...doc, blocks };
    this.blockKeys.set(blockId, blockKey(updated));
    return true;
  }

  /**
   * Build blocks for `doc` (reusing unchanged ones when `reuse`, which keep their state),
   * compile the graph and reset the new blocks. Nothing is committed unless all succeed.
   */
  private install(doc: PatchDocument, catalog: Catalog, sampleRate: number, reuse: boolean): void {
    const ctx = { catalog, maxFrames: this.maxFrames };
    const next = new Map<string, BlockRuntime>();
    const keys = new Map<string, string>();
    const fresh: BlockRuntime[] = [];
    for (const b of doc.blocks) {
      const key = blockKey(b);
      const old = this.blocks.get(b.id);
      if (reuse && old !== undefined && this.blockKeys.get(b.id) === key) {
        next.set(b.id, old);
      } else {
        const block = createBlock(b, ctx);
        next.set(b.id, block);
        fresh.push(block);
      }
      keys.set(b.id, key);
    }
    const graph = compileGraph(doc, next, this.maxFrames);
    for (const block of fresh) block.reset(sampleRate); // new objects: safe if one throws
    for (const block of fresh) block.setProbing?.(this.probing);
    // Mutes belong to the block id: an edit keeps them (even when the block is rebuilt), a
    // load starts with none.
    const mutes = new Map<string, Float64Array>();
    const stepMutes = graph.steps.map(({ block }) => {
      if (block.main !== undefined || !block.spec.outputs.some((p) => p.type === "audio")) {
        return null; // the Output block, and blocks that only make control signals
      }
      const state = (reuse ? this.mutes.get(block.id) : undefined) ?? Float64Array.of(1, 1);
      mutes.set(block.id, state);
      return state;
    });
    const sounding = reuse && this.sounding;
    const fadeFrames = cableFadeFrames(sampleRate);
    const old = sounding ? this.route : null;
    const incoming = liveLinks(doc, next, old, sounding, fadeFrames);
    const plain: Route = { steps: graph.steps, mutes: stepMutes, incoming };
    // From here on nothing can fail: commit.
    const fading = old === null ? null : fadingRoute(plain, old, this.maxFrames, fadeFrames);
    this.catalog = catalog;
    this.sampleRate = sampleRate;
    this.doc = doc;
    this.blocks = next;
    this.blockKeys = keys;
    this.mutes = mutes;
    this.sink = graph.sink;
    this.plain = plain;
    this.route = fading?.route ?? plain;
    this.fadeLeft = fading?.frames ?? 0;
    this.fadeFrames = fadeFrames;
    this.sounding = sounding;
    for (const [block, links] of incoming) {
      // A Sum's `law` follows the number of its cables; it glides unless the box is new.
      block.setCables?.(links.length, sounding && !fresh.includes(block));
    }
    linkLeaders(doc, next); // the phase probe's leaders (after the commit: it changes blocks)
    this.updateProbeLayout();
  }

  /** Rebuild the probe layout after a load or edit; its version changes only if it changed. */
  private updateProbeLayout(): void {
    const probed: BlockRuntime[] = [];
    const slots: ProbeSlot[] = [];
    let offset = 0;
    for (const block of this.blocks.values()) {
      const info = block.probeInfo;
      if (info === undefined) continue; // e.g. a block type without a probe
      const trail = info.trailDim > 0;
      slots.push({
        id: block.id,
        type: block.type,
        names: info.names,
        offset,
        trailDim: info.trailDim,
        trailCapacity: info.trailCapacity,
        trailOffset: trail ? offset + info.names.length : -1,
      });
      probed.push(block);
      offset += probeSize(info);
    }
    this.probed = probed;
    if (JSON.stringify(slots) !== JSON.stringify(this.layout.blocks)) {
      this.layout = { version: this.layout.version + 1, length: offset, blocks: slots };
    }
  }

  setMuted(blockId: string, muted: boolean): void {
    const state = this.mutes.get(blockId);
    if (state !== undefined) state[1] = muted ? 0 : 1;
  }

  /**
   * Key events (spec §6): forwarded to the block's `noteOn` / `noteOff` hook, which only a
   * Keyboard box has. `?.` calls the method only if it exists (an optional hook), so an
   * unknown id or a box without keys is ignored.
   */
  noteOn(blockId: string, note: number): void {
    this.blocks.get(blockId)?.noteOn?.(note);
  }

  noteOff(blockId: string, note: number): void {
    this.blocks.get(blockId)?.noteOff?.(note);
  }

  /**
   * The buffer an output port writes into ("block.port"; for an audio port, its left
   * channel). It holds the latest chunk: read its first `n` values right after a
   * `process(n, …)` call with n ≤ maxFrames. For offline taps and tests; null if unknown.
   */
  outputBuffer(ref: string): Float64Array | null {
    const dot = ref.indexOf(".");
    const block = this.blocks.get(ref.slice(0, dot));
    if (dot < 0 || block === undefined) return null;
    const k = block.spec.outputs.findIndex((o) => o.name === ref.slice(dot + 1));
    return k < 0 ? null : block.outputs[k]![0]!;
  }

  /** Is this block muted (or fading out)? For adapters and tests. */
  isMuted(blockId: string): boolean {
    return this.mutes.get(blockId)?.[1] === 0;
  }

  setProbing(on: boolean): void {
    this.probing = on;
    for (const block of this.blocks.values()) block.setProbing?.(on);
  }

  probeLayout(): ProbeLayout {
    return this.layout;
  }

  readProbes(out: Float32Array | Float64Array): number {
    const layout = this.layout;
    if (out.length < layout.length) {
      throw new RangeError(`probe buffer too short: ${out.length} < ${layout.length}`);
    }
    const slots = layout.blocks;
    for (let k = 0; k < slots.length; k++) this.probed[k]!.readProbe!(out, slots[k]!.offset);
    return layout.version;
  }

  process(
    frames: number,
    left: Float32Array | Float64Array,
    right: Float32Array | Float64Array,
  ): void {
    let route = this.route;
    if (route === null) {
      left.fill(0, 0, frames);
      right.fill(0, 0, frames);
      return;
    }
    // Indexed loops over preallocated arrays: nothing here allocates (real-time safety).
    const fadeFrames = this.fadeFrames;
    if (frames > 0) this.sounding = true;
    const muteStep = 1 / (MUTE_FADE_S * this.sampleRate);
    const main = this.sink!.main!;
    const mainL = main[0]!;
    const mainR = main[1]!;
    let pos = 0;
    while (pos < frames) {
      const n = Math.min(this.maxFrames, frames - pos);
      const steps = route.steps;
      const stepMutes = route.mutes;
      for (let s = 0; s < steps.length; s++) {
        const step = steps[s]!;
        if (step.loop === null) {
          const wiring = step.wiring;
          const ins = step.inputs;
          for (let j = 0; j < wiring.length; j++) ins[j] = prepareInput(wiring[j]!, n, fadeFrames);
          step.block.process(n, ins);
        } else if (step.loopLead) {
          processLoop(step.loop, n); // a drive loop: all its members at once (ADR 0039)
        }
        // An unmuted block (gain 1, wanted 1) is not touched at all, so its samples stay
        // bit-identical to an engine without mutes.
        const mute = stepMutes[s]!; // `!`: stepMutes has one entry per step (it may be null)
        if (mute !== null && (mute[0] !== 1 || mute[1] !== 1)) {
          fadeOutputs(step.block, mute, n, muteStep);
        }
      }
      for (let i = 0; i < n; i++) {
        left[pos + i] = mainL[i]!;
        right[pos + i] = mainR[i]!;
      }
      pos += n;
      if (this.fadeLeft > 0) {
        // Cable fades (spec §6): once all have ended, go on without the ghosts. The rest of
        // this chunk already sounded the same (a cable at 0 adds nothing), so the output does
        // not depend on where the chunks end.
        this.fadeLeft = Math.max(0, this.fadeLeft - n);
        if (this.fadeLeft === 0) this.route = route = this.plain!;
      }
    }
  }

  reset(): void {
    if (this.fadeLeft > 0) {
      // Everything starts again at t = 0: drop the ghosts, every cable is at full gain.
      this.route = this.plain;
      this.fadeLeft = 0;
      for (const links of this.plain!.incoming.values()) {
        for (const link of links) if (link.fade !== null) link.fade[0] = link.fade[1]!;
      }
    }
    this.sounding = false;
    for (const block of this.blocks.values()) block.reset(this.sampleRate);
  }

  diagnostics(): Diagnostics {
    const out: Diagnostics = {};
    for (const [id, block] of this.blocks) {
      const d = block.diagnostics();
      if (Object.keys(d).length > 0) out[id] = d;
    }
    return out;
  }

  /** Runtime block by id (for adapters and tests). */
  block(id: string): BlockRuntime | undefined {
    return this.blocks.get(id);
  }
}

/** Prepare every member's inputs, then process the drive loop (spec v0.9 §4.2 step 6). */
function processLoop(ls: LoopStep, n: number): void {
  const steps = ls.steps;
  for (let k = 0; k < steps.length; k++) {
    const wiring = steps[k]!.wiring;
    const ins = steps[k]!.inputs;
    for (let j = 0; j < wiring.length; j++) ins[j] = prepareInput(wiring[j]!, n);
  }
  ls.loop.process(n);
}

/** A mute fades a block's audio out, and back in, over this many seconds (spec §6). */
export const MUTE_FADE_S = 0.005;

/**
 * Multiply the first `n` samples of every audio output of `block` (except `sync`) by the mute gain, which
 * moves in a straight line toward `mute[1]` (0 or 1) by `step` per sample and then stays.
 * `mute` is [gain now, gain wanted]; the gain reached is written back.
 */
function fadeOutputs(block: BlockRuntime, mute: Float64Array, n: number, step: number): void {
  const start = mute[0]!;
  const target = mute[1]!;
  const ports = block.spec.outputs;
  let gain = start;
  for (let k = 0; k < ports.length; k++) {
    // A voice's `sync` is its orbit, not a sound: muting a leader must not free its
    // followers (spec §6), so the mute leaves it alone.
    if (ports[k]!.type !== "audio" || ports[k]!.name === "sync") continue;
    const signal = block.outputs[k]!;
    for (let ch = 0; ch < signal.length; ch++) {
      const buffer = signal[ch]!;
      if (ch > 0 && buffer === signal[0]) continue; // one buffer used for both channels
      gain = start; // every channel follows the same ramp
      for (let i = 0; i < n; i++) {
        if (gain < target) gain = gain + step > target ? target : gain + step;
        else if (gain > target) gain = gain - step < target ? target : gain - step;
        buffer[i] = buffer[i]! * gain;
      }
    }
  }
  mute[0] = gain;
}

/**
 * Undo live changes already applied to `block`, newest first, so every intermediate state
 * is one the block has already been in (each was valid).
 */
function rollback(block: BlockRuntime, names: readonly string[], old: Record<string, ParamValue>) {
  for (let i = names.length - 1; i >= 0; i--) block.setParam?.(names[i]!, old[names[i]!]);
}

/**
 * A new Catalog holding the entries of `base` and those of `part` that `base` lacks (ADR
 * 0034). `base` is not modified (a caller may share it). Throws, changing nothing, if `part`
 * is not a catalog document of this version or if a new entry does not fit its system.
 */
function grownCatalog(base: Catalog, part: CatalogDocument): Catalog {
  const extra = new Catalog(part); // checks the format and the version, parses the tables
  const added: CatalogEntry[] = [];
  for (const [name, entry] of extra.entries) {
    if (base.entries.has(name)) continue; // already known: the first entry stays
    entry.checkAgainst(getSystem(name)); // the check a block makes when it is built
    added.push(entry);
  }
  if (added.length === 0) return base;
  // An empty catalog with base's metadata, filled with the entries. `entries` is typed
  // ReadonlyMap (read-only for users of a Catalog); this one is ours alone until returned.
  const grown = new Catalog({
    format: CATALOG_FORMAT,
    catalog_version: CATALOG_VERSION,
    metadata: { ...base.metadata },
    systems: {},
  });
  const entries = grown.entries as Map<string, CatalogEntry>;
  for (const [name, entry] of base.entries) entries.set(name, entry);
  for (const entry of added) entries.set(entry.name, entry);
  return grown;
}

/** Identity of a block's settings: a block is reused only while this stays the same. */
function blockKey(b: BlockJson): string {
  const params = b.params ?? {};
  const sorted = Object.keys(params)
    .sort()
    .map((k) => [k, params[k]]);
  return JSON.stringify([b.type, sorted]);
}
