/**
 * The Stage's 3D scene, built with react-three-fiber (r3f): `<Canvas>` makes a WebGL
 * renderer, a camera and a scene; JSX inside it makes Three.js objects. `useFrame` runs a
 * function before every frame is drawn, outside React's rendering, so the animation never
 * re-renders the page. The orbits themselves are plain Three.js objects (orbitTrace.ts),
 * created once per box and disposed when the box leaves or the Stage closes.
 */

import { attractorPoints, BLOCK_SPECS, type BlockType } from "@chaotic-sound/engine";
import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useAudioStore } from "../audio/engineBridge.ts";
import { getProbe, probeFrame } from "../audio/probes.ts";
import { View3D } from "../graphics/View3D.tsx";
import type { Tokens } from "../learn/look.ts";
import { catalog } from "../store/catalog.ts";
import { meterPosition } from "../ui/lock.ts";
import {
  NO_STEP,
  readingOf,
  type StepMachine,
  type StepReading,
  stepUpdate,
} from "../ui/mutual.ts";
import { viewOf } from "../ui/projection.ts";
import { useSystems } from "../ui/SystemPending.tsx";
import { type Axes, Bounds, pickAxes } from "./bounds.ts";
import { type Cell, fitDistance, type StageLayout } from "./layout.ts";
import { OrbitTrace } from "./orbitTrace.ts";
import type { Voice } from "./voices.ts";

const FOV = 38;
/** An orbit fills this much of its cell's half-width (the rest is breathing room). */
const ORBIT_SCALE = 0.95;
/** The slow drift of the whole stage: amplitudes (radians) and periods (seconds). */
const DRIFT_YAW = 0.2;
const DRIFT_YAW_S = 53;
const DRIFT_PITCH = 0.06;
const DRIFT_PITCH_S = 37;
const PORTRAIT_POINTS = 2400;

/** Which variables a box draws, as on its own screen; Duffing's phase variable stays flat. */
function axesFor(system: string | null, dim: number): Axes {
  const v = viewOf(system ?? "");
  const flat = dim < 3 || v.sway === 0; // sway 0: the third variable is not spatial
  return { across: v.across, up: v.up, depth: flat ? -1 : v.depth };
}

/** Audio boxes are drawn warm, control boxes cool (visual-identity.md). */
function colourOf(type: string, tokens: Tokens): string {
  const spec = BLOCK_SPECS[type as BlockType];
  return spec?.outputs[0]?.type === "control" ? tokens.control : tokens.audio;
}

/** Turns the trail's level into brightness: a fast attack and a slow release. */
const RELEASE_S = 0.35;

