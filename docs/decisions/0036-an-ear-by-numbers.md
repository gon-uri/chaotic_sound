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
