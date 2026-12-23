"""Render the Phase 1 demo patches to WAV, with spectrograms and a measurement report.

Usage (from ``lab/``)::

    uv run python scripts/render_demos.py

Writes the patch files to ``../examples/patches/`` (committed: they double as cross-engine
test fixtures) and the audio, plots and ``report.md`` to ``outputs/demos/`` (not committed).

The editor's gallery shows these demos beside its presets, so each demo's Output volume puts
it in the presets' loudness window, −16 LUFS ± 2.5 measured over 30 s (ADR 0036, "Addendum:
the demos"; `apps/web/test/presetLevels.test.ts` holds them there). A demo that changes
level must be measured again: `npm run audit -- --only demo/<name>` from the repository root.
"""

from __future__ import annotations

import time
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

from chaotic_sound.analysis.spectrum import measure_pitch
from chaotic_sound.blocks import Dynamical
from chaotic_sound.catalog import load_default_catalog
from chaotic_sound.patch import KeyEvent, Patch
from chaotic_sound.pitch import cents_between, note_to_hz
from chaotic_sound.systems import systems_for
from chaotic_sound.wav import write_wav

LAB = Path(__file__).resolve().parents[1]
OUT = LAB / "outputs" / "demos"
PATCHES = LAB.parent / "examples" / "patches"
FS = 48_000


@dataclass
class Demo:
    """A named patch, its render length and a one-line description."""

    name: str
    description: str
    seconds: float
    build: Callable[[], Patch]


VOICE_VOLUME = 0.63
"""The Output volume of every ``01_voice_*`` demo: one value, so the voices keep their real
differences in level; it puts them at −16 LUFS ± 1 (the presets' window, ADR 0036)."""


def voice(system: str, note: str = "A3", volume: float = VOICE_VOLUME) -> Callable[[], Patch]:
    def build() -> Patch:
        p = Patch()
        p.add_block("dynamical", "osc", system=system, note=note)
        p.add_block("output", "out", volume=volume)
        p.connect("osc.out", "out.in")
        return p

    return build


def sprott_walk() -> Patch:
    """Sprott's jerk, walking its route to chaos and back (the ``01_voice_sprottjerk`` demo).

    At its default knob this voice is nearly a pure tone (the autocorrelation ten periods
    later is 0.96, Lorenz 0.52, across the whole chaotic range 0.83–1.0), so the one demo of
    the simplest chaotic flow sounded like the least chaotic voice. Here a slow sine (24 s)
    moves the knob of the route range (spec v0.9): one loop, two loops (an octave below
    appears), four, then chaos, and back. Tonality 0: the raw attractor.
    """
    p = Patch()
    p.add_block("modulator", "walk", shape="sine", period_s=24.0)
    p.add_block("dynamical", "osc", system="sprottjerk", range="route", tonality=0.0)
    p.add_block("output", "out", volume=VOICE_VOLUME)
    p.connect("walk.out", "osc.param")
    p.connect("osc.out", "out.in")
    return p


def owner_example() -> Patch:
    """Build the owner's first idea: LFOs on a Rössler parameter and a Lorenz amplitude."""
    p = Patch()
    p.add_block("modulator", "lfo_param", shape="sine", period_s=8.0)
    p.add_block("modulator", "lfo_amp", shape="triangle", period_s=4.0)
    p.add_block("dynamical", "rossler", system="rossler", note="A3")
    p.add_block("dynamical", "lorenz", system="lorenz", note="E3")
    p.add_block("sum", "mix", gain=0.8)
    p.add_block("output", "out", volume=0.67)
    p.connect("lfo_param.out", "rossler.param")
    p.connect("lfo_amp.out", "lorenz.amp")
    p.connect("rossler.out", "mix.in")
    p.connect("lorenz.out", "mix.in")
    p.connect("mix.out", "out.in")
    return p


def lorenz_sweep(pitch_lock: bool) -> Callable[[], Patch]:
    def build() -> Patch:
        p = Patch()
        p.add_block("modulator", "ramp", shape="ramp_up", period_s=20.0, mode="once")
        p.add_block("dynamical", "lorenz", system="lorenz", note="A3", pitch_lock=pitch_lock)
        p.add_block("output", "out", volume=0.66)
        p.connect("ramp.out", "lorenz.param")
        p.connect("lorenz.out", "out.in")
        return p

    return build


def chua_square() -> Patch:
    """Square modulator: Chua jumps between the bottom and the top of its range."""
    p = Patch()
    p.add_block("modulator", "sq", shape="square", period_s=3.0)
    p.add_block("dynamical", "chua", system="chua", note="D3")
    p.add_block("output", "out", volume=0.64)
    p.connect("sq.out", "chua.param")
    p.connect("chua.out", "out.in")
    return p


