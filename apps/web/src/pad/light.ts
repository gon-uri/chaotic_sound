/**
 * The light on the pad: where the finger is, drawn as a glowing point with thin lines to the
 * edges of the glass, a short trail, the home ring, and the cells of an axis of notes
 * (ADR 0053, points 7 and 4).
 *
 * One canvas over the 3D scene, drawn in the page's shared animation loop (ui/frameLoop.ts)
 * and never through React: a finger reports up to 120 places a second. Nothing is drawn while
 * nothing changes.
 *
 * The finger is a control signal, so its light has the control colour (docs/design/
 * visual-identity.md). It breathes with the loudness of the Output box (ui/signal.ts): the
 * light rises softly and never jumps, so it cannot flash; a hit throws a thin ring, and
 * `boxSignal` counts at most three hits a second.
 */

import { lightDrawing } from "../graphics/quality.ts";
import { prepareCanvas, readTokens, type Tokens } from "../learn/look.ts";
import { ripple, riseTo } from "../stage/motion.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { onThemeChange } from "../theme.ts";
import { onFrame, prefersReducedMotion } from "../ui/frameLoop.ts";
import { boxSignal, SILENT } from "../ui/signal.ts";
import { fieldOf, HOME_RADIUS, type Homeless, pixelOf, type Rect } from "./geometry.ts";
import { cellAt, homePoint, type PadSpec } from "./plan.ts";
import { usePadStore } from "./player.ts";
import { cellNotes, momentary } from "./reading.ts";

/** How long the trail lasts (ms). */
const TRAIL_MS = 420;
/** After Home or an arrow key the light glides to its new place with this time constant. */
const GLIDE_MS = 70;

interface Spot {
  readonly x: number;
  readonly y: number;
  readonly when: number;
}

/** A theme's colours as functions of opacity: `control(0.5)` is half transparent. */
interface Inks {
  readonly control: (alpha: number) => string;
  readonly ink: (alpha: number) => string;
  readonly glass: (alpha: number) => string;
  readonly glow: boolean;
  readonly font: string;
}

/** Any CSS colour with an opacity. One pixel tells its red, green and blue. */
function withAlpha(colour: string): (alpha: number) => string {
  const dot = document.createElement("canvas");
  dot.width = dot.height = 1;
  const g = dot.getContext("2d")!;
  g.fillStyle = colour;
  g.fillRect(0, 0, 1, 1);
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data;
  return (alpha) => `rgba(${r}, ${gr}, ${b}, ${alpha})`;
}

function inksOf(t: Tokens): Inks {
  return {
    control: withAlpha(t.control),
    ink: withAlpha(t.ink),
    glass: withAlpha(t.screenBg),
    glow: t.glow,
    font: t.fontUi,
  };
}

/** What is written along both axes. It changes only with the pad or the patch. */
interface Notes {
  readonly x: readonly string[] | null;
  readonly y: readonly string[] | null;
  readonly homeless: Homeless;
}
function notesReader(): (pad: PadSpec) => Notes {
  let of: PadSpec | null = null;
  let doc: unknown = null;
  let notes: Notes = { x: null, y: null, homeless: { x: false, y: false } };
  return (pad) => {
    const now = usePatchStore.getState().doc;
    if (pad !== of || now !== doc) {
      of = pad;
      doc = now;
      notes = {
        x: cellNotes(now, pad.x),
        y: cellNotes(now, pad.y),
        homeless: { x: momentary(now, pad.x), y: momentary(now, pad.y) },
      };
    }
    return notes;
  };
}

/** What one frame draws. Lengths are CSS pixels from the top left corner of the view. */
interface Frame {
  readonly g: CanvasRenderingContext2D;
  readonly inks: Inks;
  readonly glass: Rect;
  readonly field: Rect;
  readonly pad: PadSpec;
  readonly homeless: Homeless;
  /** The light's place, as shown. */
  readonly x: number;
  readonly y: number;
  readonly touching: boolean;
  /** How loud it is, for the eye, in [0, 1]. */
  readonly glow: number;
}

/**
 * The cells of one axis: a faint line between each two, and the cell under the light lit,
 * most of all near the light.
 */
