/**
 * The audit's pictures (ADR 0036): one small SVG per patch (its level over time above a
 * coarse spectrogram) and one chart of the loudness of every patch. No dependencies: the
 * spectrogram is a tiny PNG written with Node's zlib and embedded in the SVG as base64.
 */

import { crc32, deflateSync } from "node:zlib";
import type { Measures } from "./measure.ts";

/** The loudness window the pictures shade (measure.ts has the numbers). */
export interface Window {
  low: number;
  high: number;
  target: number;
}

// ---------------------------------------------------------------------------------------
// PNG (RGB, 8 bits, no interlace): the signature, then IHDR, IDAT and IEND chunks, each
// with its CRC-32. The rows are prefixed with filter byte 0 ("none") and deflated.

function chunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "latin1");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])) >>> 0, 0);
  return Buffer.concat([head, data, crc]);
}

export function png(width: number, height: number, rgb: Uint8Array): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bits per channel
  ihdr[9] = 2; // colour type: RGB
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 3 + 1)] = 0;
    Buffer.from(rgb.buffer, rgb.byteOffset + y * width * 3, width * 3).copy(
      raw,
      y * (width * 3 + 1) + 1,
    );
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** A dark-to-bright colour ramp (close to "viridis"), t in [0, 1]. */
const STOPS = [
  [13, 8, 35],
  [59, 28, 110],
  [33, 110, 140],
  [52, 182, 121],
  [250, 230, 80],
] as const;
function ramp(t: number): [number, number, number] {
  const x = Math.max(0, Math.min(1, t)) * (STOPS.length - 1);
  const i = Math.min(STOPS.length - 2, Math.floor(x));
  const f = x - i;
  const a = STOPS[i]!;
  const b = STOPS[i + 1]!;
  return [0, 1, 2].map((k) => Math.round(a[k]! + f * (b[k]! - a[k]!))) as [number, number, number];
}

/** The spectrogram as a PNG: time to the right, low frequencies at the bottom; −90…−10 dB. */
export function spectrogramPng(s: { db: Float32Array; cols: number; bands: number }): Buffer {
  const rgb = new Uint8Array(s.cols * s.bands * 3);
  for (let c = 0; c < s.cols; c++) {
    for (let b = 0; b < s.bands; b++) {
      const [r, g, bl] = ramp((s.db[c * s.bands + b]! + 90) / 80);
      const y = s.bands - 1 - b;
      const o = (y * s.cols + c) * 3;
      rgb[o] = r;
      rgb[o + 1] = g;
      rgb[o + 2] = bl;
    }
  }
  return png(s.cols, s.bands, rgb);
}

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * One patch's picture, 480 × 170: the momentary loudness (LUFS, −60…0) with the loudness
 * window shaded and the click times marked in red; below it the spectrogram (40 Hz…20 kHz,
 * log scale) over the same time axis.
 */
export function patchSvg(
  title: string,
  m: Measures,
  spec: { db: Float32Array; cols: number; bands: number },
  win: Window,
): string {
  const W = 480;
  const left = 34;
  const plotW = W - left - 8;
  const levelTop = 18;
  const levelH = 64;
  const specTop = levelTop + levelH + 6;
  const specH = 60;
  const H = specTop + specH + 16;
  const x = (t: number) => left + (t / m.seconds) * plotW;
  const y = (l: number) => levelTop + ((0 - Math.max(-60, Math.min(0, l))) / 60) * levelH;
  // the curve: one point per 100 ms step (momentary loudness of the 400 ms ending there)
  const pts: string[] = [];
  m.curve.forEach((l, i) => {
    const t = (i + 4) * 0.1;
    pts.push(`${x(t).toFixed(1)},${y(Number.isFinite(l) ? l : -60).toFixed(1)}`);
  });
  const ticks = [10, 20].filter((t) => t < m.seconds);
  const pngData = spectrogramPng(spec).toString("base64");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Helvetica,Arial,sans-serif" font-size="10">`,
    `<title>${esc(title)}: level and spectrogram</title>`,
    `<rect width="${W}" height="${H}" fill="#fbfaf7"/>`,
    `<text x="${left}" y="12" font-weight="bold">${esc(title)}</text>`,
    `<text x="${W - 8}" y="12" text-anchor="end" fill="#555">${m.lufs === null ? "silent" : `${m.lufs.toFixed(1)} LUFS`} · peak ${(20 * Math.log10(Math.max(m.peak, 1e-9))).toFixed(1)} dBFS</text>`,
    `<rect x="${left}" y="${levelTop}" width="${plotW}" height="${levelH}" fill="#fff" stroke="#ccc"/>`,
    `<rect x="${left}" y="${y(win.high).toFixed(1)}" width="${plotW}" height="${(y(win.low) - y(win.high)).toFixed(1)}" fill="#d9ecd9"/>`,
    ...[-20, -40].map(
      (l) =>
        `<line x1="${left}" x2="${left + plotW}" y1="${y(l)}" y2="${y(l)}" stroke="#e4e4e4"/><text x="${left - 3}" y="${y(l) + 3}" text-anchor="end" fill="#777">${l}</text>`,
    ),
    `<text x="${left - 3}" y="${levelTop + 8}" text-anchor="end" fill="#777">0</text>`,
    ...m.clickTimes.map(
      (t) =>
        `<line x1="${x(t).toFixed(1)}" x2="${x(t).toFixed(1)}" y1="${levelTop}" y2="${levelTop + levelH}" stroke="#d33" stroke-width="1.5"/>`,
    ),
    `<polyline fill="none" stroke="#1d3c6e" stroke-width="1.2" points="${pts.join(" ")}"/>`,
    `<image x="${left}" y="${specTop}" width="${plotW}" height="${specH}" preserveAspectRatio="none" style="image-rendering:pixelated" href="data:image/png;base64,${pngData}"/>`,
    `<text x="${left - 3}" y="${specTop + 8}" text-anchor="end" fill="#777">20k</text>`,
    `<text x="${left - 3}" y="${specTop + specH}" text-anchor="end" fill="#777">40</text>`,
    ...ticks.map(
      (t) =>
        `<text x="${x(t).toFixed(1)}" y="${H - 4}" text-anchor="middle" fill="#777">${t} s</text>`,
    ),
    `<text x="${left}" y="${H - 4}" fill="#777">0</text>`,
    "</svg>",
  ].join("\n");
}

