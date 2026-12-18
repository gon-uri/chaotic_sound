# The Reverb's left/right balance for steady tones

*Batch 4, agent D (demos). Script: `lab/scripts/studies/reverb_balance.py` (Python reference
engine, 48 kHz). Context: ADR 0036 and its addendum.*

## The question

The preset audit found two drones through the Reverb 4–5 dB louder on the right
(`simplest_choir` −5.1 dB, `tidal_drone` −4.0 dB, left over right), while broadband sound
through the same Reverb is balanced within 0.2 dB. Is that a property of the design (spec
§4.9), and would a small change of constants even it out?

## What a steady tone hears

A steady sine at frequency f through a linear network comes out scaled by the network's
transfer function at that one frequency. For the Reverb's wet signal the left and right
outputs are two different sums of the same eight lines (output signs τ_L and τ_R, rows 1
and 2 of the Hadamard matrix), so they have two different transfer functions H_L(f) and
H_R(f). A sine hears D(f) = 20·log10|H_L(f)/H_R(f)|; broadband sound hears the average power
over many frequencies.

![The two channels' responses and their difference, 50–70 Hz](../figures/reverb_balance.png)

Between 50 and 70 Hz each channel has a resonance about every 2 Hz (8 lines of 40–80 ms:
the modes are 1/Σ delays ≈ 2 Hz apart, each about 0.7 Hz wide at T60 = 3 s), and the two
channels' resonances fall in different places. D swings by ±20 dB within a few hertz.

## Numbers

**Per octave band** (wet signal; mean of D / its standard deviation / the |D| that 10 % of
sines exceed / the band's power balance, all dB):

| Setting | 63 Hz | 126 Hz | 252 Hz | 1 kHz | 4 kHz |
|---|---|---|---|---|---|
| default (size 0.5, decay 0.5) | −1.2 / 8.3 / 14.1 / −1.2 | +1.5 / 7.2 / 12.0 / +1.5 | +0.1 / 7.0 / 12.1 / +0.2 | −0.3 / 6.8 / 11.3 / +0.1 | −0.0 / 6.7 / 10.9 / +0.0 |
| `simplest_choir` (decay 0.55) | −1.2 / 7.9 / 13.9 / −1.0 | +1.3 / 7.4 / 12.2 / +1.5 | +0.0 / 6.9 / 11.8 / +0.2 | −0.2 / 6.8 / 11.3 / +0.1 | +0.0 / 6.7 / 10.9 / +0.0 |
| `tidal_drone` (size 0.7, decay 0.6) | −0.2 / 7.9 / 13.1 / −0.2 | +1.5 / 7.3 / 12.3 / +1.3 | −0.7 / 6.7 / 11.0 / +0.1 | −0.0 / 7.1 / 11.8 / +0.0 | −0.1 / 6.8 / 11.0 / +0.1 |

- **The spread is the same at every frequency**: about 7 dB, close to the 7.9 dB of two
  independent random rooms (|H|² exponential, the dB ratio logistic). It is not a low-
  frequency fault; a steady low drone just has few partials to average over, and the
  sustained tonal patches are the low drones.
- **There is no real bias**: the band means are within ±1.5 dB, at 63 and 126 Hz only
  (a band holds about 20–40 modes there), and the band power balance follows them. Broadband
  sound is balanced.

**Steady sines** (amplitude 0.25, both channels, the default Reverb; measured after 5 s):

| Tone | predicted wet D | measured wet D | measured at mix 0.35 |
|---|---|---|---|
| 55 Hz | −15.9 | −15.9 | +0.9 |
| 110 Hz | −4.2 | −4.2 | −7.1 |
| 220 Hz | +2.0 | +2.0 | +2.5 |
| 440 Hz | −0.8 | −0.8 | −0.1 |
| 880 Hz | +0.2 | +0.2 | +0.1 |
| 1760 Hz | −0.1 | −0.1 | −0.2 |

The impulse responses predict the sines exactly. At the presets' mix (0.35) the dry signal
adds coherently to the wet one (it is the same sine), with a phase that differs per channel:
the imbalance can grow (110 Hz: −4.2 → −7.1 dB) as well as shrink (55 Hz: −15.9 → +0.9).

**Other output signs** (every pair of Hadamard rows 1–7; the default setting, 40 Hz–1 kHz):
the spread of D is 6.7–8.5 dB for all 21 pairs; the spec's pair (1, 2) is among the lowest
(6.8 dB) and keeps a small positive correlation of the two tails (+0.19). Only a mono tail
(τ_R = τ_L) balances a sine, and it has no width.

## Answer

It is a property of the design, not of its constants: a static FDN whose two outputs are
decorrelated (what makes the tail wide) gives each steady tone a random left/right balance,
with a spread of about 7 dB at every frequency. No other choice of signs, lengths or gains
evens it out without making the tail mono. The 4–5 dB of `simplest_choir` and
`tidal_drone` are ordinary draws.

The changes that would even it out are changes of design (spec §4.9 first, then both
engines and every golden file with a Reverb), not of constants:

1. **Modulated line lengths** (as in Dattorro's plate and most hardware reverbs): a slow,
   different wobble of a few samples on each line moves the modes by more than their width,
   so a steady tone's balance wanders and averages out over a second or so. The usual
   remedy; it also softens the metallic ring of a static FDN on pure tones. It costs a
   fractional-delay read per line.
2. **One tail and an all-pass decorrelator**: compute one wet signal and give the right
   channel that signal through a chain of all-passes. The magnitudes are then equal at every
   frequency (D = 0 exactly), with less width than two independent taps.

Neither is made here: either would change every golden vector that uses the Reverb. Until
then a preset with a steady low drone can take a lower Reverb mix, or a voice with more
partials, to average the draws.
