/**
 * The phone view of a patch (ADR 0028, ADR 0050): the one canvas, with a "focus" gesture.
 *
 * - Double-tap a box (on its title, screen or empty parts, not on a knob or a button): the
 *   view zooms so that the box fills the screen, and its knobs are big enough for a finger.
 *   A chip of the strip (BoxChips.tsx) does the same with one tap, and so does one tap on
 *   a box while a phone shows a large patch whole (a patch opens like that, ADR 0052).
 * - Tap the bare canvas: back to the view from before the focus.
 * - Double-tap the bare canvas, or the chip "All": the whole patch in view.
 *
 * Only on touch screens and narrow windows: Canvas.tsx calls the gestures only then, so the
 * desktop's mouse behaviour does not change. `useBoxView` (what the gestures use) also fits
 * the view when a patch opens, on every screen.
 */

import { type Node, useReactFlow } from "@xyflow/react";
import { type MouseEvent, useCallback, useMemo, useRef } from "react";
import { create } from "zustand";
import { useEditorStore } from "../editor/editorStore.ts";
import { cardRect, isFolded, useNowPlayingStore } from "../nowplaying/nowPlayingStore.ts";
import { blockSize, layout, usePatchStore } from "../store/patchStore.ts";
import { prefersReducedMotion } from "../ui/frameLoop.ts";
import { COARSE_QUERY, COMPACT_QUERY, matches, SIDEWAYS_QUERY } from "./layout.ts";
import {
  boundsOf,
  compactInsets,
  fitInside,
  type Insets,
  type Notch,
  OVERVIEW_ZOOM,
  openingView,
  type Rect,
  readableView,
  type Size,
  sidewaysInsets,
  sidewaysOverview,
  type Viewport,
} from "./viewFit.ts";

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

/**
 * Which box fills the screen ("all": the whole patch is in view; null: the visitor moved the
 * view by hand), and the view to go back to when the bare canvas is tapped.
 */
export const useFocusStore = create<{
  focused: string | null;
  before: Viewport | null;
  /** Was `before` the whole patch? Then the way back is `showAll`. */
  fromAll: boolean;
}>(() => ({ focused: null, before: null, fromAll: false }));
/** The value of `focused` for the whole patch. Not a possible id: ids have no spaces. */
export const ALL_BOXES = "all boxes";

const ZOOM_MS = 280;
/** A large touch screen has no dock and no chips: a box needs only a little air. */
const TABLET_INSETS = { top: 16, right: 16, bottom: 16, left: 16 };

/** Is the now-playing card on screen (a preset, and no lesson)? */
function hasCard(): boolean {
  return usePatchStore.getState().source?.kind === "preset";
}

/** The width of a phone's notch at each side, from CSS (`--notch-*` in styles/touch.css). */
function notch(): Notch {
  const css = getComputedStyle(document.documentElement);
  const px = (name: string) => Number.parseFloat(css.getPropertyValue(name)) || 0;
  return { left: px("--notch-left"), right: px("--notch-right") };
}

/** On a phone a lesson is a sheet across the top of the canvas: the box goes under it. */
function belowLesson(insets: Insets): Insets {
  const sheet = document.querySelector(".lesson-rail")?.getBoundingClientRect();
  const canvas = document.querySelector("main.canvas")?.getBoundingClientRect();
  if (!sheet || !canvas || sheet.width < 0.6 * window.innerWidth) return insets;
  return { ...insets, top: Math.max(insets.top, sheet.bottom - canvas.top + 8) };
}

/** The room to keep around one box that fills the screen. */
function boxInsets(canvas: Size): Insets {
  if (!matches(COMPACT_QUERY)) return TABLET_INSETS;
  if (matches(SIDEWAYS_QUERY)) return belowLesson(sidewaysInsets(canvas, hasCard(), notch()));
  return belowLesson(compactInsets(hasCard(), false));
}

/**
 * One tap opened a box and the view moves: the second tap of somebody who double-taps would
 * hit whatever comes under the finger. For a moment the canvas hears nothing. (`capture`:
 * the window gets the event first, before React Flow and the boxes.)
 */
function deafForAMoment(): void {
  const events = ["pointerdown", "mousedown", "touchstart", "click", "dblclick"];
  const swallow = (e: Event): void => {
    if (e.target instanceof Element && e.target.closest(".react-flow")) e.stopPropagation();
  };
  for (const name of events) window.addEventListener(name, swallow, { capture: true });
  setTimeout(() => {
    for (const name of events) window.removeEventListener(name, swallow, { capture: true });
  }, DOUBLE_TAP_MS);
}

/** The zoom buttons' rectangle on the canvas, or null when there are none. */
function zoomButtons(): Rect | null {
  const canvas = document.querySelector("main.canvas")?.getBoundingClientRect();
  const r = document.querySelector(".react-flow__controls")?.getBoundingClientRect();
  if (canvas === undefined || r === undefined) return null;
  return { x: r.x - canvas.x, y: r.y - canvas.y, width: r.width, height: r.height };
}