def duffing_drive() -> Patch:
    p = Patch()
    p.add_block("modulator", "lfo", shape="sine", period_s=12.0)
    p.add_block("dynamical", "duffing", system="duffing", note="G2")
    p.add_block("output", "out", volume=0.76)
    p.connect("lfo.out", "duffing.param")
    p.connect("duffing.out", "out.in")
    return p


def chord() -> Patch:
    """Build a 'chaotic chord' (A major over two octaves, all five systems), LFO on Lorenz."""
    p = Patch()
    p.add_block("modulator", "lfo", shape="triangle", period_s=10.0)
    p.add_block("dynamical", "rossler", system="rossler", note="A2", amp=0.9)
    p.add_block("dynamical", "chua", system="chua", note="E3", amp=0.8)
    p.add_block("dynamical", "lorenz", system="lorenz", note="A3", amp=0.8)
    p.add_block("dynamical", "rikitake", system="rikitake", note="C#4", amp=0.7)
    p.add_block("dynamical", "duffing", system="duffing", note="E4", amp=0.7)
    p.add_block("sum", "mix", gain=0.6)
    p.add_block("output", "out", volume=0.68)
    p.connect("lfo.out", "lorenz.param")
    for src in ("rossler", "chua", "lorenz", "rikitake", "duffing"):
        p.connect(f"{src}.out", "mix.in")
    p.connect("mix.out", "out.in")
    return p


def pitch_glide() -> Patch:
    """Pitch input: a slow triangle sweeps Rikitake from A1 to A5 and back (pitch lock on)."""
    p = Patch()
    p.add_block("modulator", "glide", shape="triangle", period_s=12.0)
    p.add_block("dynamical", "rikitake", system="rikitake", pitch_min="A1", pitch_max="A5")
    p.add_block("output", "out", volume=0.64)
    p.connect("glide.out", "rikitake.pitch")
    p.connect("rikitake.out", "out.in")
    return p


def control_sum_vibrato() -> Patch:
    """Control Sum: a slow sine plus a fast small sine on Chua's parameter."""
    p = Patch()
    p.add_block("modulator", "slow", shape="sine", period_s=8.0)
    p.add_block("modulator", "fast", shape="triangle", period_s=0.25)
    p.add_block("control_sum", "both", gain=0.6)
    p.add_block("dynamical", "chua", system="chua", note="E3")
    p.add_block("output", "out", volume=0.65)
    p.connect("slow.out", "both.in")
    p.connect("fast.out", "both.in")
    p.connect("both.out", "chua.param")
    p.connect("chua.out", "out.in")
    return p


def amp_envelope() -> Patch:
    """Perceptual amp curve: a looping 6 s ramp-down on Lorenz amp fades evenly to silence.

    The ramp loops (it was a one-shot written for a 7 s render; in the gallery it fell
    silent after 6 s): each fade starts again at full level, so the even fade is heard every
    6 s (ADR 0036 addendum).
    """
    p = Patch()
    p.add_block("modulator", "env", shape="ramp_down", period_s=6.0)
    p.add_block("dynamical", "lorenz", system="lorenz", note="D3")
    p.add_block("output", "out", volume=1.0)
    p.connect("env.out", "lorenz.amp")
    p.connect("lorenz.out", "out.in")
    return p


def twins() -> Patch:
    """Two identical Rössler boxes (different seeds): in unison, then chaos pulls them apart."""
    p = Patch()
    p.add_block("dynamical", "twin_a", system="rossler", note="A3")
    p.add_block("dynamical", "twin_b", system="rossler", note="A3")
    p.add_block("sum", "mix", gain=0.6)
    p.add_block("output", "out", volume=0.66)
    p.connect("twin_a.out", "mix.in")
    p.connect("twin_b.out", "mix.in")
    p.connect("mix.out", "out.in")
    return p


def filter_sweep() -> Patch:
    """Filter: a slow triangle sweeps a resonant low-pass over a Chua voice (20 Hz … 20 kHz)."""
    p = Patch()
    p.add_block("modulator", "sweep", shape="triangle", period_s=8.0)
    p.add_block("dynamical", "chua", system="chua", note="A2")
    p.add_block("filter", "filter", mode="lowpass", resonance=0.7)
    p.add_block("output", "out", volume=1.0)
    p.connect("sweep.out", "filter.cutoff")
    p.connect("chua.out", "filter.in")
    p.connect("filter.out", "out.in")
    return p


