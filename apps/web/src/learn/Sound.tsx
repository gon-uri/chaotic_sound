/**
 * What you hear: the waveform of the heard variable over a few periods and its spectrum,
 * both following the knob. The worker integrates them with the engine's kernel.
 *
 * A system that is not a voice (the bursting neuron) has no note, so instead of the spectrum
 * it shows its rhythm: the histograms of the time between bursts and of the spikes per burst
 * (rhythm.ts, the same picture as the lesson's widget; ADR 0042).
 */

import { type CatalogEntry, centsBetween } from "@chaotic-sound/engine";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { catalog, catalogDocument } from "../store/catalog.ts";
import { prepareCanvas, type Tokens } from "./look.ts";
import { drawRhythm, type Rhythm, rhythmOf } from "./rhythm.ts";
import { ls } from "./strings.ts";
import type { FromWorker } from "./workerProtocol.ts";

type SoundMsg = Extract<FromWorker, { type: "sound" }>;

let nextId = 1;
const HARMONICS = 8; // the spectrum shows up to the 8th harmonic of 1/P
const DB_FLOOR = -70;

function drawWave(canvas: HTMLCanvasElement, wave: Float32Array, tokens: Tokens): void {
  const c = prepareCanvas(canvas);
  if (!c) return;
  const { g, w, h } = c;
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of wave) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  const span = hi - lo || 1;
  // A graticule: one vertical line per period.
  g.strokeStyle = tokens.screenGrid;
  g.lineWidth = 1;
  for (let k = 1; k < 4; k++) {
    const x = (w * k) / 4;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, h);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(0, h / 2);
  g.lineTo(w, h / 2);
  g.stroke();
  g.strokeStyle = tokens.audio;
  g.lineWidth = 1.6;
  g.shadowColor = tokens.audio;
  g.shadowBlur = tokens.glow ? 8 : 0;
  g.beginPath();
  for (let n = 0; n < wave.length; n++) {
    const x = (w * n) / (wave.length - 1);
    const y = 6 + (h - 12) * (1 - (wave[n]! - lo) / span);
    if (n === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  g.shadowBlur = 0;
}

function drawSpectrum(
  canvas: HTMLCanvasElement,
  msg: SoundMsg,
  tokens: Tokens,
  hzOfOneOverP: number,
): void {
  const c = prepareCanvas(canvas);
  if (!c) return;
  const { g, w, h } = c;
  const bottom = 16;
  const ph = h - bottom;
  const maxBin = Math.min(
    msg.spectrum.length - 1,
    Math.round((HARMONICS + 0.5) * msg.binsPerHarmonic),
  );
  const xOf = (k: number): number => (w * k) / maxBin;
  const yOf = (db: number): number => ph * (Math.max(DB_FLOOR, Math.min(0, db)) / DB_FLOOR);
  g.font = `10px ${tokens.fontUi}`;
  g.textAlign = "center";
  g.textBaseline = "top";
  for (let n = 1; n <= HARMONICS; n++) {
    const x = xOf(n * msg.binsPerHarmonic);
    g.strokeStyle = tokens.screenGrid;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, ph);
    g.stroke();
    g.fillStyle = tokens.muted;
    g.fillText(n === 1 ? "1/P" : `${n}/P`, x, ph + 3);
  }
  for (let db = -20; db > DB_FLOOR; db -= 20) {
    g.strokeStyle = tokens.screenGrid;
    g.beginPath();
    g.moveTo(0, yOf(db));
    g.lineTo(w, yOf(db));
    g.stroke();
  }
  // The spectrum as a filled curve.
  g.beginPath();
  g.moveTo(0, ph);
  for (let k = 1; k <= maxBin; k++) g.lineTo(xOf(k), yOf(msg.spectrum[k]!));
  g.lineTo(w, ph);
  g.closePath();
  g.fillStyle = tokens.audio;
  g.globalAlpha = tokens.glow ? 0.16 : 0.12;
  g.fill();
  g.globalAlpha = 1;
  g.beginPath();
  for (let k = 1; k <= maxBin; k++) {
    if (k === 1) g.moveTo(xOf(k), yOf(msg.spectrum[k]!));
    else g.lineTo(xOf(k), yOf(msg.spectrum[k]!));
  }
  g.strokeStyle = tokens.audio;
  g.lineWidth = 1.2;
  g.shadowColor = tokens.audio;
  g.shadowBlur = tokens.glow ? 6 : 0;
  g.stroke();
  g.shadowBlur = 0;
  g.textAlign = "right";
  g.textBaseline = "top";
  g.fillStyle = tokens.muted;
  // NaN for a system that is not a voice: it has no note, so 1/P has no frequency.
  if (Number.isFinite(hzOfOneOverP)) g.fillText(`1/P = ${Math.round(hzOfOneOverP)} Hz`, w - 2, 2);
}

