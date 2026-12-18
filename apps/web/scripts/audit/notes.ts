/**
 * Hand-written findings (ADR 0036): what a closer look at a patch found, beyond its flags.
 * The report and the booth show them next to the numbers. Keep each to a few sentences,
 * say what was checked and how, and delete a note once its patch is fixed.
 */

export const NOTES: Readonly<Record<string, string>> = {
  "lesson/chaos_or_noise":
    "Reworked twice (it was −53.7 LUFS: envelope times written as seconds). Now Output 1, " +
    "decay and release 0.4 s and a sustain floor of 0.3: no silent stretches. Listen for " +
    "whether the two melodies are still easy to compare now that the notes are less plucked.",
  "lesson/section":
    "Reworked (it was −29.5 LUFS, half silent): decay 0.63 s, sustain 0.5, release 0.4 s. " +
    "Still one note a second with rests between, so it stays under the window by design.",
  "lesson/neuron":
    "Reworked (it was −40.6 LUFS: 63 ms hits at A1, 55 Hz): the drum plays A3 with " +
    "Tonality 0.6 and a 1 s decay until the last step, which loads the Neuron Drummer. " +
    "Listen: is one beat per burst clear, and is the roll on x still a roll?",
  "lesson/in_tune":
    "Not flagged (under 25 cents): its Lorenz voice reads about +10 cents. It is the " +
    "tonality mix, not the tuning table nor the estimator: Lorenz at A3 reads +0.7 cents " +
    "raw, +8.8 at tonality 0.3, +9.5 at 0.5, +0.8 at 1 (six seeds, 30 s; the lab's and the " +
    "audit's estimators agree within 0.3 cents; ADR 0015 knew it, ADR 0036 addendum). " +
    "Tonality 0 or 1 would make the tuning lesson read in tune.",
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
    "One Chua drum (E2, a 251 ms hit: the Envelope's default decay, a knob position, not " +
    "seconds) at Output volume 1 and amp 1: no gain stage left, peaks 18 dB over the " +
    "loudness. Excused from the window by name in presetLevels.test.ts (ADR 0036 addendum).",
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
    "The first welcome card (ADR 0043): a slow Lorenz orbit plays one Lorenz voice through " +
    "a scale; each loop is a breath. Listen for whether the runs inside a breath sound " +
    "sung or like a scale exercise, and compare with the demo Endless Melody.",
};
