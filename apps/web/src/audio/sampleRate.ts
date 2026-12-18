/**
 * The sample rate the engine runs at in the browser.
 *
 * A voice's CPU cost grows in proportion to the sample rate, and some audio interfaces run
 * at 192 kHz or even 352.8 kHz: there the engine would work four to seven times harder for
 * nothing audible. So we divide the device's rate by a whole number until it is at most
 * 96 kHz. A whole-number ratio keeps the browser's conversion back to the device rate clean,
 * and the result is never below 44.1 kHz for the usual rates.
 */

export const MAX_ENGINE_RATE = 96_000;

/** 44.1k → 44.1k, 48k → 48k, 96k → 96k, 192k → 96k, 352.8k → 88.2k, 384k → 96k. */
export function engineRate(deviceRate: number): number {
  if (!(Number.isFinite(deviceRate) && deviceRate > 0)) return 48_000;
  return deviceRate / Math.ceil(deviceRate / MAX_ENGINE_RATE);
}
