/// <reference types="node" />
/**
 * Draws the app's icons from its mark, a Lorenz butterfly, and writes them to public/:
 *   favicon.svg            the browser tab icon (vector)
 *   icon-192.png, icon-512.png       for the install prompt and the home screen
 *   icon-maskable-512.png  full-bleed, for systems that cut icons into circles or squircles
 *   apple-touch-icon.png   180 px, for iOS
 * Colours come from the Phosphor theme in src/theme.css (--bg and --audio).
 *
 * Run from the repo root after changing the look:  node apps/web/scripts/make-icons.ts
 * No dependencies: it integrates Lorenz's equations itself, draws with a small anti-aliased
 * line rasterizer, and encodes PNG with Node's zlib.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

const HERE = new URL("..", import.meta.url); // apps/web/
const out = (name: string): URL => new URL(`public/${name}`, HERE);

// --- colours from the theme -------------------------------------------------------------

function phosphorToken(name: string): string {
  const css = readFileSync(new URL("src/theme.css", HERE), "utf8");
  const block = css.slice(css.indexOf(':root[data-theme="phosphor"]'));
  const m = block.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`no ${name} in the Phosphor theme`);
  return m[1]!;
}
const BG = phosphorToken("--bg");
const INK = phosphorToken("--audio");
const rgb = (hex: string): [number, number, number] => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
];

// --- the butterfly ----------------------------------------------------------------------

/** Lorenz (σ = 10, ρ = 28, β = 8/3) by RK4, seen in the (x, z) plane, scaled to [0, 1]². */
function butterfly(steps: number): [number, number][] {
  const f = (s: number[]): number[] => [
    10 * (s[1]! - s[0]!),
    s[0]! * (28 - s[2]!) - s[1]!,
    s[0]! * s[1]! - (8 / 3) * s[2]!,
  ];
  const dt = 0.005;
  let s = [1, 1, 1];
  const pts: [number, number][] = [];
  for (let i = 0; i < steps + 2000; i++) {
    const k1 = f(s);
    const k2 = f(s.map((v, j) => v + (dt / 2) * k1[j]!));
    const k3 = f(s.map((v, j) => v + (dt / 2) * k2[j]!));
    const k4 = f(s.map((v, j) => v + dt * k3[j]!));
    s = s.map((v, j) => v + (dt / 6) * (k1[j]! + 2 * k2[j]! + 2 * k3[j]! + k4[j]!));
    if (i >= 2000) pts.push([s[0]!, s[2]!]); // skip the transient
  }
  const xs = pts.map((p) => p[0]);
  const zs = pts.map((p) => p[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const span = Math.max(x1 - x0, z1 - z0);
  // Keep the aspect ratio, centred in the unit square; y grows downwards in images.
  return pts.map(([x, z]) => [0.5 + (x - (x0 + x1) / 2) / span, 0.5 - (z - (z0 + z1) / 2) / span]);
}

const CURVE = butterfly(2600);

// --- raster drawing -------------------------------------------------------------------

/** Coverage of a thick anti-aliased polyline, per pixel in [0, 1] (the max over segments). */
function strokeCoverage(
  size: number,
  pts: [number, number][],
  width: number,
  soft: number,
): Float32Array {
  const cov = new Float32Array(size * size);
  const reach = width / 2 + soft;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1]!;
    const [bx, by] = pts[i]!;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy || 1;
    const minX = Math.max(0, Math.floor(Math.min(ax, bx) - reach));
    const maxX = Math.min(size - 1, Math.ceil(Math.max(ax, bx) + reach));
    const minY = Math.max(0, Math.floor(Math.min(ay, by) - reach));
    const maxY = Math.min(size - 1, Math.ceil(Math.max(ay, by) + reach));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
        const d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
        const c = Math.max(0, Math.min(1, (reach - d) / soft));
        if (c > cov[y * size + x]!) cov[y * size + x] = c;
      }
    }
  }
  return cov;
}

/**
 * An icon of `size` pixels: the butterfly fills `fill` of the width, on a background that is
 * a rounded square (`radius` as a fraction of the size) or full bleed (radius 0).
 */
function drawIcon(size: number, fill: number, radius: number): Uint8Array {
  const pts = CURVE.map(([x, y]): [number, number] => [
    size * (0.5 + (x - 0.5) * fill),
    size * (0.5 + (y - 0.5) * fill),
  ]);
  const line = Math.max(1, size / 190);
  const core = strokeCoverage(size, pts, line, 1);
  const glow = strokeCoverage(size, pts, line * 5, line * 4);
  const [br, bg, bb] = rgb(BG);
  const [ir, ig, ib] = rgb(INK);
  const px = new Uint8Array(size * size * 4);
  const r = radius * size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      // Alpha of the rounded square (1 inside, 0 outside, smooth over one pixel).
      const cx = Math.max(r - x - 0.5, 0, x + 0.5 - (size - r));
      const cy = Math.max(r - y - 0.5, 0, y + 0.5 - (size - r));
      const a = r > 0 ? Math.max(0, Math.min(1, r - Math.hypot(cx, cy) + 0.5)) : 1;
      // Light adds up, like the app's glowing traces.
      const light = Math.min(1, 0.9 * core[i]! + 0.16 * glow[i]!);
      px[4 * i] = Math.round(br + (ir - br) * light);
      px[4 * i + 1] = Math.round(bg + (ig - bg) * light);
      px[4 * i + 2] = Math.round(bb + (ib - bb) * light);
      px[4 * i + 3] = Math.round(255 * a);
    }
  }
  return px;
}

// --- PNG encoding ---------------------------------------------------------------------

function chunk(type: string, data: Uint8Array): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "ascii");
  const body = Buffer.concat([head.subarray(4), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body) >>> 0, 0);
  return Buffer.concat([head.subarray(0, 4), body, crc]);
}

/** An RGBA image as a PNG file (8 bits per channel, no interlace). */
function png(size: number, rgba: Uint8Array): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type: RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    raw.set(rgba.subarray(y * size * 4, (y + 1) * size * 4), y * (size * 4 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", new Uint8Array(0)),
  ]);
}

// --- the SVG favicon ------------------------------------------------------------------

function svg(): string {
  const n = 64;
  const step = Math.ceil(CURVE.length / 900);
  const d = CURVE.filter((_, i) => i % step === 0)
    .map(
      ([x, y], i) =>
        `${i === 0 ? "M" : "L"}${(4 + x * (n - 8)).toFixed(1)} ${(4 + y * (n - 8)).toFixed(1)}`,
    )
    .join("");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}">`,
    `<rect width="${n}" height="${n}" rx="12" fill="${BG}"/>`,
    `<path d="${d}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`,
    "</svg>",
    "",
  ].join("\n");
}

writeFileSync(out("favicon.svg"), svg());
writeFileSync(out("icon-192.png"), png(192, drawIcon(192, 0.78, 0.18)));
writeFileSync(out("icon-512.png"), png(512, drawIcon(512, 0.78, 0.18)));
// Maskable: the system may cut away everything outside a centred circle of 80%: keep the
// butterfly well inside it, and fill the whole square.
writeFileSync(out("icon-maskable-512.png"), png(512, drawIcon(512, 0.6, 0)));
// iOS rounds the corners itself and dislikes transparency.
writeFileSync(out("apple-touch-icon.png"), png(180, drawIcon(180, 0.72, 0)));
console.log("icons written to apps/web/public/");
