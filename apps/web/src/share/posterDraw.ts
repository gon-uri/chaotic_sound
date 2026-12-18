/**
 * Painting the poster (poster.ts gives the layout and the content). The orbit is drawn with
 * many short, faint strokes: where it passes often they add up, like a long exposure of an
 * oscilloscope (dark themes) or many passes of a pen (Paper). The drawing yields to the
 * browser every few dozen milliseconds, so the page stays responsive meanwhile.
 */

import { type Ink, type Rect, strokeOrbit } from "../presets/draw.ts";
import type { FlatOrbit } from "../presets/orbit.ts";
import type { PosterContent, PosterLayout } from "./poster.ts";
import { ss } from "./strings.ts";

/** The theme's colours and fonts (read from the CSS tokens by the caller). */
export interface PosterLook {
  bg: string;
  ink: string;
  muted: string;
  line: string;
  grid: string;
  trace: string;
  glow: boolean;
  fontDisplay: string;
  fontText: string;
  fontUi: string;
}

/** Let the browser paint and handle input before going on. */
const breathe = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** The faint graticule of a scope screen, and its frame. */
function drawGraticule(g: CanvasRenderingContext2D, r: Rect, look: PosterLook, u: number): void {
  g.save();
  g.strokeStyle = look.grid;
  g.lineWidth = 1.5 * u;
  const step = Math.min(r.w, r.h) / 8;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  g.beginPath();
  for (let x = cx % step; x <= r.x + r.w; x += step) {
    if (x < r.x) continue;
    g.moveTo(x, r.y);
    g.lineTo(x, r.y + r.h);
  }
  for (let y = cy % step; y <= r.y + r.h; y += step) {
    if (y < r.y) continue;
    g.moveTo(r.x, y);
    g.lineTo(r.x + r.w, y);
  }
  g.stroke();
  g.strokeStyle = look.line;
  g.lineWidth = 2 * u;
  g.strokeRect(r.x, r.y, r.w, r.h);
  g.restore();
}

/** Draw the orbit in passes of short strokes, yielding now and then. */
async function drawOrbit(
  g: CanvasRenderingContext2D,
  orbit: FlatOrbit,
  r: Rect,
  look: PosterLook,
  u: number,
): Promise<void> {
  const ink: Ink = { color: look.trace, glow: look.glow };
  // Light on glass: a wide halo, a softer middle and a fine bright core. Ink: one fine pen.
  const passes = look.glow
    ? [
        { width: 9 * u, alpha: 0.025 },
        { width: 3.2 * u, alpha: 0.07 },
        { width: 1.2 * u, alpha: 0.4 },
      ]
    : [{ width: 1.5 * u, alpha: 0.32 }];
  const slice = 4000; // points per slice between two breaths
  for (const pass of passes) {
    for (let from = 0; from < orbit.count - 1; from += slice) {
      strokeOrbit(g, orbit, r, ink, {
        ...pass,
        chunk: 48,
        from,
        to: Math.min(orbit.count, from + slice + 1),
      });
      await breathe();
    }
  }
}

/** Words that fit `width`, one line each (a simple greedy wrap). */
export function wrap(g: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** A writer that flows text down a column. */
function column(g: CanvasRenderingContext2D, col: Rect) {
  let y = col.y;
  return {
    /** Write `text` (wrapped) with `font`, `color`; `size` sets the line height. */
    text(text: string, font: string, color: string, size: number, lead = 1.35, spacing = "0px") {
      g.font = font;
      g.fillStyle = color;
      g.letterSpacing = spacing;
      for (const line of wrap(g, text, col.w)) {
        y += size;
        g.fillText(line, col.x, y, col.w);
        y += size * (lead - 1);
      }
    },
    /** One line, never wrapped: squeezed a little if it is too wide. Indented by `indent`. */
    line(text: string, font: string, color: string, size: number, lead = 1.5, indent = 0) {
      g.font = font;
      g.fillStyle = color;
      g.letterSpacing = "0px";
      y += size;
      g.fillText(text, col.x + indent, y, col.w - indent);
      y += size * (lead - 1);
    },
    gap(px: number) {
      y += px;
    },
    rule(color: string, width: number) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(col.x, y);
      g.lineTo(col.x + col.w, y);
      g.stroke();
    },
  };
}

