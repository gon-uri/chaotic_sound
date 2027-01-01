/** Pads of the presets, part A (see index.ts and plan.ts). */

import type { KnobMove, PadSpec, StepsMove } from "../plan.ts";

/** One knob, from its value at the left or bottom end to the one at the right or top end. */
const knob = (box: string, param: string, lo: number, hi: number): KnobMove => ({
  kind: "knob",
  box,
  param,
  lo,
  hi,
});

/** The same knob of several boxes, moved together. */
const knobs = (boxes: readonly string[], param: string, lo: number, hi: number): KnobMove[] =>
  boxes.map((box) => knob(box, param, lo, hi));

const steps = (boxes: readonly string[], semitones: readonly number[]): StepsMove => ({
  kind: "steps",
  boxes,
  steps: semitones,
});

/** Semitones of a minor pentatonic scale around its root. */
const PENTATONIC = [-12, -9, -7, -5, -2, 0, 3, 5, 7, 10, 12];

export const PADS_A: Readonly<Record<string, PadSpec>> = {
  // The butterfly's tune moves to the key under the finger; up, the wings beat faster.
  butterfly_sings: {
    // Up to E4 only: the tune itself reaches E5 when the key is A3.
    x: {
      low: "low",
      high: "high",
      home: 5.5 / 9,
      moves: [{ kind: "keys", box: "keys", notes: [45, 48, 50, 52, 55, 57, 60, 62, 64] }],
    },
    y: {
      low: "slow",
      high: "fast",
      home: 0.5,
      moves: [knob("wings", "period_s", 1.6, 0.3)],
    },
    switches: [
      { word: "raw", sets: [{ box: "voice", param: "tonality", off: 0.72, on: 0 }] },
      {
        word: "space",
        sets: [
          { box: "room", param: "mix", off: 0.25, on: 0.65 },
          { box: "room", param: "decay", off: 0.45, on: 0.75 },
        ],
      },
    ],
  },

  // Five voices walk through the chords of A minor; down, the smooth choir turns to raw chaos.
  strange_attractor_choir: {
    x: {
      low: "low",
      high: "high",
      // Dm Em F G Am C Dm Em F G Am: the third (Rikitake) is a semitone wider in major chords.
      moves: [
        steps(["lorenz", "rossler", "chua", "duffing"], [-7, -5, -4, -2, 0, 3, 5, 7, 8, 10, 12]),
        steps(["rikitake"], [-7, -5, -3, -1, 0, 4, 5, 7, 9, 11, 12]),
        // High notes sound louder to the ear: the volume holds the level.
        knob("out", "volume", 0.85, 0.73),
      ],
    },
    y: {
      low: "raw",
      high: "pure",
      home: 0.7,
      moves: knobs(["lorenz", "rossler", "chua", "rikitake", "duffing"], "tonality", 0, 1),
    },
    switches: [
      {
        word: "near",
        sets: [{ box: "hall", param: "mix", off: 0.45, on: 0 }],
      },
      {
        // Only the Rikitake dynamo, the third of the chord.
        word: "alone",
        sets: [
          { box: "lorenz", param: "amp", off: 0.8, on: 0 },
          { box: "rossler", param: "amp", off: 0.8, on: 0 },
          { box: "chua", param: "amp", off: 0.75, on: 0 },
          { box: "duffing", param: "amp", off: 0.7, on: 0 },
          { box: "choir", param: "gain", off: 0.6, on: 1 },
        ],
      },
    ],
  },

  // One butterfly in two ears: notes in D minor, up into the bare chaos of the wings.
  butterfly_wings: {
    x: {
      low: "low",
      high: "high",
      moves: [steps(["lorenz"], [...PENTATONIC, 15, 17, 19]), knob("out", "volume", 0.95, 0.82)],
    },
    y: { low: "pure", high: "raw", home: 0.5, moves: [knob("lorenz", "tonality", 1, 0)] },
    switches: [
      {
        word: "bounce",
        sets: [
          { box: "echo", param: "ping_pong", off: false, on: true },
          { box: "echo", param: "mix", off: 0.25, on: 0.55 },
          { box: "echo", param: "feedback", off: 0.3, on: 0.7 },
        ],
      },
      // Without the pitch lock the weather bends the note, from a fifth below to a third above.
      { word: "free", sets: [{ box: "lorenz", param: "pitch_lock", off: true, on: false }] },
    ],
  },

  // The unison opens into an A minor chord; up, the leader's pull captures the voices.
  captured_choir: {
    x: {
      low: "low",
      high: "high",
      moves: [
        steps(["voice_1"], [-12, -12, 0, 0, 0, 0, 7, 7, 7]),
        steps(["voice_2"], [-5, 0, 0, 0, 7, 7, 12, 15, 15]),
        steps(["voice_3"], [0, 0, 0, 7, 12, 15, 15, 19, 22]),
        // Different notes add up softer than a unison: the volume makes up for it.
        knob("out", "volume", 1, 0.99),
      ],
    },
    y: {
      low: "apart",
      high: "together",
      home: 0.75,
      moves: [
        knob("pull_1", "gain", 0, 1),
        knob("pull_2", "gain", 0, 1),
        knob("pull_3", "gain", 0, 1),
        // Captured voices add up to a louder one: the mix holds the level.
        knob("mix", "gain", 0.26, 0.2),
        // Each voice with its own timbre and a few cents of its own, until the tide takes it.
        knob("voice_1", "param", 0.05, 0.52),
        knob("voice_2", "param", 0.8, 0.52),
        knob("voice_3", "param", 1, 0.52),
        knob("voice_1", "cents", -14, 0),
        knob("voice_2", "cents", 9, 0),
        knob("voice_3", "cents", 17, 0),
      ],
    },
    switches: [
      {
        word: "pure",
        sets: ["leader", "voice_1", "voice_2", "voice_3"].flatMap((box) => [
          { box, param: "tonality", off: 0.3, on: 1 },
          // Steady tones add up louder than restless ones.
          { box, param: "amp", off: 1, on: 0.93 },
        ]),
      },
      {
        word: "space",
        sets: [
          { box: "hall", param: "mix", off: 0.3, on: 0.7 },
          { box: "hall", param: "decay", off: 0.5, on: 0.8 },
        ],
      },
    ],
  },

  // The two slow clocks walk the bass through E minor under the fast clock's steady B.
  clockwork_polyrhythm: {
    x: {
      low: "low",
      high: "high",
      moves: [steps(["duffing", "chua"], [-7, -5, -4, -2, 0, 3, 5, 7, 8, 10, 12])],
    },
    y: {
      low: "raw",
      high: "pure",
      home: 0.55,
      moves: knobs(["lorenz", "chua", "duffing"], "tonality", 0, 1),
    },
    switches: [
      { word: "octaveUp", sets: [{ box: "lorenz", param: "note", off: "B3", on: "B4" }] },
      {
        word: "space",
        sets: [
          { box: "room", param: "mix", off: 0.2, on: 0.55 },
          { box: "room", param: "decay", off: 0.3, on: 0.65 },
        ],
      },
    ],
  },

  // The dynamo's clock under the finger, and the drum tuned from a low tom to a high one.
  dynamo_drummer: {
    x: {
      low: "slow",
      high: "fast",
      home: 0.5,
      moves: [knob("dynamo", "period_s", 0.16, 0.035), knob("out", "volume", 0.99, 0.82)],
    },
    y: {
      low: "low",
      high: "high",
      moves: [steps(["drum"], [-24, -19, -17, -12, -7, -5, 0, 3, 5, 7, 12])],
    },
    switches: [
      {
        // The gate watches the discs' speed instead of the reversals: a roll.
        word: "steady",
        sets: [
          { box: "dynamo", param: "section", off: "x", on: "z" },
          { box: "hit", param: "decay", off: 0.68, on: 0.5 },
        ],
      },
      {
        word: "space",
        sets: [
          { box: "room", param: "mix", off: 0.3, on: 0.6 },
          { box: "room", param: "decay", off: 0.3, on: 0.65 },
        ],
      },
    ],
  },

  // Keys for two voices; down, two rough ones that never meet; up, one clean voice at once.
  held_unison: {
    x: {
      low: "low",
      high: "high",
      home: 5.5 / 11,
      moves: [{ kind: "keys", box: "keys", notes: [45, 48, 50, 52, 55, 57, 60, 62, 64, 67, 69] }],
    },
    y: {
      low: "apart",
      high: "together",
      home: 0.6,
      moves: [
        knob("pull", "sustain", 0, 1),
        knob("pull", "attack", 0.9, 0.2),
        // Two different orbits cannot melt into one; from home up they are the same.
        knob("leader", "param", 0.1, 0.52),
        knob("follower", "param", 1, 0.52),
        ...knobs(["leader", "follower"], "tonality", 0.1, 0.9),
      ],
    },
    switches: [
      {
        // The top of the range first: it must stay over the bottom at every moment.
        word: "octaveUp",
        sets: [
          { box: "leader", param: "pitch_max", off: "A5", on: "A6" },
          { box: "follower", param: "pitch_max", off: "A5", on: "A6" },
          { box: "leader", param: "pitch_min", off: "A1", on: "A2" },
          { box: "follower", param: "pitch_min", off: "A1", on: "A2" },
        ],
      },
      {
        word: "long",
        sets: [
          { box: "env", param: "attack", off: 0.25, on: 0.65 },
          { box: "env", param: "release", off: 0.87, on: 0.97 },
          { box: "room", param: "mix", off: 0.25, on: 0.55 },
          { box: "room", param: "decay", off: 0.5, on: 0.7 },
          { box: "mix", param: "gain", off: 0.5, on: 0.42 },
        ],
      },
    ],
  },

  // The plucked pendulum walks through G minor; up, the push grows from still to restless.
  pendulum_swing: {
    x: {
      low: "low",
      high: "high",
      moves: [
        steps(["duffing"], [-9, -7, -5, -2, 0, 3, 5, 7, 10, 12, 15, 17, 19]),
        // The high notes ring louder in the filter.
        knob("out", "volume", 0.99, 0.85),
      ],
    },
    y: {
      low: "still",
      high: "restless",
      home: 0.5,
      moves: [knob("drive", "gain", 0, 1), knob("duffing", "tonality", 0.85, 0)],
    },
    switches: [
      {
        // Echoes in thirds of a swing (0.2 s) instead of one on each swing.
        word: "echo",
        sets: [
          { box: "echo", param: "time", off: 0.7178, on: 0.5252 },
          { box: "echo", param: "feedback", off: 0.35, on: 0.75 },
          { box: "echo", param: "mix", off: 0.3, on: 0.55 },
        ],
      },
      // A palm on the string.
      { word: "muted", sets: [{ box: "body", param: "cutoff", off: 0.5, on: 0.32 }] },
    ],
  },

  // Each key is a place on the road to chaos; up, the notes grow from drops to long tones.
  road_on_the_keys: {
    x: {
      low: "order",
      high: "chaos",
      home: 0.5,
      // B flat major pentatonic over the whole road: plain up to D3, sub-octaves from F3,
      // rough from F4, chaos at the top.
      moves: [{ kind: "keys", box: "keys", notes: [46, 48, 50, 53, 55, 58, 60, 62, 65, 67, 70] }],
    },
    y: {
      low: "short",
      high: "long",
      home: 0.5,
      moves: [
        knob("env", "sustain", 0.3, 1),
        knob("env", "release", 0.5, 0.85),
        knob("out", "volume", 1, 0.76),
      ],
    },
    switches: [
      {
        // The keys keep their places on the road; only the voice sounds an octave higher.
        word: "octaveUp",
        sets: [
          { box: "voice", param: "pitch_max", off: "Bb4", on: "Bb5" },
          { box: "voice", param: "pitch_min", off: "Bb2", on: "Bb3" },
        ],
      },
      {
        word: "echo",
        sets: [
          { box: "echo", param: "mix", off: 0.2, on: 0.5 },
          { box: "echo", param: "feedback", off: 0.3, on: 0.7 },
        ],
      },
    ],
  },

  // Its pitch is exact wherever the knob stands: open fifths, and the swell from still to restless.
  "01_voice_aizawa": {
    x: { low: "still", high: "restless", home: 0.5, moves: [knob("osc", "param", 0, 1)] },
    y: {
      low: "low",
      high: "high",
      moves: [steps(["osc"], [-24, -17, -12, -5, 0, 7, 12, 19]), knob("out", "volume", 0.78, 0.61)],
    },
    switches: [{ word: "pure", sets: [{ box: "osc", param: "tonality", off: 0.3, on: 1 }] }],
  },

  // Lorenz's convection under one finger: notes, and the knob that folds the timbre.
  "01_voice_lorenz": {
    x: {
      low: "low",
      high: "high",
      moves: [
        steps(["osc"], [-24, -19, -17, ...PENTATONIC, 15]),
        knob("out", "volume", 0.77, 0.61),
      ],
    },
    y: { low: "calm", high: "wild", home: 0.5, moves: [knob("osc", "param", 0, 1)] },
    switches: [{ word: "pure", sets: [{ box: "osc", param: "tonality", off: 0.3, on: 1 }] }],
  },

  // The simplest flow: notes, and from the raw attractor up to a clean tone.
  "01_voice_rossler": {
    x: { low: "low", high: "high", moves: [steps(["osc"], [...PENTATONIC, 15])] },
    y: { low: "raw", high: "pure", home: 0.35, moves: [knob("osc", "tonality", 0, 1)] },
    switches: [
      { word: "wild", sets: [{ box: "osc", param: "param", off: 0.5079039999999999, on: 1 }] },
    ],
  },

  // Two voices, two directions: left and right is the swept one's note, up the pulsed one's.
  "02_owner_example": {
    x: { low: "low", high: "high", moves: [steps(["rossler"], PENTATONIC)] },
    y: {
      low: "low",
      high: "high",
      // From E3, the notes of A minor pentatonic: E2 G2 A2 C3 D3 E3 G3 A3 C4 D4 E4.
      moves: [steps(["lorenz"], [-12, -9, -7, -4, -2, 0, 3, 5, 8, 10, 12])],
    },
    switches: [
      // The steady voice steps back: only the pulse is left.
      {
        word: "pulse",
        sets: [
          { box: "rossler", param: "amp", off: 1, on: 0.35 },
          { box: "mix", param: "gain", off: 0.8, on: 1 },
        ],
      },
      {
        word: "pure",
        sets: [
          { box: "rossler", param: "tonality", off: 0.3, on: 1 },
          { box: "lorenz", param: "tonality", off: 0.3, on: 1 },
        ],
      },
    ],
  },

  // The square wave flips Chua's knob: notes in D minor, and up, the flip turns clean.
  "04_chua_square": {
    x: { low: "low", high: "high", moves: [steps(["chua"], [...PENTATONIC, 15, 17])] },
    y: { low: "raw", high: "pure", home: 0.4, moves: [knob("chua", "tonality", 0, 1)] },
    switches: [
      // Without the pitch lock the flip is heard in the note too.
      { word: "free", sets: [{ box: "chua", param: "pitch_lock", off: true, on: false }] },
    ],
  },

  // One twin stays, the other walks away from it; up, both get wilder.
  "07_twins": {
    x: { low: "low", high: "high", moves: [steps(["twin_b"], PENTATONIC)] },
    y: { low: "calm", high: "wild", home: 0.5, moves: knobs(["twin_a", "twin_b"], "param", 0, 1) },
    switches: [
      // Only the twin that walks.
      {
        word: "alone",
        sets: [
          { box: "twin_a", param: "amp", off: 1, on: 0 },
          { box: "mix", param: "gain", off: 0.6, on: 0.8 },
        ],
      },
      {
        word: "pure",
        sets: [
          { box: "twin_a", param: "tonality", off: 0.3, on: 1 },
          { box: "twin_b", param: "tonality", off: 0.3, on: 1 },
        ],
      },
    ],
  },

  // The same slow fade on every note of D minor, calm or wild.
  "11_amp_envelope": {
    x: { low: "low", high: "high", moves: [steps(["lorenz"], [...PENTATONIC, 15, 17])] },
    y: { low: "calm", high: "wild", home: 0.5, moves: [knob("lorenz", "param", 0, 1)] },
    switches: [
      // The same ramp read as amplitude instead of loudness: the note stays longer.
      {
        word: "long",
        sets: [{ box: "lorenz", param: "amp_curve", off: "perceptual", on: "linear" }],
      },
      { word: "pure", sets: [{ box: "lorenz", param: "tonality", off: 0.3, on: 1 }] },
    ],
  },

  // The chords of A major in a hall whose tail grows from a room's to a cathedral's.
  "14_chord_reverb": {
    x: {
      low: "low",
      high: "high",
      // D E F#m A Bm C#m D E F#m A: the third (Rikitake) is a semitone narrower in minor.
      moves: [
        steps(["rossler", "chua", "lorenz", "duffing"], [-7, -5, -3, 0, 2, 4, 5, 7, 9, 12]),
        steps(["rikitake"], [-7, -5, -4, 0, 1, 3, 5, 7, 8, 12]),
      ],
    },
    y: {
      low: "short",
      high: "long",
      home: 0.7,
      moves: [knob("hall", "decay", 0.66, 0.95), knob("hall", "mix", 0.4, 0.65)],
    },
    switches: [
      {
        word: "pure",
        sets: ["rossler", "chua", "lorenz", "rikitake", "duffing"].map((box) => ({
          box,
          param: "tonality",
          off: 0.3,
          on: 1,
        })),
      },
      {
        // Every knob from the middle of its chaotic range to the end.
        word: "wild",
        sets: [
          { box: "rossler", param: "param", off: 0.5079039999999999, on: 1 },
          { box: "chua", param: "param", off: 0.48275862068965536, on: 1 },
          { box: "lorenz", param: "param", off: 0.5203252032520324, on: 1 },
          { box: "rikitake", param: "param", off: 0.4974093264248704, on: 1 },
          { box: "duffing", param: "param", off: 0.5000000000000004, on: 1 },
        ],
      },
    ],
  },

  // The orbit itself speeds up under the finger, and its filter hand begins to whistle.
  "17_one_orbit_three_hands": {
    x: { low: "slow", high: "fast", home: 0.5, moves: [knob("orbit", "period_s", 14, 1.6)] },
    y: {
      low: "smooth",
      high: "ringing",
      home: 0.55,
      // A sharp filter lets less through: the volume holds the level.
      moves: [knob("filter", "resonance", 0, 0.85), knob("out", "volume", 0.62, 0.86)],
    },
    switches: [
      { word: "octaveUp", sets: [{ box: "drone", param: "note", off: "A2", on: "A3" }] },
      {
        word: "echo",
        sets: [
          { box: "echo", param: "feedback", off: 0.5, on: 0.85 },
          { box: "echo", param: "mix", off: 0.4, on: 0.65 },
          { box: "drone", param: "amp", off: 1, on: 0.85 },
        ],
      },
    ],
  },

  // The leader's hand: left each voice wanders off on its own, right its pull moves them all.
  "20_leader_and_choir": {
    x: {
      low: "apart",
      high: "together",
      home: 0.6,
      moves: [
        ...knobs(["ross", "chua", "duff"], "coupling", 0, 1),
        // A voice on its own swings wider than one that is pulled: the mix holds the level.
        knob("mix", "gain", 0.45, 0.7),
      ],
    },
    y: {
      low: "low",
      high: "high",
      moves: [steps(["leader", "ross", "chua", "duff"], PENTATONIC)],
    },
    switches: [
      {
        word: "pure",
        sets: ["leader", "ross", "chua", "duff"].map((box) => ({
          box,
          param: "tonality",
          off: 0.3,
          on: 1,
        })),
      },
      {
        word: "space",
        sets: [
          // With "pure", the same hall at size 0.6 rings 6 LU louder on one of the notes.
          { box: "hall", param: "size", off: 0.6, on: 0.5 },
          { box: "hall", param: "mix", off: 0.3, on: 0.7 },
          { box: "hall", param: "decay", off: 0.5, on: 0.75 },
          { box: "out", param: "volume", off: 1, on: 0.9 },
        ],
      },
    ],
  },

  // The Rossler's note bends the bell (sum and difference tones); up, metal turns to glass.
  "23_ring_of_two": {
    x: {
      low: "low",
      high: "high",
      // From E3, notes of A minor pentatonic under and over the Lorenz's A3.
      moves: [steps(["b"], [-12, -9, -7, -4, -2, 0, 3, 5, 8, 10, 12])],
    },
    y: {
      low: "raw",
      high: "pure",
      home: 0.35,
      moves: [...knobs(["a", "b"], "tonality", 0, 1), knob("out", "volume", 0.58, 0.76)],
    },
    switches: [
      {
        word: "octaveDown",
        sets: [
          { box: "a", param: "note", off: "A3", on: "A2" },
          { box: "a", param: "amp", off: 1, on: 0.88 },
        ],
      },
      {
        word: "calm",
        sets: [
          { box: "a", param: "param", off: 0.5203252032520324, on: 0 },
          { box: "b", param: "param", off: 0.5079039999999999, on: 0 },
        ],
      },
    ],
  },
};
