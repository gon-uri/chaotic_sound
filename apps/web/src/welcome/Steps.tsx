/**
 * "How it works" in three steps, each with a small drawing (inline SVG, coloured by CSS
 * classes that use the theme's tokens: see welcome.css).
 */

import type { ReactNode } from "react";
import { ws } from "./strings.ts";

/** A box: a panel with a title bar and a screen showing a trace. */
function BoxDrawing(): ReactNode {
  return (
    <svg viewBox="0 0 96 64" className="wl-ill" aria-hidden="true">
      <rect x="18" y="6" width="60" height="52" rx="4" className="wl-ill-panel" />
      <line x1="24" y1="14" x2="50" y2="14" className="wl-ill-label" />
      <rect x="24" y="20" width="48" height="30" rx="2" className="wl-ill-screen" />
      <path
        d="M27 36 C31 22 35 22 38 34 S45 48 48 36 S55 22 58 33 S65 46 69 35"
        className="wl-ill-audio"
      />
    </svg>
  );
}

/** Two cables: warm audio, dashed cool control. */
function CableDrawing(): ReactNode {
  return (
    <svg viewBox="0 0 96 64" className="wl-ill" aria-hidden="true">
      <path d="M14 18 C46 18 50 44 82 44" className="wl-ill-audio" />
      <path d="M14 46 C40 46 56 24 82 24" className="wl-ill-control" />
      <circle cx="14" cy="18" r="4" className="wl-ill-port-audio" />
      <circle cx="82" cy="44" r="4" className="wl-ill-port-audio" />
      <circle cx="14" cy="46" r="4" className="wl-ill-port-control" />
      <circle cx="82" cy="24" r="4" className="wl-ill-port-control" />
    </svg>
  );
}

/** A knob with its value arc. */
function KnobDrawing(): ReactNode {
  // The arc runs from 225° (bottom left) clockwise to the value, as on the boxes' knobs.
  const r = 20;
  const cx = 48;
  const cy = 34;
  const at = (deg: number): string => {
    const a = (deg * Math.PI) / 180;
    return `${cx + r * Math.sin(a)} ${cy - r * Math.cos(a)}`;
  };
  return (
    <svg viewBox="0 0 96 64" className="wl-ill" aria-hidden="true">
      <path d={`M${at(-135)} A${r} ${r} 0 1 1 ${at(135)}`} className="wl-ill-track" />
      <path d={`M${at(-135)} A${r} ${r} 0 1 1 ${at(60)}`} className="wl-ill-audio" />
      <circle cx={cx} cy={cy} r="13" className="wl-ill-panel" />
      <line
        x1={cx}
        y1={cy}
        x2={cx + 11 * Math.sin(Math.PI / 3)}
        y2={cy - 11 * Math.cos(Math.PI / 3)}
        className="wl-ill-pointer"
      />
    </svg>
  );
}

const DRAWINGS = [BoxDrawing, CableDrawing, KnobDrawing];

export function Steps(): ReactNode {
  return (
    <ol className="wl-steps">
      {ws.steps.map((step, i) => {
        const Drawing = DRAWINGS[i]!;
        return (
          <li key={step.title} className="wl-step">
            <Drawing />
            <div>
              <h3 className="wl-step-title">
                <span className="wl-step-n">{i + 1}</span> {step.title}
              </h3>
              <p className="wl-step-text">{step.text}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
