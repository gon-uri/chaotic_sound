/**
 * A small master scope for the Stage's heads-up display: the final mix's waveform, as the
 * Web Audio analyser sees it. Draws on a <canvas> in the shared animation loop.
 */

import { type ReactNode, useEffect, useRef } from "react";
import { getAnalyser } from "../audio/engineBridge.ts";
import { prepareCanvas, readTokens } from "../learn/look.ts";
import { onThemeChange } from "../theme.ts";
import { onFrame } from "../ui/frameLoop.ts";

const W = 140;
const H = 28;

export function Scope(props: { label: string }): ReactNode {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let tokens = readTokens();
    const offTheme = onThemeChange(() => {
      tokens = readTokens();
    });
    let data = new Float32Array(0);
    const off = onFrame(() => {
      const prepared = prepareCanvas(canvas, { w: W, h: H });
      if (!prepared) return;
      const { g } = prepared;
      const analyser = getAnalyser();
      g.strokeStyle = tokens.audio;
      g.lineWidth = 1.2;
      g.globalAlpha = 0.9;
      g.beginPath();
      if (analyser !== null) {
        if (data.length !== analyser.fftSize) data = new Float32Array(analyser.fftSize);
        analyser.getFloatTimeDomainData(data);
      }
      // Flat only when nothing sounds: after Stop the sound rings out, and so does the wave.
      if (analyser === null || !data.some((v) => Math.abs(v) > 1e-5)) {
        g.globalAlpha = 0.35;
        g.moveTo(0, H / 2);
        g.lineTo(W, H / 2);
      } else {
        // Start at a rising zero crossing, so the wave stands still like on a triggered scope.
        let start = 0;
        for (let i = 1; i < data.length / 2; i++) {
          if (data[i - 1]! < 0 && data[i]! >= 0) {
            start = i;
            break;
          }
        }
        const n = Math.min(512, data.length - start);
        for (let i = 0; i < n; i++) {
          const x = (i / (n - 1)) * W;
          const y = H / 2 - data[start + i]! * (H / 2 - 2);
          if (i === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
      }
      g.stroke();
      g.globalAlpha = 1;
    });
    return () => {
      off();
      offTheme();
    };
  }, []);
  return (
    <canvas
      ref={ref}
      className="stage-scope"
      style={{ width: W, height: H }}
      role="img"
      aria-label={props.label}
    />
  );
}
