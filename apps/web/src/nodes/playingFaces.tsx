/**
 * The faces of the playing boxes (ADR 0021, 0025), of Noise and Ring modulator and the open
 * Drive row of a voice with its ghost and the words for a refused coupling cable (ADR 0031),
 * gathered in one module so the build puts them in one
 * chunk that loads after the first paint (see `lazyFace` in boxes.tsx): a patch without them
 * never waits for them, and the first load stays inside its size budget.
 */

export { refusal } from "../editor/refusal.ts";
export { ghostOverlay } from "../ui/screens/ghost.ts";
export { ChaosBox } from "./ChaosBox.tsx";
export { CouplingRows } from "./couplingFace.tsx";
export { KeyboardBox } from "./KeyboardBox.tsx";
export { NoiseBox, RingModBox } from "./NoiseRingBoxes.tsx";
export { EnvelopeBox, QuantizerBox, SampleHoldBox } from "./PlayingBoxes.tsx";
