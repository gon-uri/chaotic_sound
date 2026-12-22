/**
 * The gates of the patch, drawn (ADR 0047): from every Chaos box on stage an arc leads to each
 * voice its gate plays (gateLinks.ts), nearly invisible while nothing happens. Each time the
 * gate opens, a spark flies along it; gates faster than three a second make the arc glow
 * steadily instead (motion.ts). With reduced motion no spark flies: the arc brightens softly.
 */

import { useFrame } from "@react-three/fiber";
import { type ReactNode, useEffect, useMemo } from "react";
import * as THREE from "three";
import { getProbe } from "../audio/probes.ts";
import type { Tokens } from "../learn/look.ts";
import type { Actor, Actors } from "./actors.ts";
import type { GateLink } from "./gateLinks.ts";
import { type LinkState, QUIET_LINK, sparkPlace, stepLink } from "./motion.ts";
import { dotTexture } from "./orbitTrace.ts";

/** Points along an arc. */
const POINTS = 48;
/** How far an arc bends, as a part of the distance it spans. */
const LIFT = 0.42;
/** The length of a spark's tail, as a part of the arc. */
const TAIL = 0.45;
/** Light of an arc at rest, and while its gates come too fast to tell apart. */
const REST = 0.07;
const BUSY = 0.4;

/** One arc and its spark, as plain Three.js objects. */
class Arc {
  readonly group = new THREE.Group();
  state: LinkState = QUIET_LINK;
  /** The steady light, eased (so it never flickers). */
  private light = REST;
  private readonly positions = new Float32Array(3 * POINTS);
  /** Red, green, blue and alpha per point: the tail fades along the arc. */
  private readonly colours = new Float32Array(4 * POINTS);
  private readonly geometry = new THREE.BufferGeometry();
  private readonly material = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });
  private readonly dot: THREE.Sprite;
  private readonly colour = new THREE.Color();
  // The arc's ends and its highest control point (a quadratic Bézier curve).
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly mid = new THREE.Vector3();
  private readonly p = new THREE.Vector3();

  constructor(texture: THREE.Texture) {
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute("color", new THREE.BufferAttribute(this.colours, 4));
    const line = new THREE.Line(this.geometry, this.material);
    line.frustumCulled = false;
    line.renderOrder = 4;
    this.dot = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }),
    );
    this.dot.renderOrder = 5;
    this.group.add(line, this.dot);
  }

  setLook(tokens: Tokens): void {
    this.colour.set(tokens.control);
    const blending = tokens.glow ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.material.blending = blending;
    this.material.needsUpdate = true;
    this.dot.material.color.set(tokens.control);
    this.dot.material.blending = blending;
    this.dot.material.needsUpdate = true;
  }

  update(a: Actor, b: Actor, gate: number, now: number, dt: number, reduced: boolean): void {
    const before = this.state;
    this.state = stepLink(before, gate, now);
    const fired = this.state.sparkAt !== before.sparkAt;
    // A spark leaves from where the orbit pierced its section: the head of its trail.
    if (fired && !reduced && a.trace.headIn(this.group, this.p)) this.from.copy(this.p);
    const place = reduced ? null : sparkPlace(this.state, now);
    if (place === null) {
      // At rest the arc leads from the middle of the orbit.
      this.from.lerp(a.place.position, 1 - Math.exp(-dt * 6));
      if (before === QUIET_LINK) this.from.copy(a.place.position);
    }
    this.to.copy(b.place.position);
    this.mid.addVectors(this.from, this.to).multiplyScalar(0.5);
    // Bend to the side of the way: up over a row of orbits, sideways along a column (a phone).
    const dx = this.to.x - this.from.x;
    const dy = this.to.y - this.from.y;
    this.mid.y += LIFT * Math.abs(dx);
    this.mid.x += LIFT * Math.abs(dy) * (dx * dy > 0 ? -1 : 1);

    const busy = now < this.state.busyUntil;
    const steady = busy ? BUSY : reduced && gate >= 0.5 ? 0.25 : REST;
    this.light += (steady - this.light) * (1 - Math.exp(-dt / 0.25));

    const { r, g, b: blue } = this.colour;
    for (let i = 0; i < POINTS; i++) {
      const t = i / (POINTS - 1);
      this.at(t, this.p);
      this.p.toArray(this.positions, 3 * i);
      let alpha = this.light;
      if (place !== null && t <= place) {
        alpha = Math.max(alpha, (1 - (place - t) / TAIL) ** 2 * (place - t < TAIL ? 1 : 0));
      }
      this.colours.set([r, g, blue, alpha], 4 * i);
    }
    this.geometry.attributes.position!.needsUpdate = true;
    this.geometry.attributes.color!.needsUpdate = true;
    this.dot.visible = place !== null;
    if (place !== null) {
      this.at(place, this.dot.position);
      this.dot.scale.setScalar(0.3);
      this.dot.material.opacity = 1 - 0.5 * place ** 4;
    }
  }

  /** The point at `t` in [0, 1] along the arc. */
  private at(t: number, out: THREE.Vector3): void {
    const u = 1 - t;
    out
      .set(0, 0, 0)
      .addScaledVector(this.from, u * u)
      .addScaledVector(this.mid, 2 * u * t)
      .addScaledVector(this.to, t * t);
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.dot.material.dispose();
  }
}

export function Sparks(props: {
  links: readonly GateLink[];
  actors: Actors;
  tokens: Tokens;
  reduced: boolean;
}): ReactNode {
  const { links, actors, tokens, reduced } = props;
  const built = useMemo(() => {
    const texture = dotTexture();
    return { texture, arcs: links.map(() => new Arc(texture)) };
  }, [links]);
  useEffect(() => {
    for (const arc of built.arcs) arc.setLook(tokens);
  }, [built, tokens]);
  useEffect(
    () => () => {
      for (const arc of built.arcs) arc.dispose();
      built.texture.dispose();
    },
    [built],
  );
  useFrame((_, delta) => {
    const now = performance.now();
    links.forEach((link, i) => {
      const arc = built.arcs[i];
      const a = actors.get(link.from);
      const b = actors.get(link.to);
      if (arc === undefined) return;
      // Not before both orbits have come from their boxes (and not in the one-voice view).
      const ready = (x: Actor | undefined): boolean => x?.arrived === true && x.place.visible;
      arc.group.visible = ready(a) && ready(b);
      if (a === undefined || b === undefined || !arc.group.visible) return;
      const gate = getProbe(link.from)?.values.gate ?? 0;
      arc.update(a, b, gate, now, Math.min(delta, 0.1), reduced);
    });
  });
  return (
    <>
      {built.arcs.map((arc, i) => (
        <primitive key={`${links[i]!.from} ${links[i]!.to}`} object={arc.group} />
      ))}
    </>
  );
}
