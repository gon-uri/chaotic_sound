/**
 * Small live indicators for the playing boxes, written by the animation loop (not React), so
 * they follow the probes 30 times a second without re-rendering anything:
 *
 * - `Lamp`: lit while a gate is high, with a short flash each time it rises;
 * - `PortColumn`: the names of a box's outputs beside their jacks, each with a tiny meter of
 *   its value (or a lamp, for a gate).
 */

import { type ReactNode, useEffect, useRef } from "react";
import { getProbe } from "../audio/probes.ts";
import { onFrame } from "./frameLoop.ts";

/** Follow a probe value with `apply(element, value)` on every frame where it changes. */
function useProbeEffect<E extends HTMLElement>(
  blockId: string,
  name: string,
  apply: (el: E, v: number | undefined, prev: number | undefined) => void,
) {
  const ref = useRef<E>(null);
  const latest = useRef(apply);
  latest.current = apply;
  useEffect(() => {
    let prev: number | undefined = Number.NaN;
    return onFrame(() => {
      const v = getProbe(blockId)?.values[name];
      if (v === prev || (v === undefined && prev === undefined)) return;
      if (ref.current) latest.current(ref.current, v, prev);
      prev = v;
    });
  }, [blockId, name]);
  return ref;
}

/** Light the lamp; on a rise, restart its flash animation (CSS `.lamp.flash`). */
function lightLamp(el: HTMLElement, v: number | undefined, prev: number | undefined): void {
  const on = v !== undefined && v >= 0.5;
  el.dataset.on = on ? "on" : "off";
  if (on && !(prev !== undefined && prev >= 0.5)) {
    el.classList.remove("flash");
    void el.offsetWidth; // reading the layout restarts a CSS animation on the next add
    el.classList.add("flash");
  }
}

export function Lamp(props: {
  blockId: string;
  /** The probe value read as a gate (high at ≥ 0.5). */
  name: string;
  title: string;
  className?: string;
}): ReactNode {
  const ref = useProbeEffect<HTMLSpanElement>(props.blockId, props.name, lightLamp);
  return (
    <span
      ref={ref}
      className={`lamp ${props.className ?? ""}`}
      data-on="off"
      role="img"
      aria-label={props.title}
      title={props.title}
    />
  );
}

/** A tiny bar meter of a control value in [0, 1]. */
function MiniMeter(props: { blockId: string; name: string }): ReactNode {
  const ref = useProbeEffect<HTMLSpanElement>(props.blockId, props.name, (el, v) => {
    const x = v !== undefined && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
    el.style.setProperty("--v", x.toFixed(3));
  });
  return (
    <span className="mini-meter" aria-hidden="true">
      <span ref={ref} className="mini-meter-bar" />
    </span>
  );
}

export interface PortInfo {
  /** The output port's name (also its probe value's name). */
  readonly name: string;
  readonly label: string;
  /** A gate shows a lamp; any other control a bar. */
  readonly gate?: boolean;
}

/**
 * The output names and live values, beside the jacks. BoxFrame spreads n outputs at
 * (i + 1)/(n + 1) of the screen area's height; the labels use the same rule.
 */
export function PortColumn(props: {
  blockId: string;
  ports: readonly PortInfo[];
  lampTitle: string;
}): ReactNode {
  const n = props.ports.length;
  return (
    <div className="port-column">
      {props.ports.map((p, i) => (
        <span key={p.name} className="port-label" style={{ top: `${((i + 1) / (n + 1)) * 100}%` }}>
          <span className="port-label-name">{p.label}</span>
          {p.gate ? (
            <Lamp blockId={props.blockId} name={p.name} title={props.lampTitle} />
          ) : (
            <MiniMeter blockId={props.blockId} name={p.name} />
          )}
        </span>
      ))}
    </div>
  );
}
