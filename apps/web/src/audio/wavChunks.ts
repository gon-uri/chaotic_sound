/**
 * Build a 16-bit WAV file piece by piece, so a long recording or render never needs all its
 * samples as floats at once. Both pieces come from the engine's own WAV writer
 * (`@chaotic-sound/engine/wav`), so the bytes are exactly what `encodeWav` would write.
 */

import { encodeWav } from "@chaotic-sound/engine/wav";

const HEADER_BYTES = 44;
/** Bytes per stereo frame in 16-bit PCM. */
export const FRAME_BYTES = 4;

/** The 16-bit PCM bytes of a stereo block (no header), interleaved left, right. */
export function pcm16Block(
  left: ArrayLike<number>,
  right: ArrayLike<number>,
  sampleRate: number,
): Uint8Array<ArrayBuffer> {
  // encodeWav writes a header and the data; we keep the data (a view, no copy).
  return encodeWav(left, right, sampleRate, "pcm16").subarray(HEADER_BYTES);
}

/** The 44-byte header of a stereo 16-bit WAV file holding `frames` frames. */
export function wavHeader(frames: number, sampleRate: number): Uint8Array<ArrayBuffer> {
  const header = encodeWav(new Float32Array(0), new Float32Array(0), sampleRate, "pcm16");
  const dataBytes = frames * FRAME_BYTES;
  const v = new DataView(header.buffer);
  v.setUint32(4, 36 + dataBytes, true); // RIFF chunk size
  v.setUint32(40, dataBytes, true); // data chunk size
  return header;
}

/** A complete WAV file (as a Blob) from its PCM blocks. */
export function wavBlob(blocks: readonly Uint8Array<ArrayBuffer>[], sampleRate: number): Blob {
  const bytes = blocks.reduce((n, b) => n + b.byteLength, 0);
  const frames = Math.floor(bytes / FRAME_BYTES);
  return new Blob([wavHeader(frames, sampleRate), ...blocks], { type: "audio/wav" });
}

/** Save a Blob as a download. */
export function downloadBlob(blob: Blob, fileName: string): void {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
