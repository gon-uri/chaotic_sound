/**
 * The recorder's AudioWorklet processor. It runs on the audio thread: it copies its stereo
 * input into blocks of BLOCK frames and posts each full block to the main thread (the
 * buffers are *transferred*, not copied). It writes nothing to its output.
 *
 * Messages in: { type: "record", on: boolean, tail?: number }. When switched off it records
 * `tail` more samples (the ring-out after Stop), posts the partial block it holds, then
 * { type: "stopped" }, so nothing heard is lost.
 * Messages out: { type: "block", left, right } and { type: "stopped" }.
 *
 * Vite bundles this file on its own (`?worker&url` in recorder.ts).
 */

// Keep the name in step with recorder.ts (which must not import this file).
// The AudioWorklet global scope is not in the DOM type library: declare what we use.
declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, ctor: new () => AudioWorkletProcessor): void;

const RECORDER_NAME = "chaotic-sound-recorder";
/** Frames per posted block (32 quanta of 128: about 12 messages a second at 48 kHz). */
const BLOCK = 4096;

class RecorderProcessor extends AudioWorkletProcessor {
  private on = false;
  private left = new Float32Array(BLOCK);
  private right = new Float32Array(BLOCK);
  private filled = 0;
  /** Samples still to record after "off"; −1 while recording has no end yet. */
  private tail = -1;

  constructor() {
    super();
    this.port.onmessage = (e: MessageEvent<{ type: "record"; on: boolean; tail?: number }>) => {
      const { type, on, tail = 0 } = e.data;
      if (type !== "record") return;
      if (!on && this.on && tail <= 0) this.finish();
      else if (!on) this.tail = tail;
      else {
        this.on = true;
        this.tail = -1;
      }
    };
  }

  /** The end of a take: send what is left and say so. */
  private finish(): void {
    this.flush();
    this.port.postMessage({ type: "stopped" });
    this.on = false;
    this.tail = -1;
  }

  /** Post what we hold and start a new block. */
  private flush(): void {
    if (this.filled === 0) return;
    const left = this.left.slice(0, this.filled);
    const right = this.right.slice(0, this.filled);
    this.port.postMessage({ type: "block", left, right }, [left.buffer, right.buffer]);
    this.filled = 0;
  }

  process(inputs: Float32Array[][]): boolean {
    if (!this.on) return true;
    const input = inputs[0];
    const l = input?.[0];
    if (l !== undefined) this.store(l, input?.[1] ?? l); // (undefined: nothing connected yet)
    if (this.tail >= 0) {
      this.tail -= l?.length ?? 128;
      if (this.tail <= 0) this.finish();
    }
    return true;
  }

  private store(l: Float32Array, r: Float32Array): void {
    let i = 0;
    while (i < l.length) {
      const n = Math.min(l.length - i, BLOCK - this.filled);
      this.left.set(l.subarray(i, i + n), this.filled);
      this.right.set(r.subarray(i, i + n), this.filled);
      this.filled += n;
      i += n;
      if (this.filled === BLOCK) this.flush();
    }
  }
}

registerProcessor(RECORDER_NAME, RecorderProcessor);
