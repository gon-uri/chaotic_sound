/**
 * Small controls for box faces: segmented choice, switch, select, number and text fields.
 * Every one carries the `nodrag` class: React Flow then lets the pointer operate the
 * control instead of dragging the box.
 */

import { shapeValue } from "@chaotic-sound/engine";
import { type ReactNode, useId, useState } from "react";

/** A row of mutually exclusive buttons (a radio group), e.g. LOOP | ONCE. */
export function Segmented<T extends string>(props: {
  label: string;
  value: T;
  options: readonly { value: T; label: ReactNode; title?: string }[];
  onChange: (v: T) => void;
  className?: string;
}): ReactNode {
  return (
    <div
      className={`segmented nodrag ${props.className ?? ""}`}
      role="radiogroup"
      aria-label={props.label}
    >
      {props.options.map((o) => (
        // biome-ignore lint/a11y/useSemanticElements: a styled radio button
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === props.value}
          title={o.title}
          className={o.value === props.value ? "on" : ""}
          onClick={() => props.onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** An on/off switch with its label. */
export function Switch(props: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}): ReactNode {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={props.value}
      className={`switch nodrag${props.value ? " on" : ""}`}
      onClick={() => props.onChange(!props.value)}
    >
      <span className="switch-track" aria-hidden="true">
        <span className="switch-thumb" />
      </span>
      <span className="switch-label">{props.label}</span>
    </button>
  );
}

export function SelectField<T extends string>(props: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
  className?: string;
  /** Tooltip (e.g. the whole name when the field is too narrow to show it). */
  title?: string;
}): ReactNode {
  return (
    <select
      className={`select nodrag ${props.className ?? ""}`}
      aria-label={props.label}
      title={props.title}
      value={props.value}
      onChange={(e) => props.onChange(e.target.value as T)}
    >
      {props.options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/** A number typed by hand; committed on Enter or when the field loses focus. */
export function NumberField(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}): ReactNode {
  const id = useId();
  // `key` forces a fresh input when the stored value changes (undo, load).
  return (
    <span className="numfield nodrag">
      <input
        key={props.value}
        id={id}
        type="number"
        aria-label={props.label}
        min={props.min}
        max={Number.isFinite(props.max) ? props.max : undefined}
        step={props.step ?? "any"}
        defaultValue={props.value}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const v = Number(e.currentTarget.value);
          if (Number.isFinite(v) && v >= props.min && v <= props.max) props.onChange(v);
          else e.currentTarget.value = String(props.value);
        }}
      />
      {props.unit && <span className="numfield-unit">{props.unit}</span>}
    </span>
  );
}

/** Free text (string parameters of unknown box types), committed on Enter or blur. */
export function TextField(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}): ReactNode {
  const [text, setText] = useState(props.value);
  return (
    <input
      className="textfield nodrag"
      aria-label={props.label}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      onBlur={() => {
        if (text !== props.value) props.onChange(text);
      }}
    />
  );
}

export const SHAPES = ["sine", "triangle", "square", "ramp_up", "ramp_down"] as const;
export type ShapeName = (typeof SHAPES)[number];

/** A tiny drawing of a modulator shape (one period). */
export function ShapeIcon({ shape }: { shape: ShapeName }): ReactNode {
  const pts = Array.from({ length: 33 }, (_, i) => {
    const phase = Math.min(i / 32, 0.9999);
    return `${(2 + (i / 32) * 20).toFixed(2)},${(16 - shapeValue(shape, phase) * 12).toFixed(2)}`;
  }).join(" ");
  return (
    <svg className="shape-icon" viewBox="0 0 24 18" width="24" height="18" aria-hidden="true">
      <polyline points={pts} />
    </svg>
  );
}
