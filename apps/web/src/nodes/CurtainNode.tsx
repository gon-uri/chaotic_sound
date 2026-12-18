/**
 * A box under the curtain (teach/curtain.ts, ADR 0035), as the canvas's map of faces knows
 * it. The cover itself is drawn by teach/CurtainView.tsx, a lazy chunk fetched when the
 * curtain first drops; until it arrives (a moment), this draws a blank of the cover's size,
 * so nothing of the box shows.
 */

import type { NodeProps } from "@xyflow/react";
import type { ReactNode } from "react";
import type { CoverData } from "../teach/CurtainView.tsx";
import { curtainView, useCurtainStore } from "../teach/curtain.ts";
import { nodeTypes } from "./boxes.tsx";

export function CurtainNode(props: NodeProps & { data: CoverData }): ReactNode {
  const ready = useCurtainStore((s) => s.ready);
  const View = curtainView;
  if (!ready || View === null) return <div style={{ width: 132, height: 104 }} />;
  // The real face, for the lift. The map of faces is read here, at render time (this module
  // and boxes.tsx import each other).
  const Face = nodeTypes[`box_${props.data.block.type}`] as (p: NodeProps) => ReactNode;
  return <View.CurtainNode {...props} Face={Face} />;
}
