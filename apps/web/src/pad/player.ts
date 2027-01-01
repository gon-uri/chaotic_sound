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

import { noteToMidi, type ParamValue, type PatchDocument } from "@chaotic-sound/engine";
import { create } from "zustand";
import { play, sendSetting, useAudioStore } from "../audio/engineBridge.ts";
import { getProbe } from "../audio/probes.ts";
import { soundText } from "../nowplaying/browse.ts";
import { pressNote, releaseNote } from "../play/performer.ts";
import { catalog, systemFacts } from "../store/catalog.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { roundSig } from "../ui/knobMath.ts";
import { midiToNote } from "../ui/notes.ts";
import { glideStep } from "./glide.ts";
import {
  type Axis,
  atOwnKey,
  homePoint,
  isOn,
  keptPad,
  keysStay,
  noteAt,
  ownValue,
  type PadSpec,
  type Point,
  padFor,
  placeOfKey,
  type Setting,
  settingsAt,
} from "./plan.ts";
import { presetOf } from "./presetOf.ts";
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
  /** The last key that was played, on a Keyboard box that keeps it (`keysStay`). */
  key: { box: string; note: number } | null;
}

const CENTRE: Point = { x: 0.5, y: 0.5 };
const EMPTY: PadState = { pad: null, at: CENTRE, touching: false, lit: [], key: null };
export const usePadStore = create<PadState>(() => EMPTY);

/** The finger as one of the performer's sources of notes. */
const SOURCE = "pad";
/** And the pad itself, when it brings a tune back to its own key. */
const HOME_SOURCE = "pad:home";
/** That key is held this long (ms): the engine must see it for at least one block of sound. */
const TAP_MS = 40;

/**
 * The pads of the patches that "Keep" has made, by their sound (so that Undo and Redo find
 * them): home is where the patch was kept (plan.ts, `keptPad`).
 */
const keptPads = new Map<string, PadSpec>();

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
/** A touch has asked for the sound, and it is on its way. */
let asked = false;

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

const isPlaying = (): boolean => useAudioStore.getState().playing;

/** The finger is at `at` (positions in [0, 1]; y grows upward). */
export function moveTo(at: Point): void {
  const { pad, touching, key: before } = usePadStore.getState();
  if (pad === null) return;
  const key = touching ? noteAt(pad, at) : null;
  usePadStore.setState({
    at,
    key: key !== null && keysStay(patch(), key.box) ? key : before,
  });
  for (const s of settingsAt(patch(), pad, at, knobDefault)) if (s.param === "note") tell(s);
  // After Stop a finger that is still down is silent until it comes down again: pressing a
  // key starts the sound, and a finger is never perfectly still.
  if (key !== null && (isPlaying() || asked)) pressNote(SOURCE, key.box, key.note);
  wake();
}

/** A finger comes down. An instrument answers: if the patch is stopped, it starts. */
export function touch(at: Point): void {
  usePadStore.setState({ touching: true });
  if (!isPlaying()) {
    asked = true;
    void play().finally(() => {
      asked = false;
    });
  }
  moveTo(at);
}

let tapped: ReturnType<typeof setTimeout> | undefined;

/** A Keyboard box that keeps its last key goes to `note`, without a finger. */
function tapKey(box: string, note: number): void {
  if (!isPlaying()) return; // Play starts every Keyboard box at its own note
  clearTimeout(tapped);
  pressNote(HOME_SOURCE, box, note);
  tapped = setTimeout(() => releaseNote(HOME_SOURCE), TAP_MS);
}

/** The Keyboard box of the pad, if its last key stays (`keysStay`). */
function tuneBox(): string | null {
  const { pad, at } = usePadStore.getState();
  const box = pad === null ? undefined : noteAt(pad, at)?.box;
  return box !== undefined && keysStay(patch(), box) ? box : null;
}

/**
 * The tune goes to the patch's own key. Also when the pad has not moved it: the computer keys
 * or the piano on the box may have, before the pad was opened.
 */
function giveBackKey(): void {
  const box = tuneBox();
  usePadStore.setState({ key: null });
  const own = box === null ? undefined : ownValue(patch(), box, "note", knobDefault);
  if (box !== null && typeof own === "string") tapKey(box, noteToMidi(own));
}

/**
 * When the pad opens on a tune that another keyboard has moved, the light is on that key, or on
 * the nearest one that the pad has.
 */
function findKey(): void {
  const { pad } = usePadStore.getState();
  const box = tuneBox();
  const sounding = box === null || !isPlaying() ? undefined : getProbe(box)?.values.note;
  if (pad === null || box === null || sounding === undefined) return;
  const note = Math.round(sounding);
  if (note === noteAt(pad, homePoint(pad))?.note) return;
  knobs = placeOfKey(pad, note);
  usePadStore.setState({ at: knobs, key: { box, note } });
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
  giveBackKey();
  moveTo(homePoint(pad));
}

