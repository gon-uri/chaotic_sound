/**
 * @chaotic-sound/engine — the pure core and its ports (ADR 0011).
 * Platform adapters live under `adapters/` and are imported from their own entry points.
 */

export {
  type BifurcationDiagram,
  type BifurcationOptions,
  bifurcationDiagram,
} from "./core/bifurcation.ts";
export {
  BURST_TRAIL_CAPACITY,
  BURST_TRAIL_DETAIL,
  BURST_TRAIL_PER_PERIOD,
} from "./core/blocks/chaos.ts";
export {
  COUPLING_C,
  couplingPullsPerLoop,
  DRIVE_LIMIT,
} from "./core/blocks/dynamical.ts";
export {
  CHAOS_VARIABLES,
  Chaos,
  Delay,
  Dynamical,
  Envelope,
  Filter,
  Keyboard,
  Modulator,
  Noise,
  Quantizer,
  Reverb,
  RingMod,
  SampleHold,
  seededInitialState,
  shapeValue,
} from "./core/blocks/index.ts";
export {
  Catalog,
  type CatalogDocument,
  CatalogEntry,
  CatalogError,
  interp,
  type LandmarkJson,
  RANGES,
  type RangeName,
  type RouteJson,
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
export { NOISE_RMS, RINGMOD_GAIN } from "./core/dsp/noise.ts";
export { centsBetween, midiToHz, noteToHz, noteToMidi } from "./core/dsp/pitch.ts";
export {
  CHAOS_HYSTERESIS,
  CHAOS_PERIOD_MAX,
  CHAOS_PERIOD_MIN,
  chaosOutput,
  chaosPhaseOutput,
  chaosSlewCoefficient,
  chaosValue,
  ENVELOPE_ATTACK,
  ENVELOPE_DECAY,
  ENVELOPE_IDLE,
  ENVELOPE_RELEASE,
  envelopeAttackCoefficient,
  envelopeControl,
  envelopeFallCoefficient,
  envelopeSeconds,
  GATE_HIGH,
  glideControl,
  glideSeconds,
  isKeyNumber,
  KEYBOARD_MAX_KEYS,
  keyboardPitch,
  NOTE_NAMES,
  type NoteName,
  quantizeMidi,
  quantizerTables,
  SCALE_NAMES,
  SCALES,
  type ScaleName,
} from "./core/dsp/playing.ts";
export { crc32, Mulberry32, stableSeed } from "./core/dsp/rng.ts";
export {
  audioVariables,
  type BoxKind,
  getSystem,
  SYSTEMS,
  type SystemDef,
  servesBox,
  systemsFor,
} from "./core/dsp/systems.ts";
export { Engine, type EngineOptions } from "./core/engine.ts";
export { checkAndOrder } from "./core/graph.ts";
export {
  MUTUAL_TONGUES,
  mutualTongue,
  TONGUE_DETUNE_CENTS,
  type Tongue,
} from "./core/mutual.ts";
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
  LOOP_CAPACITY,
  PHASE_WINDOW_S,
} from "./core/phase.ts";
export {
  type AttractorPoints,
  attractorPoints,
  attractorScale,
  type DiagramColumn,
  fft,
  type GrowthFit,
  growthRate,
  integrateOrbit,
  knobOfParam,
  localMaxima,
  type Orbit,
  type OrbitOptions,
  orbitDiagramColumn,
  type TwinOrbits,
  twinOrbits,
  welchSpectrum,
} from "./core/trajectory.ts";
export type { Diagnostics, EnginePort, ProbeLayout, ProbeSlot } from "./ports.ts";
