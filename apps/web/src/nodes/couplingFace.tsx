/**
 * The open Drive row of a voice (spec §4.2 step 6, ADR 0026, ADR 0031): what the box shows
 * once a cable is plugged into its `drive` input. It loads in its own chunk (see
 * `DynamicalBox.tsx`), because most patches never couple two voices.
 *
 * - **Coupling**: the knob, with its pull in "pulls per loop" (κ = 20·c²).
 * - **Variable**: which variable the leader pulls (x, y or z), with one line from the study
 *   that says what it does for this system.
 * - **Lock** and **Step** (stepFace.tsx, ADR 0041): the copy error on a log bar, a lamp
 *   and a word for free / in step / copying / silent, and two pendulums that show the
 *   two voices' loops drifting or holding step, with the interval and a hint.
 *
 * The ghost (the leader's orbit on this voice's screen) is drawn by ui/screens/ghost.ts.
 */

import { getSystem } from "@chaotic-sound/engine";
import type { ReactNode } from "react";
import { shortSystemName } from "../i18n/strings.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { t } from "../strings.ts";
import { Segmented } from "../ui/controls.tsx";
import { Knob, type KnobLive } from "../ui/Knob.tsx";
import { linearScale } from "../ui/knobMath.ts";
import { coupleHint, pullsText } from "../ui/lock.ts";
import { type Partner, partnerOf } from "../ui/mutual.ts";
import { cs } from "../ui/strings-coupling.ts";
import { type BoxData, driven, Row } from "./BoxFrame.tsx";
import { LockAndStep } from "./stepFace.tsx";

const UNIT = linearScale(0, 1);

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
  // The voice this one keeps step with (a string, so the row re-renders only on a change).
  const partnerJson = usePatchStore((s) => JSON.stringify(partnerOf(s.doc, id)));
  const partner = JSON.parse(partnerJson) as Partner | null;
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
      <LockAndStep id={id} data={data} partner={partner} />
    </div>
  );
}
