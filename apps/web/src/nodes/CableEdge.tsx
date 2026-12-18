/**
 * A patch cable (a custom React Flow edge): coloured by the signal it carries, with a soft
 * halo (a wider translucent stroke underneath, cheaper than an SVG blur filter), dashed for
 * control, and a slow flow of light along it while the patch plays (CSS animation, see
 * styles/cables.css; it stops with prefers-reduced-motion).
 */

import { BaseEdge, type Edge, type EdgeProps } from "@xyflow/react";
import type { ReactNode } from "react";
import { cablePath } from "../ui/cable.ts";

export type CableData = { signal: "audio" | "control" };
export type CableEdgeType = Edge<CableData, "cable">;

export function CableEdge(props: EdgeProps<CableEdgeType>): ReactNode {
  const { sourceX, sourceY, targetX, targetY, selected } = props;
  const signal = props.data?.signal ?? "audio";
  const d = cablePath(sourceX, sourceY, targetX, targetY);
  return (
    <g className={`cable cable-${signal}${selected ? " selected" : ""}`}>
      <path className="cable-halo" d={d} />
      <BaseEdge id={props.id} path={d} className="cable-core" interactionWidth={18} />
      <path className="cable-flow" d={d} />
    </g>
  );
}

export const edgeTypes = { cable: CableEdge };
