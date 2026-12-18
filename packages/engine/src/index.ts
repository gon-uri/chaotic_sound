/**
 * @chaotic-sound/engine — the pure core and its ports (ADR 0011).
 * Platform adapters live under `adapters/` and are imported from their own entry points.
 */

export { Delay, Dynamical, Filter, Modulator, Reverb, shapeValue } from "./core/blocks/index.ts";
export {
  Catalog,
  type CatalogDocument,
  CatalogEntry,
  CatalogError,
  interp,
} from "./core/catalog.ts";
export {
  delayBufferLength,
  delayControl,
  delayEchoGain,
  delaySeconds,
  diffuserLengths,
  FILTER_MODES,
  type FilterMode,
  filterCutoffControl,
  filterCutoffHz,
  filterGain,
  filterQ,
  filterResonanceControl,
  reverbControl,
  reverbHighRatio,
  reverbLengths,
  reverbLineSeconds,
  reverbSeconds,
} from "./core/dsp/effects.ts";
export { centsBetween, midiToHz, noteToHz, noteToMidi } from "./core/dsp/pitch.ts";
export { crc32, Mulberry32, stableSeed } from "./core/dsp/rng.ts";
export { audioVariables, getSystem, SYSTEMS, type SystemDef } from "./core/dsp/systems.ts";
export { Engine, type EngineOptions } from "./core/engine.ts";
export { checkAndOrder } from "./core/graph.ts";
export {
  applyEdit,
  BLOCK_SPECS,
  type BlockJson,
  type BlockType,
  type CableJson,
  defaultParam,
  diffPatch,
  isBlockType,
  normalizePatch,
  type ParamSpec,
  type ParamValue,
  type PatchDocument,
  type PatchEdit,
  PatchError,
  type PortSpec,
  splitRef,
  validateParams,
  withDefaults,
  withoutDefaults,
} from "./core/patch.ts";
export {
  type AttractorPoints,
  attractorPoints,
  attractorScale,
  type DiagramColumn,
  fft,
  type GrowthFit,
  growthRate,
  integrateOrbit,
  localMaxima,
  type Orbit,
  type OrbitOptions,
  orbitDiagramColumn,
  type TwinOrbits,
  twinOrbits,
  welchSpectrum,
} from "./core/trajectory.ts";
export type { Diagnostics, EnginePort, ProbeLayout, ProbeSlot } from "./ports.ts";
