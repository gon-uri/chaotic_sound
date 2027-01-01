/** Pads of the presets, part B (see index.ts and plan.ts). */

import type { KnobMove, PadSpec, StepsMove } from "../plan.ts";

/** A knob on its way from `lo` (left or bottom) to `hi` (right or top). */
const knob = (box: string, param: string, lo: number, hi: number): KnobMove => ({
  kind: "knob",
  box,
  param,
  lo,
  hi,
});

/** Notes moved together, in semitones from the patch's own. */
const steps = (boxes: readonly string[], semitones: readonly number[]): StepsMove => ({
  kind: "steps",
  boxes,
  steps: semitones,
});

// Scales, in semitones around the patch's own note.
const MINOR_PENTATONIC = [-12, -9, -7, -5, -2, 0, 3, 5, 7, 10, 12];
/** The same for a voice on D2, which goes down only to A1: lower notes are lost on a phone. */
const MINOR_PENTATONIC_FROM_BELOW = [-5, -2, 0, 3, 5, 7, 10, 12];
const MAJOR_PENTATONIC = [-12, -10, -8, -5, -3, 0, 2, 4, 7, 9, 12];
/** Half steps beside wide ones, after a tuning of the koto (hirajoshi): A B C E F. */
const HIRAJOSHI = [-12, -10, -9, -5, -4, 0, 2, 3, 7, 8, 12];

