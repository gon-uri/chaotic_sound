/**
 * Keeping step on a voice's face (ADR 0041): the Lock row and the Step row of the open Drive
 * row (couplingFace.tsx, a lazy chunk).
 *
 * - **Lock**: the copy error on a log bar (ADR 0031), and a lamp and a word for the state:
 *   dark and "free", a ring and "in step", lit and "COPYING", or "silent".
 * - **Step**: two pendulums on one beam, this voice's (bright) and its partner's (faint),
 *   swinging at a slow rate of their own. Free, the partner's drifts at the beat rate, so they
 *   go in and out of step as the sound beats; in step it holds the measured angle; silent,
 *   both hang still. Beside them, the interval as a musician reads it ("beating: 23 ¢ above
 *   left", "1:1 with left · both on A3 +8 ¢") and, while free or silent, a hint from the
 *   tongue table ("more coupling: in step from about 10 %").
 *
 * One animation-loop subscriber reads the probes and runs the state machine of ui/mutual.ts;
 * the DOM is written only when a word changes, and the canvas only while it is visible.
 */

import { type ReactNode, type RefObject, useEffect, useRef } from "react";
import { getProbe, probeFrame } from "../audio/probes.ts";
import { announce } from "../touch/announce.tsx";
import { onFrame } from "../ui/frameLoop.ts";
import { formatError, LOCK_ON, meterPosition } from "../ui/lock.ts";
import {
  centsBetween,
  fractionText,
  NO_STEP,
  nearestFraction,
  nearestNote,
  type Partner,
  type StepMachine,
  type StepState,
  stepUpdate,
  swingOffset,
  type TongueHint,
  tongueHint,
} from "../ui/mutual.ts";
import { midiToNote } from "../ui/notes.ts";
import { type Screen, useScreen } from "../ui/screens/useScreen.ts";
import { cs } from "../ui/strings-coupling.ts";
import { type BoxData, Row } from "./BoxFrame.tsx";

/** Where the copy lamp lights on the bar (percent from the left). */
const MARK = (100 * (1 - meterPosition(LOCK_ON))).toFixed(1);
/** The pendulums' own slow swing (Hz): slow enough to watch, the beat drifts on top. */
const SWING_HZ = 0.7;
/** The widest swing (radians). */
const SWING_AMP = 0.5;

const fin = (v: number | undefined): v is number => v !== undefined && Number.isFinite(v);

/** The word for a state (the lamp beside it says the same thing in light). */
export function stateWord(s: StepState): string {
  switch (s) {
    case "free":
      return cs.free;
    case "inStep":
      return cs.inStep;
    case "copying":
      return cs.copying;
    case "silent":
      return cs.silent;
    case "none":
      return cs.noSignal;
  }
}

/** "A3 +8 ¢" for a frequency. */
function noteText(hz: number): string {
  const n = nearestNote(hz);
  if (n.cents === 0) return midiToNote(n.midi);
  return `${midiToNote(n.midi)} ${n.cents > 0 ? "+" : "−"}${Math.abs(n.cents)} ¢`;
}

/** The detail line: the interval, or the common pitch, or what stopped. */
function detailText(
  state: StepState,
  partner: Partner,
  v: Readonly<Record<string, number>> | undefined,
): string {
  if (state === "silent") return partner.loop ? cs.stoppedPair : cs.stoppedOne;
  const ratio = v?.ratio;
  if (state === "none" || !fin(ratio)) return cs.waiting(partner.id);
  const f = nearestFraction(ratio);
  const frac = `${f.p}:${f.q}`;
  if (state === "free") {
    const c = Math.round(f.cents);
    return f.p === f.q ? cs.beats(c, partner.id) : cs.nearFraction(frac, c);
  }
  const hz = v?.loop_hz;
  if (f.p === 1 && f.q === 1 && fin(hz)) return cs.bothOn(partner.id, noteText(hz));
  return cs.stepAt(fractionText(ratio), partner.id);
}

function hintText(h: TongueHint | null): string {
  if (h === null) return "";
  switch (h.kind) {
    case "more":
      return cs.hintMore(h.percent);
    case "tooFar":
      return cs.hintTooFar;
    case "deathFirst":
      return cs.hintDeathFirst(h.percent);
    case "lessForSound":
      return cs.hintLessForSound(h.percent);
  }
}