def ping_pong_echo() -> Patch:
    """Delay: Lorenz plucks (a falling ramp on amp every 2.4 s) bounce left and right."""
    p = Patch()
    p.add_block("modulator", "pluck", shape="ramp_down", period_s=2.4)
    p.add_block("dynamical", "lorenz", system="lorenz", note="A3")
    p.add_block("delay", "echo", time=0.64, feedback=0.6, mix=0.45, ping_pong=True)
    p.add_block("output", "out", volume=1.0)
    p.connect("pluck.out", "lorenz.amp")
    p.connect("lorenz.out", "echo.in")
    p.connect("echo.out", "out.in")
    return p


def chord_reverb() -> Patch:
    """Reverb: the chaotic chord plays 8 s into a large hall (T60 12 s), then rings out 8 s.

    A 16 s square loop (it was a one-shot, 4 s of chord, written for a 16 s render; in the
    gallery it fell silent): 8 s of tail fall about 40 dB, so the hall is heard dying away
    before the chord comes back (ADR 0036 addendum).
    """
    p = Patch()
    p.add_block("modulator", "gate", shape="square", period_s=16.0)
    p.add_block("dynamical", "rossler", system="rossler", note="A2")
    p.add_block("dynamical", "chua", system="chua", note="E3")
    p.add_block("dynamical", "lorenz", system="lorenz", note="A3")
    p.add_block("dynamical", "rikitake", system="rikitake", note="C#4")
    p.add_block("dynamical", "duffing", system="duffing", note="E4")
    p.add_block("sum", "mix", gain=0.4)
    p.add_block("reverb", "hall", size=0.8, decay=0.8, damping=0.3, mix=0.5)
    p.add_block("output", "out", volume=0.73)
    for src in ("rossler", "chua", "lorenz", "rikitake", "duffing"):
        p.connect("gate.out", f"{src}.amp")
        p.connect(f"{src}.out", "mix.in")
    p.connect("mix.out", "hall.in")
    p.connect("hall.out", "out.in")
    return p


def lorenz_drummer() -> Patch:
    """Chaos as a drummer: Lorenz's x changes wing at irregular times; each flip hits a Chua.

    Reworked like the drum presets of ADR 0043 (it was −28.6 LUFS, excused from the window):
    the drum at A2 (was E2) with Tonality 0.6 (was 0) and a linear amp curve, a longer decay
    (0.74, a knob position: about 0.9 s to fall 60 dB). The cable from the butterfly's z to
    the drum's parameter is gone: it moved the parameter of an 82 Hz voice at the speed of
    the loops and put 30 dB more power above 2 kHz (the owner heard "crispiness").

    The butterfly keeps its first rhythm, one loop in 100 ms: the owner compared it by ear
    with a faster one (60 ms, about 4 hits a second, 1.6 dB louder) and chose this (ADR 0044).
    It measures about −19.2 LUFS, a little under the loudness window, and is excused there.
    """
    p = Patch()
    p.add_block("chaos", "lorenz", system="lorenz", period_s=0.1, section="x")
    p.add_block("envelope", "hit", attack=0.0, decay=0.74, sustain=0.0, release=0.6)
    p.add_block("dynamical", "drum", system="chua", note="A2", tonality=0.6,
                amp_curve="linear")  # fmt: skip
    p.add_block("reverb", "room", size=0.2, decay=0.25, mix=0.25)
    p.add_block("output", "out", volume=1.0)
    p.connect("lorenz.gate", "hit.gate")
    p.connect("hit.out", "drum.amp")
    p.connect("drum.out", "room.in")
    p.connect("room.out", "out.in")
    return p


def endless_melody() -> Patch:
    """Chaos as composer: Rössler's successive maxima (its Poincaré map) become a melody.

    The gate watches y, so it rises once per loop, when x is near its maximum; the Sample &
    hold keeps that maximum, the Quantizer rounds it to A minor pentatonic (low above high
    turns the narrow band of maxima into a wide, downward melody of about eight notes).
    """
    p = Patch()
    p.add_block("chaos", "composer", system="rossler", period_s=0.4, section="y")
    p.add_block("sample_hold", "hold")
    p.add_block("quantizer", "scale", low=1.0, high=0.0, pitch_min="A2", pitch_max="A6")
    # The Envelope's knobs are positions (spec §4.11, T = 0.001·10000^u): 0.544, 0.675 and
    # 0.675 are 150 ms, 0.5 s and 0.5 s. (They were 0.15, 0.5 and 0.5, the times written as
    # knobs: 4 ms, 100 ms, 100 ms, and the melody sat at −25 LUFS; ADR 0036 addendum.)
    p.add_block("envelope", "env", attack=0.544, decay=0.675, sustain=0.3, release=0.675)
    p.add_block("dynamical", "lead", system="rossler", pitch_min="A2", pitch_max="A6",
                tonality=0.6)  # fmt: skip
    p.add_block("delay", "echo", time=0.62, feedback=0.45, mix=0.3, ping_pong=True)
    p.add_block("reverb", "hall", size=0.7, decay=0.6, mix=0.3)
    p.add_block("output", "out", volume=1.0)
    p.connect("composer.x", "hold.in")
    p.connect("composer.gate", "hold.gate")
    p.connect("hold.out", "scale.in")
    p.connect("scale.out", "lead.pitch")
    p.connect("composer.gate", "env.gate")
    p.connect("env.out", "lead.amp")
    p.connect("lead.out", "echo.in")
    p.connect("echo.out", "hall.in")
    p.connect("hall.out", "out.in")
    return p


