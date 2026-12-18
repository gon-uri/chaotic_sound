/** Small number formats for the panel readouts (pure, tested in test/ui.test.ts). */

/** "1:05.3": minutes, seconds and tenths. */
export function formatElapsed(seconds: number): string {
  const tenths = Math.floor(Math.max(0, seconds) * 10);
  const m = Math.floor(tenths / 600);
  const rest = (tenths - 600 * m) / 10;
  return `${m}:${rest < 10 ? "0" : ""}${rest.toFixed(1)}`;
}

/** "0.05 s", "8.00 s", "12.5 s", "2.5 min": a duration with about three digits. */
export function formatSeconds(s: number): string {
  if (s >= 60) return `${(s / 60).toFixed(s >= 600 ? 0 : 1)} min`;
  if (s >= 10) return `${s.toFixed(1)} s`;
  return `${s.toFixed(2)} s`;
}
