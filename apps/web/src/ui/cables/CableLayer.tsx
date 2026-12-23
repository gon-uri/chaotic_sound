/**
 * The light in the cables (ADR 0045): one <canvas> over the grid and under the cables and the
 * boxes, drawn from the shared animation loop. Each cable shows the signal it carries,
 * walking from its source to its target (flow.ts); each gate is a pulse that makes the target
 * jack blink when it arrives. A cable with nothing to say is not drawn here at all: what is
 * left is React Flow's own thin, dim line, which also does selection, focus and the names a
 * screen reader hears. So this canvas has no name.
 */

import { useStoreApi } from "@xyflow/react";
import { type ReactNode, useEffect, useRef } from "react";
import { onProbeFrame } from "../../audio/probes.ts";
import { lightDrawing } from "../../graphics/quality.ts";
import { useStageStore } from "../../stage/stageStore.ts";
import { onFrame, prefersReducedMotion } from "../frameLoop.ts";
import { palette } from "../palette.ts";
import { type Brush, drawLight, drawPulse } from "./draw.ts";
import { feedOf, sampleFeeds } from "./feeds.ts";
import { ease, travelMs } from "./flow.ts";
import { cablesVersion, type LiveCable, liveCables } from "./registry.ts";

/** Draw at most this often (ms): in light drawing 15 times a second, in reduced motion 10. */
const LIGHT_MS = 1000 / 15 - 4;
const REDUCED_MS = 96;
/** The light starts this late (ms), so the next probe frame is there to draw towards. */
const LATE_MS = 40;
const BLINK_MS = 260;

/** The target jack lights up for a moment (a one-off animation, so nothing to clean up). */
function blink(cable: LiveCable, zoom: number): void {
  const jack = document.querySelector(
    `.react-flow__node[data-id="${CSS.escape(cable.target)}"] ` +
      `.react-flow__handle.target[data-handleid="${CSS.escape(cable.targetPort)}"]`,
  );
  const ring = (px: number, strength: number): string =>
    `0 0 0 ${px / zoom}px color-mix(in oklab, var(--port) ${strength}%, transparent)`;
  jack?.animate([{ boxShadow: ring(4, 85) }, { boxShadow: ring(7, 0) }], {
    duration: BLINK_MS,
    easing: "ease-out",
  });
}

export function CableLayer(): ReactNode {
  const ref = useRef<HTMLCanvasElement>(null);
  const store = useStoreApi(); // React Flow's store: the pan and the zoom, without rendering

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduced = prefersReducedMotion();
    /** Per cable: the last rise that reached its target; in reduced motion, its shown light. */
    const arrived = new Map<string, number>();
    const shown = new Map<string, number>();
    let drawnView = "";
    let drawnAt = Number.NEGATIVE_INFINITY;
    let blank = true;

    const offProbes = onProbeFrame(() => sampleFeeds(liveCables().values(), performance.now()));

    const offFrame = onFrame((now) => {
      const cables = liveCables();
      let lit = false;
      for (const cable of cables.values()) lit ||= feedOf(cable)?.history.lit(now) ?? false;
      if (!lit && blank) return; // stopped or silent: nothing to do
      if (useStageStore.getState().open) return; // the Stage covers the canvas

      const light = lightDrawing();
      const { width, height, transform } = store.getState();
      const [tx, ty, zoom] = transform;
      const p = palette();
      const scale = light ? 1 : Math.min(2, globalThis.devicePixelRatio || 1);
      // When the view or a box moves the light moves with it, whatever the frame rate.
      const view = `${width}|${height}|${scale}|${tx}|${ty}|${zoom}|${p.version}|${cablesVersion()}`;
      const wait = reduced ? REDUCED_MS : light ? LIGHT_MS : 0;
      if (view === drawnView && now - drawnAt < wait) return;
      const dt = now - drawnAt;
      drawnView = view;
      drawnAt = now;

      const w = Math.max(1, Math.round(width * scale));
      const h = Math.max(1, Math.round(height * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w; // setting the size also clears it
        canvas.height = h;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      blank = !lit;
      if (!lit) return;
      ctx.setTransform(scale * zoom, 0, 0, scale * zoom, scale * tx, scale * ty);
      // Presets open at a zoom of about a half: the light keeps nearly its full size there.
      const size = Math.min(1.5, Math.max(0.9, zoom));
      const brush: Brush = { ctx, palette: p, px: 1 / zoom, size, glow: p.glow && !light };

      for (const [id, cable] of cables) {
        const feed = feedOf(cable);
        if (feed === undefined) continue;
        const { line } = cable;
        const travel = travelMs(line.length);
        const head = now - LATE_MS;

        if (feed.rises && !reduced && !feed.blended) {
          const last = arrived.get(id) ?? Number.NEGATIVE_INFINITY;
          for (const rise of feed.rises.times) {
            if (rise <= last || head - rise < travel) continue;
            arrived.set(id, rise);
            // Not for a rise long gone (the tab slept, or the cable is new).
            if (head - rise < travel + 150) blink(cable, zoom);
          }
        }

        const [x0, y0, x1, y1] = line.box;
        const off = 20 / zoom;
        if (
          (x1 + off) * zoom + tx < 0 ||
          (y1 + off) * zoom + ty < 0 ||
          (x0 - off) * zoom + tx > width ||
          (y0 - off) * zoom + ty > height
        ) {
          continue; // out of view
        }

        if (reduced) {
          // No travelling: the whole cable takes the value of now, gently.
          const v = ease(shown.get(id) ?? 0, feed.value, dt, 150, 250);
          shown.set(id, v);
          drawLight(brush, line, cable.signal, () => v);
          continue;
        }
        drawLight(brush, line, cable.signal, (s) => feed.history.at(head - s * travel));
        if (feed.rises && !feed.blended) {
          for (const rise of feed.rises.times) {
            const s = (head - rise) / travel;
            if (s >= 0 && s <= 1) drawPulse(brush, line, s);
          }
        }
      }
    });
    return () => {
      offProbes();
      offFrame();
    };
  }, [store]);

  return <canvas ref={ref} className="cable-light" />;
}
