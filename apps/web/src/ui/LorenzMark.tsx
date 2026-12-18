/**
 * The app's mark: a tiny Lorenz butterfly, drawn from real data. The path is computed when
 * the app is built (ui/markPath.ts) and arrives with the small catalog index, so the toolbar
 * draws it at once, without the Lorenz tables (ADR 0032). While the patch plays, a dot runs
 * along the trajectory.
 */

import type { ReactNode } from "react";
import { LORENZ_MARK } from "../store/catalog.ts";
import { MARK_H as H, MARK_W as W } from "./markPath.ts";

export function LorenzMark(props: { playing: boolean; reduced: boolean }): ReactNode {
  const d = LORENZ_MARK;
  return (
    <svg className="mark" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true">
      <path className="mark-trace" d={d} />
      {props.playing && !props.reduced && (
        <circle className="mark-dot" r="1.6">
          <animateMotion dur="14s" repeatCount="indefinite" path={d} />
        </circle>
      )}
    </svg>
  );
}
