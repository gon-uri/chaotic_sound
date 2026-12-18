/**
 * Period and speed (lesson 2): the heard variable of a voice drawn against real time over
 * 20 ms, at the box's note (bright) and at A3 (dashed), with the numbers of the tuning:
 * one loop lasts 1/f seconds, the system's own loop lasts P(u) units of its time, so its
 * clock runs k = P·f times faster than real time (docs/math/tuning.md §1). The wave comes
 * from the engine's kernel; only the time axis changes with the note.
 */

import { getSystem, noteToHz } from "@chaotic-sound/engine";
import { type ReactNode, useEffect, useRef } from "react";
import { formatInteger } from "../../i18n/index.ts";
import { shortSystemName } from "../../i18n/strings.ts";
import { prepareCanvas, type Tokens, useTokens } from "../../learn/look.ts";
import { heardVariable } from "../../learn/model.ts";
import { catalog } from "../../store/catalog.ts";
import { usePatchStore } from "../../store/patchStore.ts";
import { paramValue } from "../conditions.ts";
import { rs } from "../strings-rail.ts";
import { loopWave, WAVE_SPP } from "./compute.ts";

const WINDOW_MS = 20;
const REFERENCE_HZ = 220; // A3

interface Voice {
  system: string;
  u: number;
  observable: string;
  hz: number;
  note: string;
}

function draw(canvas: HTMLCanvasElement, v: Voice, tokens: Tokens): void {
  const c = prepareCanvas(canvas);
  if (!c) return;
  const { g, w, h } = c;
  const bottom = 14;
  const ph = h - bottom - 4;
  // 100 loops cover the 20 ms window up to 5 kHz (C8 is 4186 Hz).
  const wave = loopWave(v.system, v.u, v.observable, 100);
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  for (const x of wave) {
    lo = Math.min(lo, x);
    hi = Math.max(hi, x);
  }
  const y = (x: number): number => 4 + ph * (1 - (x - lo) / (hi - lo || 1));
  g.strokeStyle = tokens.screenGrid;
  g.lineWidth = 1;
  g.font = `9px ${tokens.fontUi}`;
  g.fillStyle = tokens.muted;
  g.textAlign = "center";
  g.textBaseline = "top";
  for (let ms = 0; ms <= WINDOW_MS; ms += 5) {
    const xx = Math.round((w - 1) * (ms / WINDOW_MS)) + 0.5;
    g.beginPath();
    g.moveTo(xx, 4);
    g.lineTo(xx, 4 + ph);
    g.stroke();
    g.fillText(ms === 0 ? `0 ${rs.ms}` : String(ms), Math.min(w - 8, Math.max(10, xx)), 6 + ph);
  }
  /** The wave at frequency `hz`: sample i is at i/(WAVE_SPP·hz) seconds. */
  const trace = (hz: number): void => {
    const n = Math.min(wave.length, Math.ceil((WINDOW_MS / 1000) * hz * WAVE_SPP) + 1);
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const xx = ((i / (WAVE_SPP * hz)) * 1000 * (w - 1)) / WINDOW_MS;
      if (i === 0) g.moveTo(xx, y(wave[i]!));
      else g.lineTo(xx, y(wave[i]!));
    }
    g.stroke();
  };
  if (Math.abs(v.hz - REFERENCE_HZ) > 0.5) {
    g.strokeStyle = tokens.muted;
    g.setLineDash([3, 3]);
    g.lineWidth = 1;
    trace(REFERENCE_HZ);
    g.setLineDash([]);
  }
  g.strokeStyle = tokens.audio;
  g.lineWidth = 1.5;
  g.shadowColor = tokens.audio;
  g.shadowBlur = tokens.glow ? 6 : 0;
  trace(v.hz);
  g.shadowBlur = 0;
}

/** The voice's settings, from the patch (a string, so the component re-renders on change). */
function useVoice(box: string): Voice | null {
  const key = usePatchStore((s) => {
    const note = paramValue(s.doc, box, "note");
    const cents = Number(paramValue(s.doc, box, "cents") ?? 0);
    const system = String(paramValue(s.doc, box, "system") ?? "rossler");
    const u = Number(paramValue(s.doc, box, "param") ?? 0.5);
    const observable = paramValue(s.doc, box, "observable");
    if (typeof note !== "string") return "";
    try {
      const entry = catalog.get(system);
      const v: Voice = {
        system,
        u,
        observable: heardVariable(entry, observable),
        hz: noteToHz(note, cents),
        note,
      };
      return JSON.stringify(v);
    } catch {
      return "";
    }
  });
  return key === "" ? null : (JSON.parse(key) as Voice);
}

export function LoopClock({ box }: { box: string }): ReactNode {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tokens = useTokens();
  const voice = useVoice(box);

  useEffect(() => {
    if (canvas.current && voice) draw(canvas.current, voice, tokens);
  }, [voice, tokens]);

  if (voice === null) return null;
  const P = catalog.get(voice.system).period(voice.u);
  const name = shortSystemName(getSystem(voice.system));
  return (
    <figure className="lesson-widget">
      <figcaption className="lesson-widget-title">
        {rs.clockTitle}
        <span className="lesson-widget-legend">{rs.clockReference}</span>
      </figcaption>
      <canvas ref={canvas} className="lesson-plot short" role="img" aria-label={rs.clockLabel} />
      <p className="lesson-readout lesson-big">
        {rs.clockLoop((1000 / voice.hz).toFixed(2), voice.hz.toFixed(1), voice.note)}
      </p>
      <p className="lesson-readout">
        {rs.clockSystem(name, P.toFixed(3), formatInteger(P * voice.hz))}
      </p>
    </figure>
  );
}
