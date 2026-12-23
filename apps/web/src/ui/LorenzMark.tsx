/**
 * The app's mark: a tiny Lorenz butterfly, drawn from real data. The path is computed when
 * the app is built (ui/markPath.ts) and arrives with the small catalog index, so the toolbar
 * draws it at once, without the Lorenz tables (ADR 0032). While the patch plays, a dot runs
 * along the trajectory: brighter and faster when the Output is loud, slow when it is quiet
 * (ADR 0045).
 */

import { type ReactNode, useEffect, useRef } from "react";
import { useReducedMotion } from "../learn/look.ts";
import { LORENZ_MARK } from "../store/catalog.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { onFrame } from "./frameLoop.ts";
import { MARK_H as H, MARK_W as W } from "./markPath.ts";
import { boxSignal } from "./signal.ts";

/** Loops of the whole path per second, for an Output at loudness `light` in [0, 1]. */
export function markSpeed(light: number): number {
  return 0.015 + 0.13 * light * light;
}

/** The points of an "M x y L x y …" path. */
export function markPoints(d: string): Float32Array {
  return Float32Array.from(d.match(/-?[\d.]+/g) ?? [], Number);
}

export function LorenzMark(props: { playing: boolean }): ReactNode {
  const reduced = useReducedMotion();
  const dot = useRef<SVGCircleElement>(null);
  const playing = useRef(props.playing);
  playing.current = props.playing;

  useEffect(() => {
    if (reduced) return;
    const points = markPoints(LORENZ_MARK);
    const n = points.length / 2;
    let phase = 0;
    let shown = 0; // the dot's opacity: it eases in on Play and out after Stop
    let last = 0;
    return onFrame((now) => {
      const dt = Math.min(100, now - last);
      last = now;
      if (!playing.current && shown === 0) return;
      const el = dot.current;
      if (el === null) return;
      const id = usePatchStore.getState().doc.blocks.find((b) => b.type === "output")?.id ?? "";
      const { light } = boxSignal(id, now);
      const target = playing.current ? 0.35 + 0.65 * light : light;
      shown = target + (shown - target) * Math.exp(-dt / 80);
      if (shown < 0.01) shown = 0;
      // Add up speed × time: the place never jumps when the speed changes.
      phase = (phase + (markSpeed(light) * dt) / 1000) % 1;
      const f = phase * (n - 1);
      const i = Math.floor(f);
      const x = points[2 * i]! + (f - i) * (points[2 * i + 2]! - points[2 * i]!);
      const y = points[2 * i + 1]! + (f - i) * (points[2 * i + 3]! - points[2 * i + 1]!);
      el.style.opacity = shown.toFixed(2);
      el.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${(1 + 0.6 * light).toFixed(2)})`;
    });
  }, [reduced]);

  return (
    <svg className="mark" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true">
      <path className="mark-trace" d={LORENZ_MARK} />
      {!reduced && <circle ref={dot} className="mark-dot" r="1.6" style={{ opacity: 0 }} />}
    </svg>
  );
}
