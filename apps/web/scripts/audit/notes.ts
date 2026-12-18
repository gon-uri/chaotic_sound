/**
 * Hand-written findings (ADR 0036): what a closer look at a patch found, beyond its flags.
 * The report and the booth show them next to the numbers. Keep each to a few sentences,
 * say what was checked and how, and delete a note once its patch is fixed.
 */

export const NOTES: Readonly<Record<string, string>> = {
  "lesson/chaos_or_noise":
    "Its Envelope times were fixed (decay and release 0.575 = 0.2 s, attack 0.175 = 5 ms): " +
    "it rose from −53.7 to about −28 LUFS. Still sparse by design: one plucked voice (the " +
    "other starts muted) with sustain 0, a note every 0.3 s, so about half of its 50 ms " +
    "windows are silent. Output volume 0.8 → 1.0 would gain 3.2 dB (agent T, lessons).",
  "lesson/section":
    "One note a second (period_s 1) with a 100 ms decay to sustain 0.3: sparse by design, " +
    "so quiet in LUFS. Its Output volume 0.8 → 1.0 would gain 3.2 dB (agent T, lessons).",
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
    "The first featured preset, 6 LU under the window with the audit's phrase. Its Output " +
    "volume is 0.9; turning it to 1.0 gains only 1.5 dB, and no other knob in the patch " +
    "raises the level (the filter's resonance 0.45 costs 4.7 dB of pass band, spec §4.7). " +
    "Left as it is: louder means another sound (envelope sustain, resonance). Owner's call.",
  "preset/clock_and_trigger":
    "Two short percussive voices (25 ms and 158 ms decays) at Output volume 1.0: there is " +
    "no gain stage left. Its peaks are 24 dB above its loudness, typical of drums; it may " +
    "sound less quiet than its LUFS say. Owner's call.",
  "preset/dynamo_drummer":
    "A Duffing drum at D2 (73 Hz) with a 251 ms decay, Output volume 1.0: no gain stage " +
    "left. (Its pitch reads −116 cents with a broad peak, prominence 0.21: a drum, not a " +
    "tuning fault, and not flagged.)",
  "preset/melody_and_weather":
    "A plucked melody through a filter, an echo and a hall at Output volume 1.0: no gain " +
    "stage left. Owner's call.",
  "preset/pendulum_swing":
    "0.6 LU under the window at Output volume 1.0. Its amp follows a ramp with the linear " +
    "curve (the swing is the point), so no level knob is left.",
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
};
