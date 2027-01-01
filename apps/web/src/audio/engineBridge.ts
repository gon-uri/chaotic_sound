/**
 * Audio bridge (driving adapter of the engine, ADR 0011): owns the AudioContext and the
 * AudioWorkletNode that runs the engine core, and forwards the store's messages to it.
 */

import type { ParamValue, ProbeLayout } from "@chaotic-sound/engine";
import type { FromWorklet, ToWorklet } from "@chaotic-sound/engine/worklet/protocol";
import {
  DEFAULT_PROBE_FPS,
  decodeProbeFrame,
  PROCESSOR_NAME,
  RING_OUT_S,
} from "@chaotic-sound/engine/worklet/protocol";
import processorUrl from "@chaotic-sound/engine/worklet?worker&url";
import { create } from "zustand";
import { useEditorStore } from "../editor/editorStore.ts";
import { effectiveMutes } from "../editor/mutes.ts";
import { xt } from "../i18n/strings.ts";
import { catalogDocument, systemsOf } from "../store/catalog.ts";
import { onEngineMessage, patchReady, usePatchStore } from "../store/patchStore.ts";
import { ks } from "../store/strings.ts";
import { clearProbes, fadeLevels, getProbe, onProbeFrame, publishProbes } from "./probes.ts";
import { engineRate } from "./sampleRate.ts";
import { WorkletCatalog } from "./workletCatalog.ts";

export interface AudioState {
  playing: boolean;
  sampleRate: number | null;
  seconds: number;
  diagnostics: Record<string, Record<string, number>>;
  error: string | null;
}

export const useAudioStore = create<AudioState>(() => ({
  playing: false,
  sampleRate: null,
  seconds: 0,
  diagnostics: {},
  error: null,
}));

let ctx: AudioContext | null = null;
let node: AudioWorkletNode | null = null;
let analyser: AnalyserNode | null = null;

/**
 * `?mute` in the page address keeps the engine running but sends silence to the speakers
 * (the analyser and the probes still see the sound). For tests and unattended checks.
 */
const MUTED = new URLSearchParams(globalThis.location?.search ?? "").has("mute");

/**
 * With `?mute` (tests only), the end-to-end tests can read the live probes: they check that
 * a voice keeps running while another one changes (e2e/catalog.spec.ts). Two functions on
 * the page's global object; nothing else is exposed, and never without `?mute`.
 */
if (MUTED) {
  (globalThis as { chaoticSoundProbes?: unknown }).chaoticSoundProbes = { getProbe, onProbeFrame };
}

/**
 * The master output as the Web Audio analyser sees it (waveform and spectrum of the final
 * mix), or `null` before the first Play. Displays poll it inside requestAnimationFrame.
 */
export function getAnalyser(): AnalyserNode | null {
  return analyser;
}
/**
 * The running audio graph (after the first Play): the context and the engine's node, for
 * the recorder (recorder.ts), which taps the engine before the master gain.
 */
export function audioGraph(): { ctx: AudioContext; engine: AudioWorkletNode } | null {
  return ctx !== null && node !== null && !dead ? { ctx, engine: node } : null;
}

/** Set when the processor crashed: the next Play builds a new context and node. */
let dead = false;

/**
 * Has the engine been given a patch? `prepareAudio` makes it without one: until the first Play
 * sends the whole patch, everything else is about nothing and is dropped. So an early message
 * is no error, and choosing another preset does not start the sound by itself.
 */
let loaded = false;

/**
 * The number of the last patch sent to the engine, and of the last one it has answered. While
 * they differ a patch is on its way: the engine fades the old one out before it takes the new
 * one. Its probe frames are then about the old patch, and boxes of both often have the same id:
 * a display would draw the old orbit as the new one's. So those frames are dropped.
 */
let sentLoad = 0;
let answeredLoad = 0;

function send(msg: ToWorklet): void {
  if (msg.type === "load") {
    msg = { ...msg, id: ++sentLoad };
    clearProbes();
  }
  if (loaded || msg.type === "probe") node?.port.postMessage(msg);
}

/**
 * A key pressed or released on a Keyboard box (performance state, spec §6): never part of
 * the patch, never an undo step. play/performer.ts decides what to send; before the first
 * Play there is no worklet and the message is dropped (the performer sends the held notes
 * again once the engine has loaded the patch).
 */
