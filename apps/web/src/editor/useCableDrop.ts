/**
 * Dragging a cable (ADR 0022, ADR 0049), for Canvas.tsx:
 *
 * - The ports it can land on light up.
 * - Over a box, the whole box lights and shows the name of the port it will take. Dropped
 *   there, the cable finds that port; with several to choose from, the "Connect to…" menu
 *   opens at the drop; with none, a notice says why.
 * - Dropped on the bare canvas, the quick-add palette offers the boxes that can take it.
 *
 * Mouse and finger work the same: a touch reports the element where it began, so what is
 * under it is always asked from the page (`elementFromPoint`).
 *
 * The light is a `data-cable-over` attribute on the box's element, drawn by CSS
 * (styles/editing.css): no React render while the cable moves.
 */

import { type PatchDocument, splitRef } from "@chaotic-sound/engine";
import {
  type Edge,
  type FinalConnectionState,
  type OnConnectStartParams,
  type ReactFlowState,
  useStoreApi,
} from "@xyflow/react";
import { type MouseEvent as ReactMouseEvent, useCallback, useEffect, useRef } from "react";
import { usePatchStore } from "../store/patchStore.ts";
import { useUiStore } from "../store/uiStore.ts";
import { boxName, labelOf, t } from "../strings.ts";
import { portSignal } from "../touch/connect.ts";
import { portName, toggleCable } from "../touch/portActions.ts";
import { cableTo, candidatePorts, dropOnBox, type NoLanding } from "./cableRules.ts";
import { type CableStart, type Point, useEditorStore } from "./editorStore.ts";
import { eds } from "./strings.ts";

export type PaletteOpener = (
  screen: Point,
  from?: CableStart,
  into?: { from: string; to: string },
) => void;

function pointOf(e: MouseEvent | TouchEvent): Point | null {
  const p = "changedTouches" in e ? e.changedTouches[0] : e;
  return p ? { x: p.clientX, y: p.clientY } : null;
}

/** The port React Flow has snapped the dragged cable to ("block.port"), if it may land there. */
function snappedPort({ connection }: ReactFlowState): string | null {
  const to = connection.inProgress && connection.isValid ? connection.toHandle : null;
  return to ? `${to.nodeId}.${to.id}` : null;
}

function boxAt(under: Element | null): HTMLElement | null {
  return under?.closest<HTMLElement>(".react-flow__node") ?? null;
}

/** Say why the cable `from` → `to` is refused, if the reason is a loop. */
function sayLoop(doc: PatchDocument, from: string, to: string, otherwise?: string): void {
  // The words for coupling loops load with the playing faces' chunk (refusal.ts).
  void import("../nodes/playingFaces.tsx").then(({ refusal }) => {
    const why = refusal(doc, from, to) ?? otherwise;
    if (why) useUiStore.getState().notify(why);
  });
}

/** Why no port of box `boxId` takes the cable, in words. */
function sayNoLanding(doc: PatchDocument, start: CableStart, boxId: string, why: NoLanding): void {
  if (why === "ownBox") return; // let go where it began: given up
  if (why === "loop") {
    const ports = start.side === "source" ? "drive" : "sync";
    const { from, to } = cableTo(start, `${boxId}.${ports}`);
    sayLoop(doc, from, to, t.cableLoop);
    return;
  }
  const type = doc.blocks.find((b) => b.id === boxId)?.type;
  const box = type === undefined ? boxId : `${boxName(type)} ${boxId}`;
  const text = {
    noPorts: start.side === "source" ? eds.noInputs(box) : eds.noOutputs(box),
    otherSignal:
      portSignal(doc, start.ref, start.side) === "audio" ? eds.noAudio(box) : eds.noControl(box),
    startTaken: eds.startTaken(portName(start.ref)),
    taken: eds.taken(box),
    already: eds.already(box),
  }[why];
  useUiStore.getState().notify(text);
}

/** Put the light on `box` with `text` in it (null: no light), and take it off the last one. */
function light(last: { current: HTMLElement | null }, box: HTMLElement | null, text: string): void {
  if (last.current !== null && last.current !== box) delete last.current.dataset.cableOver;
  last.current = text === "" ? null : box;
  if (box === null) return;
  if (text === "") delete box.dataset.cableOver;
  else box.dataset.cableOver = text;
}

