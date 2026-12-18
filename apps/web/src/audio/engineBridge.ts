/**
 * Audio bridge (driving adapter of the engine, ADR 0011): owns the AudioContext and the
 * AudioWorkletNode that runs the engine core, and forwards the store's messages to it.
 */

import type { ProbeLayout } from "@chaotic-sound/engine";
import type { FromWorklet, ToWorklet } from "@chaotic-sound/engine/worklet/protocol";
import {
  DEFAULT_PROBE_FPS,
  decodeProbeFrame,
  PROCESSOR_NAME,
} from "@chaotic-sound/engine/worklet/protocol";
import processorUrl from "@chaotic-sound/engine/worklet?worker&url";
import { create } from "zustand";
import { catalogDocument } from "../store/catalog.ts";
import { onEngineMessage, usePatchStore } from "../store/patchStore.ts";
import { clearProbes, publishProbes } from "./probes.ts";
import { engineRate } from "./sampleRate.ts";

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
 * The master output as the Web Audio analyser sees it (waveform and spectrum of the final
 * mix), or `null` before the first Play. Displays poll it inside requestAnimationFrame.
 */
export function getAnalyser(): AnalyserNode | null {
  return analyser;
}
/** Set when the processor crashed: the next Play builds a new context and node. */
let dead = false;

function send(msg: ToWorklet): void {
  node?.port.postMessage(msg);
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

/** Probe while playing and while the page is visible (a hidden tab draws nothing). */
function updateProbing(): void {
  const on = node !== null && useAudioStore.getState().playing && !hiddenForLong;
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
  if (probing && probeLayout !== null && m.version === probeLayout.version) {
    publishProbes(decodeProbeFrame(probeLayout, m.frame));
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
  const first = new AudioContext({ latencyHint: "interactive" }); // at the device's rate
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

// Forward every accepted patch change to the worklet (if it is running).
onEngineMessage((msg) => send(msg));

export async function play(): Promise<void> {
  try {
    if (dead && ctx !== null) {
      void ctx.close(); // the old node can never play again
      ctx = null;
      node = null;
      analyser = null;
      dead = false;
      probeLayout = null; // the new worklet sends its own
      probing = false;
    }
    if (ctx === null) {
      ctx = await createContext();
      await ctx.audioWorklet.addModule(processorUrl);
      node = new AudioWorkletNode(ctx, PROCESSOR_NAME, { outputChannelCount: [2] });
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
        probing = false;
        clearProbes();
        useAudioStore.setState({
          playing: false,
          error: "The audio engine stopped. Press Play to restart it.",
        });
      };
      node.port.onmessage = (e: MessageEvent<FromWorklet>) => {
        const m = e.data;
        if (m.type === "error") useAudioStore.setState({ error: m.message });
        if (m.type === "probeLayout" || m.type === "probeFrame") onProbeMessage(m);
        if (m.type === "diagnostics") {
          useAudioStore.setState({
            diagnostics: m.diagnostics,
            seconds: m.frames / (ctx?.sampleRate ?? 48_000),
          });
        }
      };
    }
    await ctx.resume();
    send({ type: "load", patch: usePatchStore.getState().doc, catalog: catalogDocument });
    send({ type: "play", playing: true });
    useAudioStore.setState({ playing: true, sampleRate: ctx.sampleRate, error: null });
    updateProbing();
  } catch (e) {
    useAudioStore.setState({ error: `could not start audio: ${String(e)}` });
  }
}

export function stop(): void {
  send({ type: "play", playing: false });
  useAudioStore.setState({ playing: false });
  updateProbing(); // switches probing off and clears the probes
}