def one_orbit_three_hands() -> Patch:
    """One slow Lorenz orbit moves a filter (x), a delay time (y) and a voice's timbre (z)."""
    p = Patch()
    p.add_block("chaos", "orbit", system="lorenz", period_s=6.0)
    p.add_block("dynamical", "drone", system="rossler", note="A2")
    p.add_block("filter", "filter", resonance=0.6)
    p.add_block("delay", "echo", feedback=0.5, mix=0.4)
    p.add_block("output", "out")  # the default volume: the resonant filter is loud enough
    p.connect("orbit.x", "filter.cutoff")
    p.connect("orbit.y", "echo.time")
    p.connect("orbit.z", "drone.param")
    p.connect("drone.out", "filter.in")
    p.connect("filter.out", "echo.in")
    p.connect("echo.out", "out.in")
    return p


def keyboard_voice() -> Patch:
    """Play it: Keyboard pitch → voice pitch; its gate → Envelope → amp. Silent without keys."""
    p = Patch()
    p.add_block("keyboard", "keys", glide=0.2)
    p.add_block("envelope", "env")
    p.add_block("dynamical", "voice", system="duffing", tonality=0.5)
    p.add_block("reverb", "room", mix=0.25)
    p.add_block("output", "out", volume=1.0)
    p.connect("keys.pitch", "voice.pitch")
    p.connect("keys.gate", "env.gate")
    p.connect("env.out", "voice.amp")
    p.connect("voice.out", "room.in")
    p.connect("room.out", "out.in")
    return p


def two_become_one() -> Patch:
    """Synchronize chaos: a slow triangle moves a follower's Coupling from 0 to 1 and back.

    Two Lorenz boxes at A3 (different seeds). Uncoupled they beat and drift apart like the
    twins of demo 07; above κ ≈ 2 pulls per loop (coupling ≈ 0.3) the follower falls onto the
    leader's orbit and the pair sounds as one voice, still chaotic (spec §4.2 step 6).
    """
    p = Patch()
    p.add_block("modulator", "knob", shape="triangle", period_s=20.0)
    p.add_block("dynamical", "leader", system="lorenz", note="A3")
    p.add_block("dynamical", "follower", system="lorenz", note="A3")
    p.add_block("sum", "mix", gain=0.6)
    p.add_block("output", "out", volume=0.62)
    p.connect("leader.sync", "follower.drive")
    p.connect("knob.out", "follower.coupling")
    p.connect("leader.out", "mix.in")
    p.connect("follower.out", "mix.in")
    p.connect("mix.out", "out.in")
    return p


def leader_and_choir() -> Patch:
    """Lead three other systems at the same note with one Lorenz: a choir that breathes together.

    Different systems cannot copy each other, but a pull of 10 per loop (coupling 0.7) locks
    their phase to the leader's (phase synchronization, study Q5): each keeps its own timbre.
    """
    p = Patch()
    p.add_block("dynamical", "leader", system="lorenz", note="A2", amp=0.8)
    for name, system in (("ross", "rossler"), ("chua", "chua"), ("duff", "duffing")):
        p.add_block("dynamical", name, system=system, note="A2", coupling=0.7, amp=0.8)
    p.add_block("sum", "mix", gain=0.7)
    p.add_block("reverb", "hall", size=0.6, decay=0.5, mix=0.3)
    p.add_block("output", "out", volume=1.0)
    for name in ("ross", "chua", "duff"):
        p.connect("leader.sync", f"{name}.drive")
        p.connect(f"{name}.out", "mix.in")
    p.connect("leader.out", "mix.in")
    p.connect("mix.out", "hall.in")
    p.connect("hall.out", "out.in")
    return p