export function sendNote(type: "noteOn" | "noteOff", blockId: string, note: number): void {
  send({ type, blockId, note });
}

/**
 * Move a setting of the running engine and not of the patch (the Play view's pad, ADR 0053):
 * performance state too. `null` is the setting's default. The engine forgets it on `load`.
 */
export function sendSetting(blockId: string, name: string, value: ParamValue | null): void {
  send({ type: "setParam", blockId, name, value });
}

// ---------------------------------------------------------------------------------------
// Live probes (ADR 0017): the worklet sends a frame about 30 times a second while playing;
// we decode it into the probe store (probes.ts) and give its buffer back for reuse.

/** Layout of the frames (which box and value sits where), sent by the worklet on change. */
let probeLayout: ProbeLayout | null = null;
/** True while we asked the worklet for frames. */
let probing = false;

/** A page must stay hidden this long before probing pauses (a brief blip changes nothing). */
const HIDDEN_PAUSE_MS = 1000;
/** True once the page has been hidden for HIDDEN_PAUSE_MS. */
let hiddenForLong = false;
let hiddenTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * After Stop the engine rings out for 600 ms (ADR 0046). `playing` is false at once, so the
 * button answers, but the probe frames go on until the worklet says `silent`. The timer is
 * for a worklet that cannot answer (the browser suspended the audio).
 */
let ringing = false;
let ringTimer: ReturnType<typeof setTimeout> | undefined;

function setRinging(on: boolean): void {
  clearTimeout(ringTimer);
  ringing = on;
  if (on) ringTimer = setTimeout(() => setRinging(false), RING_OUT_S * 1000 + 400);
  updateProbing();
}

/** Probe while something sounds and the page is visible (a hidden tab draws nothing). */
function updateProbing(): void {
  const on = node !== null && (useAudioStore.getState().playing || ringing) && !hiddenForLong;
  if (on === probing) return;
  probing = on;
  send({ type: "probe", enabled: on, framesPerSecond: DEFAULT_PROBE_FPS });
  if (!on) clearProbes();
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    clearTimeout(hiddenTimer);
    if (document.hidden) {
      // Pausing restarts the trails, so wait: browsers report "hidden" for an instant on
      // some window operations (and when a tool takes a screenshot).
      hiddenTimer = setTimeout(() => {
        hiddenForLong = true;
        updateProbing();
      }, HIDDEN_PAUSE_MS);
    } else {
      hiddenForLong = false;
      updateProbing();
    }
  });
}

function onProbeMessage(m: Extract<FromWorklet, { type: "probeLayout" | "probeFrame" }>): void {
  if (m.type === "probeLayout") {
    probeLayout = m.layout;
    return;
  }
  // A frame that was already on its way when probing stopped is dropped.
  const wanted = probing && answeredLoad === sentLoad;
  if (wanted && probeLayout !== null && m.version === probeLayout.version) {
    publishProbes(fadeLevels(decodeProbeFrame(probeLayout, m.frame), m.gain));
  }
  // Give the buffer back (transferred, not copied): the worklet reuses it for a later frame.
  const back: ToWorklet = { type: "probeBuffer", frame: m.frame };
  node?.port.postMessage(back, [m.frame.buffer]);
}

/**
 * An AudioContext at the engine's rate (sampleRate.ts): the device's rate, divided by a whole
 * number when the device runs faster than 96 kHz. The browser converts to the device rate.
 */
async function createContext(): Promise<AudioContext> {
  preferPlaybackSession();
  const first = new AudioContext({ latencyHint: "interactive" }); // at the device's rate
  // Resume now, while we are still inside the tap or click that called play(): Safari on
  // iPhone starts audio only from code that runs during the gesture, not after an `await`.
  void first.resume();
  const rate = engineRate(first.sampleRate);
  if (rate === first.sampleRate) return first;
  await first.close();
  try {
    return new AudioContext({ latencyHint: "interactive", sampleRate: rate });
  } catch {
    // A browser that cannot run at the rate we asked for: use the device's rate after all.
    return new AudioContext({ latencyHint: "interactive" });
  }
}

