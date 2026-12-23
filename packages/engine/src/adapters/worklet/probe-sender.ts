/**
 * The worklet side of the live probes (ADR 0017): decides when to send a frame, sends the
 * layout when it changes, and recycles frame buffers. It has no AudioWorklet dependency, so
 * Node tests drive it with a plain engine and a fake `post`.
 *
 * Garbage on the audio thread: per frame, only the message object `postMessage` needs. The
 * frame buffer comes from a small pool the UI refills by sending decoded frames back; a new
 * buffer is allocated only at the start, after a layout change, or if the UI keeps them.
 */

import type { EnginePort } from "../../ports.ts";
import { DEFAULT_PROBE_FPS, type FromWorklet } from "./protocol.ts";

/** `postMessage` with a transfer list (the buffers moved instead of copied). */
export type PostFn = (msg: FromWorklet, transfer?: ArrayBuffer[]) => void;

/** Spare buffers kept for reuse; more than this are dropped. */
const POOL_SIZE = 4;

export class ProbeSender {
  private enabled = false;
  /** Samples between two frames. */
  private interval: number;
  /** Samples left until the next frame. */
  private countdown = 0;
  /** Layout version the UI last received (−1: none yet). */
  private sentVersion = -1;
  private readonly pool: Float32Array[] = [];
  /** Buffers allocated so far (for tests and measurements). */
  allocated = 0;

  private readonly engine: EnginePort;
  private readonly post: PostFn;
  private readonly sampleRate: number;

  /** [the gain the output has now]: sent with each frame (a typed array is shared, not copied). */
  private readonly gain: Float64Array;

  constructor(
    engine: EnginePort,
    post: PostFn,
    sampleRate: number,
    gain: Float64Array = Float64Array.of(1),
  ) {
    this.gain = gain;
    this.engine = engine;
    this.post = post;
    this.sampleRate = sampleRate;
    this.interval = Math.round(sampleRate / DEFAULT_PROBE_FPS);
  }

  /** Switch frames on or off and set the rate (frames per second, default 30). */
  configure(enabled: boolean, framesPerSecond = DEFAULT_PROBE_FPS): void {
    const fps =
      Number.isFinite(framesPerSecond) && framesPerSecond > 0 ? framesPerSecond : DEFAULT_PROBE_FPS;
    this.interval = Math.max(1, Math.round(this.sampleRate / fps));
    if (enabled !== this.enabled) {
      this.engine.setProbing(enabled);
      this.countdown = 0; // the first frame comes on the next quantum
    }
    this.enabled = enabled;
  }

  /** Take back a buffer the UI has decoded. */
  recycle(frame: Float32Array): void {
    if (this.pool.length < POOL_SIZE) this.pool.push(frame);
  }

  /** Call after each rendered quantum of `frames` samples. */
  tick(frames: number): void {
    if (!this.enabled) return;
    this.countdown -= frames;
    if (this.countdown > 0) return;
    this.countdown += this.interval;
    if (this.countdown <= 0) this.countdown = this.interval;
    const engine = this.engine;
    const layout = engine.probeLayout();
    if (layout.version !== this.sentVersion) {
      this.post({ type: "probeLayout", layout });
      this.sentVersion = layout.version;
    }
    const frame = this.take(layout.length);
    const version = engine.readProbes(frame);
    this.post({ type: "probeFrame", version, frame, gain: this.gain[0]! }, [
      frame.buffer as ArrayBuffer,
    ]);
  }

  /** A pooled buffer of exactly `length` floats, or a new one (stale sizes are dropped). */
  private take(length: number): Float32Array {
    while (this.pool.length > 0) {
      const b = this.pool.pop()!;
      if (b.length === length) return b;
    }
    this.allocated++;
    return new Float32Array(length);
  }
}
