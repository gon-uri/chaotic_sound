/**
 * The faces of the Envelope, Sample & hold and Quantizer boxes (spec §4.11, §4.13, §4.14).
 * (The Keyboard and the Chaos box have files of their own.) Every readout is in real units
 * from the engine's formulas, and accepts typed values in the same units.
 */

import {
  defaultParam,
  envelopeControl,
  NOTE_NAMES,
  SCALE_NAMES,
  SCALES,
  type ScaleName,
} from "@chaotic-sound/engine";
import type { NodeProps } from "@xyflow/react";
import { type ReactNode, useEffect, useId } from "react";
import { useEditorStore } from "../editor/editorStore.ts";
import { boxSize, usePatchStore } from "../store/patchStore.ts";
import { labelOf, t } from "../strings.ts";
import { SelectField } from "../ui/controls.tsx";
import { formatPercent, parsePercent, parseTime } from "../ui/format.ts";
import { Knob } from "../ui/Knob.tsx";
import { linearScale } from "../ui/knobMath.ts";
import { Lamp } from "../ui/Lamp.tsx";
import { LiveText } from "../ui/LiveText.tsx";
import { midiToNote, safeMidi } from "../ui/notes.ts";
import { ScaleKeys } from "../ui/Piano.tsx";
import {
  formatEnvelopeTime,
  formatKnobNote,
  parseKnobNote,
  scalePitchClasses,
} from "../ui/playing.ts";
import { EnvelopeScreen, HoldScreen } from "../ui/screens/playing.tsx";
import { type BoxData, BoxFrame, driven, paramOf, Row } from "./BoxFrame.tsx";
import { PitchRange } from "./KeyboardBox.tsx";

type BoxProps = NodeProps & { data: BoxData };
type Setter = (name: string, value: number | string | boolean | null) => void;

const UNIT = linearScale(0, 1);
const clamp01 = (v: number): number => Math.max(0, Math.min(1, Number(v.toFixed(4))));

const setterOf =
  (id: string): Setter =>
  (name, value) =>
    usePatchStore.getState().setParam(id, name, value);

/** A numeric setting of a block, or its default from the engine's BLOCK_SPECS. */
function numberOf(data: BoxData, name: string): number {
  return paramOf<number>(data.block, name) ?? (defaultParam(data.block.type, name) as number);
}

/** A gate input row: the jack, its name, and a lamp that lights while the gate is high. */
function GateRow(props: { data: BoxData; probe: string }): ReactNode {
  const connected = driven(props.data, "gate") !== null;
  return (
    <Row data={props.data} port="gate" className="gate-row">
      <span className="label">{labelOf("gate")}</span>
      <Lamp blockId={props.data.block.id} name={props.probe} title={t.gateLampTitle} />
      {!connected && <span className="port-count">○</span>}
    </Row>
  );
}

// -- Envelope ---------------------------------------------------------------------------------

export function EnvelopeBox({ id, data, selected }: BoxProps): ReactNode {
  const set = setterOf(id);
  const { width } = boxSize("envelope");
  const knobs = {
    attack: numberOf(data, "attack"),
    decay: numberOf(data, "decay"),
    sustain: numberOf(data, "sustain"),
    release: numberOf(data, "release"),
  };
  /** A time knob (attack, decay, release): ms or s, typed the same way. */
  const timeKnob = (name: "attack" | "decay" | "release"): ReactNode => (
    <Knob
      label={labelOf(name)}
      value={knobs[name]}
      scale={UNIT}
      size={36}
      format={formatEnvelopeTime}
      parse={(text) => {
        const seconds = parseTime(text, 10.0001); // a bare "250" means milliseconds
        return seconds === null ? null : clamp01(envelopeControl(seconds));
      }}
      onChange={(v) => set(name, v)}
      onReset={() => set(name, null)}
    />
  );
  return (
    <BoxFrame
      data={data}
      selected={selected}
      width={width}
      screen={
        <EnvelopeScreen
          blockId={id}
          knobs={knobs}
          width={width - 24}
          height={72}
          label={t.envelopeScreen}
        />
      }
    >
      <GateRow data={data} probe="gate" />
      <div className="row pair">
        {timeKnob("attack")}
        {timeKnob("decay")}
      </div>
      <div className="row pair">
        <Knob
          label={labelOf("sustain")}
          value={knobs.sustain}
          scale={UNIT}
          size={36}
          format={formatPercent}
          parse={parsePercent}
          onChange={(v) => set("sustain", v)}
          onReset={() => set("sustain", null)}
        />
        {timeKnob("release")}
      </div>
    </BoxFrame>
  );
}

