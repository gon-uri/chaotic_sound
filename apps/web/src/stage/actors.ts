/**
 * What each orbit on stage shares with the things around it (its label, the links, the
 * sparks): a small registry from box id to `Actor`, filled by VoiceOrbit (StageScene.tsx) and
 * read inside the animation frames. No React state: nothing here re-renders the page.
 */

import type * as THREE from "three";
import type { OrbitTrace } from "./orbitTrace.ts";

export interface Actor {
  /** Where the orbit stands. It moves and grows on entry; it does not turn or swell. */
  readonly place: THREE.Group;
  readonly trace: OrbitTrace;
  /** False while the orbit is still on its way from its box. */
  arrived: boolean;
  /** Drawn flat (Duffing), facing the front: it never turns. */
  flat: boolean;
}

export type Actors = Map<string, Actor>;