/** The loudness of every patch, one row each, grouped, with the window shaded. */
export function loudnessChart(
  rows: readonly { label: string; group: string; lufs: number | null; flagged: boolean }[],
  win: Window,
): string {
  const rowH = 13;
  const left = 190;
  const W = 640;
  const plotW = W - left - 20;
  const top = 34;
  const H = top + rows.length * rowH + 30;
  const lo = -60;
  const hi = -5;
  const x = (l: number) => left + ((Math.max(lo, Math.min(hi, l)) - lo) / (hi - lo)) * plotW;
  const colour: Record<string, string> = { preset: "#1d3c6e", lesson: "#8a4b0f", demo: "#2f7a4f" };
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Helvetica,Arial,sans-serif" font-size="10">`,
    "<title>Integrated loudness of every patch (BS.1770-4), with the presets' window</title>",
    `<rect width="${W}" height="${H}" fill="#fbfaf7"/>`,
    `<text x="${left}" y="14" font-weight="bold">Integrated loudness (LUFS), 30 s renders</text>`,
    `<text x="${left}" y="27" fill="#555">shaded: the presets' window ${win.low} … ${win.high} LUFS; ● preset ● lesson ● demo; ring = flagged</text>`,
    `<rect x="${x(win.low)}" y="${top - 4}" width="${x(win.high) - x(win.low)}" height="${rows.length * rowH + 4}" fill="#d9ecd9"/>`,
    `<line x1="${x(win.target)}" x2="${x(win.target)}" y1="${top - 4}" y2="${top + rows.length * rowH}" stroke="#7bb27b"/>`,
  ];
  for (let t = -60; t <= -10; t += 10) {
    out.push(
      `<line x1="${x(t)}" x2="${x(t)}" y1="${top - 4}" y2="${top + rows.length * rowH}" stroke="#e4e4e4"/>`,
      `<text x="${x(t)}" y="${H - 12}" text-anchor="middle" fill="#777">${t}</text>`,
    );
  }
  rows.forEach((r, i) => {
    const cy = top + i * rowH + rowH / 2;
    const c = colour[r.group] ?? "#333";
    out.push(`<text x="${left - 6}" y="${cy + 3}" text-anchor="end">${esc(r.label)}</text>`);
    if (r.lufs === null) {
      out.push(`<text x="${x(lo) + 2}" y="${cy + 3}" fill="#d33">silent</text>`);
      return;
    }
    out.push(
      `<line x1="${x(lo)}" x2="${x(r.lufs).toFixed(1)}" y1="${cy}" y2="${cy}" stroke="${c}" stroke-opacity="0.25"/>`,
      `<circle cx="${x(r.lufs).toFixed(1)}" cy="${cy}" r="3.5" fill="${c}"/>`,
    );
    if (r.flagged) {
      out.push(
        `<circle cx="${x(r.lufs).toFixed(1)}" cy="${cy}" r="6" fill="none" stroke="#d33" stroke-width="1.2"/>`,
      );
    }
  });
  out.push(`<text x="${left + plotW}" y="${H - 2}" text-anchor="end" fill="#777">LUFS</text>`);
  out.push("</svg>");
  return out.join("\n");
}