def captured() -> Patch:
    """Capture a follower a fifth above: as Coupling rises it leaves E4 for the leader's A3.

    Chaotic coupling does not lock 3:2 (study Q4): a strong enough pull replaces the
    follower's own rhythm by the leader's, so the fifth slides into a unison.
    """
    p = Patch()
    p.add_block("modulator", "rise", shape="ramp_up", period_s=12.0, mode="once")
    p.add_block("dynamical", "leader", system="rossler", note="A3")
    p.add_block("dynamical", "follower", system="rossler", note="E4")
    p.add_block("sum", "mix", gain=0.6)
    p.add_block("output", "out", volume=0.66)
    p.connect("leader.sync", "follower.drive")
    p.connect("rise.out", "follower.coupling")
    p.connect("leader.out", "mix.in")
    p.connect("follower.out", "mix.in")
    p.connect("mix.out", "out.in")
    return p


def noise_or_chaos() -> Patch:
    """Play noise against chaos: two melodies sampled on the same Lorenz clock.

    The low voice plays Noise's ``rand`` (independent draws), the high one Lorenz's own x at
    each upward crossing of y's mean (a deterministic sequence with memory). A pink Noise hit
    on the same gate is the hi-hat. The section is y, not x: sampled at its own crossing, x
    would always equal the threshold and the melody would be one repeated note (as demo 16).
    """
    p = Patch()
    p.add_block("chaos", "clock", system="lorenz", period_s=0.15, section="y")
    p.add_block("noise", "dice", color=1.0, amp=0.3)
    p.add_block("sample_hold", "hold_noise")
    p.add_block("sample_hold", "hold_chaos")
    # low = 0, high = 1: each melody may use its whole two octaves. Lorenz's x at the y
    # section only reaches 0.04–0.58 (docs/studies/chaos-box.md §3), which the default
    # 0.25–0.75 squeezes into three notes.
    p.add_block("quantizer", "low", pitch_min="A1", pitch_max="A3", low=0.0, high=1.0)
    p.add_block("quantizer", "high", pitch_min="A3", pitch_max="A5", low=0.0, high=1.0)
    # The Envelope's knobs are positions (spec §4.11, T = 0.001·10000^u): 0.636 is 0.35 s,
    # 0.544 is 0.15 s. (They were 0.35 and 0.15, the times written as knobs: 25 ms and 4 ms
    # ticks, and the chaotic melody was inaudible under the bass; ADR 0036 addendum.)
    p.add_block("envelope", "env", attack=0.0, decay=0.636, sustain=0.0, release=0.636)
    p.add_block("envelope", "hat", attack=0.0, decay=0.544, sustain=0.0, release=0.544)
    p.add_block("dynamical", "bass", system="rossler", pitch_min="A1", pitch_max="A3")
    p.add_block("dynamical", "lead", system="duffing", pitch_min="A3", pitch_max="A5",
                tonality=0.5)  # fmt: skip
    p.add_block("sum", "mix", gain=0.6)
    p.add_block("reverb", "room", size=0.3, mix=0.2)
    p.add_block("output", "out", volume=0.85)
    p.connect("dice.rand", "hold_noise.in")
    p.connect("clock.x", "hold_chaos.in")
    p.connect("clock.gate", "hold_noise.gate")
    p.connect("clock.gate", "hold_chaos.gate")
    p.connect("hold_noise.out", "low.in")
    p.connect("hold_chaos.out", "high.in")
    p.connect("low.out", "bass.pitch")
    p.connect("high.out", "lead.pitch")
    p.connect("clock.gate", "env.gate")
    p.connect("env.out", "lead.amp")
    p.connect("clock.gate", "hat.gate")
    p.connect("hat.out", "dice.amp")
    p.connect("bass.out", "mix.in")
    p.connect("lead.out", "mix.in")
    p.connect("dice.out", "mix.in")
    p.connect("mix.out", "room.in")
    p.connect("room.out", "out.in")
    # Where the editor puts the boxes (ADR 0050): its automatic layout made this patch too wide
    # to read. The engines ignore `ui`.
    places = {
        "clock": (40, 155), "hat": (40, 665),
        "hold_noise": (388, 150), "hold_chaos": (388, 410), "env": (388, 670),
        "low": (692, 50), "high": (692, 420), "dice": (692, 790),
        "bass": (996, 40), "lead": (996, 575),
        "mix": (1336, 460), "room": (1616, 351), "out": (1920, 413),
    }  # fmt: skip
    p.ui.update({name: {"x": x, "y": y} for name, (x, y) in places.items()})
    return p


