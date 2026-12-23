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
import type { CSSProperties, KeyboardEvent, ReactNode } from "react";
import { useEditorStore } from "../editor/editorStore.ts";
import { canMute, canSolo } from "../editor/mutes.ts";
import { withShortcut } from "../editor/shortcuts.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { boxName, labelOf, t } from "../strings.ts";
import { onPortTap } from "../touch/portActions.ts";
import { tt } from "../touch/strings.ts";

/** What a box component receives from the canvas (Canvas.tsx). */
export interface BoxData extends Record<string, unknown> {
  block: BlockJson;
  /** Number of cables into each input port, by port name (absent = none). */
  cablesIn: Readonly<Record<string, number>>;
  /** Output ports with at least one cable. */
  outConnected: readonly string[];
  /** Is the box's mute switch on (saved in its `ui`, editor/mutes.ts)? */
  muted: boolean;
}

/**
 * The class that lights a port while a dragged cable could land on it (Canvas.tsx), or
 * while a cable started by a tap waits for its second tap (`pending`, touch/connect.ts).
 */
function useCandidateClass(ref: string): string {
  // A selector that returns a string: the box re-renders only when this port's answer changes.
  return useEditorStore((s) => {
    if (s.pending?.ref === ref) return " pending";
    if (s.candidates.size === 0 && s.pending === null) return "";
    return s.candidates.has(ref) ? " candidate" : " not-candidate";
  });
}

/**
 * What every port (a React Flow <Handle>) gets besides its look, so that it works without a
 * drag (ADR 0028):
 * - a tap or a click starts or finishes a cable (tap to connect, touch/connect.ts);
 * - it is focusable (`tabIndex={0}`), and Enter or Space opens its "Connect to…" menu;
 * - a screen reader hears its name, its signal and its cables (`aria-label`), and that it
 *   opens a menu (`aria-haspopup`).
 */
function portProps(
  blockId: string,
  type: BlockType,
  port: PortSpec,
  side: "source" | "target",
  cables: number,
) {
  const ref = `${blockId}.${port.name}`;
  const start = { ref, side } as const;
  return {
    tabIndex: 0,
    role: "button",
    "aria-haspopup": "menu" as const,
    "aria-label": tt.portLabel(
      side === "source" ? "output" : "input", // each language says it in its own word
      labelOf(port.name),
      `${boxName(type)} ${blockId}`,
      port.type,
      cables,
    ),
    "aria-description": tt.portHint,
    onClick: () => onPortTap(start),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      e.stopPropagation(); // keep React Flow from treating it as the box's own key
      useEditorStore.getState().setPortMenu(start);
    },
  };
}

/**
 * The mute and solo switches in the title strip. Mute is saved with the patch (in the box's
 * `ui`, not an undo step); solo is for the moment only. Both act on the running engine.
 */
function MuteSolo(props: { block: BlockJson; muted: boolean }): ReactNode {
  const { block, muted } = props;
  const soloed = useEditorStore((s) => s.solo.has(block.id));
  const toggleSolo = useEditorStore((s) => s.toggleSolo);
  if (!canMute(block)) return null;
  return (
    <span className="mute-solo nodrag">
      <button
        type="button"
        className={`ms-button mute${muted ? " on" : ""}`}
        aria-pressed={muted}
        aria-label={`${t.mute} ${block.id}`}
        title={withShortcut(t.muteTitle, "mute")}
        onClick={() => usePatchStore.getState().setBlockUi(block.id, { muted: !muted })}
      >
        M
      </button>
      {canSolo(block) && (
        <button
          type="button"
          className={`ms-button solo${soloed ? " on" : ""}`}
          aria-pressed={soloed}
          aria-label={`${t.solo} ${block.id}`}
          title={withShortcut(t.soloTitle, "solo")}
          onClick={() => toggleSolo(block.id)}
        >
          S
        </button>
      )}
    </span>
  );
}

/** Is this box silent because another voice is soloed? */
function useSilencedBySolo(block: BlockJson): boolean {
  return useEditorStore((s) => s.solo.size > 0 && canSolo(block) && !s.solo.has(block.id));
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
  const { block, muted } = props.data;
  const spec = BLOCK_SPECS[block.type];
  const outs = spec?.outputs ?? [];
  const bySolo = useSilencedBySolo(block);
  const flashing = useEditorStore((s) => s.flashing.has(block.id));
  const silent = muted || bySolo;
  const classes = [
    "box",
    `box-${block.type}`,
    props.selected ? "selected" : "",
    silent ? "silent" : "",
    flashing ? "flash" : "",
    props.className ?? "",
  ];
  return (
    <div
      className={classes.filter(Boolean).join(" ")}
      style={{ "--box-w": `${props.width}px` } as CSSProperties}
      title={bySolo && !muted ? t.silencedBySolo : undefined}
    >
      <div className="box-title">
        <span className="box-screw" aria-hidden="true" />
        <span className="box-name">{props.title ?? boxName(block.type)}</span>
        <span className="box-id" title={block.id}>
          {block.id}
        </span>
        <MuteSolo block={block} muted={muted} />
        <span className="box-screw" aria-hidden="true" />
      </div>
      <div className="box-screen">
        {props.screen}
        {outs.map((port, i) => (
          <OutputHandle
            key={`out-${port.name}`}
            blockId={block.id}
            type={block.type}
            port={port}
            cables={props.data.outConnected.filter((n) => n === port.name).length}
            top={outs.length > 1 ? `${((i + 1) / (outs.length + 1)) * 100}%` : undefined}
          />
        ))}
      </div>
      <div className="box-body">{props.children}</div>
    </div>
  );
}

function OutputHandle(props: {
  blockId: string;
  type: BlockType;
  port: PortSpec;
  /** How many cables leave this output. */
  cables: number;
  top: string | undefined;
}): ReactNode {
  const { port } = props;
  const candidate = useCandidateClass(`${props.blockId}.${port.name}`);
  return (
    <Handle
      id={port.name}
      type="source"
      position={Position.Right}
      title={portTitle(port)}
      className={`port port-${port.type}${props.cables > 0 ? " connected" : ""}${candidate}`}
      style={props.top !== undefined ? { top: props.top } : undefined}
      {...portProps(props.blockId, props.type, port, "source", props.cables)}
    />
  );
}

/**
 * A control row. If the box type has an input port called `port`, its jack sits on the left
 * edge of this row. Without children it shows the port's name and its number of cables.
 */
export function Row(props: {
  data: BoxData;
  port?: string;
  /** A name for rows without a port, so a lesson can point at them (`data-row`). */
  name?: string;
  children?: ReactNode;
  className?: string;
  /** A tooltip for the whole row. */
  title?: string;
}): ReactNode {
  const spec = props.port ? inputSpec(props.data.block.type, props.port) : undefined;
  const cables = props.port ? (props.data.cablesIn[props.port] ?? 0) : 0;
  const candidate = useCandidateClass(`${props.data.block.id}.${props.port ?? ""}`);
  return (
    <div
      className={`row${spec ? " has-port" : ""} ${props.className ?? ""}`}
      data-row={props.name ?? props.port}
      title={props.title}
    >
      {spec && (
        <Handle
          id={spec.name}
          type="target"
          position={Position.Left}
          title={portTitle(spec)}
          className={`port port-${spec.type}${spec.multi ? " multi" : ""}${cables > 0 ? " connected" : ""}${candidate}`}
          {...portProps(props.data.block.id, props.data.block.type, spec, "target", cables)}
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
