/**
 * The afterglow of one orbit, as lines on the GPU: the last trails, each fading with its age.
 * Two ways to draw the same thing (ADR 0048):
 *
 * - `FatLines`, for a graphics card: Three.js's thick lines (a small rectangle per segment),
 *   a thin core and a wide halo.
 * - `ThinLines`, for a computer without one: the plain one-pixel lines of WebGL. They cost a
 *   processor about a thirtieth.
 *
 * Both keep a ring of "slots", one trail each. A trail is written into one slot and only that
 * range is sent to the GPU; a small addition to Three.js's shader fades every segment by its
 * age, so nothing else is rewritten as the picture ages.
 */

import * as THREE from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { wraps } from "./smooth.ts";

/** The birth of a segment that shows nothing. */
const NEVER = -1e6;
/** Seconds the wide glow around the newest trail lasts. */
const HALO_S = 0.3;

/** How the lines look now. */
export interface LineLook {
  readonly colour: string;
  /** Light that adds up (the dark themes) or ink (Paper). */
  readonly glow: boolean;
}

export interface TrailLines {
  /** What to put into the scene. */
  readonly objects: readonly THREE.Object3D[];
  /**
   * Write `count` points (x, y, z triples) as slot `slot`, born at `now` (seconds). Where the
   * phase drawn along `wrapAxis` (-1: none) jumps from 2π to 0, no line is drawn.
   */
  write(slot: number, points: Float32Array, count: number, now: number, wrapAxis: number): void;
  /** Use `slots` slots of `segments` segments each (this empties them), fading over `lifeS`. */
  resize(slots: number, segments: number, lifeS: number): void;
  setLook(look: LineLook): void;
  /** Per frame: the clock (seconds) and how strongly the orbit burns, in [0, 1]. */
  update(now: number, strength: number): void;
  dispose(): void;
}

// The GLSL that both kinds of line get: how old is this segment, and how much is left of it?
// A segment that has faded out is moved off the screen, so it costs no pixels.
const FADE_HEAD = (birth: string): string =>
  [
    `attribute float ${birth};`,
    "uniform float uNow;",
    "uniform float uLife;",
    "varying float vFade;",
    "void main() {",
    `  float fade = clamp(1.0 - (uNow - ${birth}) / uLife, 0.0, 1.0);`,
    "  vFade = fade * fade;",
  ].join("\n");

/** Uniforms are objects `{ value }` that Three.js reads at draw time: no recompiling. */
interface Clock {
  readonly now: { value: number };
  readonly life: { value: number };
}

/** Write one trail into arrays of segments (start point, end point) and their births. */
function fillSlot(
  seg: Float32Array,
  births: Float32Array,
  birthsPerSegment: number,
  base: number,
  segsPerSlot: number,
  points: Float32Array,
  count: number,
  now: number,
  wrapAxis: number,
): void {
  const used = Math.min(count - 1, segsPerSlot);
  for (let i = 0; i < used; i++) {
    const o = 6 * (base + i);
    for (let k = 0; k < 6; k++) seg[o + k] = points[3 * i + k]!; // point i, then point i + 1
  }
  const b = birthsPerSegment;
  births.fill(now, b * base, b * (base + used));
  births.fill(NEVER, b * (base + used), b * (base + segsPerSlot));
  for (let i = 0; wrapAxis >= 0 && i < used; i++) {
    if (wraps(points, i, i + 1, wrapAxis)) births.fill(NEVER, b * (base + i), b * (base + i + 1));
  }
}

/**
 * Send one range of a buffer to the GPU, not the whole of it. Ranges wait until the next time
 * the object is drawn; an orbit that is hidden for long would pile them up, so many ranges
 * become one: everything.
 */
function sendRange(
  a: THREE.BufferAttribute | THREE.InterleavedBuffer,
  start: number,
  count: number,
): void {
  if (a.updateRanges.length >= 64) {
    a.clearUpdateRanges();
    a.addUpdateRange(0, a.array.length);
  } else a.addUpdateRange(start, count);
  a.needsUpdate = true;
}

export class FatLines implements TrailLines {
  readonly objects: readonly THREE.Object3D[];
  private readonly segments: Float32Array;
  private readonly births: Float32Array;
  private readonly geometry = new LineSegmentsGeometry();
  private readonly birthAttr: THREE.InstancedBufferAttribute;
  private readonly core: Clock = { now: { value: 0 }, life: { value: 1 } };
  private readonly wide: Clock = { now: this.core.now, life: { value: HALO_S } };
  private readonly coreMat = fatMaterial(this.core);
  private readonly haloMat = fatMaterial(this.wide);
  private readonly haloMesh: LineSegments2;
  private segsPerSlot = 1;
  private glow = true;

  /** `capacity`: the most segments it can hold (slots × segments per slot). */
  constructor(capacity: number) {
    this.segments = new Float32Array(6 * capacity);
    this.births = new Float32Array(capacity).fill(NEVER);
    this.geometry.setPositions(this.segments); // keeps this very array: we write into it
    this.birthAttr = new THREE.InstancedBufferAttribute(this.births, 1);
    this.birthAttr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute("instanceBirth", this.birthAttr);
    this.haloMesh = new LineSegments2(this.geometry, this.haloMat);
    const coreMesh = new LineSegments2(this.geometry, this.coreMat);
    for (const m of [this.haloMesh, coreMesh]) m.frustumCulled = false;
    this.haloMesh.renderOrder = 1;
    coreMesh.renderOrder = 2;
    this.objects = [this.haloMesh, coreMesh];
  }

