/**
 * One orbit on stage, as plain Three.js objects (no React here; StageScene.tsx owns them).
 *
 * Three layers, from the longest memory to the newest point:
 * - Dust: a cloud of points sampled from every trail since the Stage opened. It never
 *   fades, so the attractor slowly draws itself while the patch plays.
 * - Afterglow: the last ~1.3 s of trails as thick lines that fade with age, like the
 *   phosphor of an oscilloscope (or wet ink drying, in Paper): trailLines.ts.
 * - Head: a dot where the system is right now.
 * Before anything plays, a still portrait (computed with the engine's integrator) stands in.
 *
 * Points are stored in the system's own units; the `norm` group's scale and position map
 * them into [-1, 1]³ (see bounds.ts). Changing the box only changes two vectors per frame.
 */

import * as THREE from "three";
import type { Tokens } from "../learn/look.ts";
import type { Bounds } from "./bounds.ts";
import { FatLines, ThinLines, type TrailLines } from "./trailLines.ts";

/** Most points per trail we keep: the newest (the engine sends 256; 1024 for a neuron). */
const MAX_POINTS = 384;
/** Seconds a trail takes to fade out. */
export const AFTERGLOW_S = 1.3;
/** Trails in the afterglow, at most: with a graphics card, and in light drawing. */
const SLOTS = 32;
const LIGHT_SLOTS = 10;
/** Afterglow trails for the whole stage, shared among the orbits on screen. */
const SLOT_BUDGET = 192;
const LIGHT_BUDGET = 40;
/** How often a new trail comes with the sound (seconds). */
const FRAME_S = 1 / 30;
/** Points in the dust cloud, and how sparsely trails are sampled into it. */
const DUST = 16_000;
/** Light drawing keeps fewer: without a graphics card the dust would cost most of a frame. */
const LIGHT_DUST = 2_000;
const DUST_STRIDE = 3;
/** Trails skipped by the dust when a voice starts (its transient would stay forever). */
const DUST_SKIP = 30;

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

  private readonly light: boolean;
  private readonly lines: TrailLines;
  private slot = 0;
  /** Slots in use: fewer when many voices share the stage (see setBudget). */
  private activeSlots = 0;
  /** Seconds a slot is refreshed before the next one starts (light: fewer, further apart). */
  private slotS = 0;
  private slotBorn = Number.NEGATIVE_INFINITY;

  private readonly dust: Float32Array;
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

  /** `light`: drawing for a computer without a graphics card (ADR 0048). */
  constructor(tokens: Tokens, colour: string, light: boolean) {
    this.light = light;
    const segments = MAX_POINTS - 1;
    this.lines = light ? new ThinLines(LIGHT_SLOTS * segments) : new FatLines(SLOTS * segments);
    this.setBudget(1);

    this.dust = new Float32Array(3 * (light ? LIGHT_DUST : DUST));
    if (light) this.dustMaterial.size = 1;
    const dustAttr = new THREE.BufferAttribute(this.dust, 3);
    dustAttr.setUsage(THREE.DynamicDrawUsage);
    this.dustGeometry.setAttribute("position", dustAttr);
    this.dustGeometry.setDrawRange(0, 0);
    const dustPoints = new THREE.Points(this.dustGeometry, this.dustMaterial);
    dustPoints.frustumCulled = false;

    this.norm.add(dustPoints, ...this.lines.objects);
    this.head.scale.setScalar(0.14);
    this.head.renderOrder = 3;
    this.group.add(this.norm, this.head);
    this.setLook(tokens, colour);
  }

  /** Apply a theme: colours, and additive light (glow) or ink (Paper). */
  setLook(tokens: Tokens, colour: string): void {
    this.glow = tokens.glow;
    const blending = tokens.glow ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.lines.setLook({ colour, glow: tokens.glow });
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
  push(all: Float32Array, count: number, now: number): void {
    const n = Math.min(count, MAX_POINTS);
    if (n < 2) return;
    const points = all.subarray(3 * (count - n), 3 * count); // the newest ones
    // Light drawing has few slots: the newest trail is refreshed in its slot for a while
    // before the next slot starts, so few trails still span the whole afterglow.
    if (now - this.slotBorn >= this.slotS) {
      this.slot = (this.slot + 1) % this.activeSlots;
      this.slotBorn = now;
    }
    this.lines.write(this.slot, points, n, now);

    // A sparse sample of the trail joins the dust (after the first second: the start of a
    // voice may wander far from its attractor, and the dust never forgets).
    this.pushes++;
    if (this.pushes > DUST_SKIP) this.addDust(points, n);
    this.headAt.set(points[3 * (n - 1)]!, points[3 * (n - 1) + 1]!, points[3 * (n - 1) + 2]!);
    this.hasHead = true;
  }

  private addDust(points: Float32Array, n: number): void {
    const dustAttr = this.dustGeometry.attributes.position as THREE.BufferAttribute;
    const most = this.dust.length / 3;
    for (let i = 0; i < n; i += DUST_STRIDE) {
      const o = 3 * this.dustNext;
      this.dust[o] = points[3 * i]!;
      this.dust[o + 1] = points[3 * i + 1]!;
      this.dust[o + 2] = points[3 * i + 2]!;
      this.dustNext = (this.dustNext + 1) % most;
      this.dustCount = Math.min(most, this.dustCount + 1);
    }
    dustAttr.needsUpdate = true;
    this.dustGeometry.setDrawRange(0, this.dustCount);
  }

  /**
   * Share the afterglow among `shown` orbits. Many voices share the GPU, so each keeps fewer
   * trails (the dust still remembers everything).
   */
  setBudget(shown: number): void {
    const most = this.light ? LIGHT_SLOTS : SLOTS;
    const budget = this.light ? LIGHT_BUDGET : SLOT_BUDGET;
    const slots = Math.max(4, Math.min(most, Math.round(budget / Math.max(1, shown))));
    if (slots === this.activeSlots) return;
    this.activeSlots = slots;
    this.slot = 0;
    this.slotS = this.light ? AFTERGLOW_S / slots : 0;
    // With a slot per trail, fade out just before a slot is reused.
    const life = this.light ? AFTERGLOW_S : Math.min(AFTERGLOW_S, slots * FRAME_S);
    this.lines.resize(slots, MAX_POINTS - 1, life);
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
    const c = bounds.centre;
    const h = bounds.half;
    this.norm.scale.set(1 / h[0]!, 1 / h[1]!, 1 / h[2]!);
    this.norm.position.set(-c[0]! / h[0]!, -c[1]! / h[1]!, -c[2]! / h[2]!);

    const b = playing ? brightness : 0;
    const glow = this.glow;
    this.lines.update(now, b);
    const dustLevel = playing ? 0.5 + 0.5 * b : 0.5;
    this.dustMaterial.opacity = glow ? 0.12 * dustLevel : 0.16 * dustLevel;
    // The still portrait: clear while nothing has played, a faint guide afterwards.
    const portraitOpacity = this.hasHistory ? 0.06 : glow ? 0.4 : 0.55;
    this.portraitMaterial.opacity = playing ? Math.min(portraitOpacity, 0.12) : portraitOpacity;

    // Light drawing leaves the portrait out once the orbit draws itself.
    if (this.portrait) this.portrait.visible = !(this.light && this.hasHistory && playing);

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
    this.dustGeometry.dispose();
    this.dustMaterial.dispose();
    this.portraitMaterial.dispose();
    this.head.material.dispose();
    this.headTexture.dispose();
  }
}