function drawCells(f: Frame, axis: "x" | "y", count: number, lit: number | null): void {
  const { g, inks, glass, field } = f;
  const right = glass.left + glass.width;
  const bottom = glass.top + glass.height;
  // The edge before cell i, in pixels; the outer cells reach to the edge of the glass.
  const edge = (i: number): number => {
    if (axis === "x") {
      return i <= 0 ? glass.left : i >= count ? right : field.left + (i * field.width) / count;
    }
    return i <= 0 ? bottom : i >= count ? glass.top : field.top + field.height * (1 - i / count);
  };
  if (lit !== null) {
    const a = edge(lit);
    const b = edge(lit + 1);
    // Faint on purpose: a fast finger lights many cells a second, and that must not flicker.
    const peak = f.touching ? 0.2 : 0.12;
    const shade =
      axis === "x"
        ? g.createLinearGradient(0, glass.top, 0, bottom)
        : g.createLinearGradient(glass.left, 0, right, 0);
    const at = axis === "x" ? (f.y - glass.top) / glass.height : (f.x - glass.left) / glass.width;
    const middle = Math.max(0.02, Math.min(0.98, at));
    shade.addColorStop(0, inks.control(0.05));
    shade.addColorStop(middle, inks.control(peak));
    shade.addColorStop(1, inks.control(0.05));
    g.fillStyle = shade;
    if (axis === "x") g.fillRect(a, glass.top, b - a, glass.height);
    else g.fillRect(glass.left, b, glass.width, a - b);
  }
  g.beginPath();
  for (let i = 1; i < count; i++) {
    const p = Math.round(edge(i)) + 0.5; // on a pixel's middle a 1 px line is sharp
    if (axis === "x") {
      g.moveTo(p, glass.top);
      g.lineTo(p, bottom);
    } else {
      g.moveTo(glass.left, p);
      g.lineTo(right, p);
    }
  }
  g.strokeStyle = inks.control(inks.glow ? 0.17 : 0.28);
  g.lineWidth = 1;
  g.stroke();
}

/** Home: a small ring, or a dashed line across an axis whose keys sound only while touched. */
function drawHome(f: Frame, atHome: boolean): void {
  const { g, inks, glass, field, pad, homeless } = f;
  const home = pixelOf(field, homePoint(pad));
  g.strokeStyle = atHome ? inks.control(0.95) : inks.ink(0.6);
  g.lineWidth = 1.5;
  if (homeless.x || homeless.y) {
    g.strokeStyle = atHome ? inks.control(0.6) : inks.ink(0.35);
    g.setLineDash([3, 7]);
    g.beginPath();
    if (!homeless.y) {
      g.moveTo(glass.left, home.y);
      g.lineTo(glass.left + glass.width, home.y);
    } else if (!homeless.x) {
      g.moveTo(home.x, glass.top);
      g.lineTo(home.x, glass.top + glass.height);
    }
    g.stroke();
    g.setLineDash([]);
    return;
  }
  g.beginPath();
  g.arc(home.x, home.y, HOME_RADIUS, 0, 2 * Math.PI);
  g.stroke();
}

/** The lines from the light to the four edges, brightest at the light. */
function drawCross(f: Frame): void {
  const { g, inks, glass, x, y } = f;
  const right = glass.left + glass.width;
  const bottom = glass.top + glass.height;
  const near = f.touching ? 0.85 : 0.6;
  const far = f.touching ? 0.3 : 0.16;
  const ray = (toX: number, toY: number): void => {
    const shade = g.createLinearGradient(x, y, toX, toY);
    shade.addColorStop(0, inks.control(near));
    shade.addColorStop(
      Math.min(1, 160 / Math.max(160, Math.hypot(toX - x, toY - y))),
      inks.control(far),
    );
    shade.addColorStop(1, inks.control(far));
    g.strokeStyle = shade;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(toX, toY);
    g.stroke();
  };
  g.lineWidth = 1;
  ray(glass.left, y);
  ray(right, y);
  ray(x, glass.top);
  ray(x, bottom);
  // Where the lines meet the edges: a short bar, like the cursor of a measuring instrument.
  g.fillStyle = inks.control(f.touching ? 0.95 : 0.6);
  g.fillRect(glass.left, y - 9, 3, 18);
  g.fillRect(right - 3, y - 9, 3, 18);
  g.fillRect(x - 9, glass.top, 18, 3);
  g.fillRect(x - 9, bottom - 3, 18, 3);
}