// ---------------------------------------------------------------------------------------
// Mute and solo (spec §6 "Performance state", ADR 0022). The engine forgets every mute on
// `load`, so after each load we send the whole set again; between loads we send only the
// changes. `sentMutes` is what the engine has been told.

let sentMutes: ReadonlySet<string> = new Set();
let syncQueued = false;

function wantedMutes(): ReadonlySet<string> {
  return effectiveMutes(usePatchStore.getState().doc, useEditorStore.getState().solo);
}

/** Tell the engine about every mute (right after a load, when it has none). */
function sendAllMutes(): void {
  sentMutes = wantedMutes();
  for (const id of sentMutes) send({ type: "mute", blockId: id, muted: true });
}

/** Send only what changed since the last message. */
function syncMutes(): void {
  const next = wantedMutes();
  for (const id of sentMutes) if (!next.has(id)) send({ type: "mute", blockId: id, muted: false });
  for (const id of next) if (!sentMutes.has(id)) send({ type: "mute", blockId: id, muted: true });
  sentMutes = next;
}

/**
 * Sync after the current task: a store change is announced before its engine edit is sent
 * (a pasted muted box must exist in the engine before it can be muted). A microtask runs
 * after the code that changed the store, and before any audio is rendered.
 */
function queueSync(): void {
  if (syncQueued) return;
  syncQueued = true;
  queueMicrotask(() => {
    syncQueued = false;
    syncMutes();
  });
}

usePatchStore.subscribe(queueSync);
useEditorStore.subscribe((s, prev) => {
  if (s.solo !== prev.solo) queueSync();
});

// ---------------------------------------------------------------------------------------
// The catalog in the worklet (ADR 0032, ADR 0034). The engine there gets its catalog with
// each `load` and keeps it for the edits that follow. Systems download on demand, so a
// later edit can name a system the worklet was never given: then we first send those
// systems (`addSystems`), then the edit. Nothing restarts: only the box whose system
// changed gets a new block, as with any system change.

const workletCatalog = new WorkletCatalog();

/** Load the store's patch into the worklet, with every system downloaded so far. */
function sendLoad(): void {
  loaded = true;
  send({ type: "load", patch: usePatchStore.getState().doc, catalog: catalogDocument });
  workletCatalog.loaded(catalogDocument);
  sendAllMutes();
}

// Forward every accepted patch change to the worklet (if it is running).
onEngineMessage((msg) => {
  if (!loaded) return; // Play sends the patch as it is then
  if (msg.type !== "load" && node !== null) {
    // The store sends an edit after it has updated its patch, and only once every system
    // that patch names is downloaded (its queue waits for them): send the ones the worklet
    // lacks first.
    const add = workletCatalog.before(systemsOf(usePatchStore.getState().doc), catalogDocument);
    if (add !== null) send(add);
  }
  send(msg);
  if (msg.type === "load") {
    workletCatalog.loaded(msg.catalog);
    sendAllMutes();
  }
  // A removed block's mute is forgotten by the engine: forget it here too.
  if (msg.type === "edit" && msg.edit.op === "removeBlock") {
    const id = msg.edit.id;
    sentMutes = new Set([...sentMutes].filter((x) => x !== id));
  }
});

/**
 * iPhone and iPad: ask for a "playback" audio session, so the sound plays even when the
 * ring/silent switch is on silent, like a music app (Safari 16.4 and later; elsewhere
 * `navigator.audioSession` does not exist and nothing happens).
 */
function preferPlaybackSession(): void {
  const nav = globalThis.navigator as Navigator & { audioSession?: { type: string } };
  try {
    if (nav?.audioSession) nav.audioSession.type = "playback";
  } catch {
    // an older browser that refuses: the default session is fine
  }
}

/** The start in progress, if any. */
let starting: Promise<void> | null = null;
/** The preparation in progress, if any (`prepareAudio`). */
let preparing: Promise<void> | null = null;

/**
 * Browsers allow `resume()` only in answer to the visitor, so every tap and key press on the
 * page wakes the sound if it should be running and is not. Two cases:
 * - a phone suspended the audio while the patch "plays" (a call, the screen locked, another
 *   app took the sound);
 * - the sound was asked for when a finger came *down* (the pad, a piano key). An iPhone counts
 *   only the finger that *lifts* as an answer, so the start waits for that.
 */
