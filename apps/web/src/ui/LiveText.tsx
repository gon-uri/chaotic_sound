/**
 * A piece of text that follows a probe value (for example the frequency a box is playing
 * while a cable moves its pitch). It is written by the animation loop, not by React, so it
 * can change 30 times a second without re-rendering anything.
 */

import { type ReactNode, useEffect, useRef } from "react";
import { getProbe } from "../audio/probes.ts";
import { onFrame } from "./frameLoop.ts";

export function LiveText(props: {
  blockId: string;
  name: string;
  format: (v: number) => string;
  /** Shown when there is no live value (not playing). */
  fallback: string;
  className?: string;
}): ReactNode {
  const ref = useRef<HTMLSpanElement>(null);
  const latest = useRef(props);
  latest.current = props;
  useEffect(() => {
    let last = "";
    return onFrame(() => {
      const p = latest.current;
      const v = getProbe(p.blockId)?.values[p.name];
      const text = v !== undefined && Number.isFinite(v) ? p.format(v) : p.fallback;
      if (text !== last && ref.current) {
        ref.current.textContent = text;
        ref.current.dataset.live = text === p.fallback ? "off" : "on";
        last = text;
      }
    });
  }, []);
  // React renders the element empty and never touches its text again.
  return <span ref={ref} className={`live-text ${props.className ?? ""}`} />;
}
