/**
 * The pad in action: where the finger is, which switches are lit, and the settings sent to the
 * running engine (ADR 0053).
 *
 * This is performance state, like the keys and the mutes (spec §6): the patch is not changed,
 * nothing becomes an undo step and nothing is saved. Leaving the Play view gives every knob
 * back its own value. Only "Keep" writes the present settings into the patch, as one undo step.
 *
 * The engine forgets these settings when a patch is loaded (Play, another preset), so they are
 * sent again after that: `sent` remembers what the engine was told.
 */

import type { ParamValue, PatchDocument } from "@chaotic-sound/engine";
import { create } from "zustand";
import { play, sendSetting, useAudioStore } from "../audio/engineBridge.ts";
import { pressNote, releaseNote } from "../play/performer.ts";
import { catalog, systemFacts } from "../store/catalog.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { glideStep } from "./glide.ts";
import {
  homePoint,
  isOn,
  noteAt,
  ownValue,
  type PadSpec,
  type Point,
  padFor,
  type Setting,
  settingsAt,
} from "./plan.ts";
import { PAD_SPECS } from "./specs/index.ts";

export interface PadState {
  /** The pad of the patch on screen, or null when nothing in it can be moved. */
  pad: PadSpec | null;
  /** Where the finger is, or was last. */
  at: Point;
  /** A finger (or the mouse button) is down. */
  touching: boolean;
  /** One per switch of `pad`. */
  lit: readonly boolean[];
}

const CENTRE: Point = { x: 0.5, y: 0.5 };
const EMPTY: PadState = { pad: null, at: CENTRE, touching: false, lit: [] };
export const usePadStore = create<PadState>(() => EMPTY);

/** The finger as one of the performer's sources of notes. */
const SOURCE = "pad";

/** The catalog's knob position for a box that does not set `param`. */
function knobDefault(system: string, onRoute: boolean): number {
  return onRoute ? catalog.get(system).forRange("route").uDefault : systemFacts(system).uDefault;
}

const patch = (): PatchDocument => usePatchStore.getState().doc;

/** What the engine was told, by "box.param"; a setting that is not here is the patch's own. */
const sent = new Map<string, Setting>();
/** Where the knobs are: they follow `at` with a glide. */
let knobs: Point = CENTRE;
let frame = 0;
let last = 0;
let running = false;

function tell(s: Setting): void {
  const key = `${s.box}.${s.param}`;
  const before = sent.get(key)?.value ?? ownValue(patch(), s.box, s.param, knobDefault);
  const same =
    typeof before === "number" && typeof s.value === "number"
      ? Math.abs(before - s.value) < 1e-5 * Math.max(1, Math.abs(s.value))
      : before === s.value;
  if (same) return;
  sent.set(key, s);
  sendSetting(s.box, s.param, s.value);
}

/** The settings of the switches as they are lit now. */
function switchSettings(pad: PadSpec, lit: readonly boolean[]): Setting[] {
  return pad.switches.flatMap((sw, i) =>
    sw.sets.map((t) => ({ box: t.box, param: t.param, value: lit[i] ? t.on : t.off })),
  );
}

/** One animation frame: the knobs come closer to the finger. */
function tick(now: number): void {
  const { pad, at } = usePadStore.getState();
  if (pad === null) {
    frame = 0;
    return;
  }
  knobs = glideStep(knobs, at, now - last);
  last = now;
  // Steps of notes do not glide: `moveTo` has sent the note under the finger already.
  for (const s of settingsAt(patch(), pad, knobs, knobDefault)) if (s.param !== "note") tell(s);
  frame = knobs.x === at.x && knobs.y === at.y ? 0 : requestAnimationFrame(tick);
}

function wake(): void {
  if (frame !== 0) return;
  last = performance.now();
  frame = requestAnimationFrame(tick);
}

/** The finger is at `at` (positions in [0, 1]; y grows upward). */
export function moveTo(at: Point): void {
  const { pad, touching } = usePadStore.getState();
  if (pad === null) return;
  usePadStore.setState({ at });
  for (const s of settingsAt(patch(), pad, at, knobDefault)) if (s.param === "note") tell(s);
  const key = touching ? noteAt(pad, at) : null;
  if (key !== null) pressNote(SOURCE, key.box, key.note);
  wake();
}

/** A finger comes down. An instrument answers: if the patch is stopped, it starts. */
export function touch(at: Point): void {
  usePadStore.setState({ touching: true });
  moveTo(at);
  if (!useAudioStore.getState().playing) void play();
}

