<!-- Study written by an AI agent (2026-12-18) for spec v0.7 and ADR 0021; numbers from lab/scripts/studies/chaos_box.py. Needs owner review. -->

# The Chaos box: ranges, gate rates and melodies

**Numbers from spec v0.7 (Python reference) and the committed `catalog/systems.json`.**

Script: `lab/scripts/studies/chaos_box.py`. Run it from `lab/` with
`caffeinate -is uv run python scripts/studies/chaos_box.py > outputs/chaos_box.md`. It takes
about 15 s on an M1 Pro. Every row is 580 s of a Chaos box (spec §4.12) at fs = 2000 Hz after
a 20 s transient, with `period_s` = 1 s and `threshold` = 0.5 unless stated. Time is in
seconds of audio, so "per 10 s" means "per 10 loops of the attractor".

The questions: do the three outputs use [0, 1] well, how often does the gate fire and how
regular is it, and does "sample one variable when another crosses its section" give a
melody? The answers choose the defaults and the settings of demos 15–17.

## 1. Output ranges

The scaling clip(0.5 + 0.5·(v − μ)/π, 0, 1) uses the catalog's mean μ and robust peak π
(the 99.9th percentile of |v − μ|). It should fill [0, 1] and clip about 0.1% of the time.

| System | u | x: min–max, clipped | y: min–max, clipped | z: min–max, clipped |
|---|---|---|---|---|
| lorenz | 0.52 (default) | 0.00–1.00, 0.09% | 0.00–1.00, 0.10% | 0.00–1.00, 0.12% |
| rossler | 0.51 (default) | 0.08–1.00, 0.11% | 0.00–0.93, 0.10% | 0.48–1.00, 0.10% |
| chua | 0.00 | 0.92–1.00, **91.7%** | 0.00–0.95, 0.12% | 0.00–0.52, **48.1%** |
| chua | 0.48 (default) | 0.00–1.00, 0.10% | 0.00–1.00, 0.10% | 0.00–1.00, 0.10% |
| rikitake | 0.00 | 0.00–0.88, 0.33% | 0.01–0.86, 0.00% | 0.00–0.86, 0.09% |
| rikitake | 0.50 (default) | 0.00–1.00, 0.12% | 0.00–1.00, 0.12% | 0.00–1.00, 0.09% |
| duffing | 0.50 (default) | 0.00–1.00, 0.15% | 0.00–1.00, 0.12% | 0.00–1.00, 0.00% (phase) |

(The full table, with u = 0, ½ and 1 for every system, is in the script's output.)

- At the default parameter every output spans [0, 1] and clips about 0.1% of the time, as
  designed. The formula needs no change.
- **Rössler is lopsided**: z spends most of its time near its floor and spikes rarely (its
  mean is low), so z only covers 0.48–1.0; x and y are skewed the same way, less. This is
  the shape of the attractor, not a scaling error. A user who wants z's full swing can
  still get it through a Quantizer's `low`/`high`.
- **Chua at u = 0 clips 92% of the time on x**: at the low end of α the double scroll
  collapses onto one scroll, so the catalog's tables (computed on the double scroll and
  interpolated) put the whole orbit at one end. The same holds, milder, for Rikitake at
  u = 0. Known and acceptable: the knob's ends are the edges of the chaotic range. Worth a
  note on the box's help page.

## 2. The gate: a Poincaré section at the mean

| System | u | section | rises / 10 s | interval CV | shortest–longest (s) |
|---|---|---|---|---|---|
| lorenz | 0.52 | x | 2.5 | 0.43 | 2.0–11.8 |
| lorenz | 0.52 | y | 3.7 | 0.54 | 0.9–6.7 |
| lorenz | 0.52 | z | 9.7 | 0.18 | 0.6–1.9 |
| rossler | 0.51 | x | 10.0 | 0.09 | 0.8–1.1 |
| rossler | 0.51 | y | 10.0 | 0.12 | 0.7–1.1 |
| rossler | 0.51 | z | 5.5 | 0.49 | 0.9–3.0 |
| chua | 0.48 | x | 1.7 | 0.21 | 2.1–7.3 |
| chua | 0.48 | y | 10.0 | 0.08 | 0.8–1.5 |
| chua | 0.48 | z | 4.5 | 0.55 | 0.7–7.2 |
| rikitake | 0.50 | x | 2.0 | 0.82 | 0.9–24.4 |
| rikitake | 0.50 | y | 5.6 | 1.04 | 0.9–18.7 |
| rikitake | 0.50 | z | 10.3 | 0.08 | 0.8–1.2 |
| duffing | 0.50 | x | 2.6 | 0.43 | 0.7–10.1 |
| duffing | 0.50 | y | 7.9 | 0.36 | 0.4–2.7 |
| duffing | 0.50 | z | 10.0 | 0.00 | 1.0–1.0 |

(CV: standard deviation over mean of the intervals between rises. 0 is a clock.)

Two kinds of section appear, and both are useful:

- **A clock with a wobble** (CV ≤ 0.2): the variable that defines the period. One rise per
  loop, so `period_s` is the beat: Rössler x and y, Chua y, Rikitake z, Lorenz z (slightly
  irregular), and Duffing z (the drive phase: an exact clock, CV 0).