def ring_of_two() -> Patch:
    """Ring-modulate Lorenz A3 by Rössler E3, a slow sine fading from A alone to the product.

    The product holds the sums and differences of the two voices' frequencies: a metallic,
    bell-like chord that no single voice has.
    """
    p = Patch()
    p.add_block("modulator", "fade", shape="sine", period_s=12.0)
    p.add_block("dynamical", "a", system="lorenz", note="A3")
    p.add_block("dynamical", "b", system="rossler", note="E3")
    p.add_block("ringmod", "ring")
    p.add_block("output", "out", volume=0.7)  # the product's peaks are higher than a voice's
    p.connect("a.out", "ring.a")
    p.connect("b.out", "ring.b")
    p.connect("fade.out", "ring.mix")
    p.connect("ring.out", "out.in")
    return p


def route_to_chaos() -> Patch:
    """One knob, the whole route to chaos (ADR 0033).

    A 40 s ramp carries a Rössler voice from a period-1 loop through period 2 and 4 into
    chaos, then holds at c = 5.7. The note (A2) holds the whole way; at the doublings a tone
    one octave below it fades in, then two octaves below. Tonality is 0 so that the
    sub-octaves are heard raw (the harmonic resynthesis keeps only the note's harmonics).
    """
    p = Patch()
    p.add_block("modulator", "ramp", shape="ramp_up", period_s=40.0, mode="once")
    p.add_block("dynamical", "ross", system="rossler", range="route", note="A2", tonality=0.0)
    p.add_block("output", "out", volume=0.69)
    p.connect("ramp.out", "ross.param")
    p.connect("ross.out", "out.in")
    return p


KEYBOARD_MELODY = [
    (0.0, "noteOn", 57), (0.4, "noteOff", 57), (0.5, "noteOn", 60), (0.9, "noteOff", 60),
    (1.0, "noteOn", 64), (1.4, "noteOn", 62), (1.8, "noteOff", 62), (1.9, "noteOff", 64),
    (2.0, "noteOn", 69), (3.0, "noteOff", 69), (3.5, "noteOn", 45), (3.6, "noteOn", 52),
    (3.7, "noteOn", 57), (4.5, "noteOff", 57), (4.6, "noteOff", 52), (4.7, "noteOff", 45),
]  # fmt: skip
"""A scripted phrase (seconds, event, MIDI note) for ``18_keyboard_voice``: the offline
render and the golden vectors play it, since a patch alone holds no key presses (spec §6)."""


# -- drive loops (spec v0.9, ADR 0039; docs/studies/mutual-coupling.md) ---------------------


def huygens_clocks() -> Patch:
    """Huygens' clocks: two Rössler cycles 15 cents apart pull each other.

    One slow triangle turns both Coupling knobs from 0 to 0.1 and back every 24 s. Apart, the
    two pitches beat about twice a second; from c ≈ 0.05 (the Arnold tongue at 15 cents,
    study part a) they keep step and the beating stops; as the knobs fall it starts again.
    Lesson-ready: short ids, nothing else in the patch.
    """
    p = Patch()
    p.add_block("modulator", "swing", shape="triangle", period_s=24.0)
    p.add_block("control_sum", "knob", gain=0.1)
    p.add_block("dynamical", "left", system="rossler", range="route", param=0.0, note="A3")
    p.add_block(
        "dynamical", "right", system="rossler", range="route", param=0.0, note="A3", cents=15
    )
    p.add_block("sum", "mix", gain=0.6)
    p.add_block("output", "out", volume=0.61)
    p.connect("left.sync", "right.drive")
    p.connect("right.sync", "left.drive")
    p.connect("swing.out", "knob.in")
    p.connect("knob.out", "left.coupling")
    p.connect("knob.out", "right.coupling")
    p.connect("left.out", "mix.in")
    p.connect("right.out", "mix.in")
    p.connect("mix.out", "out.in")
    return p


