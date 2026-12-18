/**
 * Keyboards drawn with HTML:
 *
 * - `Piano`: a playable keyboard of whole octaves for the Keyboard box. Press a key to play
 *   it; drag across the keys and the note follows from key to key (a glide, if the box has
 *   one). It works with a mouse, a pen or fingers: the browser's *pointer events* cover all
 *   three, and `setPointerCapture` keeps sending a pointer's moves to the piano while it is
 *   down, even outside it. Each pointer (each finger) holds its own note.
 * - `ScaleKeys`: one octave that only shows things (the Quantizer's scale and note).
 */

import { type PointerEvent, type ReactNode, useEffect, useRef } from "react";
import { getProbe } from "../audio/probes.ts";
import { onFrame } from "./frameLoop.ts";
import { midiToNote } from "./notes.ts";

/** White keys of an octave (semitones above C), and the black ones with the white key they follow. */
const WHITE = [0, 2, 4, 5, 7, 9, 11];
const BLACK: readonly (readonly [number, number])[] = [
  [1, 0],
  [3, 1],
  [6, 3],
  [8, 4],
  [10, 5],
];

/** The keys of `octaves` octaves from MIDI `low` (a C): white ones in order, then the black. */
function keysOf(low: number, octaves: number) {
  const whites: number[] = [];
  const blacks: { midi: number; after: number }[] = [];
  for (let o = 0; o < octaves; o++) {
    for (const s of WHITE) whites.push(low + 12 * o + s);
    for (const [s, w] of BLACK) blacks.push({ midi: low + 12 * o + s, after: 7 * o + w });
  }
  return { whites, blacks };
}

export function Piano(props: {
  /** MIDI number of the lowest C. */
  low: number;
  octaves: number;
  /** Notes to light (held). */
  lit: readonly number[];
  label: string;
  onPress: (pointer: number, midi: number) => void;
  onRelease: (pointer: number) => void;
}): ReactNode {
  const { whites, blacks } = keysOf(props.low, props.octaves);
  const root = useRef<HTMLDivElement>(null);
  const down = useRef(new Map<number, number>()); // pointer id → note held
  const latest = useRef(props);
  latest.current = props;

  // Let go of every note when the piano leaves the page (the box was removed).
  useEffect(
    () => () => {
      for (const id of down.current.keys()) latest.current.onRelease(id);
      down.current.clear();
    },
    [],
  );

  /** The note under a point, or null (between keys, or off the piano). */
  const noteAt = (x: number, y: number): number | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-midi]");
    if (!el || !root.current?.contains(el)) return null;
    return Number(el.dataset.midi);
  };

  const onDown = (e: PointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0) return;
    const note = noteAt(e.clientX, e.clientY);
    if (note === null) return;
    e.preventDefault(); // no focus change, no text selection
    e.currentTarget.setPointerCapture(e.pointerId);
    down.current.set(e.pointerId, note);
    props.onPress(e.pointerId, note);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>): void => {
    const held = down.current.get(e.pointerId);
    if (held === undefined) return;
    const note = noteAt(e.clientX, e.clientY);
    if (note === null || note === held) return;
    down.current.set(e.pointerId, note);
    props.onPress(e.pointerId, note); // the same pointer: a slide from key to key
  };
  const onUp = (e: PointerEvent<HTMLDivElement>): void => {
    if (!down.current.delete(e.pointerId)) return;
    props.onRelease(e.pointerId);
  };

  const key = (midi: number, black: boolean, left?: number): ReactNode => {
    const name = midiToNote(midi);
    const on = props.lit.includes(midi);
    return (
      <button
        key={midi}
        type="button"
        tabIndex={-1}
        data-midi={midi}
        className={`pk ${black ? "black" : "white"}${on ? " on" : ""}`}
        style={left !== undefined ? { left: `${left}%` } : undefined}
        aria-label={name}
        aria-pressed={on}
        // A click without a pointer (a screen reader's "activate"): a short note.
        onClick={(e) => {
          if (e.detail !== 0) return;
          props.onPress(-1, midi);
          setTimeout(() => props.onRelease(-1), 300);
        }}
      >
        {!black && midi % 12 === 0 && <span className="pk-name">{name}</span>}
      </button>
    );
  };

  const width = 100 / whites.length;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a group of piano keys, not a form fieldset
    <div
      ref={root}
      className="piano-keys nodrag nopan"
      role="group"
      aria-label={props.label}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onLostPointerCapture={onUp}
    >
      {whites.map((m) => key(m, false))}
      {blacks.map((b) => key(b.midi, true, (b.after + 1) * width))}
    </div>
  );
}

/**
 * One octave, C to B: the notes of a scale lit, the note being played (the probe's `note`)
 * bright. Display only.
 */
export function ScaleKeys(props: {
  blockId: string;
  /** Pitch classes in the scale (0 = C). */
  lit: readonly number[];
  root: number;
  label: string;
}): ReactNode {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let last = -1;
    return onFrame(() => {
      const v = getProbe(props.blockId)?.values.note;
      const pc = v !== undefined && Number.isFinite(v) ? ((Math.round(v) % 12) + 12) % 12 : -1;
      if (pc === last || !ref.current) return;
      last = pc;
      for (const el of ref.current.querySelectorAll<HTMLElement>("[data-pc]")) {
        el.classList.toggle("playing", Number(el.dataset.pc) === pc);
      }
    });
  }, [props.blockId]);
  const cls = (pc: number, black: boolean) =>
    `sk ${black ? "black" : "white"}${props.lit.includes(pc) ? " lit" : ""}${pc === props.root ? " root" : ""}`;
  return (
    <div ref={ref} className="scale-keys" role="img" aria-label={props.label}>
      {WHITE.map((pc) => (
        <span key={pc} data-pc={pc} className={cls(pc, false)} />
      ))}
      {BLACK.map(([pc, w]) => (
        <span
          key={pc}
          data-pc={pc}
          className={cls(pc, true)}
          style={{ left: `${((w + 1) * 100) / 7}%` }}
        />
      ))}
    </div>
  );
}
