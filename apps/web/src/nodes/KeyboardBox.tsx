/**
 * The Keyboard box (spec §4.10): a monophonic keyboard that writes a pitch and a gate.
 *
 * Its face is an instrument you can play three ways (play/performer.ts):
 * - the on-screen piano (two octaves, with octave buttons), with the mouse or fingers;
 * - the computer keys, when the box is **armed** (its Keys toggle; ADR 0025);
 * - a MIDI keyboard (its MIDI button asks the browser for access, only when pressed).
 *
 * The screen shows the note being played and its frequency; beside it, the two outputs with
 * a meter of the pitch and a lamp of the gate.
 */

import { defaultParam } from "@chaotic-sound/engine";
import type { NodeProps } from "@xyflow/react";
import { type ReactNode, useEffect, useId, useState } from "react";
import { useEditorStore } from "../editor/editorStore.ts";
import { DEFAULT_OCTAVE } from "../play/keymap.ts";
import { midiSupported } from "../play/midi.ts";
import { heldNotes, pressNote, releaseNote, toggleArm, usePlayStore } from "../play/performer.ts";
import { boxSize, usePatchStore } from "../store/patchStore.ts";
import { labelOf, t } from "../strings.ts";
import { Switch } from "../ui/controls.tsx";
import { Knob } from "../ui/Knob.tsx";
import { linearScale } from "../ui/knobMath.ts";
import { PortColumn } from "../ui/Lamp.tsx";
import { LiveText } from "../ui/LiveText.tsx";
import { NotePicker } from "../ui/NotePicker.tsx";
import { formatHz, hzOf, midiToNote, safeMidi } from "../ui/notes.ts";
import { Piano } from "../ui/Piano.tsx";
import { formatGlide, parseGlide } from "../ui/playing.ts";
import { type BoxData, BoxFrame, paramOf, Row } from "./BoxFrame.tsx";

type BoxProps = NodeProps & { data: BoxData };

const UNIT = linearScale(0, 1);
const PORT_COLUMN = 44;
/** The on-screen piano: two octaves, from C1 up to C7 at most. */
const OCTAVES = 2;
const LOWEST_C = 24;
const HIGHEST_C = 84;

const START_C = 12 * (DEFAULT_OCTAVE + 1);

