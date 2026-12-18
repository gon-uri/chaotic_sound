/**
 * The tongue (ADR 0041): where two voices that pull each other keep step. Across, how far
 * apart their notes are (cents); up, how hard they pull (the mean of their Coupling knobs).
 * The shaded region is where a pair of their system keeps step, from the measured table
 * MUTUAL_TONGUES (docs/studies/mutual-coupling.md a, equal knobs at A3), joined by straight
 * lines between the measured detunings: the further apart, the stronger the pull it takes.
 * Where the table says both voices stop (amplitude death), the region is hatched.
 *
 * The dot is the pair now (their live `hz` and `coupling` probes), filled while `a` keeps
 * step with `b` (ui/mutual.ts): the table is read at the mean of the two knobs, so near the
 * edge the dot's fill, which is measured, is the one to trust.
 */

import {
  getSystem,
  MUTUAL_TONGUES,
  TONGUE_DETUNE_CENTS,
  type Tongue as TongueRow,
} from "@chaotic-sound/engine";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { getProbe, onProbeFrame } from "../../audio/probes.ts";
import { systemName } from "../../i18n/strings.ts";
import { prepareCanvas, type Tokens, useTokens } from "../../learn/look.ts";
import { stateWord } from "../../nodes/stepFace.tsx";
import { usePatchStore } from "../../store/patchStore.ts";
import { NO_STEP, partnerOf, type StepMachine, stepUpdate } from "../../ui/mutual.ts";
import { rs } from "../strings-rail.ts";

/** The picture's reach: 0–100 cents across, 0–50 % up (the lesson lives at 15 cents, ≤ 20 %). */
const MAX_CENTS = 100;
const MAX_C = 0.5;

/** The table's level at `cents` (linear between measured detunings; null: beyond the top). */
export function edgeAt(levels: readonly (number | null)[], cents: number): number | null {
  const xs = TONGUE_DETUNE_CENTS;
  const d = Math.abs(cents);
  for (let k = 0; k + 1 < xs.length; k++) {
    if (d >= xs[k]! && d <= xs[k + 1]!) {
      const a = levels[k] ?? null;
      const b = levels[k + 1] ?? null;
      if (a === null || b === null) return null;
      return a + ((b - a) * (d - xs[k]!)) / (xs[k + 1]! - xs[k]!);
    }
  }
  return levels[levels.length - 1] ?? null;
}

interface Dot {
  cents: number;
  c: number;
  state: StepMachine["state"];
}

function draw(canvas: HTMLCanvasElement, tokens: Tokens, row: TongueRow | null, dot: Dot | null) {
  const p = prepareCanvas(canvas);
  if (!p) return;
  const { g, w, h } = p;
  const left = 34;
  const bottom = 18;
  const top = 6;
  const right = 8;
  const pw = w - left - right;
  const ph = h - top - bottom;
  const x = (cents: number): number => left + (pw * Math.min(cents, MAX_CENTS)) / MAX_CENTS;
  const y = (c: number): number => top + ph * (1 - Math.min(c, MAX_C) / MAX_C);
  g.font = `9px ${tokens.fontUi}`;
  g.lineWidth = 1;
  g.strokeStyle = tokens.screenGrid;
  g.fillStyle = tokens.muted;
  g.textAlign = "right";
  g.textBaseline = "middle";
  for (const c of [0, 0.1, 0.2, 0.3, 0.4, 0.5]) {
    const yy = Math.round(y(c)) + 0.5;
    g.beginPath();
    g.moveTo(left, yy);
    g.lineTo(w - right, yy);
    g.stroke();
    g.fillText(`${Math.round(100 * c)} %`, left - 3, yy);
  }
  g.textAlign = "center";
  g.textBaseline = "top";
  for (const d of [0, 25, 50, 75, 100]) {
    g.fillText(d === 0 ? "0 ¢" : `${d}`, x(d), top + ph + 3);
  }
  if (row !== null) {
    // The tongue: every column from its edge up to the top.
    const fill = (levels: readonly (number | null)[], style: string, hatch: boolean) => {
      g.save();
      g.beginPath();
      g.rect(left, top, pw, ph);
      g.clip();
      for (let px = 0; px < pw; px++) {
        const cents = (MAX_CENTS * (px + 0.5)) / pw;
        const edge = edgeAt(levels, cents);
        if (edge === null || edge > MAX_C) continue;
        if (hatch) {
          g.strokeStyle = style;
          if ((px & 3) !== 0) continue;
          g.beginPath();
          g.moveTo(left + px, y(edge));
          g.lineTo(left + px, top);
          g.stroke();
        } else {
          g.fillStyle = style;
          g.fillRect(left + px, top, 1, y(edge) - top);
        }
      }
      g.restore();
    };
    g.globalAlpha = tokens.glow ? 0.22 : 0.18;
    fill(row.lockFrom, tokens.audio, false);
    g.globalAlpha = 0.6;
    fill(row.silentFrom, tokens.muted, true);
    g.globalAlpha = 1;
    // Its edge, bright.
    g.strokeStyle = tokens.audio;
    g.lineWidth = 1.4;
    g.beginPath();
    let pen = false;
    for (let px = 0; px <= pw; px++) {
      const edge = edgeAt(row.lockFrom, (MAX_CENTS * px) / pw);
      if (edge === null || edge > MAX_C) {
        pen = false;
        continue;
      }
      if (pen) g.lineTo(left + px, y(edge));
      else g.moveTo(left + px, y(edge));
      pen = true;
    }
    g.stroke();
    g.fillStyle = tokens.ink;
    g.textAlign = "left";
    g.textBaseline = "top";
    g.fillText(rs.tongueInside, left + 4, top + 3);
  }
  g.fillStyle = tokens.muted;
  g.textAlign = "right";
  g.textBaseline = "bottom";
  g.fillText(rs.tongueAxisX, w - right, top + ph - 2);
  if (dot === null) return;
  const dx = x(dot.cents);
  const dy = y(dot.c);
  const held = dot.state === "inStep" || dot.state === "copying";
  g.beginPath();
  g.arc(dx, dy, 5, 0, 2 * Math.PI);
  g.lineWidth = 2;
  g.strokeStyle = tokens.ink;
  g.fillStyle = held ? tokens.audio : tokens.panel;
  g.shadowColor = tokens.audio;
  g.shadowBlur = held && tokens.glow ? 8 : 0;
  g.fill();
  g.shadowBlur = 0;
  g.stroke();
}