export interface BoxView {
  /** Zoom until box `id` fills the screen. `ms`: how long the move takes. */
  focusBox: (id: string, ms?: number) => void;
  /** The whole patch in view, clear of whatever covers the canvas. */
  showAll: (ms?: number) => void;
}

export function useBoxView(): BoxView {
  const { getInternalNode, getViewport, setViewport } = useReactFlow();

  const canvasSize = useCallback((): Size => {
    const r = document.querySelector("main.canvas")?.getBoundingClientRect();
    return { width: r?.width ?? window.innerWidth, height: r?.height ?? window.innerHeight };
  }, []);

  /**
   * The boxes' rectangles: the sizes React Flow measured, but never smaller than the
   * automatic layout assumes. Parts of a face that load on demand (the route's diagram, the
   * drive rows) arrive after the view was set, and the first measure comes before them.
   */
  const rects = useCallback((): Map<string, Rect> => {
    const doc = usePatchStore.getState().doc;
    const at = layout(doc);
    return new Map(
      doc.blocks.map((b) => {
        const planned = blockSize(doc, b);
        const real = getInternalNode(b.id)?.measured;
        const width = Math.max(real?.width ?? 0, planned.width);
        const height = Math.max(real?.height ?? 0, planned.height);
        return [b.id, { ...(at.get(b.id) ?? { x: 0, y: 0 }), width, height }];
      }),
    );
  }, [getInternalNode]);

  const go = useCallback(
    (v: Viewport, ms: number): void => {
      const duration = prefersReducedMotion() ? 0 : ms;
      void setViewport(v, duration > 0 ? { duration } : undefined);
    },
    [setViewport],
  );

  const focusBox = useCallback(
    (id: string, ms = ZOOM_MS): void => {
      const box = rects().get(id);
      if (box === undefined) return;
      const canvas = canvasSize();
      useFocusStore.setState((s) => ({
        focused: id,
        before: s.before ?? getViewport(),
        fromAll: s.before === null ? s.focused === ALL_BOXES : s.fromAll,
      }));
      go(readableView(box, canvas, boxInsets(canvas)), ms);
    },
    [rects, canvasSize, getViewport, go],
  );

  const showAll = useCallback(
    (ms = ZOOM_MS): void => {
      const boxes = [...rects().values()];
      if (boxes.length === 0) return;
      const canvas = canvasSize();
      useFocusStore.setState({ focused: ALL_BOXES, before: null });
      if (matches(COMPACT_QUERY)) {
        const view = matches(SIDEWAYS_QUERY)
          ? sidewaysOverview(boxes, canvas, hasCard(), notch())
          : fitInside(boundsOf(boxes), canvas, belowLesson(compactInsets(hasCard(), false)), 1);
        go(view, ms);
        return;
      }
      const folded = isFolded(useNowPlayingStore.getState().folded, canvas);
      const card = hasCard() ? cardRect(canvas, folded) : null;
      go(openingView(boxes, canvas, card, zoomButtons()), ms);
    },
    [rects, canvasSize, go],
  );

  return useMemo(() => ({ focusBox, showAll }), [focusBox, showAll]);
}

export function useFocusGesture(): {
  onNodeTap: (e: MouseEvent, node: Node) => void;
  onPaneTap: (e: MouseEvent) => void;
} {
  const { getViewport, setViewport } = useReactFlow();
  const { focusBox, showAll } = useBoxView();
  const last = useRef<Tap | null>(null);

  const tap = useCallback((e: MouseEvent, target: string): boolean => {
    const now: Tap = { t: e.timeStamp, x: e.clientX, y: e.clientY, target };
    const double = isDoubleTap(last.current, now);
    last.current = double ? null : now;
    return double;
  }, []);

  const onNodeTap = useCallback(
    (e: MouseEvent, node: Node) => {
      if (!(matches(COARSE_QUERY) || matches(COMPACT_QUERY))) return;
      if (node.type === "curtain") return; // a cover has nothing to read or turn
      // The whole patch on a phone: one tap anywhere on a box opens it, but a port is a port.
      const small = matches(COARSE_QUERY) && matches(COMPACT_QUERY);
      if (small && getViewport().zoom < OVERVIEW_ZOOM) {
        const port = e.target instanceof Element && e.target.closest(".react-flow__handle");
        if (!port && useEditorStore.getState().pending === null) {
          // React Flow has just selected it: Delete would appear over the box's controls.
          useEditorStore.getState().setSelection([]);
          focusBox(node.id);
          deafForAMoment();
        }
        return;
      }
      if (onControl(e.target)) return;
      if (tap(e, node.id)) focusBox(node.id);
    },
    [tap, focusBox, getViewport],
  );

  const onPaneTap = useCallback(
    (e: MouseEvent) => {
      if (tap(e, "pane")) {
        showAll();
        return;
      }
      const { before: back, fromAll } = useFocusStore.getState();
      if (back === null) return;
      if (fromAll) {
        showAll();
        return;
      }
      useFocusStore.setState({ focused: null, before: null });
      void setViewport(back, { duration: ZOOM_MS });
    },
    [tap, showAll, setViewport],
  );

  return useMemo(() => ({ onNodeTap, onPaneTap }), [onNodeTap, onPaneTap]);
}
