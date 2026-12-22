/**
 * The hero: the attractor in 3D, alive. A glowing trace on glass in the dark themes (additive
 * blending: overlapping light adds up, like phosphor), ink on paper in the Paper theme. A
 * bright tracer with a comet tail runs along the orbit; when the page is bound to a playing
 * box it shows the box's own live trail instead. The butterfly-effect twins fly here too.
 *
 * Built with react-three-fiber (r3f): <Canvas> creates a WebGL renderer and a scene, and
 * JSX inside it creates Three.js objects. `useFrame` runs a function on every animation
 * frame (requestAnimationFrame), outside React's rendering, so animation never re-renders
 * the page. Objects we build by hand (lines with per-vertex colours) are disposed in effect
 * clean-ups, so closing the page frees the GPU memory.
 */

import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { type MutableRefObject, type ReactNode, useEffect, useMemo } from "react";
import * as THREE from "three";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { getProbe } from "../audio/probes.ts";
import { View3D } from "../graphics/View3D.tsx";
import type { Tokens } from "./look.ts";
import { type Shape, type TwinRun, toView } from "./model.ts";

/** Animation state shared by the hero and the twins plot (mutated, never rendered). */
export interface Stage {
  /** Position of the tracer along the computed orbit, in samples (fractional). */
  tracer: number;
  twins: TwinRun | null;
  /** performance.now() when the twins were released, and the animation's length. */
  twinsStart: number;
  twinsDuration: number;
  /** True while the box's live trail is being drawn. */
  live: boolean;
}

/** Periods of the orbit the tracer runs per second (a visual speed, not the audio's). */
const PERIODS_PER_SECOND = 0.9;

