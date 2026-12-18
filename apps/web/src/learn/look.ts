/**
 * Design tokens and small canvas helpers for the exhibit. Canvases and WebGL cannot read CSS
 * variables, so they read the theme here (`cssVar`) and re-read it when the theme changes.
 */

import { useEffect, useState } from "react";
import { cssVar, glows, onThemeChange } from "../theme.ts";

export interface Tokens {
  audio: string;
  control: string;
  ink: string;
  muted: string;
  line: string;
  panel: string;
  screenBg: string;
  screenGrid: string;
  fontUi: string;
  /** Traces glow (additive light) in the dark themes; ink on paper in Paper. */
  glow: boolean;
}

export function readTokens(): Tokens {
  return {
    audio: cssVar("--audio"),
    control: cssVar("--control"),
    ink: cssVar("--ink"),
    muted: cssVar("--muted"),
    line: cssVar("--line"),
    panel: cssVar("--panel"),
    screenBg: cssVar("--screen-bg"),
    screenGrid: cssVar("--screen-grid"),
    fontUi: cssVar("--font-ui"),
    glow: glows(),
  };
}

/**
 * The current tokens, as React state. A "hook" (a function whose name starts with `use`) can
 * keep state and run effects inside a component; this one subscribes to theme changes on
 * mount and unsubscribes on unmount (the function returned by the effect).
 */
export function useTokens(): Tokens {
  const [tokens, setTokens] = useState(readTokens);
  useEffect(() => onThemeChange(() => setTokens(readTokens())), []);
  return tokens;
}

/** True when the reader asked the system for less motion (`prefers-reduced-motion`). */
export function useReducedMotion(): boolean {
  const query = "(prefers-reduced-motion: reduce)";
  const [reduced, setReduced] = useState(() => globalThis.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const mq = globalThis.matchMedia?.(query);
    if (!mq) return;
    const on = (): void => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

/**
 * Size a canvas's pixel buffer to its CSS size times the device pixel ratio (sharp on
 * high-density screens) and return a 2D context scaled so that drawing uses CSS pixels.
 */
export function prepareCanvas(
  canvas: HTMLCanvasElement,
  size?: { w: number; h: number },
): { g: CanvasRenderingContext2D; w: number; h: number } | null {
  const g = canvas.getContext("2d");
  if (!g) return null;
  const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
  // An offscreen canvas has no layout, so its CSS size is passed in.
  const w = size?.w ?? canvas.clientWidth;
  const h = size?.h ?? canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  return { g, w, h };
}

/** Re-render when an element changes size (a ResizeObserver, wrapped as a hook). */
export function useElementSize(el: HTMLElement | null): { w: number; h: number } {
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return size;
}