/** The finger leaves. The knobs stay where they are; a key is released. */
export function lift(): void {
  releaseNote(SOURCE);
  usePadStore.setState({ touching: false });
}

/** Everything back to the patch's own sound: the pad and the switches. */
export function goHome(): void {
  const { pad } = usePadStore.getState();
  if (pad === null) return;
  const lit = pad.switches.map((s) => isOn(patch(), s, knobDefault));
  usePadStore.setState({ lit });
  for (const s of switchSettings(pad, lit)) tell(s);
  moveTo(homePoint(pad));
}

export function toggleSwitch(index: number): void {
  const { pad, lit } = usePadStore.getState();
  if (pad === null || index >= pad.switches.length) return;
  const next = lit.map((on, i) => (i === index ? !on : on));
  usePadStore.setState({ lit: next });
  for (const s of switchSettings(pad, next)) tell(s);
}

/** Is the sound the patch's own (nothing moved, no switch changed)? */
export function isHome(s: PadState): boolean {
  if (s.pad === null) return true;
  const home = homePoint(s.pad);
  return (
    s.at.x === home.x &&
    s.at.y === home.y &&
    s.pad.switches.every((sw, i) => isOn(patch(), sw, knobDefault) === s.lit[i])
  );
}

/** The settings that are not the patch's own now, by box: what "Keep" would write. */
function moved(): Map<string, Record<string, ParamValue>> {
  const { pad, at, lit } = usePadStore.getState();
  const byBox = new Map<string, Record<string, ParamValue>>();
  if (pad === null) return byBox;
  const settings = [...settingsAt(patch(), pad, at, knobDefault), ...switchSettings(pad, lit)];
  for (const s of settings) {
    if (ownValue(patch(), s.box, s.param, knobDefault) === s.value) continue;
    byBox.set(s.box, { ...byBox.get(s.box), [s.param]: s.value });
  }
  return byBox;
}

/**
 * Is there something to keep? Not the same as `isHome`: a key that was played, or another
 * place in the home cell of an axis of notes, moves the light but no setting.
 */
export const canKeep = (): boolean => moved().size > 0;

/** Write the sound of this moment into the patch: one undo step. */
export function keep(): boolean {
  const byBox = moved();
  if (byBox.size === 0) return false;
  const edits = [...byBox].map(([id, params]) => ({ op: "setParams" as const, id, params }));
  if (!usePatchStore.getState().editMany(edits)) return false;
  return true; // the patch has changed, so `startPad` sets the pad up anew, at home
}

/** The pad of the patch as it is now, everything at home. */
function setUp(): void {
  const { doc, source, ready } = usePatchStore.getState();
  if (!ready) {
    // The tables of the patch's systems are on their way (ADR 0032).
    usePadStore.setState(EMPTY);
    return;
  }
  const written = source?.kind === "preset" ? PAD_SPECS[source.id ?? ""] : undefined;
  const pad = padFor(doc, written, knobDefault);
  knobs = pad === null ? CENTRE : homePoint(pad);
  const lit = pad === null ? [] : pad.switches.map((s) => isOn(doc, s, knobDefault));
  usePadStore.setState({ pad, at: knobs, lit, touching: false });
}

/** Every setting that was moved goes back to the patch's own value. */
function giveBack(): void {
  for (const s of sent.values()) {
    const own = ownValue(patch(), s.box, s.param, knobDefault);
    if (own !== undefined) sendSetting(s.box, s.param, own);
  }
}

/**
 * Begin (the Play view opens). Returns the function that ends it: notes off, every knob back
 * to the patch's own value.
 */
export function startPad(): () => void {
  if (running) return () => {};
  running = true;
  sent.clear();
  setUp();
  const offs = [
    usePatchStore.subscribe((s, prev) => {
      if (s.doc === prev.doc && s.ready === prev.ready) return;
      releaseNote(SOURCE);
      // The same patch, changed ("Keep", or an Undo): the knobs take their new own values. A
      // new patch needs nothing: the engine forgets the settings with the old one.
      if (s.loads === prev.loads) giveBack();
      sent.clear();
      setUp();
    }),
    // Play loads the patch into the engine, which forgets the settings: say them again.
    useAudioStore.subscribe((s, prev) => {
      if (s.playing && !prev.playing) {
        for (const x of sent.values()) sendSetting(x.box, x.param, x.value);
      }
    }),
  ];
  return () => {
    for (const off of offs) off();
    cancelAnimationFrame(frame);
    frame = 0;
    releaseNote(SOURCE);
    giveBack();
    sent.clear();
    usePadStore.setState(EMPTY);
    running = false;
  };
}
