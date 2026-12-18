/**
 * The phone view of a patch (ADR 0028): the one canvas, with a "focus" gesture.
 *
 * - Double-tap a box (on its title, screen or empty parts, not on a knob or a button): the
 *   view zooms so that the box fills the width of the screen, and its knobs are big enough
 *   for a finger.
 * - Tap the bare canvas: back to the view from before the focus.
 * - Double-tap the bare canvas: the whole patch in view.
 *
 * Only on touch screens and narrow windows: Canvas.tsx calls these only then, so the
 * desktop's mouse behaviour does not change.
 */

import { type Node, useReactFlow, type Viewport } from "@xyflow/react";
import { type MouseEvent, useCallback, useMemo, useRef } from "react";
import { COARSE_QUERY, COMPACT_QUERY, matches } from "./layout.ts";

/** Two taps closer than this (in time and in pixels) are a double tap. */
export const DOUBLE_TAP_MS = 350;
export const DOUBLE_TAP_PX = 30;

export interface Tap {
  t: number;
  x: number;
  y: number;
  target: string;
}

/** Is `b` the second tap of a double tap that began with `a`? */
export function isDoubleTap(a: Tap | null, b: Tap): boolean {
  return (
    a !== null &&
    a.target === b.target &&
    b.t - a.t < DOUBLE_TAP_MS &&
    Math.hypot(b.x - a.x, b.y - a.y) < DOUBLE_TAP_PX
  );
}

/** A tap that lands on a control (knob, button, field, port) belongs to it, not to the box. */
function onControl(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(".nodrag, button, input, select") !== null;
}

const ZOOM_MS = 280;

export function useFocusGesture(): {
  onNodeTap: (e: MouseEvent, node: Node) => void;
  onPaneTap: (e: MouseEvent) => void;
} {
  const { fitView, getViewport, setViewport } = useReactFlow();
  const last = useRef<Tap | null>(null);
  const before = useRef<Viewport | null>(null);

  const tap = useCallback((e: MouseEvent, target: string): boolean => {
    const now: Tap = { t: e.timeStamp, x: e.clientX, y: e.clientY, target };
    const double = isDoubleTap(last.current, now);
    last.current = double ? null : now;
    return double;
  }, []);

  const onNodeTap = useCallback(
    (e: MouseEvent, node: Node) => {
      if (!(matches(COARSE_QUERY) || matches(COMPACT_QUERY))) return;
      if (onControl(e.target)) return;
      if (!tap(e, node.id)) return;
      before.current ??= getViewport();
      void fitView({ nodes: [{ id: node.id }], padding: 0.04, maxZoom: 2.5, duration: ZOOM_MS });
    },
    [tap, fitView, getViewport],
  );

  const onPaneTap = useCallback(
    (e: MouseEvent) => {
      if (tap(e, "pane")) {
        before.current = null;
        void fitView({ maxZoom: 1, padding: 0.12, duration: ZOOM_MS });
        return;
      }
      const back = before.current;
      if (back === null) return;
      before.current = null;
      void setViewport(back, { duration: ZOOM_MS });
    },
    [tap, fitView, setViewport],
  );

  return useMemo(() => ({ onNodeTap, onPaneTap }), [onNodeTap, onPaneTap]);
}