// -- Sample & hold ----------------------------------------------------------------------------

export function SampleHoldBox({ id, data, selected }: BoxProps): ReactNode {
  const { width } = boxSize("sample_hold");
  return (
    <BoxFrame
      data={data}
      selected={selected}
      width={width}
      screen={<HoldScreen blockId={id} width={width - 24} height={56} label={t.holdScreen} />}
    >
      <Row data={data} port="in" />
      <GateRow data={data} probe="gate" />
    </BoxFrame>
  );
}

// -- Quantizer --------------------------------------------------------------------------------

export function QuantizerBox({ id, data, selected }: BoxProps): ReactNode {
  const b = data.block;
  const set = setterOf(id);
  const { width } = boxSize("quantizer");
  const scale = (paramOf<string>(b, "scale") ??
    (defaultParam("quantizer", "scale") as string)) as ScaleName;
  const root = paramOf<string>(b, "root") ?? (defaultParam("quantizer", "root") as string);
  const low = numberOf(data, "low");
  const high = numberOf(data, "high");
  const pMin = safeMidi(paramOf<string>(b, "pitch_min"), 33);
  const pMax = safeMidi(paramOf<string>(b, "pitch_max"), 81);
  const rootPc = Math.max(0, NOTE_NAMES.indexOf(root as (typeof NOTE_NAMES)[number]));
  const lit = scalePitchClasses(SCALES[scale] ?? SCALES.chromatic, rootPc);
  const advanced = useEditorStore((s) => s.expanded.has(id));
  const setExpanded = useEditorStore((s) => s.setExpanded);
  useEffect(() => () => setExpanded(id, false), [id, setExpanded]);
  const advancedId = useId();

  const rangeKnob = (name: "low" | "high", value: number, hint: string): ReactNode => (
    <div className="knob-cell" title={hint}>
      <Knob
        label={labelOf(name)}
        value={value}
        scale={UNIT}
        size={36}
        format={(u) => formatKnobNote(u, pMin, pMax)}
        parse={(text) => parseKnobNote(text, pMin, pMax)}
        onChange={(v) => set(name, v)}
        onReset={() => set(name, null)}
      />
    </div>
  );

  return (
    <BoxFrame
      data={data}
      selected={selected}
      width={width}
      screen={
        <div className="quantizer-screen screen" style={{ width: width - 24 }}>
          <ScaleKeys blockId={id} lit={lit} root={rootPc} label={t.quantizerScreen} />
          <LiveText
            blockId={id}
            name="note"
            format={midiToNote}
            fallback={t.noKey}
            className="quantizer-note"
          />
        </div>
      }
    >
      <Row data={data} port="in" />
      <div className="field-row">
        <span className="label">{labelOf("scale")}</span>
        <SelectField
          label={labelOf("scale")}
          value={scale}
          options={SCALE_NAMES.map((s) => ({ value: s, label: t.scales[s] ?? s }))}
          onChange={(v) => set("scale", v)}
        />
      </div>
      <div className="field-row">
        <span className="label">{labelOf("root")}</span>
        <SelectField
          label={labelOf("root")}
          value={root}
          options={NOTE_NAMES.map((n) => ({ value: n, label: n }))}
          onChange={(v) => set("root", v)}
        />
      </div>
      <div className="row pair">
        {rangeKnob("low", low, t.lowHint)}
        {rangeKnob("high", high, t.highHint)}
      </div>
      <button
        type="button"
        className="disclosure nodrag"
        aria-expanded={advanced}
        aria-controls={advancedId}
        onClick={() => setExpanded(id, !advanced)}
      >
        <span className="chev" aria-hidden="true">
          ▸
        </span>
        {t.advanced}
      </button>
      {advanced && (
        <div className="advanced" id={advancedId}>
          <PitchRange
            min={pMin}
            max={pMax}
            onMin={(m) => set("pitch_min", midiToNote(m))}
            onMax={(m) => set("pitch_max", midiToNote(m))}
          />
        </div>
      )}
    </BoxFrame>
  );
}