/** The tongue hint for a pair of one system, from both voices' live probes. */
function hintFor(
  partner: Partner,
  state: StepState,
  v: Readonly<Record<string, number>> | undefined,
): TongueHint | null {
  if (!partner.pair || partner.system === null || v === undefined) return null;
  const w = getProbe(partner.id)?.values;
  if (!fin(v.hz) || !fin(w?.hz) || !fin(v.coupling) || !fin(w?.coupling)) return null;
  return tongueHint(
    partner.system,
    partner.range,
    centsBetween(v.hz, w.hz),
    v.coupling,
    w.coupling,
    state,
  );
}

/** What the pendulum picture needs from the state machine, shared through a ref. */
interface Swing {
  state: StepState;
  /** The partner's pendulum against this voice's, in turns. */
  offset: number;
  /** The swing's size (0 at rest, 1 full): eases, so a stop is seen as a stop. */
  amp: number;
  /** The pendulums' own clock (turns), advanced by the frame loop. */
  clock: number;
}

/**
 * The Lock row and the Step row of a driven voice. `partner` is null when the drive does not
 * come from another voice's Sync (only the copy lamp then).
 */
export function LockAndStep(props: {
  id: string;
  data: BoxData;
  partner: Partner | null;
}): ReactNode {
  const { id, data, partner } = props;
  const bar = useRef<HTMLSpanElement>(null);
  const lamp = useRef<HTMLSpanElement>(null);
  const word = useRef<HTMLSpanElement>(null);
  const meter = useRef<HTMLSpanElement>(null);
  const step = useRef<HTMLDivElement>(null);
  const detail = useRef<HTMLSpanElement>(null);
  const hint = useRef<HTMLSpanElement>(null);
  const swing = useRef<Swing>({ state: "none", offset: 0, amp: 0, clock: 0 });
  // The partner as a string key, so the loop restarts only when it really changes.
  const partnerKey = partner === null ? "" : JSON.stringify(partner);

  useEffect(() => {
    const p: Partner | null = partnerKey === "" ? null : (JSON.parse(partnerKey) as Partner);
    let m: StepMachine = NO_STEP;
    let lastFrame = -1;
    let lastTime = performance.now();
    let lastFresh = lastTime;
    let shown = "";
    swing.current = { state: "none", offset: 0, amp: 0, clock: 0 };
    return onFrame((now) => {
      const dtS = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;
      const v = getProbe(id)?.values;
      const s = swing.current;
      // The picture moves every animation frame; the state changes only with a new probe frame.
      s.clock = (s.clock + SWING_HZ * dtS) % 1;
      const frame = probeFrame();
      const fresh = frame !== lastFrame;
      lastFrame = frame;
      if (fresh) {
        const was = m.state;
        m = stepUpdate(
          m,
          {
            ratio: v?.ratio,
            coherence: v?.coherence,
            syncError: v?.sync_error,
            loopHz: v?.loop_hz,
          },
          now - lastFresh,
        );
        lastFresh = now;
        // One sentence per real change (the hysteresis keeps it rare); none on Stop.
        if (m.state !== was && m.state !== "none" && was !== "none") {
          announce(cs.announceStep(id, stateWord(m.state)));
        }
      }
      s.state = m.state;
      s.offset = swingOffset(
        s.offset,
        m.state,
        { ratio: v?.ratio, phase: v?.phase, loopHz: v?.loop_hz },
        dtS,
      );
      const target = m.state === "none" || m.state === "silent" ? 0 : 1;
      s.amp += (target - s.amp) * (1 - Math.exp(-dtS / 0.6));
      if (!fresh) return;
      bar.current?.style.setProperty("--v", (1 - meterPosition(v?.sync_error)).toFixed(3));
      const w = stateWord(m.state);
      const d = p === null ? "" : detailText(m.state, p, v);
      const h = p === null ? "" : hintText(hintFor(p, m.state, v));
      const key = `${m.state}|${formatError(v?.sync_error)}|${d}|${h}`;
      if (key === shown) return;
      shown = key;
      const lit = m.state === "copying" ? "on" : m.state === "inStep" ? "step" : "off";
      if (lamp.current) lamp.current.dataset.on = lit;
      if (word.current) word.current.textContent = w;
      if (meter.current) meter.current.dataset.state = m.state;
      meter.current?.setAttribute("aria-label", cs.lockLabel(w, formatError(v?.sync_error)));
      if (detail.current) detail.current.textContent = d;
      if (hint.current) hint.current.textContent = h;
      if (step.current) {
        step.current.dataset.state = m.state;
        step.current.setAttribute("aria-label", cs.stepLabel(w, h === "" ? d : `${d}. ${h}`));
      }
    });
  }, [id, partnerKey]);

  return (
    <>
      <Row data={data} name="lock" className="lock-row">
        <span
          ref={meter}
          className="lock-meter"
          role="img"
          data-state="none"
          aria-label={cs.lockLabel(cs.noSignal, "–")}
          title={cs.lockTitle}
        >
          <span className="row-label label">{cs.lock}</span>
          <span className="lock-bar" aria-hidden="true">
            <span ref={bar} className="lock-bar-fill" />
            <span className="lock-bar-mark" style={{ left: `${MARK}%` }} />
          </span>
          <span ref={lamp} className="lamp lock-lamp" data-on="off" aria-hidden="true" />
          <span ref={word} className="lock-word" aria-hidden="true">
            {cs.noSignal}
          </span>
        </span>
      </Row>
      {partner !== null && (
        <Row data={data} name="step" className="step-row" title={cs.stepTitle}>
          <div
            ref={step}
            className="step-face"
            role="img"
            data-state="none"
            aria-label={cs.stepLabel(cs.noSignal, cs.waiting(partner.id))}
          >
            <Pendulums swing={swing} />
            <span className="step-text" aria-hidden="true">
              <span ref={detail} className="step-detail">
                {cs.waiting(partner.id)}
              </span>
              <span ref={hint} className="step-hint" title={cs.stepHintTitle} />
            </span>
          </div>
        </Row>
      )}
    </>
  );
}

