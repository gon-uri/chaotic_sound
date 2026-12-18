/**
 * The recorder's AudioWorklet processor. It runs on the audio thread: it copies its stereo
 * input into blocks of BLOCK frames and posts each full block to the main thread (the
 * buffers are *transferred*, not copied). It writes nothing to its output.
 *
 * Messages in: { type: "record", on: boolean }. When switched off it posts the partial
 * block it holds, then { type: "stopped" }, so nothing heard is lost.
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

  constructor() {
    super();
    this.port.onmessage = (e: MessageEvent<{ type: "record"; on: boolean }>) => {
      if (e.data.type !== "record") return;
      if (!e.data.on && this.on) {
        this.flush();
        this.port.postMessage({ type: "stopped" });
      }
      this.on = e.data.on;
    };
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
    if (l === undefined) return true; // nothing connected yet
    const r = input?.[1] ?? l;
    let i = 0;
    while (i < l.length) {
      const n = Math.min(l.length - i, BLOCK - this.filled);
      this.left.set(l.subarray(i, i + n), this.filled);
      this.right.set(r.subarray(i, i + n), this.filled);
      this.filled += n;
      i += n;
      if (this.filled === BLOCK) this.flush();
    }
    return true;
  }
}

registerProcessor(RECORDER_NAME, RecorderProcessor);
