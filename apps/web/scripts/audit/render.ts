/**
 * The audit's patches and renders (ADR 0036): which patches there are, which of them wait
 * for keys, what pitch a one-voice patch asks for, and an offline render that plays the
 * key phrase and honours the editor's mute switches (`ui.muted`, as the editor does).
 *
 * Runs in Node (the audit script) and in Vitest (the guard test). The engine is the same
 * core the browser's audio worklet runs.
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  type BlockJson,
  type CatalogDocument,
  Engine,
  noteToHz,
  type PatchDocument,
} from "@chaotic-sound/engine";
import { phraseEvents } from "../../src/booth/phrase.ts";

export type Group = "preset" | "lesson" | "demo";

export interface AuditPatch {
  /** Unique across groups: "preset/play_me", "lesson/in_tune", "demo/01_voice_lorenz". */
  key: string;
  group: Group;
  /** The file name without ".json". */
  name: string;
  /** Path from the repository root. */
  file: string;
  patch: PatchDocument;
}

/** Where each group lives, from the repository root. */
export const GROUP_DIRS: Record<Group, string> = {
  preset: "apps/web/src/presets/patches",
  lesson: "apps/web/src/lessons/patches",
  demo: "examples/patches",
};

/** Every patch of the three folders, presets first. */
export function collectPatches(repoRoot: string): AuditPatch[] {
  const out: AuditPatch[] = [];
  for (const group of ["preset", "lesson", "demo"] as const) {
    const dir = GROUP_DIRS[group];
    for (const f of readdirSync(join(repoRoot, dir)).sort()) {
      if (!f.endsWith(".json")) continue;
      const name = f.slice(0, -5);
      const patch = JSON.parse(readFileSync(join(repoRoot, dir, f), "utf8")) as PatchDocument;
      out.push({ key: `${group}/${name}`, group, name, file: `${dir}/${f}`, patch });
    }
  }
  return out;
}

const blocks = (p: PatchDocument): readonly BlockJson[] => p.blocks ?? [];
const cables = (p: PatchDocument) => p.cables ?? [];

/** Does the patch have a Keyboard box? (Whether it *waits* for keys needs a render.) */
export function hasKeyboard(p: PatchDocument): boolean {
  return blocks(p).some((b) => b.type === "keyboard");
}

/**
 * The note a patch with exactly one voice asks for, in Hz: one Dynamical box whose pitch
 * no cable moves, no Keyboard and no Ring modulator (which moves every partial). Null for
 * any other patch: chords, melodies and duets have no single pitch to check.
 */
export function expectedPitch(p: PatchDocument): number | null {
  const voices = blocks(p).filter((b) => b.type === "dynamical");
  if (voices.length !== 1) return null;
  if (blocks(p).some((b) => b.type === "keyboard" || b.type === "ringmod")) return null;
  const v = voices[0]!;
  if (cables(p).some((c) => c.to === `${v.id}.pitch`)) return null;
  const note = typeof v.params?.note === "string" ? v.params.note : "A3";
  const cents = typeof v.params?.cents === "number" ? v.params.cents : 0;
  return noteToHz(note, cents);
}

export interface RenderOptions {
  seconds: number;
  sampleRate: number;
  /** Chunk size; the output must not depend on it (spec §6). */
  blockSize?: number;
  /** Play the key phrase (src/booth/phrase.ts) on every Keyboard box. */
  keys?: boolean;
}

export interface Render {
  left: Float64Array;
  right: Float64Array;
  diagnostics: Record<string, Record<string, number>>;
  /** Wall-clock milliseconds of the render alone. */
  ms: number;
}

/**
 * An offline render as the editor would play it: boxes whose mute switch is on (`ui.muted`)
 * are muted with the engine's performance mute (spec §6), and with `keys` every Keyboard
 * box gets the phrase on exact frames.
 */
export function renderPatch(
  patch: PatchDocument,
  catalog: CatalogDocument,
  opts: RenderOptions,
): Render {
  const fs = opts.sampleRate;
  const frames = Math.round(opts.seconds * fs);
  const blockSize = opts.blockSize ?? 512;
  const t0 = performance.now();
  const engine = new Engine({ maxFrames: blockSize });
  engine.load(patch, catalog, fs);
  for (const b of blocks(patch)) {
    const ui = b.ui as { muted?: unknown } | undefined;
    if (ui?.muted === true && b.type !== "output") engine.setMuted(b.id, true);
  }
  const keyboards = blocks(patch)
    .filter((b) => b.type === "keyboard")
    .map((b) => b.id);
  const events =
    opts.keys === true && keyboards.length > 0
      ? phraseEvents(opts.seconds).map((e) => ({ ...e, frame: Math.round(e.at * fs) }))
      : [];
  const left = new Float64Array(frames);
  const right = new Float64Array(frames);
  let next = 0;
  let pos = 0;
  while (pos < frames) {
    while (next < events.length && events[next]!.frame <= pos) {
      const e = events[next++]!;
      for (const id of keyboards) {
        if (e.type === "noteOn") engine.noteOn(id, e.note);
        else engine.noteOff(id, e.note);
      }
    }
    let n = Math.min(blockSize, frames - pos);
    if (next < events.length) n = Math.min(n, events[next]!.frame - pos);
    engine.process(n, left.subarray(pos, pos + n), right.subarray(pos, pos + n));
    pos += n;
  }
  const diagnostics = engine.diagnostics() as Record<string, Record<string, number>>;
  return { left, right, diagnostics, ms: performance.now() - t0 };
}

/** A patch waits for keys when it has a Keyboard and its first two seconds are silent. */
export function waitsForKeys(patch: PatchDocument, catalog: CatalogDocument): boolean {
  if (!hasKeyboard(patch)) return false;
  const r = renderPatch(patch, catalog, { seconds: 2, sampleRate: 48_000 });
  return r.left.every((v) => v === 0) && r.right.every((v) => v === 0);
}

/** Bit-for-bit equality of two renders (determinism, spec §6). */
export function identical(a: Render, b: Render, frames: number): boolean {
  for (let i = 0; i < frames; i++) {
    if (!Object.is(a.left[i], b.left[i]) || !Object.is(a.right[i], b.right[i])) return false;
  }
  return true;
}
