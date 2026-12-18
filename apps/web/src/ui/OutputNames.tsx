/**
 * The names of a box's outputs beside their jacks (a voice's out and sync, Noise's out and
 * rand). Its own small module: the voice's face is part of the first load.
 */

import type { ReactNode } from "react";
import { labelOf } from "../strings.ts";

/**
 * The names of a box's outputs, beside their jacks. BoxFrame spreads n outputs at
 * (i + 1)/(n + 1) of the screen's height; the names use the same rule.
 */
export function OutputNames({ names }: { names: readonly string[] }): ReactNode {
  return (
    <div className="port-column port-names" aria-hidden="true">
      {names.map((n, i) => (
        <span
          key={n}
          className="port-label"
          style={{ top: `${((i + 1) / (names.length + 1)) * 100}%` }}
        >
          <span className="port-label-name">{labelOf(n)}</span>
        </span>
      ))}
    </div>
  );
}
