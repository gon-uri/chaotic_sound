/**
 * A rotary knob (SVG).
 *
 * - Drag up or down to turn it (Shift = fine), or use the mouse wheel, or the keyboard
 *   (arrows, Page Up/Down, Home, End) when it has focus. Double-click resets the default;
 *   on a touch screen, a double tap does (ADR 0028).
 * - Click the readout to type an exact value (when the knob knows how to parse it).
 * - When a cable drives the knob's input, the cable's value replaces the knob's (spec §3):
 *   the knob then shows the live value as an arc in the cable's colour, and the hand-set
 *   pointer dims. The live arc is updated by the shared animation loop, not by React.
 * - Optional ticks mark notable values (for example the classic parameter of a system);
 *   clicking a tick sets the knob there.
 */

import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { getProbe } from "../audio/probes.ts";
import { endGesture } from "../store/gesture.ts";
import { onFrame } from "./frameLoop.ts";
import {
  angleOf,
  arcPath,
  dragNorm,
  type KnobScale,
  keyNorm,
  polar,
  wheelNorm,
} from "./knobMath.ts";

export interface KnobLive {
  /** The probe to read: `getProbe(blockId)?.values[name]` (in the knob's own units). */
  readonly blockId: string;
  readonly name: string;
  /** Colour of the driving cable. */
  readonly signal: "audio" | "control";
}

export interface KnobTick {
  readonly value: number;
  /** Tooltip and accessible name, e.g. "Classic value ρ = 28". */
  readonly title: string;
}

export interface KnobProps {
  /** The silkscreened label (may hold a symbol that keeps its case, e.g. "ρ"). */
  readonly label: ReactNode;
  readonly value: number;
  readonly scale: KnobScale;
  readonly onChange: (value: number) => void;
  /** Double-click: back to the default (e.g. remove the param from the patch). */
  readonly onReset: () => void;
  /** The readout, e.g. "ρ = 48.03". */
  readonly format: (value: number) => string;
  /** Text typed in the readout → a value in the knob's units, or null if invalid. */
  readonly parse?: (text: string) => number | null;
  /** Set when a cable drives this knob's input. */
  readonly live?: KnobLive | null;
  /** A note under the readout when driven, e.g. "cable". */
  readonly drivenNote?: string;
  readonly ticks?: readonly KnobTick[];
  /** Draw the value arc from the centre (for signed values such as cents). */
  readonly bipolar?: boolean;
  readonly size?: number;
}

const R_ARC = 16;
/** Two taps closer than this are a double tap. */
const DOUBLE_TAP_MS = 320;
/** A finger that moves less than this is tapping, not turning. */
const TAP_SLOP_PX = 3;
const R_BODY = 11.5;

