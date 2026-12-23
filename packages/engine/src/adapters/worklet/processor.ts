/**
 * AudioWorklet adapter (driving adapter): the browser's audio thread calls `process()` with
 * 128-frame quanta; the player (player.ts) forwards them to the engine core. Messages from
 * the UI are applied between quanta. Nothing here allocates inside `process()`.
 *
 * Load it with `audioContext.audioWorklet.addModule(<bundled processor URL>)` (Phase 3 bundles
 * it with Vite), then `new AudioWorkletNode(ctx, PROCESSOR_NAME, { outputChannelCount: [2] })`.
 */

import { Engine } from "../../core/engine.ts";
import { Player } from "./player.ts";
import { PROCESSOR_NAME, type ToWorklet } from "./protocol.ts";

const QUANTUM = 128;

class ChaoticSoundProcessor extends AudioWorkletProcessor {
  private readonly player = new Player(
    new Engine({ maxFrames: QUANTUM }),
    (msg, transfer) => this.port.postMessage(msg, transfer ?? []),
    sampleRate,
  );

  constructor() {
    super();
    this.port.onmessage = (event: MessageEvent<ToWorklet>) => this.player.receive(event.data);
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const out = outputs[0];
    const left = out?.[0];
    if (left !== undefined) this.player.process(left, out?.[1] ?? left);
    return true;
  }
}

registerProcessor(PROCESSOR_NAME, ChaoticSoundProcessor);
