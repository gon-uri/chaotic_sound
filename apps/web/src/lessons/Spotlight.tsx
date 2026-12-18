/**
 * The spotlight: a ring around what the step points at. It is redrawn on every animation
 * frame from the element's position on the page, so it follows the canvas when the learner
 * pans or zooms, and a box when it moves. It never takes clicks (`pointer-events: none`).
 */

import { type ReactNode, useEffect, useRef } from "react";
import type { Target } from "./format.ts";
import { findTarget } from "./view.ts";

const PAD = 5; // px between the element and the ring

export function Spotlight({ target, done }: { target: Target; done: boolean }): ReactNode {
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const place = (): void => {
      const el = ring.current;
      const t = findTarget(target);
      if (el !== null) {
        if (t === null) {
          el.style.visibility = "hidden";
        } else {
          const r = t.getBoundingClientRect();
          el.style.visibility = "visible";
          el.style.transform = `translate(${r.left - PAD}px, ${r.top - PAD}px)`;
          el.style.width = `${r.width + 2 * PAD}px`;
          el.style.height = `${r.height + 2 * PAD}px`;
        }
      }
      frame = requestAnimationFrame(place);
    };
    place();
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return <div ref={ring} className={`lesson-spotlight${done ? " done" : ""}`} aria-hidden="true" />;
}
