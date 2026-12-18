/**
 * A recording in memory (pure, no Web Audio): stereo float blocks come in, 16-bit PCM is
 * kept, so memory stays at 4 bytes per frame. It stops by itself at the length cap.
 */

import { FRAME_BYTES, pcm16Block, wavBlob } from "./wavChunks.ts";

/** The longest recording, in seconds (10 min: 115 MB at 48 kHz). */
export const RECORD_CAP_S = 600;

export class Recording {
  readonly sampleRate: number;
  readonly maxFrames: number;
  private blocks: Uint8Array<ArrayBuffer>[] = [];
  private count = 0;

  constructor(sampleRate: number, capSeconds: number = RECORD_CAP_S) {
    this.sampleRate = sampleRate;
    this.maxFrames = Math.round(capSeconds * sampleRate);
  }

  /** Frames recorded so far. */
  get frames(): number {
    return this.count;
  }

  get seconds(): number {
    return this.count / this.sampleRate;
  }

  /** Has it reached the cap? Then it takes no more samples. */
  get full(): boolean {
    return this.count >= this.maxFrames;
  }

  /** Add a block (what does not fit under the cap is dropped). */
  push(left: Float32Array, right: Float32Array): void {
    const n = Math.min(left.length, this.maxFrames - this.count);
    if (n <= 0) return;
    this.blocks.push(pcm16Block(left.subarray(0, n), right.subarray(0, n), this.sampleRate));
    this.count += n;
  }

  /** The WAV file. */
  toBlob(): Blob {
    return wavBlob(this.blocks, this.sampleRate);
  }

  /** Bytes of sample data held. */
  get bytes(): number {
    return this.count * FRAME_BYTES;
  }
}

/** The recording's file name, by local time: chaotic_sound-YYYYMMDD-HHMMSS.wav */
export function recordingFileName(d: Date): string {
  const two = (n: number): string => String(n).padStart(2, "0");
  const date = `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}`;
  const time = `${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;
  return `chaotic_sound-${date}-${time}.wav`;
}
