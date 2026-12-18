# 0036. An ear by numbers: the preset audit, a loudness window and a listening booth

- Status: Proposed
- Date: 2026-12-18

## Context

Three batches of work were done by agents who cannot hear. About fifty presets and demos,
six lesson patches and four new systems had never been listened to. The only automatic
check (`test/presets.test.ts`) asked that a preset be finite, below the soft-clip knee and
louder than −40 dBFS over two seconds. The owner will listen; this decision is about
making that pass short, and about catching by measurement what an ear would catch in the
first second: silence, clipping, clicks, a level that jumps between presets, a note out of
tune.

## Decision

### The audit: `npm run audit`

`apps/web/scripts/audit/` (Node runs the `.ts` files directly; no dependency added):

- `render.ts`: collects every patch of `apps/web/src/presets/patches/`,
  `apps/web/src/lessons/patches/` and `examples/patches/`, and renders it with the engine
  core as the editor would play it: the editor's mute switches (`ui.muted`) applied with
  the engine's performance mute (spec §6). A patch with a Keyboard box that is silent for
  its first 2 s *waits for keys* and is played the key phrase.
- `measure.ts`: pure measurements of a stereo render (shared with the guard test).
- `flags.ts`, `notes.ts`: the flags and their thresholds; hand-written findings.
- `figures.ts`: the pictures (SVG, the spectrogram a tiny PNG made with Node's zlib).
- `audit.ts`: writes `docs/studies/preset-audit.md`, `docs/figures/audit/` (one SVG per
  patch and the loudness chart, 0.9 MB in all) and `apps/web/src/booth/audit.json`.

**Length: 30 s at 48 kHz.** It covers one whole cycle of every modulator and Chaos clock in
the patches except three (40, 40 and 60 s), six bars of the key phrase, and lets a level
that dies or swells show. 20 s would miss the 24 s cycles; 60 s would double the run
(3.7 min now) for three patches. A second render with chunks of 128 instead of 512 checks
determinism and chunk-size independence at once (spec §6).

**The key phrase** (`apps/web/src/booth/phrase.ts`, shared with the booth so that the owner
hears what was measured): A3 C4 E4 D4 C4 G4 F4 E4, 0.45 s apart, each held 0.4 s, the
last three legato (a Keyboard's glide is heard), E4 held to 4.2 s, then 0.8 s of release;
repeated every 5 s.

**Measurements**:

- peak, samples over the soft-clip knee (0.9) and at full scale, non-finite samples;
- integrated loudness after ITU-R BS.1770-4, implemented in full (the Recommendation's
  48 kHz K-weighting coefficients, 400 ms blocks every 100 ms, gates at −70 LUFS and −10
  LU), checked on a 1 kHz sine at 0 dBFS in one channel (−3.00 LUFS; the standard says
  −3.01); the loudness range after EBU Tech 3342; the momentary loudness as the level
  curve; the loudness of the last third minus the first (dies or swells);
- DC offset; silence on 50 ms windows under −60 dBFS (time to the first sound, the share
  of silent windows, the longest silence after the first sound);
- clicks (below); left/right balance and correlation; the spectral centroid and the
  share of power above 16 kHz (Welch, 32768-point Hann);
- pitch, for patches with exactly one Dynamical box whose pitch no cable moves (no
  Keyboard, no Ring modulator): the strongest bin within ±1.5 semitones of the note, its
  ±10 % power centroid (the lab's tuning estimator, `docs/math/tuning.md` §2) and its
  prominence (power within ±3 %);
- render time over real time, and determinism.

**Clicks.** A click is a break of the waveform. On the second difference
c[n] = x[n+1] − 2x[n] + x[n−1], a click is a kink above 0.005 that is more than 8 times the
RMS of the kinks within ±10 ms (its own ±2 samples left out) and more than 4 times every
kink two and three samples away. A first version on the first difference (a jump 6 times
the local jumps) flagged the steep but smooth reversals of Rikitake at 880 Hz in
`09_pitch_glide` (25 events) and could not see a 0.1 step on a 220 Hz sine; the second
difference finds the step and ignores the reversals. The isolation test removes the sharp
smooth turns of `21_captured` (112 events without it).

### Flags: few, and each one means "listen to this"

The thresholds (`flags.ts`) were tuned on the first full run so that a flag is rare: 18
of 56 patches flagged in that run, by about a dozen distinct causes. A rule that fired on
healthy patches was moved: the pitch flag needs a prominence of 0.3 (the drums' broad
spectra read −116 cents at 0.21); the high-frequency and DC rules never fired and stay as
guards. A long silence (over 3 s) also makes the level "die" and "swing", so a gap flag
silences those two (one cause, one flag). The list is sorted by the sum of the flags' weights (silence, non-determinism and
non-finite samples first, then clipping and clicks, then level and timing), then by
distance from the loudness target.

### The loudness window: −16 LUFS ± 2.5 LU, for the editor's presets

- **Why integrated loudness.** BS.1770 is what broadcasters and streaming services level
  by, and it follows the ear far better than peak or RMS (the K-weighting discounts the
  bass, the gating ignores the pauses).
- **Why −16.** The presets' median was −15.3 LUFS. −16 is the level Apple Music and many
  podcast guidelines normalize to (AES TD1004 recommends −16 to −20 for streams), so the
  app sits with other web audio, and it leaves the sustained presets 6–10 dB of peak
  headroom under the soft-clip knee (their peak-to-loudness ratio is 6–13 dB).
- **Why ± 2.5 LU.** About 1 LU is the smallest step listeners notice; streaming services
  hold their programmes within about ±1–2 LU; synthetic, very different timbres measured
  by one weighting curve are not more exact than about ±2 LU. ± 2.5 lets every sustained
  preset reach the window with its Output volume alone, and keeps the gallery's
  neighbours within 5 LU of each other.
- **What it does not cover.** Percussive and sparse presets (peak-to-loudness ratio 16–24
  dB) cannot reach −18.5 without passing the knee or changing their sound: there is no
  gain stage above 1 (Output volume, Sum gain, a voice's amp and the Envelope all stop at
  unity). They are listed by name in the guard test (`QUIET_BY_DESIGN`), with the reason,
  for the owner to decide.
- **The demos** (`examples/patches/`) are louder (median −9.9 LUFS): the lab writes them
  with Output volume 1.0 and one full-level voice. The gallery shows them after the
  presets, so the level jumps by 6 LU there. Bringing them into the window is a change of
  `lab/scripts/render_demos.py` (Output volume about 0.45–0.55), which owns those files.

### The fixes (Output volume only)

| Preset | Before | After | Change |
|---|---|---|---|
| simplest_choir | −12.4 LUFS | −15.4 | Output volume 0.8 → 0.65 (−3.0 dB) |
| captured_choir | −13.3 | −14.8 | Output volume 1 → 0.9 (−1.5 dB) |
| rocking_rolls | −18.7 | −16.4 | Output volume 0.85 → 1 (+2.3 dB) |
| weather_pad | −18.5 | −16.6 | Output volume 0.75 → 0.86 (+2.0 dB) |

(Values of the 30 s audit; the report has the final numbers.) No preset clipped, started
late or carried DC, so nothing else changed. Five stay under the window by design:
`play_me`, `clock_and_trigger`, `dynamo_drummer`, `melody_and_weather`, `pendulum_swing`.

### The guard: `apps/web/test/presetLevels.test.ts`

Every file of `presets/patches/` (found by the same `import.meta.glob` as the gallery, so a
new preset is checked without a list), rendered 8 s (with the key phrase if it waits for
keys): not silent, peak under the knee, integrated loudness within the window widened by
1 LU on each side (8 s of a slow patch is not its 30 s loudness: `captured_choir`, whose
coupling rises over 40 s, reads −18.4 at 8 s and −14.8 at 30 s), the first sound within
1 s unless it waits for keys, no DC. The failure messages are instructions ("turn its
Output volume down by about 3.0 dB (0.80 → 0.65)"), computed from the spec's volume curve.
It runs in about 11 s.

### The listening booth: `?booth` (development only)

`apps/web/src/booth/`, mounted by one guarded dynamic import in `main.tsx`
(`import.meta.env.DEV && ?booth`; the editor does not start). The production build is
checked to contain none of it (no booth chunk, no "Listening booth" string). It uses the
editor's own store and audio bridge: the real engine, the real catalog with each system
loaded on demand (ADR 0032), `?mute` respected. Every patch in the audit's order with its
picture, numbers, flags and the hand-written note; Space plays or stops, J/K or the arrows
move (and keep playing), N or Enter goes on and plays, 1/2/3 give the verdict fine / fix
/ drop, E focuses the note, X exports the notes as Markdown (to fix, to drop, fine, not
heard) to copy or download. Verdicts live in `localStorage` (`chaotic-sound.booth.v1`).
A patch the audit has not seen yet is listed last, so a stale audit never hides one. A
patch that waits for keys is played the audit's phrase, bar after bar.

## Consequences

- A new preset must pass the guard test; its message says what to change.
- The report and the pictures are regenerated by `npm run audit` (about 4 minutes); they
  are not checked by `npm test` (too slow), so they can go stale: the booth then lists the
  new patches last, unmeasured.
- Playing a patch in the booth replaces the editor's saved patch (as opening a preset
  does).
- Everything here measures; nothing judges whether a patch is beautiful.

## Alternatives considered

- **A simplified loudness (RMS with an A-weighting)**: no simpler to write than the
  BS.1770 biquads, and not a standard anyone could check against.
- **Peak normalization** of the presets: makes the percussive presets as loud as the pads
  by peak and therefore far quieter by ear, the opposite of a level gallery.
- **A wider window (± 4 LU)**: every preset but the percussive ones would pass untouched,
  and the gallery would still jump by 8 LU between neighbours.
- **Raising the quiet percussive presets** by a longer decay or a higher sustain: louder,
  but a different sound; that is the owner's decision, not a level fix.
- **The booth as a separate Vite entry (`booth.html`)**: cleaner isolation, but a second
  HTML entry enters the production build unless the config learns about modes; one
  guarded import is smaller.
- **The audit inside `npm test`**: 4 minutes; the 11 s guard test covers what must never
  regress.

## Addendum: the demos

*Batch 4, agent D. The demos of `examples/patches/` are written by the lab
(`lab/scripts/render_demos.py`) and are golden fixtures, so they were fixed at the source and
their golden files regenerated (spec, catalog and engines untouched).*

### The rule

Every demo the gallery shows (all of `examples/patches/`) is held to the presets' rules:
loudness within −16 LUFS ± 2.5 (30 s), no sample past the soft-clip knee, sound within the
first second unless it waits for keys, and no long silence in a 30 s listen. The guard test
(`apps/web/test/presetLevels.test.ts`) now renders the presets and the demos (8 s each, the
window widened by 1 LU, as before; 58 tests, about 22 s); a failing demo's message points to
`render_demos.py`. Exceptions are listed by name with the reason in `QUIET_BY_DESIGN`.

### The means, mildest first

1. **The Output volume** for every demo out of the window: the value that puts it at
   −16 LUFS over 30 s, by the spec's volume curve (gain = volume^1.661). The nine
   `01_voice_*` demos share one value, 0.63, so the voices keep their real differences of
   level (−17.0 … −15.3 LUFS) and still compare honestly. Demos already inside the window
   (`12`, `13`, `17`, `18`, `20`, `23`) were not touched.
2. **Envelope times written as seconds.** The Envelope's knobs are positions
   (T = 0.001·10000^u, spec §4.11). Every Envelope and every other knob with a nonlinear time
   or frequency mapping was checked against its demo's description:
   - `22_noise_or_chaos`: lead decay/release 0.35 and hi-hat 0.15 were 25 ms and 4 ms
     ticks; the chaotic melody, the point of the demo, peaked at 0.10 under a full-level bass
     (lead RMS 0.005). Now 0.636 (0.35 s) and 0.544 (0.15 s): lead RMS 0.038, peaks 0.38.
   - `16_endless_melody`: attack 0.15, decay 0.5, release 0.5 (4 ms, 100 ms, 100 ms: four
     round numbers in seconds) left the melody at sustain 0.3, −25 LUFS at Output volume 1
     with no gain stage left. Read as seconds (0.544, 0.675, 0.675): −15.7 LUFS with no other
     change, which is strong evidence it was meant so. Each note now swells in 150 ms and
     dies in 0.5 s, still one note per loop of the orbit.
   - Checked and right as knobs: `15_lorenz_drummer`'s hit (decay 0.6 = 251 ms, the default;
     its "decay 0.25" is the Reverb's, T60 0.95 s, which cannot be read as seconds since the
     Reverb's shortest T60 is 0.3 s), `18_keyboard_voice` (default Envelope; glide 0.2 = 7 ms,
     which its "try this" asks the visitor to raise), the Delay times of `13` (0.64 =
     385 ms, as its description says) and `16` (0.62 = 343 ms), the Reverb decays of `14`
     (0.8 = 12 s, as described), `16` (4.8 s) and `20` (3 s), and the Filter cutoffs (all
     driven by cables). Modulator and Chaos periods are in seconds by the spec.
3. **A slow repeat for the one-shots**, which kept what they teach:
   - `11_amp_envelope` teaches the perceptual amp curve (a linear ramp on amp fades evenly
     to silence). The 6 s ramp now loops: the even fade is heard every 6 s instead of once.
   - `14_chord_reverb` teaches a long reverb tail. Its gate is now a 16 s square loop:
     8 s of chord, 8 s of tail (about 40 dB of a 12 s T60), again. (Its gallery text
     already said "held for eight seconds"; the old patch held it four.)
   The descriptions of both in `apps/web/src/presets/meta.ts` and `meta.es.ts` say so.

Left as they are:

- `15_lorenz_drummer` (−28.6 LUFS): one percussive Chua voice at amp 1 and Output volume 1,
  peaks 18 dB over its loudness. Its Envelope is right; a longer hit (decay 0.75 = 562 ms)
  reaches only −21.4. Excused by name, like the preset `dynamo_drummer`.
- `04_chua_square`'s small corners at the square's edges (the parameter smoother, see the
  audit note): the demo is about the abrupt switch, and a softer modulator shape would hide
  it. Only its level changed.

### Before and after (30 s, the audit's measure)

| Demo | What it teaches | Before LUFS / peak | After LUFS / peak | Change |
|---|---|---|---|---|
| 01_voice_* (9) | each system alone at A3, default knob | −10.4 … −8.6 / ≤ 0.72 | −17.0 … −15.3 / ≤ 0.33 | Output volume 1 → 0.63 |
| 02_owner_example | LFOs on a param and on an amp, mixed | −11.7 / 0.74 | −16.0 / 0.45 | volume 0.9 → 0.67 |
| 03_lorenz_sweep_free | without pitch lock the pitch drifts with the knob | −10.0 / 0.85 | −16.0 / 0.42 | volume 1 → 0.66 |
| 03_lorenz_sweep_locked | pitch lock keeps the note across the range | −9.9 / 0.87 | −15.9 / 0.44 | volume 1 → 0.66 |
| 04_chua_square | a square wave flips Chua between the ends of its range | −9.5 / 0.62 | −16.0 / 0.29 | volume 1 → 0.64 |
| 05_duffing_drive | a slow LFO on the drive amplitude | −12.0 / 0.70 | −15.9 / 0.44 | volume 1 → 0.76 |
| 06_chaotic_chord | five systems in one chord | −12.0 / 0.76 | −16.0 / 0.48 | volume 0.9 → 0.68 |
| 07_twins | sensitive dependence: two equal voices part | −10.0 / 0.76 | −16.0 / 0.38 | volume 1 → 0.66 |
| 09_pitch_glide | the pitch input over four octaves | −9.5 / 0.74 | −16.0 / 0.35 | volume 1 → 0.64 |
| 10_control_sum | a Control Sum adds two LFOs on one knob | −9.7 / 0.62 | −15.9 / 0.30 | volume 1 → 0.65 |
| 11_amp_envelope | the perceptual amp curve: an even fade | −15.0 / 0.53, 81 % silent | −15.1 / 0.62, 4 % silent | ramp loops (was once) |
| 14_chord_reverb | a long reverb tail after the chord stops | −14.1 / 0.75, 59 % silent | −15.9 / 0.53, 1 % silent | 16 s square loop (was 8 s once), volume 0.9 → 0.73 |
| 16_endless_melody | a Poincaré map as a melody | −25.3 / 0.31 | −15.7 / 0.59 | Envelope times as seconds |
| 19_two_become_one | identical synchronization, in and out | −9.0 / **0.921** | −15.9 / 0.42 | volume 1 → 0.62 |
| 21_captured | a strong pull replaces the follower's note | −9.9 / 0.73 | −15.9 / 0.37 | volume 1 → 0.66 |
| 22_noise_or_chaos | noise and chaos as two melodies, one clock | −13.8 / 0.56 | −16.0 / 0.60 | Envelope times as seconds, volume 1 → 0.85 |
| 24_route_to_chaos | period doubling into chaos on one ramp | −12.2 / 0.41 | −16.0 / 0.26 | volume 0.9 → 0.69 |
| 25_huygens_clocks | two cycles pull each other into step | −10.3 / 0.46 | −15.9 / 0.24 | volume 0.9 → 0.61 |
| 26_who_gives_way | the voice pulled less sets the common pitch | −8.8 / 0.44 | −15.9 / 0.19 | volume 0.9 → 0.55 |

Median of the demos: −10.0 → −15.9 LUFS. Unchanged: `12_filter_sweep` −15.3,
`13_ping_pong_echo` −16.5, `15_lorenz_drummer` −28.6 (excused), `17_one_orbit_three_hands`
−16.6, `18_keyboard_voice` −17.2 (played), `20_leader_and_choir` −15.0, `23_ring_of_two`
−15.0. The demos' golden files changed (patch, prefix, statistics); no fixture (`f*`) did.

### Two measurements the audit left open

- **Lorenz reads about +10 cents** (the voice demo, the lesson `in_tune`). Not the tuning
  table, not the estimator, hardly the register: it is the tonality mix at intermediate
  settings, as ADR 0015 already recorded. Six seeds, 30 s, the lab's estimator and the
  audit's (which agree within 0.3 cents): at A3, +0.7 cents raw (tonality 0, inside
  tuning.md's +0.7 … +1.4), +8.8 at the default 0.3, +9.5 at 0.5 (`in_tune`'s setting),
  +4.6 at 0.7, +0.8 at 1; at A4 +0.8 raw and +8.9 at 0.3; at A2 +0.4 raw and +5.5 at 0.3.
  Nothing to rebuild in the catalog. If the lesson about tuning should read in tune, its
  voice wants tonality 0 or 1 (a lessons change).
- **The Reverb's lopsided drones** are a property of the design: a steady tone's
  left/right balance through a static FDN with decorrelated outputs is a random draw with a
  spread of about 7 dB at every frequency, and no choice of output signs changes that
  (6.7–8.5 dB over all 21 pairs of Hadamard rows) except a mono tail. Evening it out needs
  modulated line lengths or one tail with an all-pass decorrelator: spec changes that would
  change every golden file with a Reverb, not made. `docs/studies/reverb-balance.md`.