/** Paint a whole poster onto `canvas` (sized here). */
export async function drawPoster(
  canvas: HTMLCanvasElement,
  layout: PosterLayout,
  orbit: FlatOrbit,
  content: PosterContent,
  look: PosterLook,
): Promise<void> {
  canvas.width = layout.w;
  canvas.height = layout.h;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("no 2D canvas");
  const u = Math.min(layout.w, layout.h) / 2480;
  const t = layout.type;

  g.fillStyle = look.bg;
  g.fillRect(0, 0, layout.w, layout.h);
  drawGraticule(g, layout.plot, look, u);
  const pad = Math.min(layout.plot.w, layout.plot.h) * 0.07;
  const inner = {
    x: layout.plot.x + pad,
    y: layout.plot.y + pad,
    w: layout.plot.w - 2 * pad,
    h: layout.plot.h - 2 * pad,
  };
  await drawOrbit(g, orbit, inner, look, u);

  // The text. Portrait: name and equations on the left, parameters and orbit on the right.
  const first = column(g, layout.columns[0]!);
  const second = layout.columns[1] ? column(g, layout.columns[1]) : first;
  const label = (c: ReturnType<typeof column>, text: string): void => {
    c.text(
      text.toUpperCase(),
      `500 ${t.label}px ${look.fontUi}`,
      look.muted,
      t.label,
      1.9,
      `${0.14 * t.label}px`,
    );
  };

  first.text(
    content.title.toUpperCase(),
    `400 ${t.title}px ${look.fontDisplay}`,
    look.ink,
    t.title,
    1.18,
    `${0.04 * t.title}px`,
  );
  first.gap(t.subtitle * 0.5);
  if (content.byline)
    first.text(content.byline, `500 ${t.subtitle}px ${look.fontText}`, look.trace, t.subtitle);
  if (content.field)
    first.text(content.field, `400 ${t.subtitle}px ${look.fontText}`, look.muted, t.subtitle);
  first.gap(t.body * 0.9);
  label(first, ss.posterEquations);
  const eqFont = `400 ${t.body}px ${look.fontText}`;
  let previous = "";
  for (const eq of content.equations) {
    // A continuation line ("× …") sits under the right-hand side of the line above.
    g.font = eqFont;
    const indent = eq.startsWith("×")
      ? g.measureText(previous.slice(0, previous.indexOf("=") + 2)).width
      : 0;
    first.line(eq, eqFont, look.ink, t.body, 1.5, indent);
    if (!eq.startsWith("×")) previous = eq;
  }

  if (second === first) first.gap(t.body * 0.9);
  label(second, ss.posterParameters);
  for (const p of content.params) {
    const line = `${p.symbol} = ${p.value}`;
    second.text(
      line,
      `${p.knob ? 600 : 400} ${t.body}px ${look.fontText}`,
      p.knob ? look.trace : look.ink,
      t.body,
      1.5,
    );
  }
  second.text(
    ss.posterKnob,
    `400 ${t.label * 1.2}px ${look.fontText}`,
    look.muted,
    t.label * 1.2,
    1.5,
  );
  second.gap(t.body * 0.9);
  label(second, ss.posterOrbitLabel);
  second.text(
    content.orbitNote,
    `400 ${t.label * 1.2}px ${look.fontText}`,
    look.muted,
    t.label * 1.2,
    1.5,
  );

  // The credit line: the project's name and address (the licence asks to keep it).
  g.font = `400 ${t.credit}px ${look.fontUi}`;
  g.letterSpacing = "0px";
  g.fillStyle = look.muted;
  g.textAlign = "left";
  g.fillText(content.credit, layout.credit.x, layout.credit.y);
  g.textAlign = "right";
  g.fillText(content.creditRight, layout.credit.x + layout.credit.width, layout.credit.y);
  g.textAlign = "left";
  g.strokeStyle = look.line;
  g.lineWidth = 2 * u;
  g.beginPath();
  g.moveTo(layout.credit.x, layout.credit.y - t.credit * 1.6);
  g.lineTo(layout.credit.x + layout.credit.width, layout.credit.y - t.credit * 1.6);
  g.stroke();
}

/** The canvas as a PNG file. */
export function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG encoding failed"))), "image/png"),
  );
}