const PEND_W = 58;
const PEND_H = 40;

/** Two pendulums on one beam (inside the row's role="img", which says it in words). */
function Pendulums(props: { swing: RefObject<Swing> }): ReactNode {
  const ref = useRef<HTMLCanvasElement>(null);
  useScreen(ref, (sc: Screen) => {
    const s = props.swing.current;
    const { ctx, w, h, palette: p } = sc;
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.screenBg;
    ctx.fillRect(0, 0, w, h);
    // The beam.
    const beamY = 5;
    ctx.strokeStyle = p.muted;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(6, beamY);
    ctx.lineTo(w - 6, beamY);
    ctx.stroke();
    const len = h - beamY - 9;
    // Under reduced motion the clock stands at the top of the swing: the offset still shows.
    const clock = sc.reduced ? 0.25 : s.clock;
    const bob = (x0: number, turns: number, bright: boolean): void => {
      const angle = SWING_AMP * s.amp * Math.sin(2 * Math.PI * turns);
      const x = x0 + len * Math.sin(angle);
      const y = beamY + len * Math.cos(angle);
      ctx.strokeStyle = bright ? p.audio : p.muted;
      ctx.fillStyle = bright ? p.audio : p.screenBg;
      ctx.lineWidth = 1.2;
      ctx.setLineDash(bright ? [] : [2, 2]);
      ctx.beginPath();
      ctx.moveTo(x0, beamY);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, 2 * Math.PI);
      if (bright) {
        ctx.shadowColor = p.audio;
        ctx.shadowBlur = p.glow ? 6 : 0;
        ctx.fill();
        ctx.shadowBlur = 0;
      } else {
        ctx.fill();
        ctx.stroke();
      }
    };
    // The partner on the left (faint, like the ghost), this voice on the right (bright).
    bob(w * 0.3, clock + s.offset, false);
    bob(w * 0.7, clock, true);
  });
  return (
    <canvas
      ref={ref}
      className="pendulums"
      style={{ width: PEND_W, height: PEND_H }}
    />
  );
}
