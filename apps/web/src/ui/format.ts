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

/**
 * "632 Hz", "1.26 kHz", "12.6 kHz": a frequency with about three digits, for a filter's
 * cutoff (notes.ts has `formatHz` for the exact pitch of a note).
 */
export function formatCutoff(hz: number): string {
  if (hz >= 10_000) return `${(hz / 1000).toFixed(1)} kHz`;
  if (hz >= 1000) return `${(hz / 1000).toFixed(2)} kHz`;
  return `${hz >= 100 ? Math.round(hz) : hz.toFixed(1)} Hz`;
}

/** "800", "800 Hz", "1.2k", "1.2 kHz" → hertz, or null. */
export function parseHz(text: string): number | null {
  const m = /^\s*([0-9]*[.,]?[0-9]+)\s*(k)?(hz)?\s*$/i.exec(text);
  if (!m) return null;
  const v = Number(m[1]!.replace(",", ".")) * (m[2] ? 1000 : 1);
  return Number.isFinite(v) && v > 0 ? v : null;
}

/** "12 ms", "230 ms", "1.20 s": a short duration. */
export function formatShortTime(seconds: number): string {
  return seconds < 0.9995 ? `${Math.round(seconds * 1000)} ms` : formatSeconds(seconds);
}

/**
 * "230 ms", "0.23 s", "1.5", "230" → seconds, or null. A bare number is seconds if it is
 * below `bareMsFrom`, else milliseconds (nobody means a 230 s echo).
 */
export function parseTime(text: string, bareMsFrom = Number.POSITIVE_INFINITY): number | null {
  const m = /^\s*([0-9]*[.,]?[0-9]+)\s*(ms|s|min)?\s*$/i.exec(text);
  if (!m) return null;
  const v = Number(m[1]!.replace(",", "."));
  if (!(Number.isFinite(v) && v > 0)) return null;
  const unit = m[2]?.toLowerCase();
  if (unit === "ms") return v / 1000;
  if (unit === "min") return v * 60;
  if (unit === "s") return v;
  return v >= bareMsFrom ? v / 1000 : v;
}

/** "40 %": a knob in [0, 1] as a percentage. */
export function formatPercent(v: number): string {
  return `${Math.round(v * 100)} %`;
}

/** "40", "40 %", "0.4" → a value in [0, 1], or null. Every knob in [0, 1] reads this way. */
export function parsePercent(text: string): number | null {
  const digits = text.replace(",", ".").replace("%", "").trim();
  const v = Number(digits);
  if (digits === "" || !Number.isFinite(v)) return null;
  return Math.max(0, Math.min(1, text.includes("%") || v > 1 ? v / 100 : v));
}