def who_gives_way() -> Patch:
    """Unequal pulls: two Rössler cycles 40 cents apart, one pulled four times harder.

    One slow sine (12 s) turns both Coupling inputs up and down through two Control sums,
    gains 0.05 (the stubborn voice) and 0.2 (the pliant one), so the pulls keep the ratio
    1 : 4 of the first version (0.1 and 0.4, held still: it locked at once and sounded like
    one steady tone). Each cycle the two are first heard apart (40 cents: a beat of about 5
    per second), then they lock for about 6 s at a common pitch close to the voice that is
    pulled less (measured: the stubborn voice moves up 1.6 cents, the pliant one down 38;
    study part b: about c_A²/(c_A² + c_B²) of the way), then they come apart again.
    """
    p = Patch()
    p.add_block("modulator", "swing", shape="sine", period_s=12.0)
    p.add_block("control_sum", "pull_stubborn", gain=0.05)
    p.add_block("control_sum", "pull_pliant", gain=0.2)
    p.add_block("dynamical", "stubborn", system="rossler", range="route", param=0.0,
                note="A3")  # fmt: skip
    p.add_block("dynamical", "pliant", system="rossler", range="route", param=0.0,
                note="A3", cents=40)  # fmt: skip
    p.add_block("sum", "mix", gain=0.6)
    p.add_block("output", "out", volume=0.61)
    p.connect("stubborn.sync", "pliant.drive")
    p.connect("pliant.sync", "stubborn.drive")
    p.connect("swing.out", "pull_stubborn.in")
    p.connect("swing.out", "pull_pliant.in")
    p.connect("pull_stubborn.out", "stubborn.coupling")
    p.connect("pull_pliant.out", "pliant.coupling")
    p.connect("stubborn.out", "mix.in")
    p.connect("pliant.out", "mix.in")
    p.connect("mix.out", "out.in")
    return p


def keyboard_events(block_id: str = "keys", fs: float = FS) -> list[KeyEvent]:
    """:data:`KEYBOARD_MELODY` as key events on exact frames."""
    return [KeyEvent(round(t * fs), kind, block_id, m) for t, kind, m in KEYBOARD_MELODY]


DEMOS: list[Demo] = [
    *[
        Demo(f"01_voice_{s}", f"{s} alone at A3, default parameter", 6.0, voice(s))
        for s in systems_for("dynamical")  # the voices (ADR 0038: not the neuron)
        if s != "sprottjerk"
    ],
    Demo("01_voice_sprottjerk", "sprottjerk at A3: a slow sine walks its route to chaos",
         24.0, sprott_walk),
    Demo("02_owner_example", "LFO→Rössler param, LFO→Lorenz amp, Sum, Output", 20.0, owner_example),
    Demo("03_lorenz_sweep_locked", "Lorenz ρ ramps across its range in 20 s; pitch lock ON",
         20.0, lorenz_sweep(True)),
    Demo("03_lorenz_sweep_free", "Same sweep with pitch lock OFF: the pitch rises ~an octave",
         20.0, lorenz_sweep(False)),
    Demo("04_chua_square", "Square LFO flips Chua between both ends of its range", 12.0,
         chua_square),
    Demo("05_duffing_drive", "Slow sine on the Duffing drive amplitude γ", 24.0, duffing_drive),
    Demo("06_chaotic_chord", "Rössler A2, Chua E3, Lorenz A3, Rikitake C#4, Duffing E4", 20.0,
         chord),
    Demo("07_twins", "Two identical Rössler boxes drifting apart (sensitive dependence)", 12.0,
         twins),
    Demo("09_pitch_glide", "Pitch input: Rikitake glides A1 → A5 → A1 in 12 s", 12.0,
         pitch_glide),
    Demo("10_control_sum", "Control Sum: slow sine + fast triangle on Chua's α", 16.0,
         control_sum_vibrato),
    Demo("11_amp_envelope", "Perceptual amp: Lorenz fades out evenly over 6 s, again and again",
         13.0,
         amp_envelope),
    Demo("12_filter_sweep", "Filter: a triangle sweeps a resonant low-pass over Chua A2",
         16.0, filter_sweep),
    Demo("13_ping_pong_echo", "Delay: Lorenz plucks echo left and right every 385 ms",
         12.0, ping_pong_echo),
    Demo("14_chord_reverb", "Reverb: the chaotic chord for 8 s in a 12 s hall, 8 s of tail", 20.0,
         chord_reverb),
    Demo("15_lorenz_drummer", "Chaos: Lorenz's wing flips hit a Chua drum", 16.0,
         lorenz_drummer),
    Demo("16_endless_melody", "Chaos → Sample & hold → Quantizer: Rössler's maxima as a melody",
         20.0, endless_melody),
    Demo("17_one_orbit_three_hands", "One slow Lorenz orbit on a filter, a delay and a timbre",
         24.0, one_orbit_three_hands),
    Demo("18_keyboard_voice", "Keyboard → Envelope → Duffing (rendered with a scripted phrase)",
         6.0, keyboard_voice),
    Demo("19_two_become_one", "Coupling: a triangle moves a Lorenz follower in and out of sync",
         20.0, two_become_one),
    Demo("20_leader_and_choir", "Coupling: Lorenz leads Rössler, Chua and Duffing at A2",
         16.0, leader_and_choir),
    Demo("21_captured", "Coupling: a Rössler a fifth above is pulled into unison", 12.0,
         captured),
    Demo("22_noise_or_chaos",
         "Noise vs chaos: melodies from Noise rand and Lorenz x (at the y section), one clock",
         16.0, noise_or_chaos),
    Demo("23_ring_of_two", "Ring modulator: Lorenz A3 times Rössler E3", 12.0, ring_of_two),
    Demo("24_route_to_chaos",
         "Route to chaos: one ramp takes Rössler A2 through period doubling into chaos",
         45.0, route_to_chaos),
    Demo("25_huygens_clocks",
         "Drive loop: two Rössler cycles 15 cents apart fall into step and out again", 48.0,
         huygens_clocks),
    Demo("26_who_gives_way",
         "Drive loop: unequal pulls rise and fall; apart, then at the stubborn voice's pitch",
         24.0,
         who_gives_way),
]  # fmt: skip


