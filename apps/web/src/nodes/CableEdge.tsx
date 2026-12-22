/**
 * A patch cable (a custom React Flow edge): a thin, dim line coloured by the signal it
 * carries, dashed for control, hollow when its box is muted. It is what the visitor selects,
 * focuses and hears named. The light that runs in it is not here: this component only tells
 * the light layer where the cable is (ui/cables/, ADR 0045).
 */

import { BaseEdge, type Edge, type EdgeProps } from "@xyflow/react";
import { type ReactNode, useEffect, useLayoutEffect } from "react";
import { cablePath } from "../ui/cable.ts";
import { placeCable, removeCable } from "../ui/cables/registry.ts";
import { useSilenced } from "../ui/silenced.ts";

export type CableData = { signal: "audio" | "control" };
export type CableEdgeType = Edge<CableData, "cable">;

export function CableEdge(props: EdgeProps<CableEdgeType>): ReactNode {
  const { id, source, target, sourceX, sourceY, targetX, targetY, selected } = props;
  const port = props.sourceHandleId ?? "";
  const targetPort = props.targetHandleId ?? "";
  const signal = props.data?.signal ?? "audio";
  // A mute silences a voice's sound but not its `sync`, which still drives its followers.
  const muted = useSilenced(source) && signal === "audio" && port !== "sync";

  // `useLayoutEffect` runs before the browser paints, so the light moves with a dragged box.
  useLayoutEffect(() => {
    const ends = { source, port, target, targetPort, signal };
    placeCable(id, ends, sourceX, sourceY, targetX, targetY);
  }, [id, source, port, target, targetPort, signal, sourceX, sourceY, targetX, targetY]);
  useEffect(() => () => removeCable(id), [id]);

  const d = cablePath(sourceX, sourceY, targetX, targetY);
  return (
    <g
      className={`cable cable-${signal}${muted ? " cable-muted" : ""}${selected ? " selected" : ""}`}
    >
      <path className="cable-halo" d={d} />
      <BaseEdge id={id} path={d} className="cable-core" interactionWidth={18} />
    </g>
  );
}

export const edgeTypes = { cable: CableEdge };
