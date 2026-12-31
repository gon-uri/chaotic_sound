/**
 * A small still picture of a system's attractor on a screen, in the theme's audio colour.
 * Computed after the first paint (so a gallery opens at once), cached per system and knob,
 * and redrawn when the theme or the size changes. Nothing happens until it is scrolled to. The screen stays empty until the system's
 * tables have downloaded (ADR 0032).
 */

import { getSystem, type RangeName } from "@chaotic-sound/engine";
import { type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import { systemName as localSystemName } from "../i18n/strings.ts";
import { prepareCanvas, type Tokens } from "../learn/look.ts";
import { catalog } from "../store/catalog.ts";
import { useSystems } from "../ui/SystemPending.tsx";
import { drawTrace } from "./draw.ts";
import { miniature } from "./orbit.ts";
import { ps } from "./strings.ts";

/**
 * Has this element come near the window yet? The welcome holds a card for every preset:
 * a picture is computed, and its system downloaded, only when the visitor scrolls to it.
 */
function useSeen(ref: RefObject<Element | null>): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen || !ref.current) return;
    // The browser calls back when the element enters the window (or nearly: 200 px).
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setSeen(true);
      },
      { rootMargin: "200px" },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [seen, ref]);
  return seen;
}
const NOTHING: readonly string[] = [];

/** The display name of a system ("Rössler"), or its key if unknown. */
export function systemName(system: string): string {
  try {
    return localSystemName(getSystem(system));
  } catch {
    return system;
  }
}

export function Miniature(props: {
  system: string;
  u: number | null;
  /** The box's range (default "chaos"). */
  range?: RangeName;
  tokens: Tokens;
  className?: string;
  /** Line width in CSS pixels. */
  width?: number;
  /**
   * The picture repeats what the text beside it says (the system's name): hide it from
   * screen readers, so a button's name is just its words.
   */
  decorative?: boolean;
}): ReactNode {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { system, u, tokens, width = 0.9, range = "chaos" } = props;
  const seen = useSeen(canvas);
  const ready = useSystems(seen ? [system] : NOTHING) === "loaded" && seen;

  useEffect(() => {
    const el = canvas.current;
    if (!el || !ready) return;
    let frame = 0;
    const draw = (): void => {
      const c = prepareCanvas(el);
      if (!c || c.w === 0) return;
      const orbit = miniature(catalog, system, u, range);
      const pad = Math.min(c.w, c.h) * 0.1;
      const rect = { x: pad, y: pad, w: c.w - 2 * pad, h: c.h - 2 * pad };
      // The trace is stroked in short pieces whose overlaps add up (draw.ts), so a longer
      // orbit is brighter. Keep the light of the 4000 points the look was designed with.
      const alpha = 0.55 * Math.min(1, 4000 / orbit.count);
      drawTrace(c.g, orbit, rect, { color: tokens.audio, glow: tokens.glow }, width, alpha);
    };
    // requestAnimationFrame: draw just before the next paint, after the layout is known.
    frame = requestAnimationFrame(draw);
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    });
    ro.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [system, u, range, tokens, width, ready]);

  return (
    <canvas
      ref={canvas}
      className={props.className}
      {...(props.decorative
        ? { "aria-hidden": true }
        : { role: "img", "aria-label": ps.miniature(systemName(system)) })}
    />
  );
}
