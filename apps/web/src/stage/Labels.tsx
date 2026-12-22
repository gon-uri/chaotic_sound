/**
 * The labels of the orbits: "Rössler · A3 · lead", plain HTML over the canvas. The note is the
 * one that sounds now (voices.ts, `soundingNote`). Each label stands under the lowest point its
 * orbit can reach on the screen, whatever way the orbit is turned, and moves by whole pixels,
 * so it neither covers the bright trail nor trembles.
 */

import { useFrame } from "@react-three/fiber";
import { type ReactNode, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useAudioStore } from "../audio/engineBridge.ts";
import { getProbe } from "../audio/probes.ts";
import type { Actors } from "./actors.ts";
import { soundingNote, type Voice } from "./voices.ts";

/** The label's parts; a plain string under the teacher's curtain (a letter, no note). */
export type LabelText = string | { name: string; note: string | null; id: string };

/** Pixels between the orbit's lowest point and its label. */
const GAP_PX = 6;
/** A new note must hold for this long before the label says it (a glide passes many). */
const NOTE_HOLD_MS = 70;

/** One label's element and what it shows (kept so that the page is touched only on change). */
export interface LabelEntry {
  readonly el: HTMLElement;
  readonly note: HTMLElement | null;
  shown: string | null;
  next: string | null;
  since: number;
  x: number;
  y: number;
}
export type LabelEntries = Map<string, LabelEntry>;

/**
 * Inside the canvas: places the labels after everything has moved. A turning orbit's corners
 * sweep a circle around its foot, so the circle's lowest point on the screen is the place.
 */
export function LabelTracker(props: {
  voices: readonly Voice[];
  actors: Actors;
  labels: LabelEntries;
  /** Half the orbit's width, in scene units. */
  radius: number;
}): null {
  const p = useMemo(() => new THREE.Vector3(), []);
  useFrame((state) => {
    const { width, height } = state.size;
    const playing = useAudioStore.getState().playing;
    const now = performance.now();
    for (const v of props.voices) {
      const label = props.labels.get(v.id);
      if (label === undefined) continue;
      const actor = props.actors.get(v.id);
      if (!actor?.place.visible || !actor.arrived) {
        label.el.style.visibility = "hidden";
        continue;
      }
      const r = props.radius;
      p.set(0, -r, 0);
      actor.place.localToWorld(p).project(state.camera); // now in [-1, 1] across the window
      const x = ((p.x + 1) / 2) * width;
      const ahead = p.z < 1; // not behind the camera
      let low = Number.NEGATIVE_INFINITY;
      for (let k = 0; k < 8; k++) {
        const a = (Math.PI * k) / 4;
        p.set(r * Math.cos(a), -r, actor.flat ? 0 : r * Math.sin(a));
        actor.place.localToWorld(p).project(state.camera);
        low = Math.max(low, ((1 - p.y) / 2) * height);
      }
      const y = low + GAP_PX;
      // Whole pixels, and only when it has really moved: text that creeps looks blurred.
      if (Math.abs(x - label.x) > 0.75) label.x = Math.round(x);
      if (Math.abs(y - label.y) > 0.75) label.y = Math.round(y);
      label.el.style.visibility = ahead ? "visible" : "hidden";
      label.el.style.transform = `translate(-50%, 0) translate(${label.x}px, ${label.y}px)`;

      if (label.note === null) continue;
      const note = soundingNote(v.note, playing ? getProbe(v.id)?.values.hz : undefined);
      if (note !== label.next) {
        label.next = note;
        label.since = now;
      }
      if (note !== label.shown && (!playing || now - label.since >= NOTE_HOLD_MS)) {
        label.shown = note;
        label.note.textContent = note ?? "";
      }
    }
  });
  return null;
}

function Label(props: { id: string; text: LabelText; entries: LabelEntries }): ReactNode {
  const { id, text, entries } = props;
  const ref = useRef<HTMLSpanElement>(null);
  const plain = typeof text === "string";
  useEffect(() => {
    const el = ref.current;
    if (el === null) return;
    const note = el.querySelector<HTMLElement>(".stage-label-note");
    entries.set(id, { el, note, shown: null, next: null, since: 0, x: -1, y: -1 });
    return () => {
      entries.delete(id);
    };
  }, [id, entries]);
  return (
    <span ref={ref} className="stage-label">
      {plain ? (
        text
      ) : (
        <>
          {text.name}
          {text.note !== null && " · "}
          {/* Written by LabelTracker: React leaves an element without children alone. */}
          {text.note !== null && <span className="stage-label-note" />}
          {` · ${text.id}`}
        </>
      )}
    </span>
  );
}

export function Labels(props: {
  voices: readonly Voice[];
  texts: readonly (LabelText | null)[];
  entries: LabelEntries;
}): ReactNode {
  return (
    <div className="stage-labels">
      {props.voices.map((v, i) => {
        const text = props.texts[i];
        if (text == null) return null;
        // Under the curtain a label has other parts: a new element (another key).
        const kind = typeof text === "string" ? "letter" : text.note === null ? "name" : "note";
        return <Label key={`${v.id} ${kind}`} id={v.id} text={text} entries={props.entries} />;
      })}
    </div>
  );
}