/** The way the finger came: a ribbon that is thin and faint at its old end. */
function drawTrail(f: Frame, trail: readonly Spot[], now: number): void {
  const { g, inks } = f;
  const old = trail[0]!;
  const head = trail.at(-1)!;
  if (Math.hypot(head.x - old.x, head.y - old.y) < 2) return;
  // Half the ribbon's width at each place, to the left and to the right of the way.
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  trail.forEach((p, i) => {
    const a = trail[Math.max(0, i - 1)]!;
    const b = trail[Math.min(trail.length - 1, i + 1)]!;
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const half = (inks.glow ? 5 : 3.5) * Math.max(0, 1 - (now - p.when) / TRAIL_MS);
    const nx = (-(b.y - a.y) / length) * half;
    const ny = ((b.x - a.x) / length) * half;
    left.push([p.x + nx, p.y + ny]);
    right.push([p.x - nx, p.y - ny]);
  });
  const shade = g.createLinearGradient(old.x, old.y, head.x, head.y);
  shade.addColorStop(0, inks.control(0));
  shade.addColorStop(1, inks.control(0.7));
  g.fillStyle = shade;
  g.beginPath();
  for (const [x, y] of [...left, ...right.reverse()]) g.lineTo(x, y);
  g.fill();
}

/**
 * The light itself. On glass: a soft halo, larger and brighter with the sound. On paper there
 * is no glow: loudness is the width of an ink ring.
 */
function drawLight(f: Frame): void {
  const { g, inks, x, y, glow, touching } = f;
  // Wider than a fingertip (about 50 px), so that it shows around the finger.
  const radius = (touching ? 84 : 56) * (1 + 0.55 * glow);
  if (inks.glow) {
    const strength = (touching ? 0.5 : 0.34) + 0.35 * glow;
    const halo = g.createRadialGradient(x, y, 0, x, y, radius);
    // Many stops along a smooth curve: with few, the eye sees rings in the halo.
    for (let i = 0; i <= 8; i++)
      halo.addColorStop(i / 8, inks.control(strength * (1 - i / 8) ** 3));
    g.globalCompositeOperation = "lighter"; // light adds up, as in the scene behind
    g.fillStyle = halo;
    g.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
    g.globalCompositeOperation = "source-over";
  } else {
    g.strokeStyle = inks.control(0.55);
    g.lineWidth = 1 + 9 * glow;
    g.beginPath();
    g.arc(x, y, touching ? 34 : 20, 0, 2 * Math.PI);
    g.stroke();
  }
  g.fillStyle = inks.control(1);
  g.beginPath();
  g.arc(x, y, touching ? 9 : 7, 0, 2 * Math.PI);
  g.fill();
  if (!inks.glow) return;
  g.fillStyle = inks.ink(0.95); // the white-hot middle
  g.beginPath();
  g.arc(x, y, touching ? 4.5 : 3.2, 0, 2 * Math.PI);
  g.fill();
}

