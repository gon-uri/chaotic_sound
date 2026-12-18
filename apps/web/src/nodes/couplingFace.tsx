/**
 * The open Drive row of a voice (spec §4.2 step 6, ADR 0026, ADR 0031): what the box shows
 * once a cable is plugged into its `drive` input. It loads in its own chunk (see
 * `DynamicalBox.tsx`), because most patches never couple two voices.
 *
 * - **Coupling**: the knob, with its pull in "pulls per loop" (κ = 20·c²).
 * - **Variable**: which variable the leader pulls (x, y or z), with one line from the study
 *   that says what it does for this system.
 * - **Lock meter**: the probe `sync_error` on a logarithmic bar, and a lamp that says
 *   LOCKED when this voice copies its leader (rules in ui/lock.ts).
 *
 * The ghost (the leader's orbit on this voice's screen) is drawn by ui/screens/ghost.ts.
 */

import { getSystem } from "@chaotic-sound/engine";
import { type ReactNode, useEffect, useRef } from "react";
import { getProbe, probeFrame } from "../audio/probes.ts";
import { shortSystemName } from "../i18n/strings.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { t } from "../strings.ts";
import { announce } from "../touch/announce.tsx";
import { Segmented } from "../ui/controls.tsx";
import { onFrame } from "../ui/frameLoop.ts";
import { Knob, type KnobLive } from "../ui/Knob.tsx";
import { linearScale } from "../ui/knobMath.ts";
import {
  coupleHint,
  formatError,
  LOCK_ON,
  type LockState,
  lockStep,
  meterPosition,
  pullsText,
  UNLOCKED,
} from "../ui/lock.ts";
import { cs } from "../ui/strings-coupling.ts";
import { type BoxData, driven, Row } from "./BoxFrame.tsx";

const UNIT = linearScale(0, 1);
/** Where the lamp lights on the bar (percent from the left). */
const MARK = (100 * (1 - meterPosition(LOCK_ON))).toFixed(1);

const formatCoupling = (c: number): string =>
  `${Math.round(100 * c)} % · ${cs.pulls(pullsText(c))}`;
const parseCoupling = (text: string): number | null => {
  const v = Number(text.replace(",", ".").replace("%", "").trim());
  if (!Number.isFinite(v)) return null;
  return Math.max(0, Math.min(1, text.includes("%") || v > 1 ? v / 100 : v));
};

/** The rows under the Drive row while a cable is in `drive`. */
export function CouplingRows(props: {
  id: string;
  data: BoxData;
  system: string;
  /** The audible variables of the system (the choices for `couple`). */
  variables: readonly string[];
  coupling: number;
  couple: string;
  /** The catalog's default coupled variable. */
  recommended: string;
}): ReactNode {
  const { id, data, system } = props;
  const set = (name: string, value: number | string | null): void =>
    usePatchStore.getState().setParam(id, name, value);
  const signal = driven(data, "coupling");
  const live: KnobLive | null = signal ? { blockId: id, name: "coupling", signal } : null;
  let name = system;
  try {
    name = shortSystemName(getSystem(system));
  } catch {
    // an unknown system: keep its id
  }
  const hint = coupleHint(system, name, props.couple, props.recommended, cs.hint);
  return (
    <div className="coupling-rows">
      <Row data={data} port="coupling">
        <Knob
          label={cs.coupling}
          value={props.coupling}
          scale={UNIT}
          format={formatCoupling}
          parse={parseCoupling}
          live={live}
          drivenNote={t.driven}
          onChange={(v) => set("coupling", v)}
          onReset={() => set("coupling", null)}
        />
      </Row>
      <Row data={data} name="couple" className="couple-row">
        <span className="row-label label" title={cs.variableTitle}>
          {cs.variable}
        </span>
        <Segmented
          label={cs.variable}
          className="vars"
          value={props.couple}
          options={props.variables.map((v) => ({ value: v, label: v }))}
          // The catalog's choice is the default: choosing it removes the param.
          onChange={(v) => set("couple", v === props.recommended ? null : v)}
        />
      </Row>
      {hint && (
        <p className="couple-hint" title={cs.hintTitle}>
          {hint}
        </p>
      )}
      <Row data={data} name="lock" className="lock-row">
        <LockMeter id={id} />
      </Row>
    </div>
  );
}

/**
 * The lock meter: a bar on a log scale from 0.1 % (left, a perfect copy) to 100 % (right),
 * a tick where the lamp lights, the lamp and a word. Drawn by the animation loop, not by
 * React, so it follows the probes without re-rendering the box.
 */
export function LockMeter({ id }: { id: string }): ReactNode {
  const bar = useRef<HTMLSpanElement>(null);
  const lamp = useRef<HTMLSpanElement>(null);
  const word = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let state: LockState = UNLOCKED;
    let lastFrame = -1;
    let lastTime = performance.now();
    let shown = "";
    return onFrame((now) => {
      const frame = probeFrame();
      if (frame === lastFrame) return;
      lastFrame = frame;
      const error = getProbe(id)?.values.sync_error;
      const was = state.locked;
      state = lockStep(state, error, now - lastTime);
      lastTime = now;
      // The lamp's hysteresis keeps this to one sentence per real change (never per frame).
      if (state.locked !== was && error !== undefined) {
        announce(state.locked ? cs.announceLocked(id) : cs.announceFree(id));
      }
      bar.current?.style.setProperty("--v", (1 - meterPosition(error)).toFixed(3));
      const text = error === undefined ? cs.noSignal : state.locked ? cs.locked : cs.free;
      const key = `${text}|${formatError(error)}`;
      if (key === shown) return;
      shown = key;
      if (lamp.current) lamp.current.dataset.on = state.locked ? "on" : "off";
      if (word.current) word.current.textContent = text;
      box.current?.setAttribute("aria-label", cs.lockLabel(text, formatError(error)));
    });
  }, [id]);
  return (
    <span
      ref={box}
      className="lock-meter"
      role="img"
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
  );
}
