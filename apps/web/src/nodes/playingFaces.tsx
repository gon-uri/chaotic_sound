/**
 * The faces of the playing boxes (ADR 0021, 0025), gathered in one module so the build puts
 * them in one chunk that loads after the first paint (see `lazyFace` in boxes.tsx): a patch
 * without them never waits for them, and the first load stays inside its size budget.
 */

export { ChaosBox } from "./ChaosBox.tsx";
export { KeyboardBox } from "./KeyboardBox.tsx";
export { EnvelopeBox, QuantizerBox, SampleHoldBox } from "./PlayingBoxes.tsx";
