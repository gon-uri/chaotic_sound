/**
 * Two small things that belong to one orbit (ADR 0047), as plain Three.js objects:
 * `Ripples`, the rings that run out under an orbit when its voice strikes, and `SectionPane`,
 * the section plane of a Chaos box, which its orbit pierces to open the gate.
 */

import * as THREE from "three";
import type { Tokens } from "../learn/look.ts";
import type { Bounds } from "./bounds.ts";
import { ripple } from "./motion.ts";

const blendingOf = (tokens: Tokens): THREE.Blending =>
  tokens.glow ? THREE.AdditiveBlending : THREE.NormalBlending;

export class Ripples {
  readonly group = new THREE.Group();
  private readonly geometry = new THREE.BufferGeometry();
  /** Two rings: a new hit may come while the last ring still runs. */
  private readonly rings: { line: THREE.LineLoop; born: number }[];
  private next = 0;
  private lastHit = Number.NEGATIVE_INFINITY;

  constructor() {
    const n = 96;
    const p = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * i) / n;
      p.set([Math.cos(a), 0, Math.sin(a)], 3 * i);
    }
    this.geometry.setAttribute("position", new THREE.BufferAttribute(p, 3));
    this.rings = [0, 1].map(() => {
      const m = new THREE.LineBasicMaterial({ transparent: true, depthWrite: false });
      const line = new THREE.LineLoop(this.geometry, m);
      line.visible = false;
      this.group.add(line);
      return { line, born: Number.NEGATIVE_INFINITY };
    });
    this.group.position.y = -1; // the foot of the orbit
  }

  setLook(tokens: Tokens, colour: string): void {
    for (const { line } of this.rings) {
      const m = line.material as THREE.LineBasicMaterial;
      m.color.set(colour);
      m.blending = blendingOf(tokens);
      m.needsUpdate = true;
    }
  }

  /** `hitAt`: when the voice last struck (ms). */
  update(hitAt: number, now: number): void {
    if (hitAt !== this.lastHit) {
      this.lastHit = hitAt;
      this.rings[this.next]!.born = hitAt;
      this.next = 1 - this.next;
    }
    for (const { line, born } of this.rings) {
      const r = ripple(now - born);
      line.visible = r !== null;
      if (r === null) continue;
      line.scale.setScalar(r.radius);
      (line.material as THREE.LineBasicMaterial).opacity = 0.75 * r.light;
    }
  }

  dispose(): void {
    this.geometry.dispose();
    for (const { line } of this.rings) (line.material as THREE.Material).dispose();
  }
}

/** The pane reaches a little beyond the orbit's box, as on the box's own screen. */
const REACH = 1.08;
/** A flat orbit's pane keeps some depth, so that it still reads as a pane. */
const FLAT_REACH = 0.35;

export class SectionPane {
  readonly group = new THREE.Group();
  private readonly quad = new THREE.PlaneGeometry(2, 2);
  private readonly edge: THREE.EdgesGeometry;
  private readonly fill: THREE.MeshBasicMaterial;
  private readonly rim: THREE.LineBasicMaterial;

  constructor() {
    this.fill = new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.rim = new THREE.LineBasicMaterial({ transparent: true, depthWrite: false });
    this.edge = new THREE.EdgesGeometry(this.quad);
    this.group.add(
      new THREE.Mesh(this.quad, this.fill),
      new THREE.LineSegments(this.edge, this.rim),
    );
  }

  setLook(tokens: Tokens): void {
    for (const m of [this.fill, this.rim]) {
      m.color.set(tokens.control);
      m.blending = blendingOf(tokens);
      m.needsUpdate = true;
    }
  }

  /**
   * Stand the pane across `direction` (0 across, 1 up, 2 depth; -1 hides it) at the variable's
   * own value `value`; `flash` in [0, 1] is a gate that just opened.
   */
  update(direction: number, value: number | null, flat: boolean, bounds: Bounds, flash: number) {
    const at =
      direction < 0 || value === null
        ? Number.NaN
        : (value - bounds.centre[direction]!) / bounds.half[direction]!;
    // Outside the orbit's box the orbit never reaches it: nothing to show.
    this.group.visible = Math.abs(at) <= 1.25;
    if (!this.group.visible) return;
    const g = this.group;
    const depth = flat ? FLAT_REACH : REACH;
    g.position.set(0, 0, 0).setComponent(direction, at);
    // PlaneGeometry lies in x–y (a depth section); turn it to stand across x or y.
    if (direction === 0) {
      g.rotation.set(0, Math.PI / 2, 0);
      g.scale.set(depth, REACH, 1);
    } else if (direction === 1) {
      g.rotation.set(Math.PI / 2, 0, 0);
      g.scale.set(REACH, depth, 1);
    } else {
      g.rotation.set(0, 0, 0);
      g.scale.set(REACH, REACH, 1);
    }
    this.fill.opacity = 0.045 + 0.13 * flash;
    this.rim.opacity = 0.28 + 0.5 * flash;
  }

  dispose(): void {
    this.quad.dispose();
    this.edge.dispose();
    this.fill.dispose();
    this.rim.dispose();
  }
}
