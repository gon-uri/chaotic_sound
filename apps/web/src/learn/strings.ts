/**
 * UI text of the Learn-more exhibit and the Atlas, in one place (the app-wide strings live
 * in ../strings.ts). Plain, short sentences. Functions build the sentences that carry numbers.
 */

import { localized } from "../i18n/index.ts";

const fmt = (v: number, digits = 3): string => {
  if (!Number.isFinite(v)) return "–";
  const a = Math.abs(v);
  if (a >= 1000) return Math.round(v).toLocaleString("en");
  return Number(v.toPrecision(digits)).toString();
};

const en = {
  fmt,
  close: "Close",
  draft: "Draft, under review",
  draftTitle: "The facts on these pages are being checked before publication.",
  atlasTitle: "Atlas of attractors",
  atlasLead:
    "Every system of this synth is chaotic and comes from the history of science: the voices, and one neuron that only keeps time. Pick one to explore it.",
  openAtlas: "Atlas",
  backToAtlas: "All systems",
  previous: "Previous system",
  next: "Next system",
  addToPatch: "Add to patch",
  boundTo: (id: string) => `Playing in box ${id}`,
  notBound: "Not in your patch: the knob here is local.",
  live: "Live from the box",
  // Hero
  heroLabel: (name: string) =>
    `A 3D view of the ${name} attractor. Drag to turn it, scroll to zoom. A bright tracer runs along the orbit.`,
  heroHint: "Drag to turn · scroll to zoom",
  // Twins
  twinsTitle: "The butterfly effect",
  twinsLead: "Two tracers start one millionth apart. Watch how long they stay together.",
  release: "Release twins",
  replay: "Replay",
  releasing: "Flying…",
  twinsPlotLabel:
    "The distance between the twins against time, on a log scale. A straight rise means exponential growth.",
  twinsResult: (efold: number, loops: number) =>
    `They drift apart by a factor e every ${fmt(efold, 2)} time units, about ${fmt(loops, 2)} loops.`,
  twinsCatalog: (lambda: number) =>
    `This is one pair. The lab's long-run average here is λ ≈ ${fmt(lambda, 2)} per time unit.`,
  twinsSeparated: (loops: number) =>
    `From one millionth to the size of the attractor in about ${Math.round(loops)} loops.`,
  twinsNotYet: "Not apart yet: the chaos here is slow. Replay to watch longer.",
  distance: "distance",
  time: "time",
  loops: "loops",
  // Scrubber
  scrubTitle: "What the knob does",
  scrubLead: (param: string) =>
    `Each column shows the peaks of the heard variable for one value of ${param}. One dot per column means a simple repeating orbit; a smear of dots means chaos.`,
  scrubLabel: (param: string) => `Knob: ${param}`,
  diagramLabel: (param: string, lo: string, hi: string) =>
    `Orbit diagram: the local maxima of the heard variable for ${param} from ${lo} to ${hi}. Bands of scattered dots are chaotic; thin lines are periodic orbits.`,
  computing: (pct: number) => `Computing ${Math.round(pct)}%`,
  knobAt: (u: string) => `knob ${u}`,
  beyond: "Beyond the knob",
  defaultMark: "default",
  jumpTo: (label: string, v: string) => `Jump to ${label} (${v})`,
  referenceOff: (label: string, v: string) => `${label} (${v}) is outside the knob's range.`,
  chaosStrip: "Chaos (λ·P from the catalog)",
  cableDriven: "A cable drives this knob: the box follows the cable, the marker shows where it is.",
  // Sound
  soundTitle: "What you hear",
  waveTitle: (v: string) => `Waveform of ${v}, 4 periods`,
  specTitle: "Spectrum",
  waveLabel: (v: string) => `The waveform of the heard variable ${v} over four periods.`,
  specLabel:
    "The power spectrum of the heard variable on a log scale, with ticks at the harmonics of 1/P.",
  soundNote: (k: string, f0: string, note: string) =>
    `The note is set by rescaling time: the box runs the equations at k = ${k} time units per second, so the peak at 1/P lands on ${f0} Hz (${note}).`,
  soundNoteUnlocked: (cents: string) =>
    `Pitch lock is off, so the time scale stays at the default's period and the peak sits ${cents} cents from the note.`,
  soundRaw: (tonality: string) =>
    `This is the raw variable. The tonality knob (now ${tonality}) blends a harmonic version of it into what you hear.`,
  heardVar: "heard variable",
  // Sound, for a system that is not a voice (spec v0.9 §7 `boxes`, ADR 0038)
  rhythmTitle: "Its rhythm",
  shownVar: "shown variable",
  notAVoice:
    "Not a voice: inside each burst its spikes slow down by one to two octaves, so no note fits it. It runs in the Chaos box, where one period P is the time from one burst to the next, and the gate on z at a threshold near 30 % fires once per burst.",
  addToPatchChaos: "Add a Chaos box",
  // Fact card
  who: "Who",
  year: "Year",
  field: "Field",
  tryIt: "Try it",
  prediction: "Prediction",
  predictionTitle: "Not yet checked by listening: the page lists it as a hypothesis.",
  needsBox: "Add the system to your patch to hear this.",
  sweeping: "Sweeping…",
  undoHint: "Every change is in the undo history (Ctrl+Z).",
  source: (s: string) => `section “${s}”`,
  // Tabs
  tabs: {
    story: "Story",
    equations: "Equations",
    synth: "In the synth",
    deep: "Deep dive",
    sound: "Sound notes",
    references: "References",
  },
  noPage: "No page yet for this system.",
  plainWords: "In plain words",
  history: "History",
  /** Heading of a page's "## Sources" section, shown under the references. */
  sources: "Sources",
  // The bursting neuron (ADR 0042): the Chaos box's face, and its rhythm in the exhibit.
  neuron: {
    view: "View",
    spikes: "Spikes",
    spikesTitle: "The membrane potential x against time, the slow current z beneath it",
    orbit: "Orbit",
    orbitTitle: "The orbit in space, with the section's plane",
    screen: (name: string, section: string, threshold: string) =>
      `${name}: a spike train. Above, the membrane potential x against time; below, the slow current z, which climbs during each burst and ends it. A dashed line marks the section, ${section} at ${threshold}; a tick under the picture marks each gate.`,
    counts: "Spikes per burst",
    countsTitle:
      "The number of spikes in each of the last bursts, newest last. In the chaotic range it never settles into a pattern.",
    countsNone: "waiting for a burst…",
    span: (seconds: string) => `${seconds} shown`,
    // The exhibit's "Its rhythm" panel.
    trainTitle: "Spike train, 4 bursts",
    trainLabel:
      "Four bursts of the neuron: the membrane potential x against time, with the slow current z beneath it.",
    histTitle: "Time between bursts",
    histLabel: (cv: string) =>
      `A histogram of the time from one burst to the next, in units of the period P. A metronome would be one bar; this neuron's times vary by ${cv} % (standard deviation over mean).`,
    histAxis: "burst to burst, in P",
    histNote: (bursts: number, cv: string, lo: number, hi: number) =>
      `${bursts} bursts at this current: the time between them varies by ${cv} %, and a burst has from ${lo} to ${hi} spikes. A metronome would draw one bar.`,
    spikesAxis: "spikes in the burst",
  },
};

/** The type of the English table: its translations (strings.*.ts beside it) must match it. */
export type LearnStrings = typeof en;
/** The table in the reader's language (i18n/index.ts). */
export const ls = localized(en, "learn");