export function KeyboardBox({ id, data, selected }: BoxProps): ReactNode {
  const b = data.block;
  const set = (name: string, value: number | string | boolean | null): void =>
    usePatchStore.getState().setParam(id, name, value);
  const width = boxSize("keyboard").width;
  const startMidi = safeMidi(paramOf<string>(b, "note"), 57);
  const pMin = safeMidi(paramOf<string>(b, "pitch_min"), 33);
  const pMax = safeMidi(paramOf<string>(b, "pitch_max"), 81);
  const glide = paramOf<number>(b, "glide") ?? (defaultParam("keyboard", "glide") as number);
  const retrigger =
    paramOf<boolean>(b, "retrigger") ?? (defaultParam("keyboard", "retrigger") as boolean);

  // Performance state (play/performer.ts): armed, held notes, MIDI. Selectors return
  // primitives (a string of notes), so the box re-renders only when they change.
  const armed = usePlayStore((s) => s.armed === id);
  const litKey = usePlayStore((s) => heldNotes(s.held, id).join(","));
  const lit = litKey === "" ? [] : litKey.split(",").map(Number);
  const midi = usePlayStore((s) => s.midi);
  const midiInputs = usePlayStore((s) => s.midiInputs);

  // The piano's octave is a view setting of this face, not patch data. It starts where the
  // computer keys start (A = C3), so both play the same keys.
  const [low, setLow] = useState(START_C);
  const advanced = useEditorStore((s) => s.expanded.has(id));
  const setExpanded = useEditorStore((s) => s.setExpanded);
  useEffect(() => () => setExpanded(id, false), [id, setExpanded]);
  const advancedId = useId();

  /** The pitch control as a frequency, with this box's pitch range. */
  const pitchHz = (q: number): string => formatHz(hzOf(pMin + q * (pMax - pMin)));

  const screenW = width - 24 - PORT_COLUMN;
  return (
    <BoxFrame
      data={data}
      selected={selected}
      width={width}
      className={armed ? "armed" : ""}
      screen={
        <div className="screen-with-ports" style={{ width: width - 24 }}>
          <div
            className="screen key-display"
            style={{ width: screenW }}
            role="img"
            aria-label={t.keyboardScreen}
          >
            <LiveText
              blockId={id}
              name="note"
              format={midiToNote}
              fallback={midiToNote(startMidi)}
              className="key-note"
            />
            <LiveText
              blockId={id}
              name="pitch"
              format={pitchHz}
              fallback={formatHz(hzOf(startMidi))}
              className="key-hz"
            />
          </div>
          <PortColumn
            blockId={id}
            lampTitle={t.gateLampTitle}
            ports={[
              { name: "pitch", label: labelOf("pitch") },
              { name: "gate", label: labelOf("gate"), gate: true },
            ]}
          />
        </div>
      }
    >
      <div className="piano-row">
        <button
          type="button"
          className="small-button nodrag octave-shift"
          aria-label={t.pianoOctaveDown}
          title={t.pianoOctaveDown}
          disabled={low <= LOWEST_C}
          onClick={() => setLow((l) => Math.max(LOWEST_C, l - 12))}
        >
          ◀
        </button>
        <Piano
          low={low}
          octaves={OCTAVES}
          lit={lit}
          label={t.piano(midiToNote(low), midiToNote(low + 12 * OCTAVES - 1))}
          onPress={(pointer, note) => pressNote(`pointer:${id}:${pointer}`, id, note)}
          onRelease={(pointer) => releaseNote(`pointer:${id}:${pointer}`)}
        />
        <button
          type="button"
          className="small-button nodrag octave-shift"
          aria-label={t.pianoOctaveUp}
          title={t.pianoOctaveUp}
          disabled={low >= HIGHEST_C}
          onClick={() => setLow((l) => Math.min(HIGHEST_C, l + 12))}
        >
          ▶
        </button>
      </div>
      <div className="field-row play-sources">
        <button
          type="button"
          className={`arm-button nodrag${armed ? " on" : ""}`}
          aria-pressed={armed}
          title={t.keysArmTitle}
          onClick={() => toggleArm(id)}
        >
          <span className="arm-led" aria-hidden="true" />
          {t.keysArm}
        </button>
        {midiSupported() && (
          <button
            type="button"
            className={`arm-button nodrag${midi === "on" ? " on" : ""}`}
            title={midi === "denied" ? t.midiDenied : t.midiTitle}
            disabled={midi === "asking" || midi === "denied"}
            onClick={() => {
              if (!armed) toggleArm(id);
              // A separate file, downloaded the first time someone asks for MIDI.
              void import("../play/midiAccess.ts").then((m) => m.connectMidi());
            }}
          >
            {t.midi}
            {midi === "on" && <span className="midi-count">{t.midiOn(midiInputs)}</span>}
            {midi === "asking" && <span className="midi-count">{t.midiAsking}</span>}
          </button>
        )}
      </div>
      <Row data={data}>
        <Knob
          label={labelOf("glide")}
          value={glide}
          scale={UNIT}
          format={(u) => formatGlide(u, t.glideOff)}
          parse={(text) => parseGlide(text, t.glideOff)}
          onChange={(v) => set("glide", v)}
          onReset={() => set("glide", null)}
        />
      </Row>
      <div className="field-row" title={t.retriggerHint}>
        <Switch
          label={labelOf("retrigger")}
          value={retrigger}
          onChange={(v) => set("retrigger", v)}
        />
      </div>
      <div className="field-row" title={t.startNoteHint}>
        <span className="label">{t.startNote}</span>
        <NotePicker
          label={t.startNote}
          midi={startMidi}
          showHz
          onChange={(m) => set("note", midiToNote(m))}
        />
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

/** The pitch range under "More", as on the Dynamical box (shared with the Quantizer). */
export function PitchRange(props: {
  min: number;
  max: number;
  onMin: (midi: number) => void;
  onMax: (midi: number) => void;
}): ReactNode {
  return (
    <div className="field-row" title={t.pitchRangeHint}>
      <span className="label">{t.pitchRange}</span>
      <span className="range-pickers">
        <NotePicker
          label={`${t.pitchRange} min`}
          midi={props.min}
          compact
          max={props.max - 1}
          onChange={props.onMin}
        />
        <span aria-hidden="true">–</span>
        <NotePicker
          label={`${t.pitchRange} max`}
          midi={props.max}
          compact
          min={props.min + 1}
          onChange={props.onMax}
        />
      </span>
    </div>
  );
}