function lineMaterial(tokens: Tokens, width: number, opacity: number): LineMaterial {
  return new LineMaterial({
    linewidth: width, // in pixels
    vertexColors: true,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: tokens.glow ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

/**
 * A one-pixel line through the points of a fat line's geometry, for light drawing (ADR 0048):
 * the same colours, a tiny part of the cost on a computer without a graphics card.
 */
class ThinLine {
  readonly geometry = new THREE.BufferGeometry();
  readonly material: THREE.LineBasicMaterial;
  readonly line: THREE.Line;
  constructor(tokens: Tokens, opacity: number) {
    this.material = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: tokens.glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.line = new THREE.Line(this.geometry, this.material);
    this.line.frustumCulled = false;
  }
  /** Points and colours, as triples. The buffers are made once per length, then reused. */
  set(positions: Float32Array, colors: Float32Array): void {
    const old = this.geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
    if (old?.array.length === positions.length) {
      old.copyArray(positions).needsUpdate = true;
      const c = this.geometry.getAttribute("color") as THREE.BufferAttribute;
      c.copyArray(colors).needsUpdate = true;
      return;
    }
    // A new length needs new buffers on the GPU too: let go of the old ones.
    this.geometry.dispose();
    this.geometry.setAttribute("position", new THREE.BufferAttribute(positions.slice(), 3));
    this.geometry.setAttribute("color", new THREE.BufferAttribute(colors.slice(), 3));
  }
  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}

/** The attractor: three layered lines (a wide faint halo, a glow, a thin core) in the dark themes. */
function Trace({
  shape,
  tokens,
  stage,
  light,
}: {
  shape: Shape;
  tokens: Tokens;
  stage: MutableRefObject<Stage>;
  light: boolean;
}): ReactNode {
  const built = useMemo(() => {
    const base = new THREE.Color(tokens.audio);
    const paper = new THREE.Color(tokens.screenBg);
    const colors = new Float32Array(shape.count * 3);
    const c = new THREE.Color();
    for (let n = 0; n < shape.count; n++) {
      const s = Math.min(1, shape.speed[n]!);
      if (tokens.glow) {
        // Light: faster stretches burn brighter.
        c.copy(base).multiplyScalar(0.3 + 0.7 * s);
      } else {
        // Ink: slow stretches are paler, so the fast strokes stand out.
        c.copy(paper).lerp(base, 0.45 + 0.55 * s);
      }
      colors[3 * n] = c.r;
      colors[3 * n + 1] = c.g;
      colors[3 * n + 2] = c.b;
    }
    if (light) {
      const thin = new ThinLine(tokens, tokens.glow ? 0.5 : 0.85);
      thin.set(shape.positions, colors);
      const layers = [thin.material];
      return {
        group: thin.line,
        geometry: thin.geometry,
        layers,
        base: [thin.material.opacity],
        dim: 1,
      };
    }
    const geometry = new LineGeometry();
    geometry.setPositions(shape.positions);
    geometry.setColors(colors);
    const layers = tokens.glow
      ? [
          lineMaterial(tokens, 8, 0.025),
          lineMaterial(tokens, 3, 0.07),
          lineMaterial(tokens, 1.1, 0.42),
        ]
      : [lineMaterial(tokens, 1.3, 0.85)];
    const group = new THREE.Group();
    for (const m of layers) group.add(new Line2(geometry, m));
    return { group, geometry, layers, base: layers.map((m) => m.opacity), dim: 1 };
  }, [shape, tokens, light]);
  // While the twins fly, the attractor dims so that they stand out.
  // A small canvas packs the same light into fewer pixels: dim it so it does not burn out.
  const size = useThree((st) => st.size);
  const areaDim = Math.min(1, Math.max(0.3, (size.width * size.height) / (1000 * 650)));
  useFrame((_, delta) => {
    const target = (stage.current.twins ? 0.3 : 1) * (tokens.glow ? areaDim : 1);
    built.dim += (target - built.dim) * Math.min(1, delta * 4);
    built.layers.forEach((m, i) => {
      m.opacity = built.base[i]! * built.dim;
    });
  });
  useEffect(
    () => () => {
      built.geometry.dispose();
      for (const m of built.layers) m.dispose();
    },
    [built],
  );
  return <primitive object={built.group} />;
}

/** A soft round glow texture for the tracer heads (drawn once on a small canvas). */
function glowTexture(): THREE.Texture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext("2d")!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,255,255,0.45)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

const WHITE = new THREE.Color("#ffffff");

/** One comet: a fading tail and a bright head. */
interface Comet {
  group: THREE.Group;
  setTail: (positions: Float32Array, colors: Float32Array) => void;
  head: THREE.Mesh;
  halo: THREE.Sprite;
  color: THREE.Color;
  dispose: () => void;
}

function makeTail(
  tokens: Tokens,
  light: boolean,
): Pick<Comet, "setTail" | "dispose"> & { line: THREE.Object3D } {
  if (light) {
    const thin = new ThinLine(tokens, 1);
    return { line: thin.line, setTail: (p, c) => thin.set(p, c), dispose: () => thin.dispose() };
  }
  const geometry = new LineGeometry();
  geometry.setPositions([0, 0, 0, 0, 0, 0]);
  const material = lineMaterial(tokens, tokens.glow ? 4.5 : 3, 1);
  return {
    line: new Line2(geometry, material),
    setTail: (p, c) => {
      geometry.setPositions(p);
      geometry.setColors(c);
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}

function makeComet(color: string, tokens: Tokens, texture: THREE.Texture, light: boolean): Comet {
  const c = new THREE.Color(color);
  const tail = makeTail(tokens, light);
  const headColor = tokens.glow ? c.clone().lerp(new THREE.Color("#ffffff"), 0.55) : c.clone();
  const headMat = new THREE.MeshBasicMaterial({ color: headColor });
  const headGeo = new THREE.SphereGeometry(tokens.glow ? 0.02 : 0.024, 12, 12);
  const head = new THREE.Mesh(headGeo, headMat);
  const haloMat = new THREE.SpriteMaterial({
    map: texture,
    color: c,
    transparent: true,
    opacity: tokens.glow ? 1 : 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.setScalar(0.3);
  const group = new THREE.Group();
  group.add(tail.line, head, halo);
  return {
    group,
    setTail: tail.setTail,
    head,
    halo,
    color: c,
    dispose: () => {
      tail.dispose();
      headMat.dispose();
      headGeo.dispose();
      haloMat.dispose();
    },
  };
}

/** Show the last `len` points ending at sample `end` of `pos` as the comet, fading backwards. */
function drawComet(
  comet: Comet,
  pos: Float32Array,
  end: number,
  len: number,
  tokens: Tokens,
  background: THREE.Color,
): void {
  const start = Math.max(0, end - len + 1);
  const n = end - start + 1;
  if (n < 2) {
    comet.group.visible = false;
    return;
  }
  comet.group.visible = true;
  const p = pos.subarray(3 * start, 3 * (end + 1));
  const col = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = (i + 1) / n; // 0 at the tail's end, 1 at the head
    if (tokens.glow)
      c.copy(comet.color)
        .lerp(WHITE, 0.5 * a * a)
        .multiplyScalar(a);
    else c.copy(background).lerp(comet.color, a);
    col[3 * i] = c.r;
    col[3 * i + 1] = c.g;
    col[3 * i + 2] = c.b;
  }
  comet.setTail(p, col);
  comet.head.position.set(p[3 * n - 3]!, p[3 * n - 2]!, p[3 * n - 1]!);
  comet.halo.position.copy(comet.head.position);
}

function Tracers({
  shape,
  tokens,
  stage,
  blockId,
  reduced,
  light,
}: {
  shape: Shape;
  tokens: Tokens;
  stage: MutableRefObject<Stage>;
  blockId: string | null;
  reduced: boolean;
  light: boolean;
}): ReactNode {
  const built = useMemo(() => {
    const texture = glowTexture();
    const main = makeComet(tokens.audio, tokens, texture, light);
    const twinA = makeComet(tokens.audio, tokens, texture, light);
    const twinB = makeComet(tokens.control, tokens, texture, light);
    const group = new THREE.Group();
    group.add(main.group, twinA.group, twinB.group);
    return { group, main, twinA, twinB, texture, liveBuf: new Float32Array(0) };
  }, [tokens, light]);
  useEffect(
    () => () => {
      built.main.dispose();
      built.twinA.dispose();
      built.twinB.dispose();
      built.texture.dispose();
    },
    [built],
  );
  const background = useMemo(() => new THREE.Color(tokens.screenBg), [tokens]);

  useFrame((_, delta) => {
    const st = stage.current;
    const spp = shape.samplesPerPeriod;
    const tail = Math.round(spp * 1.1);
    const run = st.twins;
    if (run) {
      built.main.group.visible = false;
      const elapsed = performance.now() - st.twinsStart;
      const progress = st.twinsDuration > 0 ? elapsed / st.twinsDuration : Infinity;
      // After the plotted stretch the twins keep flying, apart, until the run ends.
      const idx = Math.min(run.count - 1, Math.floor(progress * run.shown));
      drawComet(built.twinA, run.a, idx, 2 * tail, tokens, background);
      drawComet(built.twinB, run.b, idx, 2 * tail, tokens, background);
      return;
    }
    built.twinA.group.visible = false;
    built.twinB.group.visible = false;
    // Live: the box's own recent states, drawn with the same scale as the orbit.
    const probe = blockId ? getProbe(blockId) : undefined;
    const trail = probe?.trail;
    if (trail && probe.dim >= 3 && trail.length >= 2 * probe.dim) {
      const n = Math.floor(trail.length / probe.dim);
      if (built.liveBuf.length !== n * 3) built.liveBuf = new Float32Array(n * 3);
      toView(shape.system, trail, probe.dim, n, shape.norm, built.liveBuf);
      drawComet(built.main, built.liveBuf, n - 1, n, tokens, background);
      st.live = true;
      return;
    }
    st.live = false;
    if (!reduced) st.tracer = (st.tracer + delta * spp * PERIODS_PER_SECOND) % (shape.count - 1);
    const end = Math.max(tail, Math.floor(st.tracer));
    drawComet(
      built.main,
      shape.positions,
      Math.min(end, shape.count - 1),
      tail,
      tokens,
      background,
    );
  });
  return <primitive object={built.group} />;
}

/** A small tripod at the attractor's lower corner, labelled with the variable names. */
function Axes({ shape, tokens }: { shape: Shape; tokens: Tokens }): ReactNode {
  const built = useMemo(() => {
    const o = shape.lo.map((v) => v - 0.08) as [number, number, number];
    const arm = 0.4;
    const pts = [
      ...o,
      o[0] + arm,
      o[1],
      o[2],
      ...o,
      o[0],
      o[1] + arm,
      o[2],
      ...o,
      o[0],
      o[1],
      o[2] + arm,
    ];
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const material = new THREE.LineBasicMaterial({
      color: tokens.muted,
      transparent: true,
      opacity: 0.7,
    });
    const tips: [number, number, number][] = [
      [o[0] + arm + 0.08, o[1], o[2]],
      [o[0], o[1] + arm + 0.08, o[2]],
      [o[0], o[1], o[2] + arm + 0.08],
    ];
    const group = new THREE.Group();
    group.add(new THREE.LineSegments(geometry, material));
    // Labels: text drawn on small canvases, shown as sprites (always facing the camera).
    const labels = tips.map((p, k) => {
      const sprite = textSprite(shape.labels[k]!, tokens);
      sprite.position.set(...p);
      group.add(sprite);
      return sprite;
    });
    return { group, geometry, material, labels };
  }, [shape, tokens]);
  useEffect(
    () => () => {
      built.geometry.dispose();
      built.material.dispose();
      for (const l of built.labels) {
        l.material.map?.dispose();
        l.material.dispose();
      }
    },
    [built],
  );
  return <primitive object={built.group} />;
}

/** A text label as a sprite, in the UI font and the muted colour. */
function textSprite(text: string, tokens: Tokens): THREE.Sprite {
  const px = 48; // texture font size; the sprite is scaled down in the scene
  const canvas = document.createElement("canvas");
  const g = canvas.getContext("2d")!;
  g.font = `${px}px ${tokens.fontUi}`;
  canvas.width = Math.ceil(g.measureText(text).width) + 8;
  canvas.height = px + 16;
  g.font = `${px}px ${tokens.fontUi}`;
  g.fillStyle = tokens.muted;
  g.textBaseline = "middle";
  g.fillText(text, 4, canvas.height / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  const h = 0.07;
  sprite.scale.set((h * canvas.width) / canvas.height, h, 1);
  return sprite;
}

/** Keep the whole attractor in view: back the camera off on narrow (portrait) canvases. */
function CameraFit(): null {
  const camera = useThree((st) => st.camera);
  const size = useThree((st) => st.size);
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const halfFov = ((42 / 2) * Math.PI) / 180;
    // Distance at which the attractor (radius about 1.1, more for portrait views, where
    // perspective and the turning make its corners swing out) fits the narrower direction.
    const radius = aspect >= 1 ? 1.1 : 1.4;
    const dist = Math.max(3.1, radius / Math.tan(halfFov) / Math.min(1, aspect));
    camera.position.setLength(dist);
    camera.updateProjectionMatrix();
  }, [camera, size]);
  return null;
}

export function Hero({
  shape,
  tokens,
  stage,
  blockId,
  reduced,
  label,
  paused = false,
}: {
  shape: Shape;
  tokens: Tokens;
  stage: MutableRefObject<Stage>;
  blockId: string | null;
  reduced: boolean;
  label: string;
  /**
   * Stop drawing (the last picture stays). The poster asks for it: it draws in slices
   * between frames, so on a computer without a graphics card, where one 3D frame can take
   * a second, sixty slices would wait a minute.
   */
  paused?: boolean;
}): ReactNode {
  return (
    <div className="hero-canvas" role="img" aria-label={label}>
      <View3D
        frameloop={paused ? "never" : "always"}
        camera={{ position: [0.25, 0.2, 3], fov: 42 }}
        gl={{ alpha: true }}
      >
        {(light) => (
          <>
            {/* A little smaller than [-1, 1]³, so that turning corners stay in view. */}
            <group scale={0.88}>
              <Trace shape={shape} tokens={tokens} stage={stage} light={light} />
              <Tracers
                shape={shape}
                tokens={tokens}
                stage={stage}
                blockId={blockId}
                reduced={reduced}
                light={light}
              />
              <Axes shape={shape} tokens={tokens} />
            </group>
            <CameraFit />
            <OrbitControls
              autoRotate={!reduced}
              autoRotateSpeed={0.45}
              enablePan={false}
              minDistance={1.3}
              maxDistance={6}
              enableDamping
            />
          </>
        )}
      </View3D>
    </div>
  );
}