  write(slot: number, points: Float32Array, count: number, now: number, wrapAxis: number): void {
    const n = this.segsPerSlot;
    const base = slot * n;
    fillSlot(this.segments, this.births, 1, base, n, points, count, now, wrapAxis);
    const seg = (this.geometry.attributes.instanceStart as THREE.InterleavedBufferAttribute).data;
    sendRange(seg, 6 * base, 6 * n);
    sendRange(this.birthAttr, base, n);
  }

  resize(slots: number, segments: number, lifeS: number): void {
    this.segsPerSlot = segments;
    this.core.life.value = lifeS;
    this.geometry.instanceCount = slots * segments;
    this.births.fill(NEVER);
    sendRange(this.birthAttr, 0, this.births.length);
  }

  setLook(look: LineLook): void {
    this.glow = look.glow;
    for (const m of [this.coreMat, this.haloMat]) {
      m.color.set(look.colour);
      m.blending = look.glow ? THREE.AdditiveBlending : THREE.NormalBlending;
      m.needsUpdate = true;
    }
    this.haloMesh.visible = look.glow; // ink has no halo
  }

  update(now: number, b: number): void {
    this.core.now.value = now;
    this.coreMat.linewidth = 1 + 1.8 * b;
    // Light adds up where trails overlap (dozens of times on a busy orbit), so each one
    // is faint; ink does not add up, so it can be darker.
    this.coreMat.opacity = this.glow ? 0.05 + 0.13 * b : 0.12 + 0.3 * b;
    this.haloMat.linewidth = 6 + 6 * b;
    this.haloMat.opacity = 0.006 + 0.018 * b;
  }

  dispose(): void {
    this.geometry.dispose();
    this.coreMat.dispose();
    this.haloMat.dispose();
  }
}

function fatMaterial(clock: Clock): LineMaterial {
  const m = new LineMaterial({ linewidth: 1.5, transparent: true, depthWrite: false });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uNow = clock.now;
    shader.uniforms.uLife = clock.life;
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", FADE_HEAD("instanceBirth"))
      .replace(
        "gl_Position = clip;",
        "gl_Position = vFade > 0.0 ? clip : vec4(2.0, 2.0, 2.0, 1.0);",
      );
    shader.fragmentShader = shader.fragmentShader
      // Three.js rounds both ends of every segment. On a smooth curve the ends of neighbours
      // lie on each other, and see-through ink shows a bead at every joint: no round ends.
      .replace(
        "void main() {",
        "varying float vFade;\nvoid main() {\n  if (abs(vUv.y) > 1.0) discard;",
      )
      .replace(
        "gl_FragColor = vec4( diffuseColor.rgb, alpha );",
        "gl_FragColor = vec4( diffuseColor.rgb, alpha * vFade );",
      );
  };
  return m;
}

export class ThinLines implements TrailLines {
  readonly objects: readonly THREE.Object3D[];
  private readonly segments: Float32Array;
  private readonly births: Float32Array;
  private readonly geometry = new THREE.BufferGeometry();
  private readonly posAttr: THREE.BufferAttribute;
  private readonly birthAttr: THREE.BufferAttribute;
  private readonly clock: Clock = { now: { value: 0 }, life: { value: 1 } };
  private readonly material = thinMaterial(this.clock);
  private segsPerSlot = 1;
  private glow = true;

  constructor(capacity: number) {
    this.segments = new Float32Array(6 * capacity);
    this.births = new Float32Array(2 * capacity).fill(NEVER); // one per end of a segment
    this.posAttr = new THREE.BufferAttribute(this.segments, 3);
    this.birthAttr = new THREE.BufferAttribute(this.births, 1);
    for (const a of [this.posAttr, this.birthAttr]) a.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute("position", this.posAttr);
    this.geometry.setAttribute("birth", this.birthAttr);
    const lines = new THREE.LineSegments(this.geometry, this.material);
    lines.frustumCulled = false;
    lines.renderOrder = 2;
    this.objects = [lines];
  }

  write(slot: number, points: Float32Array, count: number, now: number, wrapAxis: number): void {
    const n = this.segsPerSlot;
    const base = slot * n;
    fillSlot(this.segments, this.births, 2, base, n, points, count, now, wrapAxis);
    sendRange(this.posAttr, 6 * base, 6 * n);
    sendRange(this.birthAttr, 2 * base, 2 * n);
  }

  resize(slots: number, segments: number, lifeS: number): void {
    this.segsPerSlot = segments;
    this.clock.life.value = lifeS;
    this.geometry.setDrawRange(0, 2 * slots * segments);
    this.births.fill(NEVER);
    sendRange(this.birthAttr, 0, this.births.length);
  }

  setLook(look: LineLook): void {
    this.glow = look.glow;
    this.material.color.set(look.colour);
    this.material.blending = look.glow ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.material.needsUpdate = true;
  }

  update(now: number, b: number): void {
    this.clock.now.value = now;
    // One pixel wide and few trails: each one is stronger than a fat one.
    this.material.opacity = this.glow ? 0.12 + 0.4 * b : 0.2 + 0.45 * b;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}

function thinMaterial(clock: Clock): THREE.LineBasicMaterial {
  const m = new THREE.LineBasicMaterial({ transparent: true, depthWrite: false });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uNow = clock.now;
    shader.uniforms.uLife = clock.life;
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", FADE_HEAD("birth"))
      .replace(
        "#include <fog_vertex>",
        "#include <fog_vertex>\n  if (vFade <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "varying float vFade;\nvoid main() {")
      .replace(
        "vec4 diffuseColor = vec4( diffuse, opacity );",
        "vec4 diffuseColor = vec4( diffuse, opacity * vFade );",
      );
  };
  return m;
}
