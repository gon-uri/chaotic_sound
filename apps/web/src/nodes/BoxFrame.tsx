/**
 * The anatomy shared by every box, like a module in a rack:
 *
 *   ┌ TITLE STRIP ─────────────── id ┐
 *   │ ┌ screen ──────────────────┐   ● output port(s), beside the screen that shows them
 *   │ └──────────────────────────┘   │
 * ● │ control row (input port + knob)│
 * ● │ control row                    │
 *   └────────────────────────────────┘
 *
 * Each input port sits on the left edge of the row of the control it drives, so a cable
 * visibly lands on the knob it replaces. React Flow measures where each <Handle> is on the
 * page, so a handle can live inside any row.
 */

import { BLOCK_SPECS, type BlockJson, type BlockType, type PortSpec } from "@chaotic-sound/engine";
import { Handle, Position } from "@xyflow/react";
import type { CSSProperties, ReactNode } from "react";
import { boxName, labelOf } from "../strings.ts";

/** What a box component receives from the canvas (Canvas.tsx). */
export interface BoxData extends Record<string, unknown> {
  block: BlockJson;
  /** Number of cables into each input port, by port name (absent = none). */
  cablesIn: Readonly<Record<string, number>>;
  /** Output ports with at least one cable. */
  outConnected: readonly string[];
}

export function inputSpec(type: BlockType, port: string): PortSpec | undefined {
  return BLOCK_SPECS[type]?.inputs.find((p) => p.name === port);
}

function portTitle(p: PortSpec): string {
  return `${labelOf(p.name)} · ${p.type}${p.multi ? " · many cables" : ""}`;
}

export function BoxFrame(props: {
  data: BoxData;
  selected: boolean;
  /** Replaces the box name in the title strip (e.g. the system picker). */
  title?: ReactNode;
  /** Width of the box in pixels (the layout in patchStore.ts assumes the same). */
  width: number;
  /** The screen; the output ports sit beside it. */
  screen?: ReactNode;
  children?: ReactNode;
  className?: string;
}): ReactNode {
  const { block } = props.data;
  const spec = BLOCK_SPECS[block.type];
  const outs = spec?.outputs ?? [];
  return (
    <div
      className={`box box-${block.type}${props.selected ? " selected" : ""} ${props.className ?? ""}`}
      style={{ "--box-w": `${props.width}px` } as CSSProperties}
    >
      <div className="box-title">
        <span className="box-screw" aria-hidden="true" />
        <span className="box-name">{props.title ?? boxName(block.type)}</span>
        <span className="box-id" title={block.id}>
          {block.id}
        </span>
        <span className="box-screw" aria-hidden="true" />
      </div>
      <div className="box-screen">
        {props.screen}
        {outs.map((port, i) => (
          <Handle
            key={`out-${port.name}`}
            id={port.name}
            type="source"
            position={Position.Right}
            title={portTitle(port)}
            className={`port port-${port.type}${props.data.outConnected.includes(port.name) ? " connected" : ""}`}
            style={outs.length > 1 ? { top: `${((i + 1) / (outs.length + 1)) * 100}%` } : undefined}
          />
        ))}
      </div>
      <div className="box-body">{props.children}</div>
    </div>
  );
}

/**
 * A control row. If the box type has an input port called `port`, its jack sits on the left
 * edge of this row. Without children it shows the port's name and its number of cables.
 */
export function Row(props: {
  data: BoxData;
  port?: string;
  children?: ReactNode;
  className?: string;
}): ReactNode {
  const spec = props.port ? inputSpec(props.data.block.type, props.port) : undefined;
  const cables = props.port ? (props.data.cablesIn[props.port] ?? 0) : 0;
  return (
    <div className={`row${spec ? " has-port" : ""} ${props.className ?? ""}`}>
      {spec && (
        <Handle
          id={spec.name}
          type="target"
          position={Position.Left}
          title={portTitle(spec)}
          className={`port port-${spec.type}${spec.multi ? " multi" : ""}${cables > 0 ? " connected" : ""}`}
        />
      )}
      {props.children ??
        (spec && (
          <span className="port-row-label">
            <span className="label">{labelOf(spec.name)}</span>
            <span className={`port-count port-count-${spec.type}`}>
              {spec.multi ? `× ${cables}` : cables > 0 ? "●" : "○"}
            </span>
          </span>
        ))}
    </div>
  );
}

/** Is a cable plugged into this input? Then its knob shows the live value. */
export function driven(data: BoxData, port: string): "audio" | "control" | null {
  const spec = inputSpec(data.block.type, port);
  return spec && (data.cablesIn[port] ?? 0) > 0 ? spec.type : null;
}

/** A parameter of the block, or `undefined` when the patch leaves it at its default. */
export function paramOf<T>(block: BlockJson, name: string): T | undefined {
  const v = block.params?.[name];
  return v === null || v === undefined ? undefined : (v as T);
}
