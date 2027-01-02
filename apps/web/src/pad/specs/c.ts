/** Pads of the presets, part C (see index.ts and plan.ts). */

import type { KnobMove, PadSpec, PadSwitch, StepsMove } from "../plan.ts";

/** Shorthands: a pad is a list of these, and the spelled-out objects would hide the numbers. */
const knob = (box: string, param: string, lo: number, hi: number): KnobMove => ({
  kind: "knob",
  box,
  param,
  lo,
  hi,
});
const steps = (boxes: readonly string[], semitones: readonly number[]): StepsMove => ({
  kind: "steps",
  boxes,
  steps: semitones,
});
const set = (
  box: string,
  param: string,
  off: number | string | boolean,
  on: number | string | boolean,
): PadSwitch["sets"][number] => ({ box, param, off, on });

/** A minor pentatonic around a voice that plays an A: an octave down, an octave up. */
const FROM_A = [-12, -9, -7, -5, -2, 0, 3, 5, 7, 10, 12];
/** The same scale around a voice that plays an E. */
const FROM_E = [-12, -9, -7, -4, -2, 0, 3, 5, 8, 10, 12];

export const PADS_C: Readonly<Record<string, PadSpec>> = {
  // Seven chords of A minor under the hand; upward, the weather changes faster and faster.
  weather_pad: {
    x: {
      low: "low",
      high: "high",
      moves: [
        // Dm Em F, home (A and E), C Dm Em: the top voice adds the thirds.
        steps(["low", "fifth"], [-7, -5, -4, 0, 3, 5, 7]),
        steps(["top"], [-4, -2, 0, 0, 7, 8, 10]),
      ],
    },
    y: { low: "still", high: "restless", home: 0.4, moves: [knob("orbit", "period_s", 30, 1)] },
    switches: [
      { word: "space", sets: [set("hall", "mix", 0.4, 0.8), set("hall", "decay", 0.65, 0.85)] },
      {
        word: "pure",
        sets: [
          set("low", "tonality", 0.5, 1),
          set("fifth", "tonality", 0.5, 1),
          set("top", "tonality", 0.6, 1),
        ],
      },
    ],
  },

  // The tempo of both clocks under the hand; upward, the drums ring longer.
  clock_and_trigger: {
    x: {
      low: "slow",
      high: "fast",
      home: 0.5,
      moves: [knob("clock", "period_s", 0.5, 0.14), knob("trigger", "period_s", 0.24, 0.07)],
    },
    y: {
      low: "short",
      high: "long",
      home: 0.5,
      moves: [
        knob("tick", "decay", 0.5, 0.75),
        knob("thump", "decay", 0.58, 0.8),
        // Long drums overlap and add up: the mix gives way.
        knob("mix", "gain", 1, 0.64),
      ],
    },
    switches: [
      { word: "octaveDown", sets: [set("kick", "note", "A2", "A1")] },
      {
        word: "space",
        sets: [
          set("room", "mix", 0.2, 0.5),
          set("room", "decay", 0.25, 0.5),
          set("room", "size", 0.2, 0.6),
        ],
      },
    ],
  },

  // The hand chooses the flight of stairs: one loop and then two at the left, chaos at the right.
  doubling_staircase: {
    x: {
      low: "order",
      high: "chaos",
      home: 0.5,
      moves: [knob("stairs", "low", 0, 0.78), knob("stairs", "high", 0.4, 0.87)],
    },
    y: { low: "low", high: "high", moves: [steps(["voice"], FROM_A)] },
    switches: [
      { word: "pure", sets: [set("voice", "tonality", 0, 1)] },
      {
        word: "space",
        // At the old size a pure C4 rings 9 LU louder than its neighbours.
        sets: [
          set("room", "size", 0.6, 0.85),
          set("room", "mix", 0.2, 0.65),
          set("room", "decay", 0.45, 0.7),
        ],
      },
    ],
  },

  // A ring that beats (left) or keeps step (right), as one voice from low to high. (Three
  // different notes would make a chord, but a strong pull then silences the ring.)
  ring_of_three: {
    x: {
      low: "apart",
      high: "together",
      home: 0.5,
      moves: [
        knob("pull", "gain", 0, 1),
        knob("two", "cents", 35, 10),
        knob("three", "cents", -35, -10),
        // In step, the three waves add up: the mix gives way.
        knob("mix", "gain", 0.5, 0.38),
      ],
    },
    y: {
      low: "low",
      high: "high",
      moves: [
        steps(["one", "two", "three"], [-12, -7, -5, 0, 3, 5, 7, 12]),
        knob("out", "volume", 0.57, 0.6), // three voices that lock on one note are loud
      ],
    },
    switches: [
      {
        word: "wild",
        sets: ["one", "two", "three"].flatMap((v) => [
          set(v, "param", 0.5079039999999999, 1),
          set(v, "tonality", 0.3, 0),
        ]),
      },
      {
        word: "space",
        sets: [
          set("room", "size", 0.5, 0.85),
          set("room", "mix", 0.25, 0.55),
          set("room", "decay", 0.5, 0.65),
        ],
      },
    ],
  },

  // A choir in parallel fifths, like an old organum; the switch lets the twin leave the unison.
  simplest_choir: {
    x: {
      low: "low",
      high: "high",
      moves: [steps(["lead", "second", "third"], [-7, -5, -2, 0, 3, 5, 7, 10, 12])],
    },
    y: {
      low: "raw",
      high: "pure",
      home: 0.6,
      moves: [
        ...["lead", "second", "third"].map((v) => knob(v, "tonality", 0, 1)),
        // The pure voices are softer.
        knob("mix", "gain", 0.55, 0.68),
      ],
    },
    switches: [
      // A switch, not an axis: under a weak pull (0.03 to 0.2) this orbit keeps falling out of
      // its basin, and every restart of the box clicks.
      { word: "apart", sets: [set("second", "coupling", 0.4, 0), set("second", "cents", 5, 35)] },
      { word: "space", sets: [set("hall", "mix", 0.35, 0.75), set("hall", "decay", 0.55, 0.8)] },
    ],
  },

  // The speed of the clock under the hand; upward, its beads leave more and more echoes.
  spindle_clock: {
    x: { low: "slow", high: "fast", home: 0.5, moves: [knob("spindle", "period_s", 1.2, 0.16)] },
    y: {
      low: "dry",
      high: "echoes",
      home: 0.4,
      moves: [
        knob("echo", "mix", 0, 0.58),
        knob("echo", "feedback", 0.2, 0.82),
        knob("echo", "time", 0.2, 0.5),
      ],
    },
    switches: [
      { word: "octaveUp", sets: [set("bead", "note", "E3", "E4")] },
      // The plane through the chaotic height: the clock slows and starts to wobble.
      { word: "uneven", sets: [set("spindle", "section", "x", "z")] },
    ],
  },

  // The hand pulls for one side: the shared pitch slides down to low's note or up to high's.
  tug_of_war: {
    x: {
      low: "low",
      high: "high",
      home: 0.5,
      moves: [
        knob("grip", "gain", 0, 1),
        // Never 0: at low tide nobody would hold the other, and a semitone would clash.
        knob("high", "coupling", 1, 0.2),
        // The two notes lean outward too, so that the pitch slides over two semitones.
        knob("low", "cents", -100, 0),
        knob("high", "cents", 50, 100),
      ],
    },
    y: {
      low: "order",
      high: "chaos",
      home: 0.12, // not at the very edge, where a finger cannot find it
      moves: [knob("low", "param", 0, 1), knob("high", "param", 0, 1)],
    },
    switches: [
      {
        word: "octaveDown",
        sets: [set("low", "note", "A3", "A2"), set("high", "note", "A3", "A2")],
      },
      { word: "echo", sets: [set("echo", "mix", 0.2, 0.5), set("echo", "feedback", 0.4, 0.7)] },
    ],
  },

  // The climb goes on by itself: the hand plays its note, and hides its buzz or lets it through.
  windows_of_order: {
    x: { low: "low", high: "high", moves: [steps(["rossler"], FROM_A)] },
    y: { low: "raw", high: "pure", home: 0.12, moves: [knob("rossler", "tonality", 0, 1)] },
    switches: [{ word: "soft", sets: [set("out", "volume", 0.8, 0.5)] }],
  },

  // A melody on the pendulum; upward, it is pushed harder.
  "01_voice_duffing": {
    x: { low: "low", high: "high", moves: [steps(["osc"], FROM_A)] },
    y: { low: "calm", high: "wild", home: 0.5, moves: [knob("osc", "param", 0.03, 1)] },
    switches: [{ word: "pure", sets: [set("osc", "tonality", 0.3, 1)] }],
  },

  // A melody on the dynamo; the switch stops its reversals.
  "01_voice_rikitake": {
    x: { low: "low", high: "high", moves: [steps(["osc"], FROM_A)] },
    y: { low: "raw", high: "pure", home: 0.4, moves: [knob("osc", "tonality", 0, 1)] },
    switches: [{ word: "steady", sets: [set("osc", "param", 0.4974093264248704, 0.03)] }],
  },

  // High notes, because each doubling adds a tone an octave lower; up, "pure" hides those tones.
  "01_voice_sprottjerk": {
    x: {
      low: "low",
      high: "high",
      moves: [steps(["osc"], [-12, -9, -5, 0, 3, 5, 7, 10, 12, 15, 19, 24])],
    },
    y: { low: "raw", high: "pure", home: 0.12, moves: [knob("osc", "tonality", 0, 1)] },
    switches: [{ word: "soft", sets: [set("out", "volume", 0.63, 0.4)] }],
  },

  // The sweep with its pitch held, and the switch that lets the pitch go.
  "03_lorenz_sweep_locked": {
    x: { low: "low", high: "high", moves: [steps(["lorenz"], FROM_A)] },
    y: { low: "raw", high: "pure", home: 0.4, moves: [knob("lorenz", "tonality", 0, 1)] },
    switches: [{ word: "free", sets: [set("lorenz", "pitch_lock", true, false)] }],
  },

  // A three-chord song for five systems: A, D and E, from low to high.
  "06_chaotic_chord": {
    x: {
      low: "low",
      high: "high",
      moves: [
        steps(["rossler", "chua", "lorenz", "rikitake", "duffing"], [-12, -7, -5, 0, 5, 7, 12]),
      ],
    },
    y: {
      low: "raw",
      high: "pure",
      home: 0.4,
      moves: ["rossler", "chua", "lorenz", "rikitake", "duffing"].map((b) =>
        knob(b, "tonality", 0, 1),
      ),
    },
    switches: [
      // Rikitake sings the third of every chord: a semitone lower, they are all minor. It also
      // sings louder and with a steadier tone, or the third would drown in the other four.
      {
        word: "minor",
        sets: [
          set("rikitake", "cents", 0, -100),
          set("rikitake", "amp", 0.7, 0.9),
          set("rikitake", "param", 0.4974093264248704, 0.97),
        ],
      },
      // Only the root and the third stay.
      {
        word: "few",
        sets: ["chua", "lorenz", "duffing"].map((v) =>
          set(v, "amp", v === "duffing" ? 0.7 : 0.8, 0),
        ),
      },
    ],
  },

  // How far the two LFOs push the knob: from one still tone to all of Chua's chaos.
  "10_control_sum": {
    x: { low: "low", high: "high", moves: [steps(["chua"], FROM_E)] },
    y: { low: "still", high: "restless", home: 0.6, moves: [knob("both", "gain", 0, 1)] },
    switches: [{ word: "pure", sets: [set("chua", "tonality", 0.3, 0.8)] }],
  },

  // A melody of plucks, and how many times each one bounces.
  "13_ping_pong_echo": {
    x: { low: "low", high: "high", moves: [steps(["lorenz"], FROM_A)] },
    y: {
      low: "dry",
      high: "echoes",
      home: 0.55,
      moves: [knob("echo", "mix", 0, 0.7), knob("echo", "feedback", 0.3, 0.85)],
    },
    switches: [
      { word: "narrow", sets: [set("echo", "ping_pong", true, false)] },
      { word: "pure", sets: [set("lorenz", "tonality", 0.3, 1)] },
    ],
  },

  // The orbit writes the tune; the hand chooses its register and its pace.
  "16_endless_melody": {
    x: {
      low: "low",
      high: "high",
      home: 0.5,
      // The Quantizer is upside down here: `low` is the top of the melody, `high` its bottom.
      moves: [knob("scale", "low", 0.45, 0.83), knob("scale", "high", 0, 0.4)],
    },
    y: { low: "slow", high: "fast", home: 0.5, moves: [knob("composer", "period_s", 1, 0.18)] },
    switches: [
      { word: "major", sets: [set("scale", "scale", "pentatonic_minor", "pentatonic_major")] },
      { word: "space", sets: [set("hall", "mix", 0.3, 0.75), set("hall", "decay", 0.6, 0.8)] },
    ],
  },

  // The follower gets a note of its own, and each pull of the leader takes it away again.
  "19_two_become_one": {
    x: { low: "low", high: "high", moves: [steps(["follower"], FROM_A)] },
    y: {
      low: "raw",
      high: "pure",
      home: 0.4,
      // Not to 1: a purer voice keeps its own note and hides the pull.
      moves: [knob("leader", "tonality", 0, 0.5), knob("follower", "tonality", 0, 0.5)],
    },
    switches: [
      { word: "alone", sets: [set("leader", "amp", 1, 0), set("mix", "gain", 0.6, 0.75)] },
    ],
  },

  // The pace of the clock under the hand; upward from the bass of chance to the lead of chaos.
  "22_noise_or_chaos": {
    x: { low: "slow", high: "fast", home: 0.5, moves: [knob("clock", "period_s", 0.3, 0.08)] },
    y: {
      low: "low",
      high: "high",
      home: 0.4,
      moves: [
        knob("bass", "amp", 1, 0.45),
        // At the bottom the lead and the hat are only ticks; at the top the lead sings.
        knob("env", "decay", 0.3, 0.8),
        knob("env", "sustain", 0, 0.6),
        knob("hat", "decay", 0.25, 0.6),
        knob("mix", "gain", 0.6, 0.95),
      ],
    },
    switches: [
      {
        word: "major",
        sets: [
          set("low", "scale", "pentatonic_minor", "pentatonic_major"),
          set("high", "scale", "pentatonic_minor", "pentatonic_major"),
        ],
      },
      {
        word: "space",
        sets: [
          set("room", "mix", 0.2, 0.55),
          set("room", "decay", 0.5, 0.7),
          set("room", "size", 0.3, 0.7),
        ],
      },
    ],
  },

  // Huygens' experiment: two clocks that beat or keep step, on their road to chaos.
  "25_huygens_clocks": {
    x: {
      low: "apart",
      high: "together",
      home: 0.5,
      moves: [knob("knob", "gain", 0, 0.5), knob("right", "cents", 40, 10)],
    },
    y: {
      low: "order",
      high: "chaos",
      home: 0.12, // not at the very edge, where a finger cannot find it
      moves: [knob("left", "param", 0, 1), knob("right", "param", 0, 1)],
    },
    switches: [
      {
        word: "octaveDown",
        sets: [set("left", "note", "A3", "A2"), set("right", "note", "A3", "A2")],
      },
      // One clock alone does not beat, but the other one still pulls it.
      { word: "alone", sets: [set("right", "amp", 1, 0), set("mix", "gain", 0.6, 0.9)] },
    ],
  },

  // A melody for two clocks, far apart or near; the switch swaps who gives way.
  "26_who_gives_way": {
    x: { low: "low", high: "high", moves: [steps(["stubborn", "pliant"], FROM_A)] },
    y: { low: "apart", high: "together", home: 0.6, moves: [knob("pliant", "cents", 70, 5)] },
    switches: [
      // The pulls are swapped: now both meet at the higher note.
      {
        word: "high",
        sets: [set("pull_stubborn", "gain", 0.05, 0.2), set("pull_pliant", "gain", 0.2, 0.05)],
      },
      { word: "chaos", sets: [set("stubborn", "param", 0, 1), set("pliant", "param", 0, 1)] },
    ],
  },
};