export function Knob(props: KnobProps): ReactNode {
  const { scale, value } = props;
  const size = props.size ?? 44;
  const c = 22; // the SVG is drawn in a 44 × 44 box and scaled
  const n = scale.toNorm(value);
  const labelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const liveArcRef = useRef<SVGPathElement>(null);
  const liveGlowRef = useRef<SVGPathElement>(null);
  const liveTextRef = useRef<HTMLSpanElement>(null);
  const [editing, setEditing] = useState(false);

  // Latest props for event handlers and the animation loop (latest-ref pattern).
  const latest = useRef(props);
  latest.current = props;

  // Coalesce changes to one per animation frame: a fast drag fires many pointer events,
  // and each accepted change is validated by the engine and stored in the undo history.
  const pending = useRef<number | null>(null);
  const flush = (): void => {
    const next = pending.current;
    pending.current = null;
    if (next !== null && next !== latest.current.value) latest.current.onChange(next);
  };
  const commit = (v: number): void => {
    if (pending.current === null) requestAnimationFrame(flush);
    pending.current = v;
  };
  /** The knob is let go: hand over the last change, and end the undo step (ADR 0049). */
  const letGo = (): void => {
    flush();
    endGesture();
  };
  const setNorm = (next: number): void => commit(scale.fromNorm(next));
  // The position the user is steering from (the pending value during a fast drag).
  const currentNorm = (): number =>
    pending.current !== null ? scale.toNorm(pending.current) : scale.toNorm(latest.current.value);

  // Wheel: React registers wheel listeners as "passive" (they cannot cancel scrolling), so
  // we add our own listener with { passive: false } to keep the page from scrolling.
  useEffect(() => {
    const el = rootRef.current?.querySelector<HTMLDivElement>(".knob-focus");
    if (!el) return;
    const onWheel = (e: WheelEvent): void => {
      e.preventDefault();
      setNorm(wheelNorm(currentNorm(), e.deltaY, e.shiftKey));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });

  // The live arc: read the probe on every frame while a cable drives the knob.
  const live = props.live ?? null;
  const liveBlock = live?.blockId;
  const liveName = live?.name;
  useEffect(() => {
    const root = rootRef.current;
    if (liveBlock === undefined || liveName === undefined || !root) {
      if (root) root.dataset.live = "off";
      return;
    }
    const show = (v: number | undefined): void => {
      const on = v !== undefined && Number.isFinite(v);
      root.dataset.live = on ? "on" : "off";
      const p = latest.current;
      const ln = on ? p.scale.toNorm(v) : 0;
      const d = on ? arcPath(c, c, R_ARC, p.bipolar ? 0.5 : 0, ln) : "";
      liveArcRef.current?.setAttribute("d", d);
      liveGlowRef.current?.setAttribute("d", d);
      if (liveTextRef.current) liveTextRef.current.textContent = on ? p.format(v) : "";
    };
    let last = Number.NaN;
    const off = onFrame(() => {
      const v = getProbe(liveBlock)?.values[liveName];
      if (v === last) return;
      last = v ?? Number.NaN;
      show(v);
    });
    return () => {
      off();
      show(undefined); // the cable is gone: its value must not stay beside the knob's own
    };
  }, [liveBlock, liveName]);

  // Pointer dragging. `setPointerCapture` keeps sending pointer events to the knob even
  // when the pointer leaves it, so a drag never "drops" the knob.
  // `moved` tells a drag from a tap; `lastTap` is when the last tap ended (double tap).
  const drag = useRef<{ y: number; n: number; y0: number; moved: boolean } | null>(null);
  const lastTap = useRef(0);
  const onPointerDown = (e: PointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0) return;
    e.currentTarget.focus();
    // A finger or a pen: a second tap soon after a first one resets the knob. (A mouse has
    // the browser's own double-click, below.) `pointerType` says what made the event.
    if (e.pointerType !== "mouse" && e.timeStamp - lastTap.current < DOUBLE_TAP_MS) {
      lastTap.current = 0;
      drag.current = null;
      props.onReset();
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, n, y0: e.clientY, moved: false };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>): void => {
    const d = drag.current;
    if (!d) return;
    const next = dragNorm(d.n, d.y - e.clientY, e.shiftKey);
    // Move the reference point each event, so pressing Shift mid-drag changes the speed
    // from here on instead of jumping.
    const moved = d.moved || Math.abs(e.clientY - d.y0) > TAP_SLOP_PX;
    drag.current = { ...d, y: e.clientY, n: next, moved };
    if (moved) setNorm(next);
  };
  const endDrag = (e: PointerEvent<HTMLDivElement>): void => {
    const d = drag.current;
    drag.current = null;
    if (d) letGo();
    if (d && !d.moved && e.type === "pointerup") lastTap.current = e.timeStamp;
  };
  const onKeyDown = (e: KeyboardEvent): void => {
    const next = keyNorm(currentNorm(), e.key, e.shiftKey);
    if (next === null) return;
    e.preventDefault();
    e.stopPropagation(); // keep arrows from moving the selected box
    setNorm(next);
  };

  const pointer = polar(c, c, R_BODY - 2, angleOf(n));
  const pointerIn = polar(c, c, 3, angleOf(n));
  const valueText = props.format(value);
  const driven = live !== null;

  return (
    <div
      ref={rootRef}
      className={`knob nodrag nopan nowheel${driven ? " driven" : ""}`}
      data-signal={live?.signal}
    >
      {/* The dial and its ticks. The ticks are buttons of their own, so they sit beside the
          slider element, not inside it (a button inside a slider confuses screen readers). */}
      <div className="knob-dialbox">
        {/* role="slider" + aria-value* make the knob a slider for screen readers. */}
        <div
          className="knob-focus"
          role="slider"
          tabIndex={0}
          aria-labelledby={labelId}
          aria-valuemin={scale.min}
          aria-valuemax={scale.max}
          aria-valuenow={value}
          aria-valuetext={valueText}
          onKeyDown={onKeyDown}
          onBlur={letGo}
          // The pointer handlers sit on the dial's wrapper, which grows on touch screens
          // (a larger hit area: styles/controls.css), not on the drawing itself.
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onDoubleClick={() => props.onReset()}
        >
          <svg
            className="knob-dial"
            viewBox="0 0 44 44"
            width={size}
            height={size}
            aria-hidden="true"
          >
            <path className="knob-track" d={arcPath(c, c, R_ARC, 0, 1)} />
            <path className="knob-arc" d={arcPath(c, c, R_ARC, props.bipolar ? 0.5 : 0, n)} />
            <path ref={liveGlowRef} className="knob-live-glow" d="" />
            <path ref={liveArcRef} className="knob-live" d="" />
            <circle className="knob-body" cx={c} cy={c} r={R_BODY} />
            <line
              className="knob-pointer"
              x1={pointerIn[0]}
              y1={pointerIn[1]}
              x2={pointer[0]}
              y2={pointer[1]}
            />
          </svg>
        </div>
        {props.ticks?.map((tick) => {
          const tn = scale.toNorm(tick.value);
          if (tn <= 0 || tn >= 1) return null;
          const [x0, y0] = polar(c, c, R_ARC + 3, angleOf(tn));
          return (
            <button
              key={tick.title}
              type="button"
              className="knob-tick"
              title={tick.title}
              aria-label={tick.title}
              style={{ left: `${(x0 / 44) * 100}%`, top: `${(y0 / 44) * 100}%` }}
              onClick={() => props.onChange(tick.value)}
            />
          );
        })}
      </div>
      <div className="knob-text">
        <span className="knob-label label" id={labelId}>
          {props.label}
        </span>
        {editing && props.parse ? (
          <input
            className="knob-input"
            // biome-ignore lint/a11y/noAutofocus: the user just clicked the readout to type
            autoFocus
            // A phone shows its number keyboard (with a minus and a point) for this field.
            inputMode="decimal"
            enterKeyHint="done"
            defaultValue={valueText.replace(/^.*= /, "")}
            aria-labelledby={labelId}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape") setEditing(false);
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            onBlur={(e) => {
              const v = props.parse?.(e.currentTarget.value);
              if (v !== null && v !== undefined) props.onChange(v);
              endGesture(); // a typed value is an undo step of its own
              setEditing(false);
            }}
          />
        ) : props.parse ? (
          <button
            type="button"
            className="knob-value knob-manual"
            title={valueText}
            onClick={() => setEditing(true)}
          >
            {valueText}
          </button>
        ) : (
          <span className="knob-value knob-manual">{valueText}</span>
        )}
        <span ref={liveTextRef} className="knob-value knob-livevalue" />
        {driven && props.drivenNote && <span className="knob-note">{props.drivenNote}</span>}
      </div>
    </div>
  );
}
