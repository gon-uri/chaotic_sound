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
import { usePatchStore } from "../store/patchStore.ts";
import { meterPosition } from "../ui/lock.ts";
import {
  NO_STEP,
  readingOf,
  type StepMachine,
  type StepReading,
  stepUpdate,
} from "../ui/mutual.ts";
import { useSystems } from "../ui/SystemPending.tsx";
import { sectionValue } from "../ui/sectionValue.ts";
import { boxSignal, SILENT } from "../ui/signal.ts";
import { isSilenced } from "../ui/silenced.ts";
import type { Actor, Actors } from "./actors.ts";
import { Bounds, pickAxes } from "./bounds.ts";
import type { GateLink } from "./gateLinks.ts";
import { type LabelEntries, Labels, type LabelText, LabelTracker } from "./Labels.tsx";
import { type Cell, fitDistance, type StageLayout } from "./layout.ts";
import {
  ENTRY_MS,
  entryPlace,
  FlashBudget,
  flare,
  JUMP_MS,
  QUIET_LINK,
  riseTo,
  settle,
  stepLink,
  swell,
} from "./motion.ts";
import { OrbitTrace } from "./orbitTrace.ts";
import { Sparks } from "./Sparks.tsx";
import { axesFor, directionOf, phaseDirection } from "./section.ts";
import { Ripples, SectionPane } from "./stageProps.ts";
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

/** Audio boxes are drawn warm, control boxes cool (visual-identity.md). */
function colourOf(type: string, tokens: Tokens): string {
  const spec = BLOCK_SPECS[type as BlockType];
  return spec?.outputs[0]?.type === "control" ? tokens.control : tokens.audio;
}

/** Where a box is on the editor's screen, in pixels: its orbit enters from there. */
export interface BoxPlace {
  readonly x: number;
  readonly y: number;
  readonly width: number;
}

/**
 * Put `place` where the box is on the screen, at the depth of its cell, and return how large
 * the orbit must be there to fill the box.
 */