- **An irregular trigger** (CV 0.4–1): a variable that switches between wings or lobes.
  Lorenz x fires once per wing change: 2.5 rises per 10 loops, intervals 2–12 loops. That is
  the Lorenz "drummer". Rikitake x is the most irregular (the dynamo's polarity reversals:
  CV 0.82, gaps up to 24 loops).

**Thresholds away from 0.5** (Lorenz, Rössler, Chua and Rikitake on x at the default u):
moving the plane off the mean makes clocks irregular (Rössler x: CV 0.09 at 0.5, 0.43 at
0.7) and can raise the rate of irregular sections (Lorenz x: 2.6 → 5.9 rises at 0.7, since
the plane then cuts the inner loops of each wing too). Duffing z does not care (a ramp
crosses every level once per loop). So the `threshold` knob is a good "density and
irregularity" control, and 0.5 is the right default: it gives each system's cleanest
section.

## 3. The Poincaré map as a melody

Patch: `x → Sample & hold.in`, `gate (section y) → Sample & hold.gate`, `→ Quantizer`
(defaults: A minor pentatonic over A2–A4 inside A1–A5).

| System | sampled x: min–max | distinct notes (defaults) |
|---|---|---|
| lorenz | 0.04–0.58 | 7 |
| rossler | 0.60–0.94 | 4 |
| chua | 0.05–0.79 | 9 |
| rikitake | 0.22–0.54 | 4 |
| duffing | 0.00–0.82 | 8 |

- **A design catch, solved by the patch, not by renaming:** sampling x when the *x* gate
  rises always gives x ≈ threshold (the gate rises exactly when x crosses it), so every
  note is the same. Sampling one variable at another's section is what gives a melody:
  with the y section, x is sampled near its successive maxima, which is the classical
  Poincaré (or Lorenz) return map.
- Lorenz, Chua and Duffing give 7–9 notes with the defaults. Rössler and Rikitake sample a
  narrow band (0.60–0.94 and 0.22–0.54): 4 notes. Setting the Quantizer's `low` and `high`
  to stretch that band fixes it. Demo `16_endless_melody` uses Rössler with `low` = 1 and
  `high` = 0 (upside down) over A2–A6 and gets 9 notes (48–72), with the shape of the
  return map audible as phrases.

## 4. Four more systems (ADR 0029)

The same script with `CHAOS_SYSTEMS=moorespiegel,aizawa,rucklidge,sprottjerk` (same settings,
catalog with the four new entries). Every output fills its range with 0.05–0.16% clipped,
except Sprott's jerk, whose outputs are lopsided (x 0.23–1.00, y 0.00–0.85, z 0.00–0.70,
at every knob position) and Rucklidge's z (0.12–1.00).

The gate at the default knob, threshold 0.5 (rises per 10 s / interval CV):

| System | x | y | z |
|---|---|---|---|
| Moore–Spiegel | 9.8 / 0.13 | 10.0 / 0.08 | 29.0 / 0.18 |
| Aizawa | **10.0 / 0.00** | **10.0 / 0.00** | 2.5 / 0.05 |
| Rucklidge | 6.3 / 0.25 | 3.6 / 0.31 | 9.9 / 0.19 |
| Sprott's jerk | 10.0 / 0.05 | 10.0 / 0.04 | 10.0 / 0.02 |

- **Aizawa's x and y sections are perfect clocks** (CV 0.00 at u = 0.48 and 1): the angle
  turns at exactly d, so x crosses its mean once per turn. At u = 0 they turn irregular
  (9.1 rises per 10 s, CV 0.44), because there the radius sometimes collapses to the axis.
- Moore–Spiegel's z fires three times per loop. Rucklidge's y fires once per flip of the
  rolls' direction, the most irregular trigger of the four. Sprott's jerk is a clock on every
  section.
- **Melodies** (x sampled at the y section, default Quantizer): Moore–Spiegel 5 notes,
  Aizawa 6, Rucklidge 5, Sprott's jerk 2 (x sampled in 0.25–0.25: its return map is almost a
  point). Sprott's jerk is a poor melody source.

These numbers fill the Chaos box face's section hints (`SECTION_TABLE` in
`apps/web/src/ui/playing.ts`).

## Decisions taken from these numbers

- **Defaults kept**: `period_s` = 1 s, `section` = x, `threshold` = 0.5, the scaling
  formula, the hysteresis of 0.01. Section x is the most "chaotic sounding" default for
  Lorenz (the one a beginner meets first): a gate that fires irregularly.
- **Demo settings**: the Lorenz drummer (`15_lorenz_drummer`) needs `period_s` ≈ 0.1 s: with
  section x that gives about 2.5 hits per second, intervals 0.14–0.87 s (32 hits in 16 s in
  the render). (Reworked after listening, ADR 0044: `period_s` 0.06 s, about 4 hits a
  second, decay 0.74, the drum A2 at Tonality 0.6, and no z → param cable; −17.6 LUFS.)
  Demo 16 uses Rössler, section y, `period_s` 0.4 s (a note every 0.4 s, 50
  notes in 20 s). Demo 17 uses a slow Lorenz (`period_s` = 6 s) whose x, y and z move a
  filter, a delay time and a voice's parameter.
- **For the help pages (gap)**: say which sections are clocks and which are triggers, per
  system (the table in section 2), and warn that Chua and Rikitake at the knob's low end
  collapse to one side.