function VoiceOrbit(props: {
  voice: Voice;
  index: number;
  /** null = hidden (another voice is in focus). */
  cell: Cell | null;
  tokens: Tokens;
  reduced: boolean;
  /** Light drawing (ADR 0048): fixed for the life of the canvas. */
  light: boolean;
  /** How many orbits are on screen now (they share the GPU's time). */
  shown: number;
  /** Where the orbit registers its group, so the labels can follow it. */
  anchors: Map<string, THREE.Object3D>;
}): ReactNode {
  const { voice, tokens, anchors } = props;
  // One OrbitTrace per box (the component is keyed by the box id): its history lives as
  // long as the box stays on stage. `useState(() => …)` builds it once, on the first render.
  const [trace] = useState(() => new OrbitTrace(tokens, colourOf(voice.type, tokens), props.light));
  // Disposing only frees GPU memory: Three.js uploads again if the object is drawn later
  // (React's development mode mounts every component twice, so this matters).
  useEffect(() => () => trace.dispose(), [trace]);
  useEffect(() => {
    anchors.set(voice.id, trace.group);
    return () => {
      anchors.delete(voice.id);
    };
  }, [anchors, voice.id, trace]);
  useEffect(() => trace.setLook(tokens, colourOf(voice.type, tokens)), [trace, tokens, voice.type]);

  const st = useRef({
    bounds: new Bounds(),
    lastFrame: -1,
    env: 0,
    buf: new Float32Array(3 * 512),
    // Every orbit turns at its own pace (golden-ratio spacing keeps them out of step).
    period: 40 + ((props.index * 0.618) % 1) * 30,
    phase: props.index * 2.4,
  });

  // The still portrait, for the time before the first trail arrives. It needs the system's
  // tables, which may still be downloading (ADR 0032): then it is drawn when they arrive.
  const tables = useSystems(voice.system === null ? [] : [voice.system]);
  useEffect(() => {
    if (voice.system === null || tables !== "loaded") return;
    try {
      const a = attractorPoints(catalog, voice.system, voice.u ?? 0.5, PORTRAIT_POINTS, 32, 14);
      const pts = new Float32Array(3 * a.count);
      pickAxes(a.points, a.dim, a.count, axesFor(voice.system, a.dim), pts);
      trace.setPortrait(pts, a.count);
      const s = st.current;
      if (!s.bounds.ready) {
        const lo = [Infinity, Infinity, Infinity];
        const hi = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < a.count; i++) {
          for (let k = 0; k < 3; k++) {
            lo[k] = Math.min(lo[k]!, pts[3 * i + k]!);
            hi[k] = Math.max(hi[k]!, pts[3 * i + k]!);
          }
        }
        s.bounds.seed(lo, hi);
      }
    } catch {
      // an unknown system or parameter: no portrait, the live trail will do
    }
  }, [trace, voice.system, voice.u, tables]);

  // Share the GPU: a few voices keep 32 trails each, sixteen keep 12.
  useEffect(() => trace.setBudget(props.shown), [trace, props.shown]);

  const target = useMemo(() => new THREE.Vector3(), []);
  const placed = useRef(false);

  useFrame((state, delta) => {
    const s = st.current;
    const now = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.1);
    const probe = getProbe(voice.id);
    const trail = probe?.trail;
    const frame = probeFrame();
    if (trail && probe.dim > 0 && frame !== s.lastFrame) {
      s.lastFrame = frame;
      const count = Math.floor(trail.length / probe.dim);
      if (s.buf.length < 3 * count) s.buf = new Float32Array(3 * count);
      const n = pickAxes(trail, probe.dim, count, axesFor(voice.system, probe.dim), s.buf);
      s.bounds.include(s.buf, n);
      trace.push(s.buf, n, now);
    }
    const level = probe?.values.level ?? probe?.values.out ?? 0;
    s.env = Math.max(Number.isFinite(level) ? level : 0, s.env * Math.exp(-dt / RELEASE_S));
    const brightness = Math.min(1, 0.3 + 1.1 * s.env);
    const live = useAudioStore.getState().playing && trail != null;
    s.bounds.step(dt);
    trace.update(now, s.bounds, brightness, live);

    const g = trace.group;
    g.visible = props.cell !== null;
    if (props.cell !== null) {
      target.set(props.cell.x, props.cell.y, props.cell.z);
      // Glide to a new place when the layout changes (snap the first time).
      if (!placed.current) g.position.copy(target);
      else g.position.lerp(target, 1 - Math.exp(-dt * 5));
      placed.current = true;
    }
    const flat = axesFor(voice.system, probe?.dim ?? 3).depth < 0;
    g.rotation.y =
      props.reduced || flat ? 0 : 0.55 * Math.sin((2 * Math.PI * now) / s.period + s.phase);
  });

  return <primitive object={trace.group} scale={ORBIT_SCALE} />;
}

/**
 * The labels are plain HTML over the canvas. Each frame, every orbit's anchor point (just
 * below it) is projected to the screen and its label moved there with a CSS transform.
 */
const LABEL_OFFSET = new THREE.Vector3(0, -1.2, 0);

