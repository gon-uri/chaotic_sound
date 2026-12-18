/**
 * Hand-written findings (ADR 0036): what a closer look at a patch found, beyond its flags.
 * The report and the booth show them next to the numbers. Keep each to a few sentences,
 * say what was checked and how, and delete a note once its patch is fixed.
 */

export const NOTES: Readonly<Record<string, string>> = {
  "lesson/chaos_or_noise":
    "Third pass (ADR 0044). With both melodies sounding (steps 4–6) the patch peaked at −0.8 dBFS and " +
    "went over the Output's soft-clip knee (12 samples in 60 s). Now the Sum's gain is 0.75 " +
    "(peak −3.4 dBFS, none over), the sustain is 0.6, and Tonality is 0.85 on both voices " +
    "(the chaotic smear around each note drops from −14 to −20 dB). Melody A alone: −18.7 LUFS " +
    "as before. Listen for: is it clean now? If it still sounds distorted, the cause is the " +
    "voice's timbre, not the level.",
  "lesson/road_to_chaos":
    "Kept as it is (ADR 0044). The owner: 'a harmonic sound, nothing happening. Should it be " +
    "like this?' Yes: this is the lesson's starting sound, one Rössler voice at Param 0.05 (one " +
    "loop), plain on purpose. The learner then turns Param: past 0.3 an octave below joins, " +
    "past 0.53 four loops, at 0.76 chaos, and near 0.85–0.9 the window of three. The booth " +
    "plays the patch without the learner's hand, so it never leaves the first stair.",
  "lesson/in_tune":
    "Kept as it is (ADR 0044). The owner: 'a bit boring, what is supposed to happen here?' " +
    "This is the lesson's starting sound, one Lorenz voice on A3, plain on purpose. The " +
    "learner then picks other notes (the picture on the screen keeps its shape, only its " +
    "speed changes), turns Param (the note holds: pitch lock) and moves Tonality from 0 (a " +
    "rough buzz) to 1 (a steady tone). " +
    "Not flagged (under 25 cents): its Lorenz voice reads about +10 cents. It is the " +
    "tonality mix, not the tuning table nor the estimator: Lorenz at A3 reads +0.7 cents " +
    "raw, +8.8 at tonality 0.3, +9.5 at 0.5, +0.8 at 1 (six seeds, 30 s; the lab's and the " +
    "audit's estimators agree within 0.3 cents; ADR 0015 knew it, ADR 0036 addendum). " +
    "Tonality 0 or 1 would make the tuning lesson read in tune.",
  "lesson/section":
    "Reworked (it was −29.5 LUFS, half silent): decay 0.63 s, sustain 0.5, release 0.4 s. " +
    "Still one note a second with rests between, so it stays under the window by design.",
  "lesson/neuron":
    "Reworked (it was −40.6 LUFS: 63 ms hits at A1, 55 Hz): the drum plays A3 with " +
    "Tonality 0.6 and a 1 s decay until the last step, which loads the Neuron Drummer. " +
    "Listen: is one beat per burst clear, and is the roll on x still a roll?",
  "demo/04_chua_square":
    "The clicks fall on the square modulator's edges (every 1.5 s; 10 of the 19 edges in 30 s pass the " +
    "threshold). The parameter's slew is a one-pole, so the slope of u_s jumps at an edge, " +
    "and with it the slope of the mean μ(u_s) that step 7 subtracts: the waveform gets a " +
    "corner (slope −0.006 → +0.001 per sample at 3.0 s). Not an engine fault (the " +
    "parameter does change), but a square wave on `param` will tick a little. Kept: the " +
    "demo is about the abrupt switch, and a softer shape would hide it (ADR 0036 addendum).",
  "demo/14_chord_reverb":
    "Swings by design: 8 s of chord, then 8 s of the hall's tail falling about 40 dB, on a " +
    "16 s loop (it was a one-shot that fell silent in the gallery; ADR 0036 addendum).",
  "demo/15_lorenz_drummer":
    "Reworked like the drum presets of ADR 0043 (it was −28.6 LUFS, excused from the window; ADR 0044): the Chua drum E2 → A2, " +
    "Tonality 0 → 0.6, linear amp curve, decay 0.6 → 0.74, the Lorenz loop 100 → 60 ms (about 4 hits a second); the cable " +
    "from z to the drum's parameter is gone (it put 29 dB more power above 2 kHz: a guess at the owner's 'crispiness'). Now −17.6 LUFS. " +
    "Listen for: is the crispiness gone, and is it still a drum (the hits' tails now overlap, no long pauses)?",
  "demo/01_voice_sprottjerk":
    "Reworked (ADR 0044; the owner: 'not very interesting, too harmonic'): the voice was nearly periodic over its whole chaotic range " +
    "(periodicity10 0.83–1.0, Lorenz 0.52). A slow sine (24 s) now walks the route range at Tonality 0: one loop, two, four, " +
    "chaos and back. Spectral step 0.35 → 4.7 dB; chaos fills about 7 s of each 24 s, and about 8 s of plain tone sit at each cycle's turn. Listen for: the tones an octave below, and the rough stretch in the middle of each cycle.",
  "demo/26_who_gives_way":
    "Reworked (ADR 0044; the owner: 'almost harmonic most of the time'): it locked within a second and stayed one tone. A sine (12 s) now drives " +
    "both couplings through Control sums 0.05 and 0.2 (ratio 1 : 4). Measured: about 4 s apart (40 cents, a 5 Hz beat), 1 s changing on each side, about 6 s " +
    "locked at 220.21 Hz (stubborn +1.6 c, pliant −38 c), again; half the time it is still one tone. Listen for: beating, then one tone, then beating.",
  "preset/play_me":
    "Reworked (ADR 0043; it was −24.7 LUFS): a linear amp curve, sustain 0.7, resonance " +
    "0.45 → 0.25, a little more echo. Now the fourth welcome card. Listen for whether the " +
    "filter still opens with each note.",
  "preset/clock_and_trigger":
    "Reworked (ADR 0043; it was −33.9 LUFS): the kick an octave up (A2) with a 437 ms " +
    "decay and Tonality 0.6, the hat at A6. Listen: is the kick still a kick?",
  "preset/dynamo_drummer":
    "Reworked (ADR 0043; it was −28.7 LUFS): the drum moved from D2 to C4 (a tom) with a " +
    "437 ms decay and Tonality 0.6. Listen: bursts, then pauses.",
  "preset/melody_and_weather":
    "Reworked (ADR 0043; it was −26.1 LUFS): the pluck envelope now also opens the filter " +
    "(a Control sum, `bright`), so the weather no longer closes it to 80 Hz. The loudness " +
    "range fell from 6.5 to 1.6 LU. Listen: is the weather still audible?",
  "preset/pendulum_swing":
    "Reworked (ADR 0043): one knob, the filter's resonance 0.3 → 0.1 (+2.5 dB).",
  "preset/simplest_choir":
    "Three mono voices through the hall (mix 0.35). The imbalance comes from the Reverb with " +
    "a low drone: without the hall the patch is balanced (0.0 dB); with it, −4.8 dB at A2 " +
    "and −3.8 dB at C3; broadband noise through the same Reverb is balanced within 0.2 dB. " +
    "The two channels' rooms differ at low frequencies, and a steady drone sits on a few " +
    "of their resonances. Listen for a lopsided image (headphones). Measured in " +
    "docs/studies/reverb-balance.md: a steady tone's left/right balance through the " +
    "Reverb is a random draw (sd about 7 dB per frequency), whatever the output signs.",
  "preset/tidal_drone":
    "As Simplest Choir: low drones (A1, A2) through a large Reverb (size 0.7); the right " +
    "channel is louder. Listen on headphones.",
  "preset/weather_pad":
    "Its Chaos box (period 10 s) moves the filter's cutoff and the echo time, so the level " +
    "breathes by design (loudness range 19 LU). Listen for whether the quiet stretches " +
    "drop out.",
  "preset/butterfly_sings":
    "The first welcome card (ADR 0043 and its addendum, ADR 0044): a Lorenz orbit (period 0.42 s) " +
    "opens a gate each time it swings out to the right wing, and a Sample & hold keeps the " +
    "orbit's height as one held note, through A minor pentatonic (C4 ... C5). Listen for " +
    "whether it sounds like a song (held notes of three lengths, rests between phrases, " +
    "leaps and steps) and whether the rasp is gentler than before (Tonality 0.8).",
  "preset/doubling_staircase":
    "Reworked (ADR 0044): a Quantizer (whole-tone over C♯3–F4) turns a 30 s ramp into six 5 s stairs " +
    "at the middles of the route's eighths: 1 loop (0–5 s), 2 (5–15 s), 4 (15–20 s), 8 (20–25 s), " +
    "chaos (25–30 s), then again. Measured per 1 s window: the octave below at −17/−13 dB from " +
    "5 s, two octaves below at −24 dB from 15 s, three at −34 dB from 20 s, the chaotic floor " +
    "from −44 to −15 dB at 25 s. Listen for: is the pure tone short enough now, and is the " +
    "faint 8-loop stair audible at all?",
  "preset/road_on_the_keys":
    "Reworked (ADR 0044): the keyboard's pitch also drives Param, over a B♭2–B♭4 range shared by keyboard " +
    "and voice, so each key is a place on the road. The key phrase lands on A3 two loops, C4 four, " +
    "D4 eight, E4 at the onset of chaos, G4 the window of three, F4 chaos. Listen for: do the " +
    "phrase's notes sound different from each other, and do keys outside the range (they play " +
    "its lowest or highest note) bother you?",
};