const fin = (v: number | undefined): v is number => v !== undefined && Number.isFinite(v);

export function TongueWidget(props: { a: string; b: string }): ReactNode {
  const { a, b } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const tokens = useTokens();
  const partner = usePatchStore((s) => JSON.stringify(partnerOf(s.doc, a)));
  const { system, range } = JSON.parse(partner) ?? { system: null, range: "chaos" };
  const row = system === null ? null : (MUTUAL_TONGUES[`${system}:${range}`] ?? null);
  const [text, setText] = useState(rs.tongueWaiting);
  useEffect(() => {
    let m: StepMachine = NO_STEP;
    let last = performance.now();
    let lastText = 0;
    let frame = 0;
    const redraw = (): void => {
      const now = performance.now();
      const va = getProbe(a)?.values;
      const vb = getProbe(b)?.values;
      m = stepUpdate(
        m,
        {
          ratio: va?.ratio,
          coherence: va?.coherence,
          syncError: va?.sync_error,
          loopHz: va?.loop_hz,
        },
        now - last,
      );
      last = now;
      let dot: Dot | null = null;
      if (fin(va?.hz) && fin(vb?.hz) && fin(va?.coupling) && fin(vb?.coupling)) {
        dot = {
          cents: Math.abs(1200 * Math.log2(vb.hz / va.hz)),
          c: (va.coupling + vb.coupling) / 2,
          state: m.state,
        };
      }
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (canvas.current) draw(canvas.current, tokens, row, dot);
      });
      // The words change twice a second at most (a screen reader is not flooded).
      if (now - lastText > 500) {
        lastText = now;
        setText(
          dot === null
            ? rs.tongueWaiting
            : rs.tongueNow(Math.round(dot.cents), Math.round(100 * dot.c), stateWord(dot.state)),
        );
      }
    };
    redraw();
    const off = onProbeFrame(redraw);
    return () => {
      off();
      cancelAnimationFrame(frame);
    };
  }, [a, b, tokens, row]);
  let name = system ?? "";
  try {
    if (system !== null) name = systemName(getSystem(system));
  } catch {
    // an unknown system: keep its id
  }
  return (
    <figure className="lesson-widget">
      <figcaption className="lesson-widget-title">{rs.tongueTitle}</figcaption>
      <canvas ref={canvas} className="lesson-plot" role="img" aria-label={rs.tongueLabel(name)} />
      <p className="lesson-readout">{row === null ? rs.tongueNone : text}</p>
    </figure>
  );
}
