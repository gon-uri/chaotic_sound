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
  "playable",
  "generative",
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
  /**
   * One thing to try, said as an instruction: one action and what will happen, in at most
   * 14 words (test/presets.test.ts counts them, in both languages).
   */
  tryThis: string;
  /** The same for a touch screen, when `tryThis` names computer keys. */
  tryTouch?: string;
  /** The longer story, behind "More" on the now-playing card (ADR 0050). */
  more?: string;
  /** Shown on the welcome and directly in the File menu (in this order). */
  featured?: number;
  /**
   * The patch waits for keys (a Keyboard box and nothing else that plays): silent until
   * someone plays it. Loading it arms its Keyboard box; the welcome card says which keys to
   * press; the preset test plays it a scripted phrase (test/presets.test.ts).
   */
  needsKeys?: boolean;
}

export const PRESET_META: readonly PresetMeta[] = [
  // Featured: the welcome's big cards (ADR 0043): one that sings at once and answers the keys,
  // one chord, one lesson, one to play yourself.
  {
    file: "butterfly_sings",
    title: "Butterfly Sings",
    description: "A Lorenz butterfly sings a tune: each loop on the left wing is one held note.",
    tags: ["start here", "generative", "playable", "voice"],
    system: "lorenz",
    tryThis: "Press a key, A to J: the tune moves to that key.",
    tryTouch: "Tap the piano: the tune moves to the key you touch.",
    more: "On the Chaos box (wings), each new dot on the plane is a note: the higher the dot, the lower the note (the Quantizer is turned upside down). Loops on the left wing sing short notes that usually step down; while the butterfly stays on the right wing, it holds the last one. Press a key (A S D F G H J, or tap the Keyboard box): the tune moves to that key; H brings it home.",
    featured: 1,
  },
  {
    file: "play_me",
    title: "Play Me",
    description: "A Lorenz lead with glide, a filter that opens with each note, and echoes.",
    tags: ["start here", "playable", "voice", "effects"],
    system: "lorenz",
    tryThis: "Hold A and press another key: the note glides.",
    tryTouch: "Slide a finger along the piano: the note glides.",
    more: "Play the piano on the Keyboard box, or A S D F G H J K (W E T Y U for the sharps); Z and X change the octave. Hold one key and press another to hear the glide.",
    featured: 4,
    needsKeys: true,
  },
  {
    file: "strange_attractor_choir",
    title: "Strange Attractor Choir",
    description: "Five systems sing an A minor chord in a large hall.",
    tags: ["start here", "chord", "drone", "effects"],
    system: "rikitake",
    tryThis: "Turn one voice's Tonality to 0: its smooth tone turns into raw chaos.",
    more: "Turn one voice's Tonality down to 0: its smooth tone turns back into raw chaos.",
    featured: 2,
  },
  {
    file: "butterfly_wings",
    title: "Butterfly Wings",
    description:
      "Lorenz in stereo: x in the left ear, y in the right, the weather slowly changing.",
    tags: ["start here", "stereo", "movement"],
    system: "lorenz",
    tryThis: "Set the right channel to z: that ear now hears the wings' height.",
    more: "Set the right channel to z: one ear hears the wings flip, the other their height.",
  },
  {
    file: "double_scroll_echoes",
    title: "Double Scroll Echoes",
    description: "Chua's circuit plucked twice a second, its echoes bouncing left and right.",
    tags: ["rhythm", "stereo", "effects"],
    system: "chua",
    tryThis: "Turn the Delay's feedback up slowly: the echoes pile into a cloud.",
  },
  {
    file: "07_twins",
    title: "Butterfly Twins",
    description: "Two identical voices whose starts differ by one millionth. They do not stay one.",
    tags: ["start here", "science"],
    system: "rossler",
    tryThis: "Press Stop, then Play: one voice splits into two within a second.",
    more: "They start as one voice and part within a fraction of a second: the butterfly effect. Press Stop, then Play, to hear the start again.",
    featured: 3,
  },
  {
    file: "16_endless_melody",
    title: "Endless Melody",
    description: "A slow Rössler orbit writes a tune: x, sampled once a loop, snapped to a scale.",
    tags: ["start here", "generative", "science"],
    system: "rossler",
    tryThis: "Set the Chaos box's section to x: every note becomes the same.",
    more: "Change the Quantizer's scale while it plays, or set the Chaos box's section to x: every note becomes the same (the plane always cuts x at the same value).",
  },
  // Playing and composing (batch 2).
  {
    file: "melody_and_weather",
    title: "Melody and Weather",
    description:
      "Two orbits: a fast Chua writes the notes, a slow Lorenz the brightness and the timbre.",
    tags: ["generative", "effects"],
    system: "chua",
    tryThis: "Set the slow Chaos box's period to 2 s: the weather turns stormy.",
    more: "Change the slow Chaos box's period from 20 s to 2 s: the weather turns stormy.",
  },
  {
    file: "dynamo_drummer",
    title: "Dynamo Drummer",
    description: "Rikitake's dynamo drums at each reversal of its field: bursts, then pauses.",
    tags: ["rhythm", "generative", "science"],
    system: "rikitake",
    tryThis: "Set section to z and decay to 100 ms: a steady drum roll.",
    more: "Switch the Chaos box's section to z and set the Envelope's decay to 100 ms: the reversals give way to a steady drum roll.",
  },
  {
    file: "clock_and_trigger",
    title: "Clock and Trigger",
    description:
      "A Duffing clock ticks four times a second against a Lorenz kick that never repeats.",
    tags: ["rhythm", "generative"],
    system: "duffing",
    tryThis: "Raise the Lorenz box's threshold to 70 %: the kick gets busier and more irregular.",
  },
  {
    file: "weather_pad",
    title: "Weather Pad",
    description:
      "A chord whose filter, echo time and timbre follow x, y and z of one slow Chua orbit.",
    tags: ["drone", "chord", "movement", "effects"],
    system: "chua",
    tryThis: "Shorten the Chaos box's period to 1 s: the slow weather becomes a wobble.",
  },
  // Coupling and synchronization (batch 3, ADR 0026 and 0031).
  {
    file: "19_two_become_one",
    title: "Two Become One",
    description: "A slow triangle pulls one Lorenz voice onto another's orbit, then lets it go.",
    tags: ["science", "movement"],
    system: "lorenz",
    tryThis: "Watch the follower's lock lamp: it lights 3 s into each cycle.",
    more: "Watch the follower's lock lamp: it lights 3 s into each 20 s cycle, when the pull passes 30 %, and goes dark at 17 s, when it falls back.",
  },
  {
    file: "held_unison",
    title: "Held Unison",
    description:
      "Two Lorenz voices on the keys: hold a key and they become one; let go and they part.",
    tags: ["playable", "science"],
    system: "lorenz",
    tryThis: "Hold A for two seconds: the beating stops. Let go: it returns.",
    tryTouch: "Hold a piano key two seconds: the beating stops. Let go: it returns.",
    more: "Hold A for two seconds, then release it: the beating stops half a second in, and comes back as the note fades.",
    needsKeys: true,
  },
  {
    file: "captured_choir",
    title: "Captured Choir",
    description: "Three Lorenz followers, captured one by one by a slow tide and released in turn.",
    tags: ["science", "drone", "movement"],
    system: "lorenz",
    tryThis: "Lower pull_3's gain to 40 %: the third voice never joins the choir.",
  },
  {
    file: "20_leader_and_choir",
    title: "Leader and Choir",
    description:
      "A Lorenz leader drives a Rössler, a Chua and a Duffing: three systems breathe together.",
    tags: ["drone", "science"],
    system: "lorenz",
    tryThis: "Unplug one Drive cable: that voice wanders off the leader's rhythm.",
    more: "Different systems never copy the leader (their lamps stay dark), but they keep its rhythm: unplug one Drive cable and hear it wander off.",
  },
  {
    file: "21_captured",
    title: "Captured",
    description:
      "A Rössler voice on E4 is pulled toward a leader on A3 until it gives up its own note.",
    tags: ["science", "movement"],
    system: "rossler",
    tryThis: "After 12 s, turn the follower's note: the leader still sets the pitch.",
    more: "Once the 12 s ramp is over, turn the follower's note: it hardly matters any more, the leader sets the pitch.",
  },
  {
    file: "22_noise_or_chaos",
    title: "Noise or Chaos",
    description:
      "A bass from Noise's random values against a lead from a chaotic orbit, on one clock.",
    tags: ["generative", "rhythm", "science"],
    system: "lorenz",
    tryThis: "Set the lead's Chaos section to y: its one note becomes a melody.",
    more: "The lead repeats one note: its Chaos box samples x at the x section. Set the section to y and the chaotic melody appears.",
  },
  {
    file: "23_ring_of_two",
    title: "Ring of Two",
    description: "A Ring mod multiplies a Lorenz and a Rössler a fifth apart: bells and metal.",
    tags: ["effects", "science"],
    system: "lorenz",
    tryThis: "Unplug the Ring mod's mix and turn Mix to 100 %: only the product.",
    more: "Stop the fade (unplug the Ring mod's mix) and turn Mix by hand: 0 is the Lorenz alone, 100 % only the product.",
  },
  {
    file: "24_route_to_chaos",
    title: "Route to Chaos",
    description: "One ramp takes Rössler from one loop through period doubling into chaos.",
    tags: ["movement", "science"],
    system: "rossler",
    tryThis: "Unplug the ramp and turn Param up: an octave below joins, then chaos.",
    more: "Unplug the ramp and turn Param by hand: past a quarter a tone an octave below joins the note; past three quarters, chaos.",
  },
  {
    file: "doubling_staircase",
    title: "Doubling Staircase",
    description:
      "Rössler climbs its route one stair every 5 s: 1, 2, 4, 8 loops, then chaos, and again.",
    tags: ["science", "movement", "drone"],
    system: "rossler",
    tryThis: "Watch the cursor on the voice's diagram: at 25 s it reaches chaos.",
    more: "Watch the cursor on the voice's diagram. At 5 s listen for the octave below that the first doubling adds; the 4 and the 8 add quieter tones two and three octaves down; at 25 s the tone turns rough: chaos. The Quantizer makes the stairs: each whole-tone step is one eighth of the road.",
  },
  {
    file: "chord_on_the_route",
    title: "Chord on the Route",
    description:
      "An A chord of three routes on three stretches: two loops, one, and the window of three.",
    tags: ["chord", "drone", "science"],
    system: "rossler",
    tryThis: "Turn the Rössler voice's Param down to 0.8: the low D goes.",
    more: "The Rössler voice's window adds a low D (a third of A3's frequency). Turn its Param down to 0.8: the D goes, and a breath of chaos comes in.",
  },
  {
    file: "road_on_the_keys",
    title: "Road on the Keys",
    description:
      "Sprott's jerk on the keys, each key a place on its road: low keys plain, high keys chaos.",
    tags: ["playable", "voice", "science"],
    system: "sprottjerk",
    tryThis: "Play from low keys to high ones: the plain tone turns into chaos.",
    tryTouch: "Tap the piano from left to right: the plain tone turns into chaos.",
    more: "Play up from B♭2 to B♭4: up to E♭3 the tone is plain; from F3 an octave below joins it, from B3 two octaves, from D4 three; F4 and F♯4 turn rough with chaos; G4 and G♯4 sit in the window of three (a twelfth below); A4 and B♭4 are full chaos. Keys outside that range play its lowest or highest note. The computer keys start at C3–F4: press X for the top keys (from G4) and Z for B♭2 and B2; the piano's octave buttons do the same.",
    needsKeys: true,
  },
  {
    file: "18_keyboard_voice",
    title: "Keyboard Voice",
    description: "The smallest playable patch: keys, an envelope, a Duffing voice, a room.",
    tags: ["playable", "voice"],
    system: "duffing",
    tryThis: "Raise the Keyboard's glide and play two keys at once, legato.",
    tryTouch: "Raise the Keyboard's glide, then slide a finger along the piano.",
    needsKeys: true,
  },
  {
    file: "15_lorenz_drummer",
    title: "Lorenz Drummer",
    description: "Lorenz's x crosses its mean at each change of wing: a drum hit, never in time.",
    tags: ["rhythm", "generative", "science"],
    system: "lorenz",
    tryThis: "Set the Chaos box's section to z: the drummer finds a wobbly beat.",
    more: "Set the Chaos box's section to z: the drummer finds a (wobbly) beat. Then cable its z to the drum's Param: every hit gets its own color.",
  },
  {
    file: "17_one_orbit_three_hands",
    title: "One Orbit, Three Hands",
    description: "One slow Lorenz orbit moves a filter, an echo and a voice's parameter at once.",
    tags: ["movement", "effects"],
    system: "lorenz",
    tryThis: "Halve the Chaos box's period and listen to all three hands speed up together.",
  },
  // Earlier presets.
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
    tryThis: "Wait for the buzz to turn into a clean tone: a window of order.",
    more: "Listen for moments where the buzz turns into a clean tone: windows of order inside chaos.",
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
    description: "Duffing's forced double-well spring, plucked, its drive pushed by two slow LFOs.",
    tags: ["rhythm", "movement", "effects"],
    system: "duffing",
    tryThis: "Unplug the drive's Param cable: the swing settles on one timbre.",
    more: "Take the cable out of the drive's Param input: the swing settles on one timbre.",
  },
  // The examples (examples/patches/).
  {
    file: "01_voice_lorenz",
    title: "Lorenz Voice",
    description: "Lorenz's 1963 convection model, playing one note.",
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
    tryThis: "Move Tonality from 0 to 1: from raw attractor to clean harmonic tone.",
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
    description: "Five systems in one chord, Lorenz slowly swept.",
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
    description: "A looping ramp fades a Lorenz note out evenly over six seconds, again and again.",
    tags: ["voice"],
    system: "lorenz",
    tryThis: "Set the ramp to once: one fade, then silence.",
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
    description:
      "Five systems held for eight seconds, then eight seconds of reverb tail, and again.",
    tags: ["chord", "effects"],
    system: "rossler",
    tryThis: "Raise the Reverb's decay before you press Play.",
  },
  // ADR 0029: one preset per new system.
  {
    file: "pulsating_star",
    title: "Pulsating Star",
    description:
      "Moore–Spiegel's bobbing gas parcel: a slow triangle breathes its knob, height and jolt.",
    tags: ["drone", "movement", "science"],
    system: "moorespiegel",
    tryThis: "Turn the height voice's pitch lock off: the note sags and rises.",
    more: "Set the height voice to pitch lock off and listen to the note sag and rise.",
  },
  {
    file: "spindle_clock",
    title: "Spindle Clock",
    description: "Aizawa's exact turning makes a perfect clock; its chaotic height moves the knob.",
    tags: ["rhythm", "generative", "science"],
    system: "aizawa",
    tryThis: "Switch the Chaos box's section to z: the clock turns irregular.",
  },
  {
    file: "rocking_rolls",
    title: "Rocking Rolls",
    description: "Rucklidge convection: z pulses steadily while the flips of y set the accents.",
    tags: ["rhythm", "generative", "science"],
    system: "rucklidge",
    tryThis: "Press S on the flip voice: it reverses every one or two rocks.",
    more: "Listen to the flip voice alone: it reverses every one or two rocks.",
  },
  {
    file: "simplest_choir",
    title: "Simplest Choir",
    description: "Sprott's jerk, perhaps the simplest chaos: a leader pulls a twin into unison.",
    tags: ["chord", "drone", "science"],
    system: "sprottjerk",
    tryThis: "Unplug the twin's drive cable and hear the unison drift apart.",
  },
  // ADR 0029: the new systems' voice examples (examples/patches/01_voice_*).
  {
    file: "01_voice_moorespiegel",
    title: "Moore–Spiegel Voice",
    description: "A parcel of fluid on a spring, trading heat: a toy model of a pulsating star.",
    tags: ["voice"],
    system: "moorespiegel",
    tryThis: "Switch the heard variable from x to z.",
  },
  {
    file: "01_voice_aizawa",
    title: "Aizawa Voice",
    description: "Steady circling with a chaotic height: an exact pitch that swells.",
    tags: ["voice"],
    system: "aizawa",
    tryThis: "Turn Param from one end to the other: the pitch never moves.",
  },
  {
    file: "01_voice_rucklidge",
    title: "Rucklidge Voice",
    description: "Convection rolls that rock and flip, held back by a second effect.",
    tags: ["voice"],
    system: "rucklidge",
    tryThis: "Switch the heard variable from z to y to hear the flips.",
  },
  {
    file: "01_voice_sprottjerk",
    title: "Sprott's Jerk Voice",
    description:
      "Perhaps the simplest chaotic flow walks its road to chaos and back: 1, 2, 4 loops, chaos.",
    tags: ["voice", "science", "movement"],
    system: "sprottjerk",
    tryThis: "Unplug Param and turn it by hand: calm at 0, rough near 1.",
    more: "Pull the cable off Param and turn it by hand: the tone is calm at 0, rough near 1.",
  },
  // ADR 0038: the Hindmarsh–Rose neuron, which only the Chaos box runs.
  {
    file: "neuron_drummer",
    title: "Neuron Drummer",
    description: "A model neuron fires in bursts: a drum on each burst, a tick on each spike.",
    tags: ["rhythm", "generative", "science"],
    system: "hindmarshrose",
    tryThis: "Raise the neuron box's threshold to 50 %: some bursts get two drum hits.",
    more: "Raise the neuron box's threshold from 30 % to 50 %: the drum sometimes lands twice in one burst.",
  },
  // ADR 0039, ADR 0041: voices that pull each other (drive loops).
  {
    file: "25_huygens_clocks",
    title: "Huygens' Clocks",
    description: "Two clocks 15 cents apart pull each other: the beating stops, then returns.",
    tags: ["science", "movement", "drone"],
    system: "rossler",
    tryThis: "Watch the pendulums: they drift while the notes beat, and hold still in step.",
    more: "Watch the pendulums on either voice: they drift while the two beat, and hold still against each other while they keep step.",
  },
  {
    file: "26_who_gives_way",
    title: "Who Gives Way",
    description:
      "Two clocks 40 cents apart, one pulled four times harder: they beat, then meet, and again.",
    tags: ["science", "drone", "movement"],
    system: "rossler",
    tryThis: "Swap the two Control sums' gains: the common pitch moves to the other note.",
    more: "Swap the gains of the two Control sums (5 % and 20 %): the common pitch on the faces moves to the other note.",
  },
  {
    file: "ring_of_three",
    title: "Ring of Three",
    description:
      "Three Rössler voices in a ring, each pulling the next: a chorus that becomes one.",
    tags: ["chord", "drone", "science", "movement"],
    system: "rossler",
    tryThis: "Watch each voice's Step row as the pull swells: beating, in step, copying.",
    more: "Watch the Step row on each voice as the pull swells: free and beating, then in step, then copying.",
  },
  {
    file: "tug_of_war",
    title: "Tug of War",
    description:
      "Two clocks half a semitone apart: as one grips harder, their shared pitch slides.",
    tags: ["science", "movement", "drone"],
    system: "rossler",
    tryThis: "Unplug the triangle, then raise low's Coupling: its pitch slides toward high's note.",
    more: "Unplug the triangle and turn low's Coupling by hand: the harder low is pulled, the closer it moves to high's note.",
  },
];