/** The name of the note, where the finger does not hide it. */
function drawNote(f: Frame, text: string): void {
  const { g, inks, glass, x, y } = f;
  g.font = `600 17px ${inks.font}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const w = g.measureText(text).width + 20;
  const h = 30;
  const away = f.touching ? 62 : 40;
  // Above the finger. Where the glass ends, beside it, towards the middle: under the finger
  // the hand would hide it.
  const above = y - away - h / 2 > glass.top + 4;
  const inward = x < glass.left + glass.width / 2 ? 1 : -1;
  const cy = above ? y - away : Math.max(glass.top + h / 2 + 4, y);
  const wanted = above ? x : x + inward * (away + w / 2 - 8);
  const cx = Math.max(
    glass.left + w / 2 + 6,
    Math.min(glass.left + glass.width - w / 2 - 6, wanted),
  );
  g.beginPath();
  g.roundRect(cx - w / 2, cy - h / 2, w, h, 6);
  g.fillStyle = inks.glass(0.86);
  g.fill();
  g.strokeStyle = inks.control(f.touching ? 0.9 : 0.45);
  g.lineWidth = 1;
  g.stroke();
  g.fillStyle = inks.control(1);
  g.fillText(text, cx, cy + 1);
}

/**
 * Draw the light on `canvas` (as large as the view) until the returned function is called.
 * `glassOf` measures the glass: the part of the view between the two bars.
 */
export function startLight(canvas: HTMLCanvasElement, glassOf: () => Rect): () => void {
  let inks = inksOf(readTokens());
  let looks = 0; // counts the themes, so that a change draws again
  const offTheme = onThemeChange(() => {
    inks = inksOf(readTokens());
    looks++;
  });
  const readNotes = notesReader();
  let trail: Spot[] = [];
  let shown: { x: number; y: number } | null = null;
  let shownPad: PadSpec | null = null;
  let glow = 0;
  let last = performance.now();
  let drawn = "";

  const off = onFrame((now) => {
    const { pad, at, touching } = usePadStore.getState();
    const dt = Math.min(100, Math.max(0, now - last));
    last = now;
    if (pad === null) {
      if (drawn !== "empty") prepareCanvas(canvas); // it clears the canvas too
      drawn = "empty";
      shown = null;
      trail = [];
      return;
    }
    const glass = glassOf();
    const field = fieldOf(glass);
    const reduced = prefersReducedMotion();
    const light = lightDrawing();

    // The place: under the finger at once; after Home, a key or another pad it glides there.
    const to = pixelOf(field, at);
    if (shown === null || touching || reduced || pad !== shownPad) shown = to;
    else {
      const a = 1 - Math.exp(-dt / GLIDE_MS);
      const near = Math.hypot(to.x - shown.x, to.y - shown.y) < 0.4;
      shown = near ? to : { x: shown.x + a * (to.x - shown.x), y: shown.y + a * (to.y - shown.y) };
    }
    if (pad !== shownPad) trail = []; // no finger went from the old home to the new one
    shownPad = pad;
    const { x, y } = shown;

    // The sound: the loudness of the Output box, and its last hit.
    const output = usePatchStore.getState().doc.blocks.find((b) => b.type === "output");
    const signal = output === undefined ? SILENT : boxSignal(output.id, now);
    glow = riseTo(glow, signal.light, dt / 1000, false); // never a jump
    const ring = reduced || light ? null : ripple(now - signal.hitAt);

    trail = trail.filter((p) => now - p.when < TRAIL_MS);
    const head = trail.at(-1);
    const moving = head === undefined || Math.hypot(x - head.x, y - head.y) > 1;
    if (moving && !reduced && !light) trail.push({ x, y, when: now });

    // Draw only what is new: a still finger on a stopped patch costs nothing.
    const notes = readNotes(pad);
    const state = [
      ...[x, y, glass.left, glass.top, glass.width, glass.height].map((v) => v.toFixed(1)),
      glow.toFixed(reduced ? 1 : 2), // with reduced motion the light changes in few, calm steps
      touching,
      trail.length > 1, // the first frame without a trail wipes the last one with it
      looks,
      canvas.clientWidth,
      canvas.clientHeight,
      notes.x,
      notes.y,
    ].join();
    if (state === drawn && ring === null && trail.length < 2) return;
    drawn = state;
    const g = prepareCanvas(canvas)?.g;
    if (g === undefined) return;

    const { homeless } = notes;
    const f: Frame = { g, inks, glass, field, pad, homeless, x, y, touching, glow };
    const home = homePoint(pad);
    // Most keys sound only under a finger; a step of notes stays when the finger leaves.
    const cellOf = (axis: "x" | "y"): number | null => {
      const list = notes[axis];
      if (list === null || (!touching && homeless[axis])) return null;
      return cellAt(at[axis], list.length);
    };
    const cell = { x: cellOf("x"), y: cellOf("y") };
    if (notes.x !== null) drawCells(f, "x", notes.x.length, cell.x);
    if (notes.y !== null) drawCells(f, "y", notes.y.length, cell.y);
    drawHome(f, (homeless.x || at.x === home.x) && (homeless.y || at.y === home.y));
    drawCross(f);
    if (trail.length > 1) drawTrail(f, trail, now);
    if (ring !== null) {
      g.strokeStyle = inks.control(0.7 * ring.light);
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(x, y, 64 * ring.radius, 0, 2 * Math.PI);
      g.stroke();
    }
    drawLight(f);
    const names = [
      cell.x === null ? null : notes.x![cell.x]!,
      cell.y === null ? null : notes.y![cell.y]!,
    ].filter((n) => n !== null);
    if (names.length > 0) drawNote(f, names.join(" · "));
  });

  return () => {
    off();
    offTheme();
  };
}