/** The burst rhythm at the knob, run when the knob rests (about 20 ms a run). */
function RhythmPlot({
  system,
  u,
  tokens,
}: {
  system: string;
  u: number;
  tokens: Tokens;
}): ReactNode {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [rhythm, setRhythm] = useState<Rhythm | null>(null);
  const settled = Math.round(u / 0.02) * 0.02;
  useEffect(() => {
    const timer = setTimeout(() => setRhythm(rhythmOf(catalog, system, settled)), 80);
    return () => clearTimeout(timer);
  }, [system, settled]);
  useEffect(() => {
    if (!canvas.current || !rhythm) return;
    const c = prepareCanvas(canvas.current);
    if (!c) return;
    drawRhythm(
      c.g,
      c.w,
      c.h,
      rhythm,
      tokens,
      {
        time: ls.neuron.histAxis,
        spikes: ls.neuron.spikesAxis,
      },
      null,
    );
  }, [rhythm, tokens]);
  const cv = rhythm ? String(Math.round(100 * rhythm.cv)) : "–";
  return (
    <figure>
      <figcaption className="lx-label">{ls.neuron.histTitle}</figcaption>
      <canvas
        ref={canvas}
        className="lx-screen lx-rhythm"
        role="img"
        aria-label={ls.neuron.histLabel(cv)}
        data-testid="lx-rhythm"
      />
      {rhythm && rhythm.counts.length > 0 && (
        <p className="lx-small">
          {ls.neuron.histNote(
            rhythm.intervals.length,
            cv,
            Math.min(...rhythm.counts),
            Math.max(...rhythm.counts),
          )}
        </p>
      )}
    </figure>
  );
}

export function Sound({
  system,
  entry,
  u,
  observable,
  worker,
  tokens,
  f0,
  noteName,
  pitchLock,
  tonality,
  range = "chaos",
  voice = true,
}: {
  /** The box's range (ADR 0033): the worker integrates the route's parameter. */
  range?: "chaos" | "route";
  system: string;
  entry: CatalogEntry;
  u: number;
  observable: string;
  worker: Worker | null;
  tokens: Tokens;
  f0: number;
  noteName: string;
  pitchLock: boolean;
  tonality: number;
  /** False for a system that only the Chaos box runs (spec v0.9 §7 `boxes`). */
  voice?: boolean;
}): ReactNode {
  const wave = useRef<HTMLCanvasElement>(null);
  const spec = useRef<HTMLCanvasElement>(null);
  const [msg, setMsg] = useState<SoundMsg | null>(null);
  const wanted = useRef(0);

  // Ask for a new waveform and spectrum when the knob settles for 60 ms.
  useEffect(() => {
    if (!worker) return;
    const onMessage = (e: MessageEvent<FromWorker>): void => {
      if (e.data.type === "sound" && e.data.id === wanted.current) setMsg(e.data);
    };
    worker.addEventListener("message", onMessage);
    const timer = setTimeout(() => {
      wanted.current = nextId++;
      worker.postMessage({
        type: "sound",
        id: wanted.current,
        system,
        entry: catalogDocument.systems[system]!,
        u,
        observable,
        range,
      });
    }, 60);
    return () => {
      clearTimeout(timer);
      worker.removeEventListener("message", onMessage);
    };
  }, [worker, system, u, observable, range]);

  // The box plays its note with time scale k = P_used · f0 (spec §4.2): P(u) with pitch
  // lock, the default's period without. The spectral peak at 1/P(u) then sounds at k / P(u).
  const pUsed = pitchLock ? entry.period(u) : entry.period(entry.uDefault);
  const k = pUsed * f0;
  const peakHz = voice ? k / entry.period(u) : Number.NaN;

  useEffect(() => {
    if (!msg) return;
    if (wave.current) drawWave(wave.current, msg.wave, tokens);
    if (spec.current) drawSpectrum(spec.current, msg, tokens, peakHz);
  }, [msg, tokens, peakHz]);

  const cents = centsBetween(peakHz, f0);
  return (
    <section className="lx-panel lx-sound" aria-labelledby="lx-sound-title">
      <div className="lx-panel-head">
        <h2 id="lx-sound-title" className="lx-label">
          {voice ? ls.soundTitle : ls.rhythmTitle}
        </h2>
        <span className="lx-readout">
          {voice ? ls.heardVar : ls.shownVar}: <strong>{observable}</strong>
        </span>
      </div>
      <div className="lx-sound-plots">
        <figure>
          <figcaption className="lx-label">
            {voice || observable !== "x" ? ls.waveTitle(observable) : ls.neuron.trainTitle}
          </figcaption>
          <canvas
            ref={wave}
            className={voice ? "lx-screen" : "lx-screen lx-rhythm"}
            role="img"
            aria-label={ls.waveLabel(observable)}
          />
        </figure>
        {voice ? (
          <figure>
            <figcaption className="lx-label">{ls.specTitle}</figcaption>
            <canvas ref={spec} className="lx-screen" role="img" aria-label={ls.specLabel} />
          </figure>
        ) : (
          <RhythmPlot system={system} u={u} tokens={tokens} />
        )}
      </div>
      {voice ? (
        <p className="lx-small">
          {ls.soundNote(ls.fmt(k, 4), ls.fmt(peakHz, 4), noteName)}{" "}
          {!pitchLock &&
            ls.soundNoteUnlocked(
              cents >= 0 ? `+${Math.round(cents)}` : `${Math.round(cents)}`,
            )}{" "}
          {ls.soundRaw(tonality.toFixed(2))}
        </p>
      ) : (
        <p className="lx-small">{ls.notAVoice}</p>
      )}
    </section>
  );
}
