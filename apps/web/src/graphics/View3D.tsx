/**
 * The frame around every 3D view (the Stage, the exhibit's attractor): it decides how richly
 * to draw (quality.ts, ADR 0048) and survives a graphics card that gives up. It wraps
 * react-three-fiber's `<Canvas>`, which makes a WebGL renderer, a camera and a scene.
 *
 * - Before the first picture it asks the browser who draws: a processor (SwiftShader,
 *   llvmpipe) means light drawing at once.
 * - Then it times the first seconds (`FrameJudge`), and steps down if they are slow.
 * - A graphics card can drop a page's WebGL "context" (too many tabs, a driver restart): the
 *   picture goes black for good. We start again in light; if that is lost too, or there is no
 *   WebGL at all, a plain sentence and a button stand in.
 *
 * Changing the level builds the canvas anew (`key`): smoothing the edges (antialiasing) can
 * only be chosen when a context is made, and every object is then made for its level.
 */

import { Canvas, type CanvasProps, useFrame, useThree } from "@react-three/fiber";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { ts } from "../stage/strings.ts";
import { FrameJudge, isSoftwareRenderer, stepDown, useQuality } from "./quality.ts";
import "./view3d.css";

/** Who draws 3D in this browser: its name, "" when it does not say, null without WebGL. */
let renderer: string | null | undefined;
function rendererName(): string | null {
  if (renderer !== undefined) return renderer;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return null; // not remembered: "Try again" asks anew
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext(); // free it: browsers allow few
    return renderer;
  } catch {
    return null;
  }
}

/** Inside the canvas: times the frames and listens for a lost context. */
function Watch(props: { playing: () => boolean; onLost: () => void }): null {
  const gl = useThree((st) => st.gl);
  const judge = useRef(new FrameJudge());
  const last = useRef(0);
  const { playing, onLost } = props;
  useFrame(() => {
    if (judge.current.done) return;
    const now = performance.now();
    const dt = last.current === 0 ? 0 : now - last.current;
    last.current = now;
    if (judge.current.frame(dt, playing())) stepDown();
  });
  useEffect(() => {
    const lost = (e: Event): void => {
      e.preventDefault();
      onLost();
    };
    const canvas = gl.domElement;
    // It may be lost already, before anybody listened.
    if (gl.getContext().isContextLost()) onLost();
    // Removed when the view closes: letting go of the context then is not a loss.
    canvas.addEventListener("webglcontextlost", lost);
    return () => canvas.removeEventListener("webglcontextlost", lost);
  }, [gl, onLost]);
  return null;
}

const always = (): boolean => true;

export function View3D(
  // `Omit<T, "children">`: every property of a Canvas except its children, given anew below.
  props: Omit<CanvasProps, "children"> & {
    /** The scene, told whether to draw lightly (a function that returns JSX). */
    children: (light: boolean) => ReactNode;
    /** Is the view at its heaviest now (the sound plays)? Default: always. */
    playing?: () => boolean;
  },
): ReactNode {
  const { playing = always, children, gl, ...rest } = props;
  // `useState(() => …)` runs once, before the first picture. Changing the store there would
  // re-render others in the middle of a render, so only the name is read here.
  const [name, setName] = useState(rendererName);
  const software = name !== null && isSoftwareRenderer(name);
  useEffect(() => {
    if (software) stepDown();
  }, [software]);
  const quality = useQuality();
  const level = software && quality.choice === "auto" ? "light" : quality.level;
  /** Counts restarts: a new number gives a new canvas. */
  const [epoch, setEpoch] = useState(0);
  const [failed, setFailed] = useState(false);

  // A ref keeps the current level for the listener without re-subscribing.
  const levelRef = useRef(level);
  levelRef.current = level;
  const [onLost] = useState(() => () => {
    if (levelRef.current === "full") {
      stepDown(true);
      setEpoch((n) => n + 1);
    } else setFailed(true);
  });

  if (failed || name === null) {
    return (
      <div className="view3d-message" role="alert">
        <p>{ts.lost}</p>
        <button
          type="button"
          className="view3d-again"
          onClick={() => {
            setName(rendererName());
            setFailed(false);
            setEpoch((n) => n + 1);
          }}
        >
          {ts.again}
        </button>
      </div>
    );
  }
  const light = level === "light";
  return (
    <Canvas
      key={`${level} ${epoch}`}
      {...rest}
      data-drawing={level}
      dpr={light ? 1 : [1, 2]}
      gl={{ powerPreference: "high-performance", ...gl, antialias: !light }}
    >
      <Watch playing={playing} onLost={onLost} />
      {children(light)}
    </Canvas>
  );
}