def spectrogram(audio: np.ndarray, path: Path, title: str) -> None:
    """Save a log-frequency spectrogram of the left channel."""
    fig, ax = plt.subplots(figsize=(10, 4))
    ax.specgram(audio[:, 0], NFFT=4096, Fs=FS, noverlap=3072, cmap="magma", vmin=-140)
    ax.set_yscale("log")
    ax.set_ylim(40, 12_000)
    ax.set_xlabel("time (s)")
    ax.set_ylabel("frequency (Hz)")
    ax.set_title(title)
    fig.tight_layout()
    fig.savefig(path, dpi=100)
    plt.close(fig)


def pitch_of(patch: Patch, audio: np.ndarray) -> tuple[float, float] | None:
    """Measured frequency and target of a single, unmodulated-pitch voice (catalog's method)."""
    voices = [b for b in patch.blocks.values() if isinstance(b, Dynamical)]
    if len(voices) != 1 or any(c.dst_port == "pitch" for c in patch.cables):
        return None
    block = voices[0]
    if not block.params.pitch_lock:
        return None  # the pitch drifts on purpose
    f = measure_pitch(audio[FS // 2 :, 0], FS, block.entry.period_method, block.frequency_hz)
    return f, block.frequency_hz


def timbre_vs_pitch() -> np.ndarray:
    """Rössler at A2, A3, A4 and A5, 3 s each: same shape, different speed."""
    parts = []
    for note in ("A2", "A3", "A4", "A5"):
        p = voice("rossler", note, volume=1.0)()
        parts.append(p.render(seconds=3.0, sample_rate=FS))
    return np.vstack(parts)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    PATCHES.mkdir(parents=True, exist_ok=True)
    catalog = load_default_catalog()
    lines = [
        "# Demo renders",
        "",
        f"Catalog generated {catalog.metadata.get('generated')}. Sample rate {FS} Hz, 16-bit WAV.",
        "",
        "| Demo | What | Length | RMS | Peak | Pitch error | Safety resets | Render time |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for demo in DEMOS:
        patch = demo.build()
        patch.save(PATCHES / f"{demo.name}.json")
        start = time.time()
        events = keyboard_events() if demo.name == "18_keyboard_voice" else []
        audio = patch.render(seconds=demo.seconds, sample_rate=FS, events=events)
        elapsed = time.time() - start
        write_wav(OUT / f"{demo.name}.wav", audio, FS)
        spectrogram(audio, OUT / f"{demo.name}.png", f"{demo.name}: {demo.description}")
        pitch = pitch_of(patch, audio)
        pitch_txt = f"{cents_between(*pitch):+.1f} cents" if pitch else "n/a"
        resets = patch.last_render.safety_resets if patch.last_render else {}
        lines.append(
            f"| `{demo.name}` | {demo.description} | {demo.seconds:.0f} s | "
            f"{np.std(audio[:, 0]):.3f} | {np.max(np.abs(audio)):.2f} | {pitch_txt} | "
            f"{sum(resets.values())} | {elapsed:.1f} s |"
        )
        print(lines[-1])

    tv = timbre_vs_pitch()
    write_wav(OUT / "08_rossler_A2_to_A5.wav", tv, FS)
    spectrogram(tv, OUT / "08_rossler_A2_to_A5.png", "Rössler at A2, A3, A4, A5 (3 s each)")
    lines += [
        "",
        "`08_rossler_A2_to_A5.wav`: Rössler at A2, A3, A4 and A5 (3 s each), rendered by the "
        "script, not a patch — the waveform shape is the same at every pitch.",
        "",
        f"Targets: A3 = {note_to_hz('A3'):.2f} Hz. Pitch error is measured with the catalog's "
        "method for that system (peak centroid, return time, or drive) on the rendered audio.",
    ]
    (OUT / "report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