export function toggleSwitch(index: number): void {
  const { pad, lit } = usePadStore.getState();
  if (pad === null || index >= pad.switches.length) return;
  const next = lit.map((on, i) => (i === index ? !on : on));
  usePadStore.setState({ lit: next });
  for (const s of switchSettings(pad, next)) tell(s);
}

/** The settings that are not the patch's own now, by box: what "Keep" would write. */
function moved(): Map<string, Record<string, ParamValue>> {
  const { pad, at, lit, key } = usePadStore.getState();
  const byBox = new Map<string, Record<string, ParamValue>>();
  if (pad === null) return byBox;
  const settings = [...settingsAt(patch(), pad, at, knobDefault), ...switchSettings(pad, lit)];
  if (key !== null) settings.push({ box: key.box, param: "note", value: midiToNote(key.note) });
  for (const s of settings) {
    const own = ownValue(patch(), s.box, s.param, knobDefault);
    // As tidy as a knob of the editor writes it.
    const value = typeof s.value === "number" ? roundSig(s.value, 4) : s.value;
    if (own === s.value || own === value) continue;
    // The same key under another name: the pad says A#3 where the patch says Bb3.
    if (s.param === "note" && noteToMidi(String(own)) === noteToMidi(String(value))) continue;
    byBox.set(s.box, { ...byBox.get(s.box), [s.param]: value });
  }
  return byBox;
}

/**
 * Is there something to keep? Not whenever the light has moved: another place in the home cell
 * of an axis of notes, for example, changes no setting.
 */
export const canKeep = (): boolean => moved().size > 0;

/** The pad for the patch that `keep` is writing, until `setUp` has it. */
let keeping: PadSpec | null = null;

/**
 * Write the sound of this moment into the patch: one undo step. Not while another preset is
 * being downloaded: the store would write it into that one, when it has come.
 */
export function keep(): boolean {
  const { pad, at } = usePadStore.getState();
  const byBox = moved();
  if (pad === null || byBox.size === 0) return false;
  if (usePatchStore.getState().waitingFor.length > 0) return false;
  const edits = [...byBox].map(([id, params]) => ({ op: "setParams" as const, id, params }));
  keeping = keptPad(patch(), pad, at, knobDefault);
  // The patch changes, so `startPad` sets the pad up anew: home is where the light is now.
  const done = usePatchStore.getState().editMany(edits);
  keeping = null;
  return done;
}

/** The pad of the patch as it is now, everything at home. */
function setUp(): void {
  const { doc, source, ready } = usePatchStore.getState();
  if (!ready) {
    // The tables of the patch's systems are on their way (ADR 0032).
    usePadStore.setState(EMPTY);
    return;
  }
  const sound = soundText(doc);
  if (keeping !== null) {
    const own = (axis: Axis): Axis => atOwnKey(doc, axis, knobDefault);
    keptPads.set(sound, { ...keeping, x: own(keeping.x), y: own(keeping.y) });
  }
  const written = PAD_SPECS[presetOf(doc, source)?.id ?? ""];
  const pad = keptPads.get(sound) ?? padFor(doc, written, knobDefault);
  knobs = pad === null ? CENTRE : homePoint(pad);
  const lit = pad === null ? [] : pad.switches.map((s) => isOn(doc, s, knobDefault));
  // A finger that is down stays down: its next move plays the new patch.
  usePadStore.setState({ pad, at: knobs, lit, key: null });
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
  findKey();
  const offs = [
    usePatchStore.subscribe((s, prev) => {
      if (s.doc === prev.doc && s.ready === prev.ready) return;
      releaseNote(SOURCE);
      // The same patch, changed ("Keep", or an Undo): the knobs take their new own values. A
      // new patch needs nothing: the engine forgets the settings with the old one.
      if (s.loads === prev.loads) {
        giveBack();
        giveBackKey();
      }
      sent.clear();
      setUp();
    }),
    // Play loads the patch into the engine, which forgets the settings: say them again.
    useAudioStore.subscribe((s, prev) => {
      if (s.playing && !prev.playing) {
        for (const x of sent.values()) sendSetting(x.box, x.param, x.value);
        const { key } = usePadStore.getState();
        if (key !== null) tapKey(key.box, key.note);
      }
    }),
  ];
  return () => {
    for (const off of offs) off();
    cancelAnimationFrame(frame);
    frame = 0;
    releaseNote(SOURCE);
    giveBack();
    if (usePadStore.getState().key !== null) giveBackKey();
    sent.clear();
    usePadStore.setState(EMPTY);
    running = false;
  };
}
