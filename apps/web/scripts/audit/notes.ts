/**
 * Hand-written findings (ADR 0036): what a closer look at a patch found, beyond its flags.
 * The report and the booth show them next to the numbers. Keep each to a few sentences,
 * say what was checked and how, and delete a note once its patch is fixed.
 */

export const NOTES: Readonly<Record<string, string>> = {
  "lesson/chaos_or_noise":
    "The Envelope's knobs look like seconds but are knob positions: decay 0.2 and release " +
    "0.2 are 6 ms (T = 0.001·10000^u, spec §4.11), attack 0.005 is 1 ms. Each note is a " +
    "6 ms tick, and the voice's 5 ms amp smoother barely opens it (offline taps: env.out " +
    "reaches 1.0, voice_a.out peaks at 0.048). The lesson asks the visitor to listen to two " +
    "melodies; they hear faint ticks. Suggested fix (agent T, lessons): decay 0.575 and " +
    "release 0.575 (0.2 s), attack 0.175 (5 ms), then measure the level again.",
  "lesson/section":
    "One note a second (period_s 1) with a 100 ms decay to sustain 0.3: sparse by design, " +
    "so quiet in LUFS. Its Output volume 0.8 → 1.0 would gain 3.2 dB (agent T, lessons).",
  "lesson/in_tune":
    "Not flagged (under 25 cents), but this is the lesson about tuning: its Lorenz voice " +
    "reads +11 cents (prominence 0.73), and the plain Lorenz demo reads +10. tuning.md " +
    "reports a few cents for Lorenz; at A3 with this estimator it is about 10 cents sharp, " +
    "audible next to a reference tone. A question for the lab's tuning table.",
  "demo/19_two_become_one":
    "16 samples pass the soft-clip knee when the follower locks to the leader (two equal " +
    "voices in phase add up). Suggested fix in the lab (`render_demos.py`): Output volume " +
    "1.0 → 0.9, or the Sum's gain 0.6 → 0.55.",
  "demo/04_chua_square":
    "The clicks fall on the square modulator's edges (every 1.5 s; 10 of the 19 edges in 30 s pass the " +
    "threshold). The parameter's slew is a one-pole, so the slope of u_s jumps at an edge, " +
    "and with it the slope of the mean μ(u_s) that step 7 subtracts: the waveform gets a " +
    "corner (slope −0.006 → +0.001 per sample at 3.0 s). Not an engine fault (the " +
    "parameter does change), but a square wave on `param` will tick a little. If it " +
    "bothers the ear, a second-order slew is an engine change (spec first).",
  "demo/11_amp_envelope":
    "A one-shot by design (a 6 s ramp, `mode: once`), written for the lab's 10 s demo " +
    "render. In the gallery a visitor who presses Play hears 6 s and then silence.",
  "demo/14_chord_reverb":
    "A one-shot by design (an 8 s gate, `mode: once`), written for a 10 s render: in the " +
    "gallery it falls silent after about 12 s.",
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
    "of their resonances. Listen for a lopsided image (headphones).",
  "preset/tidal_drone":
    "As Simplest Choir: low drones (A1, A2) through a large Reverb (size 0.7); the right " +
    "channel is louder. Listen on headphones.",
  "preset/weather_pad":
    "Its Chaos box (period 10 s) moves the filter's cutoff and the echo time, so the level " +
    "breathes by design (loudness range 19 LU). Listen for whether the quiet stretches " +
    "drop out.",
};
