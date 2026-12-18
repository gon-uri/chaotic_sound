/**
 * One orbit on stage, as plain Three.js objects (no React here; StageScene.tsx owns them).
 *
 * Three layers, from the longest memory to the newest point:
 * - Dust: a cloud of points sampled from every trail since the Stage opened. It never
 *   fades, so the attractor slowly draws itself while the patch plays.
 * - Afterglow: the last ~1.3 s of trails as thick lines that fade with age, like the
 *   phosphor of an oscilloscope (or wet ink drying, in Paper). Each probe frame's trail
 *   goes into the next slot of a ring; a tiny change to Three.js's line shader fades every
 *   segment by its age on the GPU, so the CPU writes only the newest slot.
 * - Head: a dot where the system is right now.
 * Before anything plays, a still portrait (computed with the engine's integrator) stands in.
 *
 * Points are stored in the system's own units; the `norm` group's scale and position map
 * them into [-1, 1]³ (see bounds.ts). Changing the box only changes two vectors per frame.
 */

import * as THREE from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import type { Tokens } from "../learn/look.ts";
import type { Bounds } from "./bounds.ts";

/** Trails kept in the afterglow ring (about 30 come per second). */
const SLOTS = 32;
/** Most points per trail we keep (the engine sends about 256). */
const MAX_POINTS = 384;
const SEGS_PER_SLOT = MAX_POINTS - 1;
/** Seconds a trail takes to fade out: the thin core, and the wide glow around the newest. */
export const AFTERGLOW_S = 1.3;
const HALO_S = 0.3;
/** Points in the dust cloud, and how sparsely trails are sampled into it. */
const DUST = 16_000;
const DUST_STRIDE = 3;
/** Trails skipped by the dust when a voice starts (its transient would stay forever). */
const DUST_SKIP = 30;

/**
 * The GLSL added to LineMaterial: each segment fades with its age (now − birth), and a
 * segment that has faded out entirely is moved outside the screen, so the GPU spends no
 * time filling its pixels (that is what keeps 16 voices at 60 frames per second).
 */
function patchShader(
  shader: THREE.WebGLProgramParametersWithUniforms,
  now: { value: number },
  life: { value: number },
): void {
  shader.uniforms.uNow = now;
  shader.uniforms.uLife = life;
  shader.vertexShader = shader.vertexShader.replace(
    "void main() {",
    [
      "attribute float instanceBirth;",
      "uniform float uNow;",
      "uniform float uLife;",
      "varying float vFade;",
      "void main() {",
      "  float fade = clamp(1.0 - (uNow - instanceBirth) / uLife, 0.0, 1.0);",
      "  vFade = fade * fade;",
    ].join("\n"),
  );
  shader.vertexShader = shader.vertexShader.replace(
    "gl_Position = clip;",
    "gl_Position = vFade > 0.0 ? clip : vec4(2.0, 2.0, 2.0, 1.0);",
  );
  shader.fragmentShader = shader.fragmentShader
    .replace("void main() {", "varying float vFade;\nvoid main() {")
    .replace(
      "gl_FragColor = vec4( diffuseColor.rgb, alpha );",
      "gl_FragColor = vec4( diffuseColor.rgb, alpha * vFade );",
    );
}

/**
 * A fat-line material whose segments fade out over `life` seconds. Uniforms are objects
 * `{ value }` that Three.js reads at draw time, so changing `.value` needs no recompiling.
 */
function fadingLineMaterial(now: { value: number }, life: { value: number }): LineMaterial {
  const m = new LineMaterial({ linewidth: 1.5, transparent: true, depthWrite: false });
  m.onBeforeCompile = (shader) => patchShader(shader, now, life);
  return m;
}

/** A soft round dot (drawn once on a small canvas) for the head. */
function dotTexture(): THREE.Texture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext("2d")!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.3, "rgba(255,255,255,0.5)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

export class OrbitTrace {
  /** Placed at the orbit's cell by the scene; turns slowly about its vertical axis. */
  readonly group = new THREE.Group();
  /** Maps the system's units into [-1, 1]³. */
  private readonly norm = new THREE.Group();
  private readonly now = { value: 0 };
  private readonly coreLife = { value: AFTERGLOW_S };

  private readonly segments = new Float32Array(SLOTS * SEGS_PER_SLOT * 6);
  private readonly births = new Float32Array(SLOTS * SEGS_PER_SLOT).fill(-1e6);
  private readonly lines = new LineSegmentsGeometry();
  private readonly birthAttr: THREE.InstancedBufferAttribute;
  private readonly core: LineMaterial;
  private readonly halo: LineMaterial;
  private readonly coreMesh: LineSegments2;
  private readonly haloMesh: LineSegments2;
  private slot = 0;
  /** Slots in use (≤ SLOTS): fewer when many voices share the stage (see setBudget). */
  private activeSlots = SLOTS;