function LabelTracker(props: {
  anchors: Map<string, THREE.Object3D>;
  labels: Map<string, HTMLElement>;
}): null {
  const p = useMemo(() => new THREE.Vector3(), []);
  useFrame((state) => {
    const { width, height } = state.size;
    for (const [id, el] of props.labels) {
      const obj = props.anchors.get(id);
      if (!obj?.visible) {
        el.style.visibility = "hidden";
        continue;
      }
      p.copy(LABEL_OFFSET);
      obj.localToWorld(p);
      p.project(state.camera); // to normalized device coordinates, in [-1, 1]
      const x = ((p.x + 1) / 2) * width;
      const y = ((1 - p.y) / 2) * height;
      el.style.visibility = p.z < 1 ? "visible" : "hidden";
      el.style.transform = `translate(-50%, 0) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  });
  return null;
}

/**
 * A thin line from each leader to each follower it drives (ADR 0031): nearly invisible while
 * the follower is free, brighter as it comes close, half lit while it keeps step and fully
 * lit while it copies (ui/mutual.ts, ADR 0041). Two voices that pull each other share one
 * line, lit by whichever of the two holds step best. One two-point line per link, moved every
 * frame: cheap.
 */
function SyncLinks(props: {
  pairs: readonly { leader: string; follower: string; mutual?: true }[];
  anchors: Map<string, THREE.Object3D>;
  tokens: Tokens;
}): ReactNode {
  const { pairs, anchors, tokens } = props;
  const lines = useMemo(
    () =>
      pairs.map(() => {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
        const material = new THREE.LineBasicMaterial({ transparent: true, depthWrite: false });
        return {
          line: new THREE.Line(geometry, material),
          a: NO_STEP as StepMachine,
          b: NO_STEP as StepMachine,
        };
      }),
    [pairs],
  );
  useEffect(() => {
    for (const l of lines) (l.line.material as THREE.LineBasicMaterial).color.set(tokens.audio);
  }, [lines, tokens]);
  useEffect(
    () => () => {
      for (const l of lines) {
        l.line.geometry.dispose();
        (l.line.material as THREE.Material).dispose();
      }
    },
    [lines],
  );
  useFrame((_, delta) => {
    pairs.forEach((p, i) => {
      const l = lines[i];
      const a = anchors.get(p.leader);
      const b = anchors.get(p.follower);
      if (l === undefined) return;
      l.line.visible = a !== undefined && b !== undefined && a.visible && b.visible;
      if (!l.line.visible || a === undefined || b === undefined) return;
      const pos = l.line.geometry.getAttribute("position") as THREE.BufferAttribute;
      pos.setXYZ(0, a.position.x, a.position.y, a.position.z);
      pos.setXYZ(1, b.position.x, b.position.y, b.position.z);
      pos.needsUpdate = true;
      const read = (id: string): StepReading => readingOf(getProbe(id)?.values);
      l.b = stepUpdate(l.b, read(p.follower), delta * 1000);
      if (p.mutual) l.a = stepUpdate(l.a, read(p.leader), delta * 1000);
      const rank = (m: StepMachine): number =>
        m.state === "copying" ? 3 : m.state === "inStep" ? 2 : m.state === "free" ? 1 : 0;
      const best = rank(l.a) > rank(l.b) ? l.a : l.b;
      const error = getProbe(p.follower)?.values.sync_error;
      const closeness = error === undefined ? 0 : 1 - meterPosition(error);
      (l.line.material as THREE.LineBasicMaterial).opacity =
        best.state === "copying"
          ? 0.95
          : best.state === "inStep"
            ? 0.7
            : best.state === "silent"
              ? 0.04
              : 0.08 + 0.4 * closeness;
    });
  });
  return (
    <>
      {lines.map((l, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: one line per pair, rebuilt with them
        <primitive key={i} object={l.line} />
      ))}
    </>
  );
}

/** A faint graticule under the orbits, like the grid on an oscilloscope's glass. */
function Floor(props: { layout: StageLayout; tokens: Tokens }): ReactNode {
  const { layout, tokens } = props;
  const grid = useMemo(() => {
    const size = Math.max(layout.width, layout.height, 2.6) + 2.6;
    const divisions = Math.round(size / 0.65);
    const g = new THREE.GridHelper(size, divisions, tokens.line, tokens.line);
    const m = g.material as THREE.LineBasicMaterial;
    m.transparent = true;
    m.opacity = tokens.glow ? 0.55 : 0.8;
    m.depthWrite = false;
    g.position.y = -layout.height / 2 - 0.25;
    return g;
  }, [layout, tokens]);
  useEffect(
    () => () => {
      grid.geometry.dispose();
      (grid.material as THREE.Material).dispose();
    },
    [grid],
  );
  return <primitive object={grid} />;
}

/** Back the camera off (or come closer) so the whole grid fits the window. */
function CameraFit(props: { layout: StageLayout }): null {
  const camera = useThree((st) => st.camera);
  const size = useThree((st) => st.size);
  const { width, height } = props.layout;
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const dist = fitDistance(Math.max(width, 2.6), Math.max(height, 2.6), aspect, FOV);
    camera.position.setLength(dist);
    camera.updateProjectionMatrix();
  }, [camera, size, width, height]);
  return null;
}

/** The whole stage sways slowly, so the orbits show their depth even when nobody drags. */
function Drift(props: { reduced: boolean; children: ReactNode }): ReactNode {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    const g = ref.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    g.rotation.y = props.reduced ? 0 : DRIFT_YAW * Math.sin((2 * Math.PI * t) / DRIFT_YAW_S);
    g.rotation.x = props.reduced ? 0 : DRIFT_PITCH * Math.sin((2 * Math.PI * t) / DRIFT_PITCH_S);
  });
  return <group ref={ref}>{props.children}</group>;
}

const isPlaying = (): boolean => useAudioStore.getState().playing;

export function StageScene(props: {
  voices: readonly Voice[];
  /** One cell per voice (null = hidden while another voice is in focus). */
  cells: readonly (Cell | null)[];
  layout: StageLayout;
  labels: readonly (string | null)[];
  /** Leader → follower pairs of coupled voices (links.ts `syncPairs`; one per mutual pair). */
  pairs: readonly { leader: string; follower: string; mutual?: true }[];
  tokens: Tokens;
  reduced: boolean;
}): ReactNode {
  const { voices, cells, layout, tokens, reduced } = props;
  // Shared between the 3D side and the labels: maps from box id to object and to element.
  const anchors = useMemo(() => new Map<string, THREE.Object3D>(), []);
  const labelEls = useMemo(() => new Map<string, HTMLElement>(), []);
  const shown = cells.filter((c) => c !== null).length;
  return (
    <>
      <View3D
        className="stage-canvas"
        camera={{ position: [0, 1.2, 10], fov: FOV, near: 0.1, far: 200 }}
        gl={{ alpha: false }}
        playing={isPlaying}
      >
        {(light) => (
          <>
            {/* An opaque background in the theme's glass colour: light adds up on it. */}
            <color attach="background" args={[tokens.screenBg]} />
            <Drift reduced={reduced}>
              <Floor layout={layout} tokens={tokens} />
              <SyncLinks pairs={props.pairs} anchors={anchors} tokens={tokens} />
              {voices.map((v, i) => (
                <VoiceOrbit
                  key={v.id}
                  voice={v}
                  index={i}
                  cell={cells[i] ?? null}
                  tokens={tokens}
                  reduced={reduced}
                  light={light}
                  shown={shown}
                  anchors={anchors}
                />
              ))}
            </Drift>
            <CameraFit layout={layout} />
            <LabelTracker anchors={anchors} labels={labelEls} />
            <OrbitControls
              makeDefault
              enablePan={false}
              enableDamping
              minDistance={2}
              maxDistance={60}
            />
          </>
        )}
      </View3D>
      <div className="stage-labels">
        {voices.map((v, i) => {
          const text = props.labels[i];
          if (text == null || cells[i] == null) return null;
          return (
            <span
              key={v.id}
              className="stage-label"
              ref={(el) => {
                // A "callback ref": React calls it with the element, and with null on removal.
                if (el) labelEls.set(v.id, el);
                else labelEls.delete(v.id);
              }}
            >
              {text}
            </span>
          );
        })}
      </div>
    </>
  );
}
