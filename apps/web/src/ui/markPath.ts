/**
 * The path of the app's mark (ui/LorenzMark.tsx): a tiny Lorenz butterfly, drawn from real
 * data (the engine integrates the Lorenz system at its classic ρ = 28).
 *
 * It runs at BUILD time (store/catalogPlugin.ts calls it in Node), so the page gets the
 * finished path in the small catalog index and the toolbar never waits for the Lorenz
 * tables (ADR 0032). Pure: no DOM.
 */

import { attractorPoints, type Catalog } from "@chaotic-sound/engine";
import { normalizer } from "./projection.ts";

export const MARK_W = 44;
export const MARK_H = 30;

/** An SVG path ("M… L…") of the butterfly in (x, z), fitted to MARK_W × MARK_H. */
export function markPath(catalog: Catalog): string {
  const e = catalog.get("lorenz");
  const u = Math.max(0, Math.min(1, (e.pReference - e.pMin) / (e.pMax - e.pMin)));
  const a = attractorPoints(catalog, "lorenz", u, 900, 40, 20);
  const n = normalizer(a.points, a.dim, a.count);
  const parts: string[] = [];
  for (let i = 0; i < a.count; i++) {
    const x =
      MARK_W / 2 + ((a.points[a.dim * i]! - n.centre[0]!) / n.half[0]!) * (MARK_W / 2 - 1.5);
    const y =
      MARK_H / 2 - ((a.points[a.dim * i + 2]! - n.centre[2]!) / n.half[2]!) * (MARK_H / 2 - 1.5);
    parts.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return parts.join("");
}