export function useCableDrop(openPalette: PaletteOpener) {
  const flow = useStoreApi();
  const lit = useRef<HTMLElement | null>(null);
  /** Stops following the pointer (set while a cable is dragged). */
  const stop = useRef<() => void>(() => {});
  useEffect(() => () => stop.current(), []);

  const onConnectStart = useCallback(
    (_e: MouseEvent | TouchEvent, p: OnConnectStartParams) => {
      if (p.nodeId === null || p.handleId === null || p.handleType === null) return;
      const doc = usePatchStore.getState().doc;
      const start: CableStart = { ref: `${p.nodeId}.${p.handleId}`, side: p.handleType };
      useEditorStore.getState().setCandidates(candidatePorts(doc, start));

      const onMove = (e: MouseEvent | TouchEvent): void => {
        const at = pointOf(e);
        const box = at && boxAt(document.elementFromPoint(at.x, at.y));
        // Near a port that fits, React Flow snaps the cable to it: name that one. (Its own
        // listener is on the document, so it has run before this one, on the window.)
        const near = snappedPort(flow.getState());
        const boxId = near ? splitRef(near)[0] : box?.dataset.id;
        const target = near
          ? document.querySelector<HTMLElement>(
              `.react-flow__node[data-id="${CSS.escape(boxId ?? "")}"]`,
            )
          : box;
        if (!target || boxId === undefined) {
          light(lit, null, "");
          return;
        }
        const drop = near ? ({ kind: "port", ref: near } as const) : dropOnBox(doc, start, boxId);
        light(
          lit,
          target,
          drop.kind === "port"
            ? labelOf(splitRef(drop.ref)[1])
            : drop.kind === "choose"
              ? eds.choosePort(drop.refs.length)
              : "",
        );
        // The label keeps its size on the screen when the patch is zoomed out.
        target.style.setProperty("--unzoom", String(1 / flow.getState().transform[2]));
      };
      window.addEventListener("mousemove", onMove);
      window.addEventListener("touchmove", onMove);
      stop.current = () => {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("touchmove", onMove);
        light(lit, null, "");
        stop.current = () => {};
      };
    },
    [flow],
  );

  const onConnectEnd = useCallback(
    (e: MouseEvent | TouchEvent, state: FinalConnectionState) => {
      stop.current();
      useEditorStore.getState().setCandidates(new Set());
      if (state.isValid || !state.fromHandle?.id) return; // made by onConnect, or nothing
      const at = pointOf(e);
      if (!at) return;
      const doc = usePatchStore.getState().doc;
      const start: CableStart = {
        ref: `${state.fromHandle.nodeId}.${state.fromHandle.id}`,
        side: state.fromHandle.type,
      };
      const under = document.elementFromPoint(at.x, at.y);

      // Right on a port that refuses it: about that port, not the rest of the box.
      const port = under?.closest<HTMLElement>(".react-flow__handle");
      if (port && state.toHandle) {
        const ref = `${state.toHandle.nodeId}.${state.toHandle.id}`;
        const { from, to } = cableTo(start, ref);
        if (ref === start.ref) return; // back where it began
        const drop = dropOnBox(doc, start, state.toHandle.nodeId);
        const inBox = drop.kind === "none" && drop.why !== "ownBox";
        if (inBox) sayNoLanding(doc, start, state.toHandle.nodeId, drop.why);
        else sayLoop(doc, from, to);
        return;
      }

      const boxId = boxAt(under)?.dataset.id;
      if (boxId !== undefined) {
        const drop = dropOnBox(doc, start, boxId);
        if (drop.kind === "port") {
          const { from, to } = cableTo(start, drop.ref);
          toggleCable(from, to, false);
        } else if (drop.kind === "choose") {
          useEditorStore.getState().setPortMenu({ ...start, drop: { box: boxId, at } });
        } else sayNoLanding(doc, start, boxId, drop.why);
        return;
      }
      if (under?.classList.contains("react-flow__pane")) openPalette(at, start);
    },
    [openPalette],
  );

  const onEdgeDoubleClick = useCallback(
    (e: ReactMouseEvent, edge: Edge) => {
      const into = {
        from: `${edge.source}.${edge.sourceHandle}`,
        to: `${edge.target}.${edge.targetHandle}`,
      };
      openPalette({ x: e.clientX, y: e.clientY }, undefined, into);
    },
    [openPalette],
  );

  return { onConnectStart, onConnectEnd, onEdgeDoubleClick };
}
