/**
 * Record a performance: exactly what the engine plays (taken before the `?mute` gain, so a
 * silent test page records too), at the engine's sample rate, into a WAV file that is
 * downloaded when the recording stops. A small AudioWorklet of our own (recorder.worklet.ts)
 * sends the samples; `Recording` keeps them as 16-bit PCM, up to RECORD_CAP_S.
 */

import { RING_OUT_S } from "@chaotic-sound/engine/worklet/protocol";
import { create } from "zustand";
import { useUiStore } from "../store/uiStore.ts";
import { t } from "../strings.ts";
import { formatElapsed } from "../ui/format.ts";
import { audioGraph, play, useAudioStore } from "./engineBridge.ts";
import recorderUrl from "./recorder.worklet.ts?worker&url";
import { RECORD_CAP_S, Recording, recordingFileName } from "./recording.ts";
import { downloadBlob } from "./wavChunks.ts";

/** Must match the name in recorder.worklet.ts. */
const RECORDER_NAME = "chaotic-sound-recorder";

export interface RecorderState {
  /** "arming" while Play starts the engine for a recording. */
  status: "idle" | "arming" | "recording" | "saving";
  seconds: number;
}

export const useRecorderStore = create<RecorderState>(() => ({ status: "idle", seconds: 0 }));

/** The worklet node, made once per AudioContext. */
let recorder: { ctx: AudioContext; node: AudioWorkletNode } | null = null;
let take: Recording | null = null;
let startedAt = new Date();

async function recorderNode(): Promise<AudioWorkletNode | null> {
  const graph = audioGraph();
  if (graph === null) return null;
  if (recorder?.ctx === graph.ctx) return recorder.node;
  await graph.ctx.audioWorklet.addModule(recorderUrl);
  const node = new AudioWorkletNode(graph.ctx, RECORDER_NAME, {
    numberOfInputs: 1,
    numberOfOutputs: 1,
    outputChannelCount: [2],
  });
  graph.engine.connect(node); // the engine's own output, before the master gain
  node.connect(graph.ctx.destination); // it writes silence; being connected keeps it running
  node.port.onmessage = (e: MessageEvent<RecorderMessage>) => onMessage(e.data);
  recorder = { ctx: graph.ctx, node };
  return node;
}

type RecorderMessage =
  | { type: "block"; left: Float32Array; right: Float32Array }
  | { type: "stopped" };

function onMessage(m: RecorderMessage): void {
  if (take === null) return;
  if (m.type === "block") {
    take.push(m.left, m.right);
    useRecorderStore.setState({ seconds: take.seconds });
    if (take.full && useRecorderStore.getState().status === "recording") {
      stopRecording();
      useUiStore.getState().notify(t.recordCap(RECORD_CAP_S / 60));
    }
    return;
  }
  // "stopped": every block has arrived. Save the file.
  const done = take;
  take = null;
  useRecorderStore.setState({ status: "idle" });
  if (done.frames > 0) {
    downloadBlob(done.toBlob(), recordingFileName(startedAt));
    useUiStore.getState().notify(t.recordSaved(formatElapsed(done.seconds)));
  }
}

/** Start recording; if the patch is not playing, start Play first ("arm and play"). */
export async function startRecording(): Promise<void> {
  if (useRecorderStore.getState().status !== "idle") return;
  useRecorderStore.setState({ status: "arming", seconds: 0 });
  try {
    if (!useAudioStore.getState().playing) await play();
    const node = useAudioStore.getState().playing ? await recorderNode() : null;
    const graph = audioGraph();
    if (node === null || graph === null) throw new Error(useAudioStore.getState().error ?? "");
    take = new Recording(graph.ctx.sampleRate);
    startedAt = new Date();
    node.port.postMessage({ type: "record", on: true });
    useRecorderStore.setState({ status: "recording" });
  } catch (e) {
    take = null;
    useRecorderStore.setState({ status: "idle" });
    useUiStore.getState().notify(`${t.recordFailed}: ${String(e)}`);
  }
}

/**
 * Stop recording; the file downloads once the last samples have arrived. `tailSeconds`: go on
 * for that long first (the sound that rings out after Stop belongs to the take).
 */
export function stopRecording(tailSeconds = 0): void {
  if (useRecorderStore.getState().status !== "recording") return;
  useRecorderStore.setState({ status: "saving" });
  const tail = Math.round(tailSeconds * (recorder?.ctx.sampleRate ?? 0));
  recorder?.node.port.postMessage({ type: "record", on: false, tail });
}

export function toggleRecording(): void {
  if (useRecorderStore.getState().status === "idle") void startRecording();
  else stopRecording();
}

// Stopping the patch (Stop, Space, an engine crash) ends the recording too, once the sound
// has rung out (and 50 ms more, for messages on their way), so the file has no cut at its end.
// Play again before that ends it at once: the new sound is not part of this take.
useAudioStore.subscribe((s, prev) => {
  if (prev.playing && !s.playing) stopRecording(RING_OUT_S + 0.05);
  if (!prev.playing && s.playing && useRecorderStore.getState().status === "saving") {
    recorder?.node.port.postMessage({ type: "record", on: false, tail: 0 });
  }
});
