/**
 * The preset catalog: one entry per patch file, in the order the gallery shows them.
 *
 * To add a preset: put its JSON in `presets/patches/` (or `examples/patches/` for a
 * cross-engine fixture) and add one entry here whose `file` is the file name without ".json".
 * A file without an entry still shows (its title comes from the file name); an entry
 * without a file is skipped. `test/presets.test.ts` renders every preset and checks it.
 */

/** The tags, in the order the gallery's filter shows them. */
export const TAGS = [
  "start here",
  "voice",
  "chord",
  "drone",
  "rhythm",
  "movement",
  "effects",
  "stereo",
  "science",
] as const;
export type Tag = (typeof TAGS)[number];

export interface PresetMeta {
  /** The patch file's name without ".json". */
  file: string;
  title: string;
  /** One line: what it is. */
  description: string;
  tags: readonly Tag[];
  /** The system the miniature shows. Omitted: the patch's first dynamical box. */
  system?: string;
  /** One thing to try, said as an instruction. */
  tryThis: string;
  /** Shown on the welcome and directly in the File menu (in this order). */
  featured?: number;
}

export const PRESET_META: readonly PresetMeta[] = [
  // Featured: the welcome's big cards.
  {
    file: "strange_attractor_choir",
    title: "Strange Attractor Choir",
    description: "All five systems sing an A minor chord in a large hall.",
    tags: ["start here", "chord", "drone", "effects"],
    system: "rikitake",
    tryThis: "Turn one voice's Tonality down to 0: its smooth tone turns back into raw chaos.",
    featured: 1,
  },
  {
    file: "butterfly_wings",
    title: "Butterfly Wings",
    description:
      "Lorenz in stereo: x in the left ear, y in the right, the weather slowly changing.",
    tags: ["start here", "stereo", "movement"],
    system: "lorenz",
    tryThis: "Set the right channel to z: one ear hears the wings flip, the other their height.",
    featured: 2,
  },
  {
    file: "double_scroll_echoes",
    title: "Double Scroll Echoes",
    description: "Chua's circuit plucked twice a second, its echoes bouncing left and right.",
    tags: ["rhythm", "stereo", "effects"],
    system: "chua",
    tryThis: "Turn the Delay's feedback up slowly: the echoes pile into a cloud.",
    featured: 3,
  },
  {
    file: "07_twins",
    title: "Butterfly Twins",
    description: "Two identical voices whose starts differ by one millionth. They do not stay one.",
    tags: ["start here", "science"],
    system: "rossler",
    tryThis:
      "They start as one voice and part within a fraction of a second: the butterfly effect. Press Stop, then Play, to hear the start again.",
    featured: 4,
  },
  // New presets.
  {
    file: "dynamo_reversals",
    title: "Dynamo Reversals",
    description: "Rikitake's model of the Earth's magnetic field, low and dark, in a cave.",
    tags: ["drone", "effects"],
    system: "rikitake",
    tryThis: "Open the Filter's cutoff: the rumble turns into a growl.",
  },
  {
    file: "windows_of_order",
    title: "Windows of Order",
    description: "A one-minute climb across Rössler's knob, heard raw (Tonality at 0).",
    tags: ["science", "movement"],
    system: "rossler",
    tryThis:
      "Listen for moments where the buzz turns into a clean tone: windows of order inside chaos.",
  },
  {
    file: "tidal_drone",
    title: "Tidal Drone",
    description: "Two Rössler voices 12 cents apart beat slowly over a Duffing bass.",
    tags: ["drone", "stereo", "chord"],
    system: "rossler",
    tryThis: "Set both voices' cents to 0: the slow beating stops.",
  },
  {
    file: "clockwork_polyrhythm",
    title: "Clockwork Polyrhythm",
    description: "Three systems gated three against two against one.",
    tags: ["rhythm", "chord"],
    system: "chua",
    tryThis: "Change one Modulator's period to 0.5 s and listen to the pattern drift.",
  },
  {
    file: "pendulum_swing",
    title: "Pendulum Swing",
    description: "Duffing's forced pendulum, plucked, its drive pushed by two slow LFOs.",
    tags: ["rhythm", "movement", "effects"],
    system: "duffing",
    tryThis: "Take the cable out of the drive's Param input: the swing settles on one timbre.",
  },
  // The examples (examples/patches/).
  {
    file: "01_voice_lorenz",
    title: "Lorenz Voice",
    description: "Lorenz's 1963 weather model, playing one note.",
    tags: ["start here", "voice"],
    system: "lorenz",
    tryThis: "Turn Param slowly and listen to the timbre fold.",
  },
  {
    file: "01_voice_rossler",
    title: "Rössler Voice",
    description: "The simplest chaotic flow Rössler could find, as one note.",
    tags: ["voice"],
    system: "rossler",
    tryThis: "Move Tonality from 0 to 1: from the raw attractor to a clean harmonic tone.",
  },
  {
    file: "01_voice_chua",
    title: "Chua Voice",
    description: "An electronic circuit built to be chaotic: the double scroll.",
    tags: ["voice"],
    system: "chua",
    tryThis: "Turn Param slowly from one end to the other.",
  },
  {
    file: "01_voice_rikitake",
    title: "Rikitake Voice",
    description: "Two coupled disc dynamos: a toy model of the Earth's field reversals.",
    tags: ["voice"],
    system: "rikitake",
    tryThis: "Switch the heard variable from z to x.",
  },
  {
    file: "01_voice_duffing",
    title: "Duffing Voice",
    description: "A pendulum with a stiff spring, pushed back and forth.",
    tags: ["voice"],
    system: "duffing",
    tryThis: "Turn Param (the push) slowly and listen for where the tone settles.",
  },
  {
    file: "02_owner_example",
    title: "Two Voices, Two LFOs",
    description: "Rössler swept by a slow LFO and Lorenz pulsed by another, mixed.",
    tags: ["movement"],
    system: "rossler",
    tryThis: "Shorten the slow LFO's period to hear the sweep speed up.",
  },
  {
    file: "03_lorenz_sweep_locked",
    title: "Lorenz Sweep, Pitch Locked",
    description: "A 20-second ramp sweeps Lorenz's knob; pitch lock keeps the note.",
    tags: ["movement", "science"],
    system: "lorenz",
    tryThis: "Load the unlocked version next and compare.",
  },
  {
    file: "03_lorenz_sweep_free",
    title: "Lorenz Sweep, Pitch Free",
    description: "The same sweep with pitch lock off: the orbit's lap time, and the pitch, drift.",
    tags: ["movement", "science"],
    system: "lorenz",
    tryThis: "Switch pitch lock on while it plays.",
  },
  {
    file: "04_chua_square",
    title: "Chua Switching",
    description: "A square wave flips Chua's knob between two values.",
    tags: ["rhythm", "movement"],
    system: "chua",
    tryThis: "Change the square wave's period.",
  },
  {
    file: "05_duffing_drive",
    title: "Duffing Drive",
    description: "A slow LFO turns the pendulum's push up and down.",
    tags: ["movement"],
    system: "duffing",
    tryThis: "Raise Tonality to hear the same motion as a cleaner tone.",
  },
  {
    file: "06_chaotic_chord",
    title: "Chaotic Chord",
    description: "All five systems in one chord, Lorenz slowly swept.",
    tags: ["chord", "drone"],
    system: "lorenz",
    tryThis: "Mute voices one at a time with their Amp knobs.",
  },
  {
    file: "09_pitch_glide",
    title: "Dynamo Glide",
    description: "A triangle LFO glides Rikitake's pitch over four octaves.",
    tags: ["movement"],
    system: "rikitake",
    tryThis: "Narrow the pitch range on the box.",
  },
  {
    file: "10_control_sum",
    title: "Two LFOs, One Knob",
    description: "A Control Sum adds a slow and a fast LFO to drive Chua's knob.",
    tags: ["movement"],
    system: "chua",
    tryThis: "Lower the Control Sum's gain.",
  },
  {
    file: "11_amp_envelope",
    title: "Fading Lorenz",
    description: "A one-shot ramp fades a Lorenz note out over six seconds.",
    tags: ["voice"],
    system: "lorenz",
    tryThis: "Change the ramp to loop mode.",
  },
  {
    file: "12_filter_sweep",
    title: "Filter Sweep",
    description: "A triangle LFO sweeps a resonant low-pass over Chua's double scroll.",
    tags: ["effects", "movement"],
    system: "chua",
    tryThis: "Switch the Filter to band-pass.",
  },
  {
    file: "13_ping_pong_echo",
    title: "Ping-Pong Echo",
    description: "Lorenz plucks bounce between the left and the right.",
    tags: ["effects", "stereo", "rhythm"],
    system: "lorenz",
    tryThis: "Turn ping-pong off and compare.",
  },
  {
    file: "14_chord_reverb",
    title: "Chord in a Hall",
    description: "Five systems held for eight seconds, then a long reverb tail.",
    tags: ["chord", "effects"],
    system: "rossler",
    tryThis: "Raise the Reverb's decay before you press Play.",
  },
];