function placeAtBox(
  place: THREE.Group,
  cell: THREE.Vector3,
  box: BoxPlace,
  camera: THREE.Camera,
  size: { width: number; height: number },
): number {
  const stage = place.parent;
  if (stage === null) return 1;
  stage.updateWorldMatrix(true, false);
  camera.updateMatrixWorld();
  // Project the cell to the screen, swap in the box's x and y, and go back into the scene.
  const p = stage.localToWorld(cell.clone()).project(camera);
  const side = stage.localToWorld(cell.clone().setX(cell.x + ORBIT_SCALE)).project(camera);
  const orbitPx = Math.max(1, Math.abs(side.x - p.x) * size.width);
  const limit = (v: number): number => Math.max(-1.1, Math.min(1.1, v)); // boxes off the screen
  p.x = limit((2 * box.x) / size.width - 1);
  p.y = limit(1 - (2 * box.y) / size.height);
  place.position.copy(stage.worldToLocal(p.unproject(camera)));
  return Math.max(0.08, Math.min(1, box.width / orbitPx));
}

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
  /** Where the box is in the editor, if the orbit should come from there (ADR 0047). */
  from: BoxPlace | null;
  /** Where the orbit registers itself, for its label, the links and the sparks. */
  actors: Actors;
  /** Asked before the light jumps: one budget for the whole picture. */
  flashes: FlashBudget;
}): ReactNode {
  const { voice, tokens, actors, reduced, flashes } = props;
  // One set of objects per box (the component is keyed by the box id): the trail's history
  // lives as long as the box stays on stage. `useState(() => …)` builds it once.
  const [own] = useState(() => {
    const trace = new OrbitTrace(tokens, colourOf(voice.type, tokens), props.light);
    const ripples = new Ripples();
    const place = new THREE.Group();
    place.add(trace.group, ripples.group);
    const pane = voice.section === null ? null : new SectionPane();
    if (pane) trace.group.add(pane.group);
    const actor: Actor = { place, trace, arrived: false, flat: false };
    return { trace, ripples, pane, place, actor };
  });
  const { trace, ripples, pane, place } = own;
  // Disposing only frees GPU memory: Three.js uploads again if the object is drawn later
  // (React's development mode mounts every component twice, so this matters).
  useEffect(
    () => () => {
      trace.dispose();
      ripples.dispose();
      pane?.dispose();
    },
    [trace, ripples, pane],
  );
  useEffect(() => {
    actors.set(voice.id, own.actor);
    return () => {
      actors.delete(voice.id);
    };
  }, [actors, voice.id, own]);
  useEffect(() => {
    const colour = colourOf(voice.type, tokens);
    trace.setLook(tokens, colour);
    ripples.setLook(tokens, colour);
    pane?.setLook(tokens);
  }, [trace, ripples, pane, tokens, voice.type]);

  const st = useRef({
    bounds: new Bounds(),
    lastFrame: -1,
    buf: new Float32Array(3 * 1024),
    // Every orbit turns at its own pace (golden-ratio spacing keeps them out of step).
    period: 40 + ((props.index * 0.618) % 1) * 30,
    phase: props.index * 2.4,
    /** A Chaos box's own gate, limited to three flashes a second. */
    gate: QUIET_LINK,
    softGate: 0,
    /** The last hit (or gate) seen, and the last one whose light may jump (ms). */
    struckAt: Number.NEGATIVE_INFINITY,
    flashAt: Number.NEGATIVE_INFINITY,
    /** The light as shown (it rises softly outside a flash), and 1 live … 0 stopped. */
    light: 0,
    live: 0,
    /** Milliseconds since the entry began, and where from. */
    entered: 0,
    start: new THREE.Vector3(),
    startScale: 1,
  });

  // The still portrait, for the time before the first trail arrives. It needs the system's
  // tables, which may still be downloading (ADR 0032): then it is drawn when they arrive.
  const tables = useSystems(voice.system === null ? [] : [voice.system]);
  const { system, section, range } = voice;
  useEffect(() => {
    if (system === null || tables !== "loaded") return;
    try {
      // A cable may turn the knob. On the road to chaos the orbit grows all along the way, so
      // then the outline is the small loop it begins with, and never larger than the picture.
      const u = voice.u ?? (range === "route" ? 0 : 0.5);
      const a = attractorPoints(catalog, system, u, PORTRAIT_POINTS, 32, 14, range);
      const pts = new Float32Array(3 * a.count);
      const axes = axesFor({ system, section }, a.dim);
      pickAxes(a.points, a.dim, a.count, axes, pts);
      trace.wrapAxis = phaseDirection(system, axes);
      trace.setPortrait(pts, a.count);
      const s = st.current;
      const slow = section !== null; // a Chaos box
      if (slow || !s.bounds.ready) {
        const lo = [Infinity, Infinity, Infinity];
        const hi = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < a.count; i++) {
          for (let k = 0; k < 3; k++) {
            lo[k] = Math.min(lo[k]!, pts[3 * i + k]!);
            hi[k] = Math.max(hi[k]!, pts[3 * i + k]!);
          }
        }
        if (slow) s.bounds.keepSeed(lo, hi);
        else s.bounds.seed(lo, hi);
      }
    } catch {
      // an unknown system or parameter: no portrait, the live trail will do
    }
  }, [trace, system, section, range, voice.u, tables]);

  // Share the GPU: a few voices keep 32 trails each, sixteen keep 12.
  useEffect(() => trace.setBudget(props.shown), [trace, props.shown]);

  const target = useMemo(() => new THREE.Vector3(), []);
  const placed = useRef(false);

  useFrame((state, delta) => {
    const s = st.current;
    const now = state.clock.elapsedTime;
    const ms = performance.now();
    const dt = Math.min(delta, 0.1);
    const probe = getProbe(voice.id);
    const trail = probe?.trail;
    const frame = probeFrame();
    const axes = axesFor(voice, probe?.dim || 3);
    if (trail && probe.dim > 0 && frame !== s.lastFrame) {
      s.lastFrame = frame;
      const count = Math.floor(trail.length / probe.dim);
      if (s.buf.length < 3 * count) s.buf = new Float32Array(3 * count);
      const n = pickAxes(trail, probe.dim, count, axes, s.buf);
      s.bounds.include(s.buf, n);
      trace.wrapAxis = phaseDirection(voice.system, axes);
      trace.push(s.buf, n, now);
    }
    s.bounds.step(dt);
    own.actor.flat = axes.depth < 0;

    // How brightly it burns. A voice: its own sound (ui/signal.ts). A Chaos box makes no
    // sound: a steady light, brighter when its gate opens.
    // (A muted voice keeps running, dark: the level in its probe is measured before the mute.)
    const signal = isSilenced(voice.id) ? SILENT : boxSignal(voice.id, ms);
    const values = probe?.values;
    const chaos = voice.section !== null;
    const gate = values?.gate ?? 0;
    if (chaos) s.gate = stepLink(s.gate, gate, ms);
    const struckAt = chaos ? s.gate.sparkAt : signal.hitAt;
    if (struckAt !== s.struckAt) {
      s.struckAt = struckAt;
      if (!reduced && flashes.allow(struckAt)) s.flashAt = struckAt;
    }
    let brightness: number;
    let flash = 0;
    if (chaos) {
      s.softGate += ((gate >= 0.5 ? 0.4 : 0) - s.softGate) * (1 - Math.exp(-dt / 0.25));
      const soft = reduced || ms < s.gate.busyUntil || s.flashAt !== s.struckAt;
      flash = soft ? s.softGate : flare(ms - s.flashAt);
      brightness = 0.45 + 0.4 * flash;
    } else {
      s.light = riseTo(s.light, signal.light, dt, ms - s.flashAt < JUMP_MS);
      brightness = 0.15 + 0.75 * s.light + (reduced ? 0 : 0.45 * flare(ms - s.flashAt));
    }
    // After Stop the probes go on, fading, for as long as the sound (ADR 0046): the picture
    // follows them and not the button.
    s.live = settle(s.live, trail != null, dt);
    trace.update(now, s.bounds, brightness, s.live);
    if (!reduced) ripples.update(signal.hitAt, ms);
    if (pane && voice.system !== null && voice.section !== null) {
      const line = values?.threshold ?? voice.threshold;
      const u = values?.param ?? voice.u ?? 0.5;
      const value = sectionValue(voice.system, voice.section, u, line);
      pane.update(directionOf(axes, voice.section), value, axes.depth < 0, s.bounds, flash);
    }
    const g = trace.group;
    g.scale.setScalar(ORBIT_SCALE * (reduced ? 1 : swell(ms - signal.hitAt)));
    g.rotation.y =
      reduced || axes.depth < 0 ? 0 : 0.55 * Math.sin((2 * Math.PI * now) / s.period + s.phase);

    place.visible = props.cell !== null;
    if (props.cell === null) return;
    target.set(props.cell.x, props.cell.y, props.cell.z);
    if (!placed.current) {
      placed.current = true;
      place.position.copy(target);
      if (props.from !== null && !reduced) {
        s.startScale = placeAtBox(place, target, props.from, state.camera, state.size);
        s.start.copy(place.position);
      } else s.entered = ENTRY_MS;
    }
    if (s.entered < ENTRY_MS) {
      // The entry: from the box to the cell. Slow first frames (shaders compile, the
      // system's tables arrive) must not eat it, so each counts 34 ms at most.
      const f = entryPlace(s.entered);
      place.position.lerpVectors(s.start, target, f);
      place.scale.setScalar(s.startScale + (1 - s.startScale) * f);
      s.entered += Math.min(delta * 1000, 34);
    } else {
      place.scale.setScalar(1);
      own.actor.arrived = true;
      place.position.lerp(target, 1 - Math.exp(-dt * 5)); // glide when the layout changes
    }
  });

  return <primitive object={place} />;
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
  actors: Actors;
  tokens: Tokens;
}): ReactNode {
  const { pairs, actors, tokens } = props;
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
      const a = actors.get(p.leader)?.place;
      const b = actors.get(p.follower)?.place;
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
  labels: readonly (LabelText | null)[];
  /** Leader → follower pairs of coupled voices (links.ts `syncPairs`; one per mutual pair). */
  pairs: readonly { leader: string; follower: string; mutual?: true }[];
  /** Gate → voice pairs, drawn as arcs that throw sparks (gateLinks.ts). */
  gates: readonly GateLink[];
  /** Where the boxes were in the editor when the Stage opened. */
  boxes: ReadonlyMap<string, BoxPlace>;
  tokens: Tokens;
  reduced: boolean;
}): ReactNode {
  const { voices, cells, layout, tokens, reduced } = props;
  // Shared between the orbits, the links and the labels: maps from box id.
  const actors = useMemo<Actors>(() => new Map(), []);
  const labelEntries = useMemo<LabelEntries>(() => new Map(), []);
  const [flashes] = useState(() => new FlashBudget());
  // Orbits enter from their boxes once, when the Stage opens: not when the canvas is built
  // anew (another Drawing level), nor for a voice that appears later.
  const [entering, setEntering] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setEntering(false), 2500);
    return () => clearTimeout(timer);
  }, []);
  const shown = cells.filter((c) => c !== null).length;
  const loads = usePatchStore((s) => s.loads);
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
              <SyncLinks pairs={props.pairs} actors={actors} tokens={tokens} />
              <Sparks links={props.gates} actors={actors} tokens={tokens} reduced={reduced} />
              {voices.map((v, i) => (
                <VoiceOrbit
                  // Another patch or another system is another orbit: it starts in its own
                  // place and at its own size, without the dust of the one before (many
                  // presets call their voice "osc").
                  key={`${loads} ${v.id} ${v.system} ${v.range}`}
                  voice={v}
                  index={i}
                  cell={cells[i] ?? null}
                  tokens={tokens}
                  reduced={reduced}
                  light={light}
                  shown={shown}
                  from={entering ? (props.boxes.get(v.id) ?? null) : null}
                  actors={actors}
                  flashes={flashes}
                />
              ))}
            </Drift>
            <CameraFit layout={layout} />
            <LabelTracker
              voices={voices}
              actors={actors}
              labels={labelEntries}
              radius={ORBIT_SCALE}
            />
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
      <Labels
        voices={voices}
        texts={props.labels.map((text, i) => (cells[i] == null ? null : text))}
        entries={labelEntries}
      />
    </>
  );
}
