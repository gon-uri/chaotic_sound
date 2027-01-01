/**
 * The glass: the part of the Play view that a finger plays (ADR 0053). It takes the pointers,
 * shows the words at the four edges and the light (light.ts), and holds the two sliders that
 * a keyboard or a screen reader uses instead of a finger.
 *
 * A **pointer** is the browser's word for a finger, a pen or the mouse; each finger on the
 * screen has a `pointerId` of its own. The glass follows one of them from the moment it comes
 * down. `setPointerCapture` sends it that pointer's events even when it slides over a bar.
 */

import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { audioGraph, useAudioStore } from "../audio/engineBridge.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { useCoarse } from "../touch/layout.ts";
import { fieldOf, positionAt, pulledHome, type Rect } from "./geometry.ts";
import { type AxisName, place } from "./hands.ts";
import { startLight } from "./light.ts";
import { type Axis, cellAt, homeOf, type PadSpec, type Point } from "./plan.ts";
import { lift, moveTo, touch, usePadStore } from "./player.ts";
import { cellNotes, playsKeys, sayPosition } from "./reading.ts";
import { pt } from "./strings.ts";

/** Has a finger played the pad in this visit? Then it needs no hint any more. */
let knowsHow = false;

/**
 * A phone lets a page start its sound only when a finger *lifts* (or taps), not when it comes
 * down. The first touch has asked for the sound; this wakes the browser's audio if it waits.
 */
function wakeAudio(): void {
  const ctx = audioGraph()?.ctx;
  if (ctx !== undefined && ctx.state !== "running") void ctx.resume();
}

/** One direction of the pad as a range input: what a screen reader reads and moves. */
function AxisSlider({ name, axis }: { name: AxisName; axis: Axis }): ReactNode {
  const doc = usePatchStore((s) => s.doc);
  const notes = cellNotes(doc, axis);
  const low = pt.words[axis.low];
  const high = pt.words[axis.high];
  // In notes the slider counts cells, along a knob's axis it counts percent.
  const top = notes === null ? 100 : notes.length - 1;
  const value = usePadStore((s) =>
    notes === null ? Math.round(100 * s.at[name]) : cellAt(s.at[name], notes.length),
  );
  const text = usePadStore((s) =>
    sayPosition(axis, s.at[name], notes, { low, high, atHome: pt.atHome, toward: pt.toward }),
  );
  return (
    <input
      type="range"
      className="sr-only"
      data-axis={name}
      min={0}
      max={top}
      value={value}
      aria-label={name === "x" ? pt.across(low, high) : pt.up(low, high)}
      aria-valuetext={text}
      aria-orientation={name === "x" ? "horizontal" : "vertical"}
      onChange={(e) => {
        const v = Number(e.target.value);
        if (notes !== null) place(name, (v + 0.5) / notes.length);
        // The percent next to home is home itself, which may lie between two of them.
        else place(name, Math.round(100 * homeOf(axis)) === v ? homeOf(axis) : v / 100);
      }}
    />
  );
}

/**
 * Before the first touch: what to do, in two short lines. They stand under the light, whose
 * note is above it, or in the upper half when home is low.
 */
function Hint({ pad }: { pad: PadSpec }): ReactNode {
  const coarse = useCoarse();
  const playing = useAudioStore((s) => s.playing);
  const [shown, setShown] = useState(!knowsHow);
  useEffect(
    () =>
      usePadStore.subscribe((s, prev) => {
        // The light moved, and not because another patch came with its own home.
        if (s.at === prev.at || s.pad !== prev.pad) return;
        knowsHow = true;
        setShown(false);
      }),
    [],
  );
  if (!shown) return null;
  const keys = playsKeys(pad.x) || playsKeys(pad.y);
  return (
    <div className={`pad-hint${homeOf(pad.y) < 0.45 ? " pad-hint-high" : ""}`}>
      <p className="pad-hint-title">{coarse ? pt.hintTouch : pt.hintMouse}</p>
      <p>{playing ? (keys ? pt.hintLine : pt.hintHome) : pt.hintStart}</p>
    </div>
  );
}

export function Glass({ pad }: { pad: PadSpec }): ReactNode {
  const glass = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  /** The pointer that plays, or null. */
  const finger = useRef<number | null>(null);

  const rect = (): Rect => glass.current!.getBoundingClientRect();
  const placeOf = (e: PointerEvent): Point => {
    const field = fieldOf(rect());
    return pulledHome(pad, field, positionAt(field, e.clientX, e.clientY));
  };
  const letGo = (): void => {
    if (finger.current === null) return;
    finger.current = null;
    lift();
  };

  useEffect(() => startLight(canvas.current!, () => glass.current!.getBoundingClientRect()), []);

  // The words light up as the light comes near: a number from 0 to 1 for each (pad.css).
  useEffect(() => {
    const show = ({ at }: { at: Point }): void => {
      const near = { left: 1 - at.x, right: at.x, bottom: 1 - at.y, top: at.y };
      for (const [side, v] of Object.entries(near)) {
        glass.current?.style.setProperty(`--near-${side}`, Math.max(0, 2 * v - 1).toFixed(2));
      }
    };
    show(usePadStore.getState());
    return usePadStore.subscribe(show);
  }, []);

  // No stuck notes: a finger whose end the page never hears of (another app came to the
  // front, the tab was left) counts as lifted.
  useEffect(() => {
    const release = (): void => {
      if (finger.current !== null) lift();
      finger.current = null;
    };
    const onHide = (): void => {
      if (document.hidden) release();
    };
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, []);

  return (
    <>
      {/* biome-ignore lint/a11y/noAriaHiddenOnFocusable: a canvas takes no focus */}
      <canvas ref={canvas} className="pad-light" aria-hidden="true" />
      {/* biome-ignore lint/a11y/useSemanticElements: a <fieldset> is for the fields of a form */}
      <div
        ref={glass}
        className="pad-glass"
        role="group"
        aria-label={pt.button}
        onPointerDown={(e) => {
          if (finger.current !== null || e.button !== 0) return; // one finger plays
          finger.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          touch(placeOf(e));
        }}
        onPointerMove={(e) => {
          if (e.pointerId !== finger.current) return;
          // Another patch came under the finger ("next"): it goes on playing the new one.
          if (usePadStore.getState().touching) moveTo(placeOf(e));
          else touch(placeOf(e));
        }}
        onPointerUp={(e) => {
          wakeAudio();
          if (e.pointerId === finger.current) letGo();
        }}
        onPointerCancel={(e) => e.pointerId === finger.current && letGo()}
        onLostPointerCapture={(e) => e.pointerId === finger.current && letGo()}
        onTouchEnd={wakeAudio}
        onContextMenu={(e) => e.preventDefault()} // a long press is playing, not a menu
      >
        <AxisSlider name="x" axis={pad.x} />
        <AxisSlider name="y" axis={pad.y} />
        {/* A screen reader gets the words from the sliders. */}
        <div aria-hidden="true">
          <span className="pad-word pad-word-top">{pt.words[pad.y.high]}</span>
          <span className="pad-word pad-word-left">{pt.words[pad.x.low]}</span>
          <span className="pad-word pad-word-right">{pt.words[pad.x.high]}</span>
          <span className="pad-word pad-word-bottom">{pt.words[pad.y.low]}</span>
        </div>
        <Hint pad={pad} />
      </div>
    </>
  );
}
