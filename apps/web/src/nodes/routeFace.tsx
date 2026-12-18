/**
 * The route to chaos on a voice's face (ADR 0040): the live bifurcation diagram under the
 * Param knob, with the stretch in words and the tones under the note. Its own chunk, loaded
 * the first time a voice is put on its route (DynamicalBox.tsx), so patches that never use
 * a route never download it.
 */

import type { ReactNode } from "react";
import { RouteDiagram } from "../route/RouteDiagram.tsx";
import { usePatchStore } from "../store/patchStore.ts";
import { DYNAMICAL_WIDTH } from "./DynamicalBox.tsx";

export function RouteRow(props: {
  id: string;
  system: string;
  u: number;
  driven: boolean;
  f0: number | null;
}): ReactNode {
  return (
    <div className="row route-row" data-row="route" style={{ width: DYNAMICAL_WIDTH - 24 }}>
      <RouteDiagram
        system={props.system}
        u={props.u}
        blockId={props.id}
        driven={props.driven}
        onChange={(v) => usePatchStore.getState().setParam(props.id, "param", v)}
        height={92}
        f0={props.f0}
        ladder
      />
    </div>
  );
}
