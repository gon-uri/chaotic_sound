/**
 * The app's mark: a tiny Lorenz butterfly, drawn from real data (the engine integrates the
 * Lorenz system at its classic ρ = 28 when the page loads). While the patch plays, a dot
 * runs along the trajectory.
 */

import { attractorPoints } from "@chaotic-sound/engine";
import type { ReactNode } from "react";
import { catalog } from "../store/catalog.ts";
import { normalizer } from "./projection.ts";

const W = 44;
const H = 30;

let cached: string | null = null;

function markPath(): string {
  if (cached !== null) return cached;
  try {
    const e = catalog.get("lorenz");
    const u = Math.max(0, Math.min(1, (e.pReference - e.pMin) / (e.pMax - e.pMin)));
    const a = attractorPoints(catalog, "lorenz", u, 900, 40, 20);
    const n = normalizer(a.points, a.dim, a.count);
    const parts: string[] = [];
    for (let i = 0; i < a.count; i++) {
      const x = W / 2 + ((a.points[a.dim * i]! - n.centre[0]!) / n.half[0]!) * (W / 2 - 1.5);
      const y = H / 2 - ((a.points[a.dim * i + 2]! - n.centre[2]!) / n.half[2]!) * (H / 2 - 1.5);
      parts.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    cached = parts.join("");
  } catch {
    cached = "";
  }
  return cached;
}

export function LorenzMark(props: { playing: boolean; reduced: boolean }): ReactNode {
  const d = markPath();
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