export const PADS_B: Readonly<Record<string, PadSpec>> = {
  // One hand for each orbit: across, how fast the Chua writes its notes; up, the Lorenz weather.
  melody_and_weather: {
    x: {
      low: "slow",
      high: "fast",
      home: 0.5,
      moves: [knob("melody", "period_s", 0.8, 0.13)],
    },
    y: {
      low: "calm",
      high: "wild",
      home: 0.4,
      moves: [
        knob("weather", "period_s", 45, 1.2),
        knob("bright", "gain", 0.42, 1),
        knob("tone", "resonance", 0.1, 0.35),
        knob("lead", "param", 0.1, 0.95),
        knob("out", "volume", 0.9, 0.99),
      ],
    },
    switches: [
      {
        word: "octaveDown",
        // The quantizer's window is a part of four octaves: 0.25 is one of them.
        sets: [
          { box: "scale", param: "low", off: 0.3, on: 0.05 },
          { box: "scale", param: "high", off: 0.85, on: 0.6 },
        ],
      },
      {
        word: "space",
        sets: [
          { box: "hall", param: "mix", off: 0.3, on: 0.65 },
          { box: "hall", param: "decay", off: 0.55, on: 0.75 },
        ],
      },
    ],
  },

  // A lead to play: notes across, and up from a flute to the raw butterfly.
  play_me: {
    x: {
      low: "low",
      high: "high",
      home: 7.5 / 13,
      moves: [
        { kind: "keys", box: "keys", notes: [52, 55, 57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81] },
      ],
    },
    y: {
      low: "smooth",
      high: "rough",
      home: 0.4,
      moves: [
        knob("lead", "tonality", 1, 0),
        knob("lead", "param", 0.9, 0.05),
        knob("tone", "resonance", 0.1, 0.35),
        knob("out", "volume", 0.88, 0.99),
      ],
    },
    switches: [
      {
        word: "glide",
        // And legato: a slide to another key does not pluck it again.
        sets: [
          { box: "keys", param: "glide", off: 0.3, on: 0.85 },
          { box: "keys", param: "retrigger", off: true, on: false },
          { box: "env", param: "release", off: 0.6, on: 0.88 },
        ],
      },
      {
        word: "echo",
        sets: [
          { box: "echo", param: "mix", off: 0.3, on: 0.5 },
          { box: "echo", param: "feedback", off: 0.4, on: 0.8 },
        ],
      },
    ],
  },

  // Three roads under one finger: from three plain loops, through the doublings, into chaos.
  chord_on_the_route: {
    x: {
      low: "order",
      high: "chaos",
      home: 0.5,
      moves: [
        knob("low", "param", 0, 0.95),
        knob("mid", "param", 0, 0.9),
        knob("high", "param", 0, 1),
      ],
    },
    y: {
      low: "low",
      high: "high",
      moves: [steps(["low", "mid", "high"], [-12, -7, -5, -2, 0, 3, 5, 7, 10, 12])],
    },
    switches: [
      {
        word: "alone",
        sets: [
          { box: "low", param: "amp", off: 0.8, on: 0 },
          { box: "mid", param: "amp", off: 0.7, on: 0 },
          { box: "high", param: "amp", off: 0.7, on: 0.85 },
        ],
      },
      {
        word: "space",
        sets: [
          { box: "room", param: "mix", off: 0.25, on: 0.6 },
          { box: "room", param: "decay", off: 0.55, on: 0.8 },
          { box: "mix", param: "gain", off: 0.6, on: 0.42 },
        ],
      },
    ],
  },

  // The pluck's notes across; up, the echoes pile from none into a cloud.
  double_scroll_echoes: {
    x: { low: "low", high: "high", moves: [steps(["chua"], MINOR_PENTATONIC)] },
    y: {
      low: "dry",
      high: "echoes",
      home: 0.4,
      moves: [
        knob("echo", "mix", 0, 0.62),
        knob("echo", "feedback", 0.1, 0.93),
        knob("out", "volume", 0.95, 0.85),
      ],
    },
    switches: [
      { word: "pure", sets: [{ box: "chua", param: "tonality", off: 0.5, on: 1 }] },
      // Echoes of half a second, in step with the plucks.
      { word: "slow", sets: [{ box: "echo", param: "time", off: 0.5643, on: 0.6858 }] },
    ],
  },

  // The rumble in the cave finds its note: notes across; up, the noise settles into a low D.
  dynamo_reversals: {
    x: { low: "low", high: "high", moves: [steps(["dynamo"], MINOR_PENTATONIC_FROM_BELOW)] },
    y: {
      low: "raw",
      high: "pure",
      home: 0.3,
      moves: [
        knob("dynamo", "tonality", 0, 1),
        knob("dark", "cutoff", 0.8, 0.5),
        knob("dark", "resonance", 0.25, 0.45),
        knob("out", "volume", 0.82, 0.88),
      ],
    },
    switches: [
      // Without pitch lock each reversal of the field pulls the note with it.
      { word: "free", sets: [{ box: "dynamo", param: "pitch_lock", off: true, on: false }] },
      {
        word: "space",
        sets: [
          { box: "cave", param: "mix", off: 0.35, on: 0.75 },
          { box: "cave", param: "decay", off: 0.7, on: 0.85 },
          // A steady tone rings with some of the cave's echoes: on those notes it is louder.
          { box: "dynamo", param: "amp", off: 1, on: 0.82 },
        ],
      },
    ],
  },

  // The neuron keeps the time; the hands tune its kit (ticks fall, the drum climbs) and let it ring.
  neuron_drummer: {
    x: {
      low: "low",
      high: "high",
      moves: [steps(["hat"], [-24, -12, 0, 0, 0, 0, 3]), steps(["drum"], [0, 0, 0, 3, 5, 7, 12])],
    },
    y: {
      low: "short",
      high: "long",
      home: 0.5,
      moves: [
        knob("kick", "decay", 0.78, 0.97),
        knob("kick", "sustain", 0.25, 0.6),
        knob("kick", "release", 0.62, 0.93),
        knob("tick", "decay", 0.42, 0.82),
        knob("out", "volume", 0.99, 0.74),
      ],
    },
    switches: [
      {
        word: "pure",
        sets: [
          { box: "drum", param: "tonality", off: 0.2, on: 1 },
          { box: "hat", param: "tonality", off: 0, on: 1 },
          { box: "mix", param: "gain", off: 1, on: 0.8 },
        ],
      },
      {
        word: "space",
        sets: [
          { box: "room", param: "mix", off: 0.25, on: 0.6 },
          { box: "room", param: "size", off: 0.25, on: 0.7 },
          { box: "room", param: "decay", off: 0.3, on: 0.65 },
        ],
      },
    ],
  },

  // The star's two voices: up, the smooth height gives way to its jolts.
  pulsating_star: {
    x: { low: "low", high: "high", moves: [steps(["height", "jolt"], MINOR_PENTATONIC)] },
    y: {
      low: "smooth",
      high: "rough",
      home: 0.45,
      moves: [
        knob("jolt", "amp", 0, 0.95),
        knob("height", "amp", 0.98, 0.65),
        knob("height", "tonality", 0.95, 0.2),
        knob("jolt", "tonality", 0.8, 0.05),
      ],
    },
    switches: [
      // The preset's own tip: without pitch lock the note sags and rises with the breath.
      {
        word: "free",
        sets: [
          { box: "height", param: "pitch_lock", off: true, on: false },
          { box: "jolt", param: "pitch_lock", off: true, on: false },
        ],
      },
      {
        word: "space",
        sets: [
          { box: "hall", param: "mix", off: 0.35, on: 0.75 },
          { box: "hall", param: "decay", off: 0.6, on: 0.8 },
          { box: "mix", param: "gain", off: 0.6, on: 0.5 },
        ],
      },
    ],
  },

  // Convection: notes across; up, from a steady pulse to rolls that flip fast and loud.
  rocking_rolls: {
    x: { low: "low", high: "high", moves: [steps(["pulse", "flip"], MINOR_PENTATONIC_FROM_BELOW)] },
    y: {
      low: "steady",
      high: "restless",
      home: 0.4,
      moves: [
        knob("rolls", "period_s", 0.8, 0.18),
        knob("accent", "decay", 0.25, 0.9),
        knob("pulse", "tonality", 0.95, 0.1),
        knob("flip", "tonality", 0.8, 0),
      ],
    },
    switches: [
      {
        word: "alone",
        // Only the voice that flips, held up by its envelope so that it is not lost.
        sets: [
          { box: "pulse", param: "amp", off: 1, on: 0 },
          { box: "accent", param: "sustain", off: 0.3, on: 0.9 },
          { box: "mix", param: "gain", off: 0.6, on: 1 },
        ],
      },
      {
        word: "space",
        sets: [
          { box: "room", param: "mix", off: 0.25, on: 0.6 },
          { box: "room", param: "size", off: 0.4, on: 0.8 },
          { box: "room", param: "decay", off: 0.4, on: 0.75 },
          { box: "out", param: "volume", off: 1, on: 0.85 },
        ],
      },
    ],
  },

  // The tide: across, from one still voice to two that beat fast; up, they climb over the bass.
  tidal_drone: {
    x: {
      low: "still",
      high: "restless",
      home: 0.4,
      moves: [
        knob("flat", "cents", 0, -22),
        knob("sharp", "cents", 0, 22),
        knob("flat", "param", 0.05, 0.95),
        knob("sharp", "param", 0.05, 0.95),
      ],
    },
    y: {
      low: "low",
      high: "high",
      moves: [
        // No C: around C3 this patch is 4 LU louder than on its other notes (measured).
        steps(["flat", "sharp"], [-5, -2, 0, 5, 7, 10, 12]),
        knob("sea", "gain", 0.58, 0.42),
      ],
    },
    switches: [
      {
        word: "pure",
        sets: [
          { box: "flat", param: "tonality", off: 0.5, on: 1 },
          { box: "sharp", param: "tonality", off: 0.5, on: 1 },
          { box: "ground", param: "tonality", off: 0.6, on: 1 },
        ],
      },
      { word: "thin", sets: [{ box: "ground", param: "amp", off: 0.8, on: 0 }] },
    ],
  },

  // The circuit's whole knob, bottom to top: a clean loop, the double scroll, a storm.
  "01_voice_chua": {
    x: { low: "low", high: "high", moves: [steps(["osc"], MINOR_PENTATONIC)] },
    y: { low: "order", high: "chaos", home: 0.5, moves: [knob("osc", "param", 0, 1)] },
    switches: [{ word: "pure", sets: [{ box: "osc", param: "tonality", off: 0.3, on: 1 }] }],
  },

  // A star in a scale of wide and narrow steps; the switch throws it to where it bobs wildest.
  "01_voice_moorespiegel": {
    x: { low: "low", high: "high", moves: [steps(["osc"], HIRAJOSHI)] },
    y: { low: "raw", high: "pure", home: 0.25, moves: [knob("osc", "tonality", 0, 1)] },
    switches: [
      { word: "wild", sets: [{ box: "osc", param: "param", off: 0.497907949790795, on: 0.2 }] },
    ],
  },

  // Convection in a major scale; the switch calms the rolls to a nearly even rocking.
  "01_voice_rucklidge": {
    x: { low: "low", high: "high", moves: [steps(["osc"], MAJOR_PENTATONIC)] },
    y: { low: "raw", high: "pure", home: 0.25, moves: [knob("osc", "tonality", 0, 1)] },
    switches: [{ word: "calm", sets: [{ box: "osc", param: "param", off: 0.5, on: 0.1 }] }],
  },

  // The sweep drags the pitch along; the switch holds the note still, as the preset's tip says.
  "03_lorenz_sweep_free": {
    x: { low: "low", high: "high", moves: [steps(["lorenz"], MINOR_PENTATONIC)] },
    y: { low: "raw", high: "pure", home: 0.25, moves: [knob("lorenz", "tonality", 0, 1)] },
    switches: [
      { word: "inTune", sets: [{ box: "lorenz", param: "pitch_lock", off: false, on: true }] },
    ],
  },

  // Notes across; up, the drive's rattle gives way to a clean tone.
  "05_duffing_drive": {
    x: {
      low: "low",
      high: "high",
      moves: [steps(["duffing"], [-9, -7, -5, -2, 0, 3, 5, 7, 10, 12, 15])],
    },
    y: { low: "raw", high: "pure", home: 0.3, moves: [knob("duffing", "tonality", 0, 1)] },
    switches: [{ word: "soft", sets: [{ box: "out", param: "volume", off: 0.76, on: 0.5 }] }],
  },

  // The glide plays the notes; the hands shape the dynamo, and the switch shortens its way.
  "09_pitch_glide": {
    x: { low: "calm", high: "wild", home: 0.85, moves: [knob("rikitake", "param", 1, 0.54)] },
    y: { low: "raw", high: "pure", home: 0.3, moves: [knob("rikitake", "tonality", 0, 1)] },
    switches: [
      {
        word: "narrow",
        // One octave (A2 to A3) instead of four. The lower end moves first: it must stay lower.
        sets: [
          { box: "rikitake", param: "pitch_min", off: "A1", on: "A2" },
          { box: "rikitake", param: "pitch_max", off: "A5", on: "A3" },
        ],
      },
    ],
  },

  // The sweep colours what the hand plays: notes across; up, from a clean loop to a storm.
  "12_filter_sweep": {
    x: { low: "low", high: "high", moves: [steps(["chua"], MINOR_PENTATONIC)] },
    y: {
      low: "calm",
      high: "wild",
      home: 0.5,
      moves: [knob("chua", "param", 0, 1), knob("out", "volume", 0.85, 0.93)],
    },
    switches: [
      // The preset's own tip, a band instead of a low-pass: the tone fades in and out with the
      // sweep. Less resonance makes the band wider, so that the silences stay short.
      {
        word: "pulse",
        sets: [
          { box: "filter", param: "mode", off: "lowpass", on: "bandpass" },
          { box: "filter", param: "resonance", off: 0.7, on: 0.1 },
        ],
      },
      { word: "pure", sets: [{ box: "chua", param: "tonality", off: 0.3, on: 1 }] },
    ],
  },

  // The drummer's pace across, his drum's note up; the switch gives him a (wobbly) beat.
  "15_lorenz_drummer": {
    x: {
      low: "slow",
      high: "fast",
      home: 0.5,
      moves: [knob("lorenz", "period_s", 0.28, 0.05)],
    },
    y: { low: "low", high: "high", moves: [steps(["drum"], MINOR_PENTATONIC)] },
    switches: [
      {
        word: "steady",
        sets: [
          { box: "lorenz", param: "section", off: "x", on: "z" },
          { box: "lorenz", param: "threshold", off: 0.5, on: 0.6 },
          { box: "out", param: "volume", off: 1, on: 0.75 },
        ],
      },
      {
        word: "space",
        sets: [
          { box: "room", param: "mix", off: 0.25, on: 0.6 },
          { box: "room", param: "size", off: 0.2, on: 0.8 },
          { box: "room", param: "decay", off: 0.25, on: 0.7 },
        ],
      },
    ],
  },

  // A bass to play: notes across; up, from a pluck to a long bow.
  "18_keyboard_voice": {
    x: {
      low: "low",
      high: "high",
      home: 7.5 / 13,
      moves: [
        { kind: "keys", box: "keys", notes: [40, 43, 45, 48, 50, 52, 55, 57, 60, 62, 64, 67, 69] },
      ],
    },
    y: {
      low: "short",
      high: "long",
      home: 0.5,
      moves: [
        knob("env", "attack", 0.05, 0.45),
        knob("env", "decay", 0.55, 0.8),
        knob("env", "sustain", 0.42, 0.85),
        knob("env", "release", 0.45, 0.88),
        knob("out", "volume", 0.98, 0.8),
      ],
    },
    switches: [
      { word: "pure", sets: [{ box: "voice", param: "tonality", off: 0.5, on: 1 }] },
      {
        word: "space",
        sets: [
          // (At size 0.8 and decay 0.75 a pure C3 rings 6 LU louder than its neighbours.)
          { box: "room", param: "mix", off: 0.25, on: 0.6 },
          { box: "room", param: "size", off: 0.5, on: 0.9 },
          { box: "room", param: "decay", off: 0.5, on: 0.65 },
        ],
      },
    ],
  },

  // Both voices move together, calm or wild; "alone" leaves the captive: whose note does it sing?
  "21_captured": {
    x: { low: "low", high: "high", moves: [steps(["leader", "follower"], MINOR_PENTATONIC)] },
    y: {
      low: "calm",
      high: "wild",
      home: 0.5,
      moves: [knob("leader", "param", 0, 1), knob("follower", "param", 0, 1)],
    },
    switches: [
      {
        word: "alone",
        sets: [
          { box: "leader", param: "amp", off: 1, on: 0 },
          { box: "mix", param: "gain", off: 0.6, on: 1 },
        ],
      },
      {
        word: "pure",
        sets: [
          { box: "leader", param: "tonality", off: 0.3, on: 1 },
          { box: "follower", param: "tonality", off: 0.3, on: 1 },
        ],
      },
    ],
  },

  // The ramp walks the road; the hand plays octaves and fifths, in tune with each doubling.
  "24_route_to_chaos": {
    x: { low: "low", high: "high", moves: [steps(["ross"], [-12, -5, 0, 7, 12, 19, 24])] },
    // (Home a little above the edge, where a finger can find it.)
    y: { low: "raw", high: "pure", home: 0.12, moves: [knob("ross", "tonality", 0, 1)] },
    switches: [{ word: "soft", sets: [{ box: "out", param: "volume", off: 0.69, on: 0.44 }] }],
  },
};
