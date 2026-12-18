/**
 * The note picker: a button showing the note and its frequency; it opens a one-octave
 * keyboard with an octave switch. On the button, the arrow keys move a semitone
 * (Shift: an octave).
 */

import { type ReactNode, useRef, useState } from "react";
import { t } from "../strings.ts";
import {
  clampMidi,
  formatHz,
  hzOf,
  MIDI_MAX,
  MIDI_MIN,
  midiToNote,
  PITCH_CLASSES,
} from "./notes.ts";
import { Popover } from "./Popover.tsx";

/** Keyboard layout of one octave: white keys in order, black keys between them. */
const WHITE = [0, 2, 4, 5, 7, 9, 11];
const BLACK: readonly [number, number][] = [
  [1, 1],
  [3, 2],
  [6, 4],
  [8, 5],
  [10, 6],
]; // [semitone, index of the white key it sits before]

export function NotePicker(props: {
  label: string;
  midi: number;
  cents?: number;
  onChange: (midi: number) => void;
  /** Show the frequency next to the note (the main note; not the range ends). */
  showHz?: boolean;
  compact?: boolean;
  min?: number;
  max?: number;
}): ReactNode {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const min = props.min ?? MIDI_MIN;
  const max = props.max ?? MIDI_MAX;
  const [octave, setOctave] = useState(Math.floor(props.midi / 12) - 1);
  const note = midiToNote(props.midi);
  const set = (m: number): void => props.onChange(Math.max(min, Math.min(max, clampMidi(m))));

  const key = (semitone: number, black: boolean, left?: number): ReactNode => {
    const m = 12 * (octave + 1) + semitone;
    const disabled = m < min || m > max;
    const name = `${PITCH_CLASSES[semitone]}${octave}`;
    return (
      <button
        key={semitone}
        type="button"
        className={`pkey ${black ? "black" : "white"}${m === props.midi ? " on" : ""}`}
        style={left !== undefined ? { left: `calc(${left} * 100% / 7 - 4.5%)` } : undefined}
        disabled={disabled}
        aria-label={name}
        aria-pressed={m === props.midi}
        title={`${name} · ${formatHz(hzOf(m))}`}
        onClick={() => set(m)}
      >
        {!black && <span>{semitone === 0 ? name : ""}</span>}
      </button>
    );
  };

  return (
    <>
      <button
        ref={anchor}
        type="button"
        className={`note-button nodrag${props.compact ? " compact" : ""}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={t.noteHint}
        onClick={() => {
          setOctave(Math.floor(props.midi / 12) - 1);
          setOpen((o) => !o);
        }}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 12 : 1;
          if (e.key === "ArrowUp" || e.key === "ArrowRight") set(props.midi + step);
          else if (e.key === "ArrowDown" || e.key === "ArrowLeft") set(props.midi - step);
          else return;
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        {/* The accessible name is the visible text with the label in front ("Note: A3 220.0
            Hz"): the label is in a span that only screen readers see. */}
        <span className="sr-only">{props.label}: </span>
        <span className="note-name">{note}</span>
        {props.showHz && (
          <span className="note-hz">{formatHz(hzOf(props.midi, props.cents ?? 0))}</span>
        )}
      </button>
      <Popover
        anchor={anchor}
        open={open}
        onClose={() => setOpen(false)}
        className="note-popover"
        label={props.label}
      >
        <div className="octave-row">
          <button
            type="button"
            aria-label={t.octaveDown}
            disabled={12 * (octave + 1) <= min}
            onClick={() => setOctave((o) => o - 1)}
          >
            ◀
          </button>
          <span className="octave-label">
            {t.octave} {octave}
          </span>
          <button
            type="button"
            aria-label={t.octaveUp}
            disabled={12 * (octave + 2) > max}
            onClick={() => setOctave((o) => o + 1)}
          >
            ▶
          </button>
        </div>
        <div className="piano">
          {WHITE.map((s) => key(s, false))}
          {BLACK.map(([s, i]) => key(s, true, i))}
        </div>
        <div className="note-popover-foot">
          <span>{midiToNote(props.midi)}</span>
          <span>{formatHz(hzOf(props.midi, props.cents ?? 0))}</span>
        </div>
      </Popover>
    </>
  );
}