function wakeOnGesture(): void {
  const wanted = starting !== null || preparing !== null || useAudioStore.getState().playing;
  if (wanted && ctx !== null && ctx.state !== "running") void ctx.resume();
}
for (const gesture of ["pointerdown", "pointerup", "touchend", "keydown"]) {
  globalThis.addEventListener?.(gesture, wakeOnGesture, true);
}

/**
 * Get the sound ready without playing: the audio context and the engine in its worklet. Called
 * in a tap that leads to an instrument (opening the pad), it lets the first touch sound at
 * once, on an iPhone too, where that touch alone could not start the audio.
 */
export function prepareAudio(): Promise<void> {
  preparing ??= makeGraph().finally(() => {
    preparing = null;
  });
  return preparing;
}

/**
 * Start the sound. Starting takes a moment (the browser loads the worklet), and a second
 * call in that moment, such as a piano key pressed just after Play, must not run ahead of
 * the first one: it gets the same promise.
 */
export function play(): Promise<void> {
  starting ??= start().finally(() => {
    starting = null;
  });
  return starting;
}

/** The audio context and the engine's node, made once (and again after the engine died). */
async function makeGraph(): Promise<void> {
  if (dead && ctx !== null) {
    void ctx.close(); // the old node can never play again
    ctx = null;
    node = null;
    analyser = null;
    dead = false;
    probeLayout = null; // the new worklet sends its own
    probing = false;
    workletCatalog.forget(); // the new worklet has no catalog until its first load
  }
  ctx ??= await createContext();
  if (node === null) {
    await ctx.audioWorklet.addModule(processorUrl);
    node = new AudioWorkletNode(ctx, PROCESSOR_NAME, { outputChannelCount: [2] });
    loaded = false;
    // engine → analyser (a pass-through tap) → master gain → speakers
    analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    const master = ctx.createGain();
    master.gain.value = MUTED ? 0 : 1;
    node.connect(analyser);
    analyser.connect(master);
    master.connect(ctx.destination);
    // An exception inside the processor stops it for good (the engine guards against this).
    node.onprocessorerror = () => {
      dead = true;
      useAudioStore.setState({
        playing: false,
        error: xt.audioStopped,
      });
      setRinging(false); // a dead engine rings no more: clear the probes now
    };
    node.port.onmessage = (e: MessageEvent<FromWorklet>) => {
      const m = e.data;
      if (m.type === "error") useAudioStore.setState({ error: m.message });
      if (m.type === "loaded") answeredLoad = m.id ?? sentLoad;
      // A patch that the engine refused leaves the old one running: its frames count again.
      if (m.type === "error" && m.load !== undefined) answeredLoad = m.load;
      if (m.type === "probeLayout" || m.type === "probeFrame") onProbeMessage(m);
      // (Play may have been pressed while this message was on its way: then it plays on.)
      if (m.type === "silent" && ringing) setRinging(false);
      if (m.type === "diagnostics") {
        useAudioStore.setState({
          diagnostics: m.diagnostics,
          seconds: m.frames / (ctx?.sampleRate ?? 48_000),
        });
      }
    };
  }
}

async function start(): Promise<void> {
  try {
    await prepareAudio();
    if (ctx === null) return; // (for the types: the line above made it)
    await ctx.resume();
    // The tables of the patch's systems may still be downloading (ADR 0032): wait for them.
    try {
      await patchReady();
    } catch {
      useAudioStore.setState({ error: ks.playFailed });
      return;
    }
    sendLoad();
    send({ type: "play", playing: true });
    useAudioStore.setState({ playing: true, sampleRate: ctx.sampleRate, error: null });
    setRinging(false);
  } catch (e) {
    useAudioStore.setState({ error: `could not start audio: ${String(e)}` });
  }
}

export function stop(): void {
  const wasPlaying = useAudioStore.getState().playing;
  send({ type: "play", playing: false });
  useAudioStore.setState({ playing: false });
  // The probes are switched off and cleared when the sound has rung out.
  if (wasPlaying) setRinging(true);
}

/** Play or stop (the transport button and the space bar). */
export function togglePlay(): void {
  if (useAudioStore.getState().playing) stop();
  else void play();
}
