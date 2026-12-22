/**
 * Where every cable on the canvas runs now. Each cable (nodes/CableEdge.tsx) writes its ends
 * here when React Flow moves them, and leaves when it is removed; the light layer
 * (CableLayer.tsx) reads them in its animation frame. So the light follows a dragged box in
 * the same frame, and a cable that is not drawn (the curtain, ADR 0035) has no light.
 */

import { cableCurve } from "../cable.ts";
import { type Line, sampleCurve } from "./flow.ts";

export interface LiveCable {
  /** The boxes and ports it joins. */
  readonly source: string;
  readonly port: string;
  readonly target: string;
  readonly targetPort: string;
  readonly signal: "audio" | "control";
  /** Points along the cable, in canvas ("flow") units. */
  readonly line: Line;
}

const cables = new Map<string, LiveCable>();
let version = 0;

export function placeCable(
  id: string,
  ends: Omit<LiveCable, "line">,
  sx: number,
  sy: number,
  tx: number,
  ty: number,
): void {
  cables.set(id, { ...ends, line: sampleCurve(cableCurve(sx, sy, tx, ty)) });
  version++;
}

export function removeCable(id: string): void {
  if (cables.delete(id)) version++;
}

export const liveCables = (): ReadonlyMap<string, LiveCable> => cables;

/** Changes whenever a cable is added, moved or removed. */
export const cablesVersion = (): number => version;