  private readonly dust = new Float32Array(DUST * 3);
  private readonly dustGeometry = new THREE.BufferGeometry();
  private readonly dustMaterial = new THREE.PointsMaterial({
    size: 1.6,
    sizeAttenuation: false,
    transparent: true,
    depthWrite: false,
  });
  private dustNext = 0;
  private dustCount = 0;
  private pushes = 0;

  private portrait: THREE.Line | null = null;
  private readonly portraitMaterial = new THREE.LineBasicMaterial({
    transparent: true,
    depthWrite: false,
  });

  private readonly headTexture = dotTexture();
  private readonly head = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: this.headTexture, transparent: true, depthWrite: false }),
  );
  private readonly headAt = new THREE.Vector3();
  private hasHead = false;
  private glow = true;

  constructor(tokens: Tokens, colour: string) {
    this.lines.setPositions(this.segments); // keeps this very array: we write into it later
    this.birthAttr = new THREE.InstancedBufferAttribute(this.births, 1);
    this.birthAttr.setUsage(THREE.DynamicDrawUsage);
    this.lines.setAttribute("instanceBirth", this.birthAttr);
    this.core = fadingLineMaterial(this.now, this.coreLife);
    this.halo = fadingLineMaterial(this.now, { value: HALO_S });
    this.haloMesh = new LineSegments2(this.lines, this.halo);
    this.coreMesh = new LineSegments2(this.lines, this.core);
    for (const m of [this.haloMesh, this.coreMesh]) m.frustumCulled = false;
    this.haloMesh.renderOrder = 1;
    this.coreMesh.renderOrder = 2;

    const dustAttr = new THREE.BufferAttribute(this.dust, 3);
    dustAttr.setUsage(THREE.DynamicDrawUsage);
    this.dustGeometry.setAttribute("position", dustAttr);
    this.dustGeometry.setDrawRange(0, 0);
    const dustPoints = new THREE.Points(this.dustGeometry, this.dustMaterial);
    dustPoints.frustumCulled = false;

    this.norm.add(dustPoints, this.haloMesh, this.coreMesh);
    this.head.scale.setScalar(0.14);
    this.head.renderOrder = 3;
    this.group.add(this.norm, this.head);
    this.setLook(tokens, colour);
  }

  /** Apply a theme: colours, and additive light (glow) or ink (Paper). */
  setLook(tokens: Tokens, colour: string): void {
    this.glow = tokens.glow;
    const blending = tokens.glow ? THREE.AdditiveBlending : THREE.NormalBlending;
    for (const m of [this.core, this.halo]) {
      m.color.set(colour);
      m.blending = blending;
      m.needsUpdate = true;
    }
    this.halo.visible = tokens.glow; // ink has no halo
    this.dustMaterial.color.set(colour);
    this.dustMaterial.blending = blending;
    this.dustMaterial.needsUpdate = true;
    this.portraitMaterial.color.set(colour);
    this.portraitMaterial.blending = blending;
    this.portraitMaterial.needsUpdate = true;
    const headMat = this.head.material;
    headMat.color.set(tokens.glow ? colour : tokens.ink);
    headMat.blending = blending;
    headMat.needsUpdate = true;
  }

  /** A still portrait (x, y, z triples in the system's units) for before the first Play. */
  setPortrait(points: Float32Array, count: number): void {
    this.clearPortrait();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(points.slice(0, 3 * count), 3));
    this.portrait = new THREE.Line(geometry, this.portraitMaterial);
    this.portrait.frustumCulled = false;
    this.norm.add(this.portrait);
  }

  private clearPortrait(): void {
    if (this.portrait === null) return;
    this.norm.remove(this.portrait);
    this.portrait.geometry.dispose();
    this.portrait = null;
  }

  /** Take in one probe frame's trail (x, y, z triples), born at `now` (seconds). */
  push(points: Float32Array, count: number, now: number): void {
    const n = Math.min(count, MAX_POINTS);
    if (n < 2) return;
    const base = this.slot * SEGS_PER_SLOT;
    const seg = this.segments;
    for (let i = 0; i < SEGS_PER_SLOT; i++) {
      const o = 6 * (base + i);
      if (i < n - 1) {
        for (let k = 0; k < 3; k++) {
          seg[o + k] = points[3 * i + k]!;
          seg[o + 3 + k] = points[3 * (i + 1) + k]!;
        }
        this.births[base + i] = now;
      } else {
        this.births[base + i] = -1e6; // unused in this slot: invisible
      }
    }
    // Upload only this slot (a range of the GPU buffers), not the whole ring.
    const segBuffer = (this.lines.attributes.instanceStart as THREE.InterleavedBufferAttribute)
      .data;
    segBuffer.clearUpdateRanges();
    segBuffer.addUpdateRange(6 * base, 6 * SEGS_PER_SLOT);
    segBuffer.needsUpdate = true;
    this.birthAttr.clearUpdateRanges();
    this.birthAttr.addUpdateRange(base, SEGS_PER_SLOT);
    this.birthAttr.needsUpdate = true;
    this.slot = (this.slot + 1) % this.activeSlots;

    // A sparse sample of the trail joins the dust (after the first second: the start of a
    // voice may wander far from its attractor, and the dust never forgets).
    this.pushes++;
    if (this.pushes > DUST_SKIP) this.addDust(points, n);
    this.headAt.set(points[3 * (n - 1)]!, points[3 * (n - 1) + 1]!, points[3 * (n - 1) + 2]!);
    this.hasHead = true;
  }

  private addDust(points: Float32Array, n: number): void {
    const dustAttr = this.dustGeometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < n; i += DUST_STRIDE) {
      const o = 3 * this.dustNext;
      this.dust[o] = points[3 * i]!;
      this.dust[o + 1] = points[3 * i + 1]!;
      this.dust[o + 2] = points[3 * i + 2]!;
      this.dustNext = (this.dustNext + 1) % DUST;
      this.dustCount = Math.min(DUST, this.dustCount + 1);
    }
    dustAttr.needsUpdate = true;
    this.dustGeometry.setDrawRange(0, this.dustCount);
  }

  /**
   * How many trails the afterglow keeps. Many voices on stage share the GPU, so each keeps
   * fewer (the dust still remembers everything). Older slots are simply no longer drawn.
   */
  setBudget(slots: number): void {
    const next = Math.max(4, Math.min(SLOTS, Math.round(slots)));
    if (next === this.activeSlots) return;
    this.activeSlots = next;
    this.slot %= next;
    this.lines.instanceCount = next * SEGS_PER_SLOT;
    // Fade out just before a slot is reused (trails come about 30 times a second).
    this.coreLife.value = Math.min(AFTERGLOW_S, next / 30);
  }

  /** Has this orbit drawn any live trail yet? */
  get hasHistory(): boolean {
    return this.pushes > 0;
  }

  /**
   * Per animation frame: the clock, the normalization, and how bright the orbit burns.
   * `brightness` is in [0, 1] (it follows the box's level); `playing` dims everything else.
   */
  update(now: number, bounds: Bounds, brightness: number, playing: boolean): void {
    this.now.value = now;
    const c = bounds.centre;
    const h = bounds.half;
    this.norm.scale.set(1 / h[0]!, 1 / h[1]!, 1 / h[2]!);
    this.norm.position.set(-c[0]! / h[0]!, -c[1]! / h[1]!, -c[2]! / h[2]!);

    const b = playing ? brightness : 0;
    const glow = this.glow;
    this.core.linewidth = 1 + 1.8 * b;
    // Light adds up where trails overlap (dozens of times on a busy orbit), so each one
    // is faint; ink does not add up, so it can be darker.
    this.core.opacity = glow ? 0.05 + 0.13 * b : 0.12 + 0.3 * b;
    this.halo.linewidth = 6 + 6 * b;
    this.halo.opacity = 0.006 + 0.018 * b;
    const dustLevel = playing ? 0.5 + 0.5 * b : 0.5;
    this.dustMaterial.opacity = glow ? 0.12 * dustLevel : 0.16 * dustLevel;
    // The still portrait: clear while nothing has played, a faint guide afterwards.
    const portraitOpacity = this.hasHistory ? 0.06 : glow ? 0.4 : 0.55;
    this.portraitMaterial.opacity = playing ? Math.min(portraitOpacity, 0.12) : portraitOpacity;

    const showHead = this.hasHead && playing;
    this.head.visible = showHead;
    if (showHead) {
      this.head.position.set(
        (this.headAt.x - c[0]!) / h[0]!,
        (this.headAt.y - c[1]!) / h[1]!,
        (this.headAt.z - c[2]!) / h[2]!,
      );
      this.head.material.opacity = 0.5 + 0.5 * b;
      this.head.scale.setScalar(glow ? 0.1 + 0.12 * b : 0.06);
    }
  }

  /** Free the GPU memory (geometries, materials, textures). */
  dispose(): void {
    this.clearPortrait();
    this.lines.dispose();
    this.core.dispose();
    this.halo.dispose();
    this.dustGeometry.dispose();
    this.dustMaterial.dispose();
    this.portraitMaterial.dispose();
    this.head.material.dispose();
    this.headTexture.dispose();
  }
}
