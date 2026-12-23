"""Export golden vectors for cross-engine tests (ADR 0011, spec §6).

Usage (from ``lab/``; about a minute)::

    caffeinate -is uv run python scripts/export_golden.py

Sources:

- every demo patch in ``../examples/patches/``, rendered at 48 kHz;
- the fixtures in :data:`FIXTURES` below. They cover what the demos leave at one value:
  defaults (a patch with only ``system`` and cables), stereo, other sample rates, the linear
  amp curve, cents, an explicit seed, a pitch cable that starts high, a short ``once``
  envelope, the output soft clip, the effect boxes (static and with moving knobs), the
  playing boxes, coupling, Noise and the Ring modulator, routes and drive loops. The
  script writes their patches to ``../examples/golden/patches/`` so that any engine can
  load them like any other patch.

For each source this writes ``../examples/golden/<name>.json`` with:

- ``patch``: the patch file, relative to ``examples/``; ``sample_rate`` and ``block_size``.
- ``initial_states``: the exact seeded initial state of each dynamical block (spec §4.2
  step 9). Engines must reproduce these to the last bit (up to 1 ulp from ``log``/``cos``).
- ``modulators``: windows of each modulator's output: the first :data:`PREFIX` samples, and
  a few samples around each of the first :data:`WRAPS` cycle edges k·T·fs (for ``once``: the
  end of the envelope and the held value). Exact for every shape except ``sine``, where
  1 ulp from ``cos`` is allowed.
- ``prefix``: the first samples of the rendered stereo output. Engines agree to about 1e-9
  (spec §6). ``ts_max_abs_error`` and ``ts_platform`` record what the TypeScript engine
  achieves. The TypeScript test writes them (``GOLDEN_RECORD=1``); this script keeps them
  while the prefix stays bit-identical and resets them to ``null`` when it changes.
- ``events`` (only when the render plays key events, spec §6): the key events placed on
  exact frames, ``{"frame", "type", "blockId", "note"}``; every render of the file plays
  them (prefix, statistics and their ensemble).
- ``controls`` (only for patches with playing boxes, spec §4.10–4.14): the first
  :data:`PREFIX` samples of every output of every Keyboard, Envelope, Chaos, Sample & hold
  and Quantizer box, by ``"block.port"``. Engines agree to about 1e-12 (gates and notes
  exactly), so a wrong edge shows here even when the voice it drives hides it.
- ``stats``: statistics of a longer render (level, level per segment, octave-band levels and
  safety resets), of the whole patch and, for patches with several voices, of each voice
  alone (``solo``: the other dynamical boxes and their cables removed). Each statistic has a
  ``value`` and a ``spread``: the standard deviation over an ensemble of renders that differ
  only in the voices' seeds (the reference and :data:`ENSEMBLE` variants). Chaos turns a
  seed change (an initial-condition change of 1e-6) into a fresh sample of the statistic,
  just as it does with round-off differences between engines, so the spread is the
  tolerance scale that spec §6 needs ("agree statistically").

Arrays are stored as base64 of little-endian float64 (compact and exact).
"""

from __future__ import annotations

import base64
import copy
import importlib.util
import json
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np

from chaotic_sound.analysis.spectrum import measure_pitch
from chaotic_sound.blocks import Chaos, Dynamical, Modulator
from chaotic_sound.patch import PATCH_FORMAT, PATCH_VERSION, KeyEvent, Patch
from chaotic_sound.rng import stable_seed

LAB = Path(__file__).resolve().parents[1]
EXAMPLES = LAB.parent / "examples"
PATCHES = EXAMPLES / "patches"
GOLDEN = EXAMPLES / "golden"
FIXTURE_PATCHES = GOLDEN / "patches"
FS = 48_000
BLOCK = 512
PREFIX = 2048
WRAPS = 3  # modulator windows around k·T·fs for k = 1 … WRAPS
EDGE = 4  # samples on each side of a cycle edge
STATS_SECONDS = 8.0  # long enough to hear the end of 11_amp_envelope (6 s)
SEGMENT_S = 2.0
ENSEMBLE = 12  # seed variants per render for the spread of the statistics
BANDS_HZ = [31.25 * 2**k for k in range(10)]  # octave bands centred 31 Hz … 16 kHz
PLAYING_TYPES = ("keyboard", "envelope", "chaos", "sample_hold", "quantizer")
"""Boxes whose control outputs are stored as ``controls`` (spec §4.10–4.14)."""
SEEDED_TYPES = ("dynamical", "chaos", "noise")
"""Boxes with a seeded initial condition (spec §4.2 step 9): reseeded in the ensemble."""

Doc = dict[str, Any]


def patch_doc(blocks: list[Doc], cables: list[tuple[str, str]]) -> Doc:
    """Build a patch document (spec §5) from blocks and (from, to) cable pairs."""
    return {
        "format": PATCH_FORMAT,
        "version": PATCH_VERSION,
        "blocks": blocks,
        "cables": [{"from": a, "to": b} for a, b in cables],
    }


def through(voice: Doc, effect: Doc, controls: tuple[tuple[Doc, str], ...] = ()) -> Doc:
    """Dynamical box ``osc`` through the effect box ``fx`` into the output.

    ``controls`` are (modulator params, port of ``fx``) pairs; the modulators are ``m0``,
    ``m1``, … .
    """
    blocks = [
        {"id": f"m{k}", "type": "modulator", "params": params}
        for k, (params, _) in enumerate(controls)
    ]
    blocks.append({"id": "osc", "type": "dynamical", "params": voice})
    blocks.append({"id": "fx", **effect})
    blocks.append({"id": "out", "type": "output"})
    cables = [(f"m{k}.out", f"fx.{port}") for k, (_, port) in enumerate(controls)]
    cables += [("osc.out", "fx.in"), ("fx.out", "out.in")]
    return patch_doc(blocks, cables)


def one_voice(params: Doc, *, control: Doc | None = None, port: str = "") -> Doc:
    """One dynamical box ``osc`` into the output, optionally driven by modulator ``mod``."""
    blocks = [{"id": "osc", "type": "dynamical", "params": params}, {"id": "out", "type": "output"}]
    cables = [("osc.out", "out.in")]
    if control is not None:
        blocks.insert(0, {"id": "mod", "type": "modulator", "params": control})
        cables.insert(0, ("mod.out", f"osc.{port}"))
    return patch_doc(blocks, cables)


def system_tour(system: str, *, other: str, couple_note: str = "A3") -> Doc:
    """One new system in every role (ADR 0029).

    A leader whose knob a triangle sweeps (heard on its tuning variable and, on the right, on
    ``other``); a follower pulled through its default variable by the leader's ``sync``; a
    voice at the top of the knob with pitch lock off; and a Chaos box of the same system that
    drives that voice's amp.
    """
    return patch_doc(
        [
            {"id": "tri", "type": "modulator", "params": {"shape": "triangle", "period_s": 0.05}},
            {
                "id": "lead",
                "type": "dynamical",
                "params": {"system": system, "note": couple_note, "observable_right": other},
            },
            {
                "id": "fol",
                "type": "dynamical",
                "params": {"system": system, "note": couple_note, "coupling": 0.8},
            },
            {
                "id": "top",
                "type": "dynamical",
                "params": {
                    "system": system,
                    "note": "E2",
                    "param": 1.0,
                    "pitch_lock": False,
                    "observable": other,
                },
            },
            {
                "id": "slow",
                "type": "chaos",
                "params": {"system": system, "period_s": 0.01, "section": "y"},
            },
            {"id": "mix", "type": "sum", "params": {"gain": 0.4}},
            {"id": "out", "type": "output"},
        ],
        [
            ("tri.out", "lead.param"),
            ("lead.sync", "fol.drive"),
            ("slow.z", "top.amp"),
            ("lead.out", "mix.in"),
            ("fol.out", "mix.in"),
            ("top.out", "mix.in"),
            ("mix.out", "out.in"),
        ],
    )


@dataclass(frozen=True)
class Fixture:
    """A golden-only patch: what it covers, the patch and how to render it."""

    name: str
    about: str
    doc: Doc
    sample_rate: int = FS
    block_size: int = BLOCK
    events: tuple[KeyEvent, ...] = ()


FIXTURES = [
    Fixture(
        "f01_defaults",
        "Only system and cables: every default (rossler, A3, A1–A5, pitch lock, seed, sine "
        "4 s, gain, volume) is compared; the lfo starts the pitch smoother at 0 and moves the "
        "lorenz knob away from its default, where pitch lock matters.",
        patch_doc(
            [
                {"id": "lfo", "type": "modulator"},
                {"id": "lorenz", "type": "dynamical", "params": {"system": "lorenz"}},
                {"id": "ross", "type": "dynamical"},
                {"id": "mix", "type": "sum"},
                {"id": "out", "type": "output"},
            ],
            [
                ("lfo.out", "ross.pitch"),
                ("lfo.out", "lorenz.param"),
                ("lorenz.out", "mix.in"),
                ("ross.out", "mix.in"),
                ("mix.out", "out.in"),
            ],
        ),
    ),
    Fixture(
        "f02_stereo",
        "Stereo: a non-default observable on the left, observable_right on the right.",
        one_voice({"system": "lorenz", "note": "E3", "observable": "x", "observable_right": "y"}),
    ),
    Fixture(
        "f03_linear_44k1",
        "The linear amp curve at amp 0.5, rendered at 44.1 kHz in AudioWorklet quanta.",
        one_voice({"system": "rossler", "amp_curve": "linear", "amp": 0.5}),
        sample_rate=44_100,
        block_size=128,
    ),
    Fixture(
        "f04_cents_96k",
        "A note with cents, rendered at 96 kHz.",
        one_voice({"system": "chua", "note": "C4", "cents": 37}),
        sample_rate=96_000,
    ),
    Fixture(
        "f05_seed",
        "An explicit seed instead of the hash of the block id, and a knob away from its "
        "default (the seeded perturbation still uses σ at the default knob).",
        one_voice({"system": "rikitake", "seed": 123_456_789, "param": 0.3}),
    ),
    Fixture(
        "f06_pitch_starts_high",
        "A pitch cable that starts at 1 (the smoother starts at the first value), a custom "
        "pitch range (C2–C4) and a loop that wraps every 0.37 s; a fast lfo sweeps the knob "
        "while the parameter slew time 2/f follows the gliding pitch.",
        patch_doc(
            [
                {
                    "id": "mod",
                    "type": "modulator",
                    "params": {"shape": "ramp_down", "period_s": 0.37},
                },
                {
                    "id": "lfo",
                    "type": "modulator",
                    "params": {"shape": "triangle", "period_s": 0.09},
                },
                {
                    "id": "osc",
                    "type": "dynamical",
                    "params": {"system": "rossler", "pitch_min": "C2", "pitch_max": "C4"},
                },
                {"id": "out", "type": "output"},
            ],
            [("mod.out", "osc.pitch"), ("lfo.out", "osc.param"), ("osc.out", "out.in")],
        ),
    ),
    Fixture(
        "f07_once_short",
        "A short once envelope (ramp_down, 0.5 s) on amp: silent after it ends.",
        one_voice(
            {"system": "duffing", "note": "D3"},
            control={"shape": "ramp_down", "period_s": 0.5, "mode": "once"},
            port="amp",
        ),
    ),
    Fixture(
        "f08_softclip",
        "Two voices with the same explicit seed (so identical) summed at full volume: their "
        "peaks (up to 1.6) drive the output soft clip.",
        patch_doc(
            [
                {"id": "a", "type": "dynamical", "params": {"system": "rossler", "seed": 7}},
                {"id": "b", "type": "dynamical", "params": {"system": "rossler", "seed": 7}},
                {"id": "mix", "type": "sum"},
                {"id": "out", "type": "output", "params": {"volume": 1.0}},
            ],
            [("a.out", "mix.in"), ("b.out", "mix.in"), ("mix.out", "out.in")],
        ),
    ),
    Fixture(
        "f09_filter_modes",
        "Filter (spec §4.7), static: one voice through a low-pass, a band-pass and a "
        "high-pass in parallel, each with its own cutoff and resonance, summed.",
        patch_doc(
            [
                {"id": "osc", "type": "dynamical", "params": {"system": "rossler"}},
                {"id": "lp", "type": "filter", "params": {"cutoff": 0.45, "resonance": 1.0}},
                {
                    "id": "bp",
                    "type": "filter",
                    "params": {"mode": "bandpass", "cutoff": 0.62, "resonance": 0.6},
                },
                {
                    "id": "hp",
                    "type": "filter",
                    "params": {"mode": "highpass", "cutoff": 0.7, "resonance": 0.0},
                },
                {"id": "mix", "type": "sum", "params": {"gain": 0.6}},
                {"id": "out", "type": "output"},
            ],
            [
                ("osc.out", "lp.in"),
                ("osc.out", "bp.in"),
                ("osc.out", "hp.in"),
                ("lp.out", "mix.in"),
                ("bp.out", "mix.in"),
                ("hp.out", "mix.in"),
                ("mix.out", "out.in"),
            ],
        ),
    ),
    Fixture(
        "f10_filter_sweep_44k1",
        "Filter with moving coefficients: a fast triangle on cutoff and a square on "
        "resonance (smoothed jumps), at 44.1 kHz in AudioWorklet quanta.",
        through(
            {"system": "chua", "note": "E3"},
            {"type": "filter", "params": {"mode": "lowpass"}},
            (
                ({"shape": "triangle", "period_s": 0.02}, "cutoff"),
                ({"shape": "square", "period_s": 0.013}, "resonance"),
            ),
        ),
        sample_rate=44_100,
        block_size=128,
    ),
    Fixture(
        "f11_delay_ping_pong",
        "Delay (spec §4.8), static: a stereo voice, 13.3 ms (a fractional length), the "
        "highest feedback, ping-pong: many echoes and crossings within the prefix.",
        through(
            {"system": "lorenz", "note": "E3", "observable": "x", "observable_right": "y"},
            {
                "type": "delay",
                "params": {"time": 0.05, "feedback": 1.0, "mix": 0.6, "ping_pong": True},
            },
        ),
    ),
    Fixture(
        "f12_delay_time_moves",
        "Delay with a moving time: a fast sine on time (the tape slew runs at its speed "
        "limit, so the cubic reads at every fraction) and a triangle on mix.",
        through(
            {"system": "rikitake"},
            {"type": "delay", "params": {"feedback": 0.7}},
            (
                ({"shape": "sine", "period_s": 0.021}, "time"),
                ({"shape": "triangle", "period_s": 0.017}, "mix"),
            ),
        ),
    ),
    Fixture(
        "f13_reverb_small_16k",
        "Reverb (spec §4.9), static, at 16 kHz: size 0 (lines of 320–640 samples), so the "
        "prefix holds several passes through the Hadamard feedback; damping on.",
        through(
            {"system": "duffing", "note": "A2"},
            {
                "type": "reverb",
                "params": {"size": 0.0, "decay": 0.4, "damping": 0.6, "mix": 0.7},
            },
        ),
        sample_rate=16_000,
        block_size=128,
    ),
    Fixture(
        "f14_reverb_mix_moves",
        "Reverb with a moving mix (a fast triangle) and a stereo voice, at the defaults.",
        through(
            {"system": "rossler", "observable": "x", "observable_right": "y"},
            {"type": "reverb"},
            (({"shape": "triangle", "period_s": 0.011}, "mix"),),
        ),
    ),
    Fixture(
        "f15_envelope_stages",
        "Envelope (spec §4.11): a fast square gate (10 ms on, 10 ms off) restarts the attack "
        "from the release level; a triangle crossing 0.5 is a gate too (1 ms attack and "
        "decay to 0, short release); AudioWorklet quanta.",
        patch_doc(
            [
                {"id": "sq", "type": "modulator", "params": {"shape": "square", "period_s": 0.02}},
                {
                    "id": "tri",
                    "type": "modulator",
                    "params": {"shape": "triangle", "period_s": 0.013},
                },
                {
                    "id": "env1",
                    "type": "envelope",
                    "params": {"attack": 0.1, "decay": 0.2, "sustain": 0.5, "release": 0.3},
                },
                {
                    "id": "env2",
                    "type": "envelope",
                    "params": {"attack": 0.0, "decay": 0.0, "sustain": 0.0, "release": 0.15},
                },
                {"id": "v1", "type": "dynamical", "params": {"system": "rossler"}},
                {"id": "v2", "type": "dynamical", "params": {"system": "chua", "note": "E3"}},
                {"id": "mix", "type": "sum"},
                {"id": "out", "type": "output"},
            ],
            [
                ("sq.out", "env1.gate"),
                ("tri.out", "env2.gate"),
                ("env1.out", "v1.amp"),
                ("env2.out", "v2.amp"),
                ("v1.out", "mix.in"),
                ("v2.out", "mix.in"),
                ("mix.out", "out.in"),
            ],
        ),
        block_size=128,
    ),
    Fixture(
        "f16_chaos_lorenz_rossler_chua",
        "Chaos (spec §4.12), fast enough for many gate edges in the prefix: Lorenz (section "
        "x, its param moved by a sine), Rössler (section y, threshold 0.3) and Chua (section "
        "z, threshold 0.7). Each drives a voice: x → pitch, y → param, z → tonality, gate → "
        "envelope → amp.",
        patch_doc(
            [
                {"id": "lfo", "type": "modulator", "params": {"period_s": 0.05}},
                {"id": "cl", "type": "chaos", "params": {"period_s": 0.01}},
                {
                    "id": "cr",
                    "type": "chaos",
                    "params": {
                        "system": "rossler",
                        "period_s": 0.02,
                        "section": "y",
                        "threshold": 0.3,
                    },
                },
                {
                    "id": "cc",
                    "type": "chaos",
                    "params": {
                        "system": "chua",
                        "period_s": 0.013,
                        "section": "z",
                        "threshold": 0.7,
                        "param": 0.2,
                    },
                },
                *[
                    {"id": f"e{k}", "type": "envelope", "params": {"attack": 0.05, "decay": 0.3}}
                    for k in "lrc"
                ],
                {"id": "vl", "type": "dynamical", "params": {"system": "lorenz"}},
                {"id": "vr", "type": "dynamical", "params": {"system": "rossler", "note": "E3"}},
                {"id": "vc", "type": "dynamical", "params": {"system": "chua", "note": "C3"}},
                {"id": "mix", "type": "sum", "params": {"gain": 0.6}},
                {"id": "out", "type": "output"},
            ],
            [("lfo.out", "cl.param")]
            + [
                cable
                for c, v, e in (("cl", "vl", "el"), ("cr", "vr", "er"), ("cc", "vc", "ec"))
                for cable in (
                    (f"{c}.x", f"{v}.pitch"),
                    (f"{c}.y", f"{v}.param"),
                    (f"{c}.z", f"{v}.tonality"),
                    (f"{c}.gate", f"{e}.gate"),
                    (f"{e}.out", f"{v}.amp"),
                    (f"{v}.out", "mix.in"),
                )
            ]
            + [("mix.out", "out.in")],
        ),
    ),
    Fixture(
        "f17_chaos_rikitake_duffing_44k1",
        "Chaos with Rikitake (section x, an explicit seed) and Duffing (section z: the drive "
        "phase comes out as a ramp, the gate is a steady clock), at 44.1 kHz in AudioWorklet "
        "quanta.",
        patch_doc(
            [
                {
                    "id": "ck",
                    "type": "chaos",
                    "params": {
                        "system": "rikitake",
                        "period_s": 0.02,
                        "seed": 99,
                        "threshold": 0.6,
                    },
                },
                {
                    "id": "cd",
                    "type": "chaos",
                    "params": {
                        "system": "duffing",
                        "period_s": 0.01,
                        "section": "z",
                        "threshold": 0.25,
                    },
                },
                {
                    "id": "ek",
                    "type": "envelope",
                    "params": {"attack": 0.0, "decay": 0.2, "sustain": 0.2, "release": 0.2},
                },
                {
                    "id": "ed",
                    "type": "envelope",
                    "params": {"attack": 0.1, "sustain": 1.0, "release": 0.1},
                },
                {"id": "vk", "type": "dynamical", "params": {"system": "rikitake", "note": "D3"}},
                {"id": "vd", "type": "dynamical", "params": {"system": "duffing", "note": "A2"}},
                {"id": "mix", "type": "sum", "params": {"gain": 0.7}},
                {"id": "out", "type": "output"},
            ],
            [
                ("ck.y", "vk.pitch"),
                ("ck.z", "vd.param"),
                ("cd.x", "vk.param"),
                ("cd.y", "vd.pitch"),
                ("ck.gate", "ek.gate"),
                ("cd.gate", "ed.gate"),
                ("ek.out", "vk.amp"),
                ("ed.out", "vd.amp"),
                ("vk.out", "mix.in"),
                ("vd.out", "mix.in"),
                ("mix.out", "out.in"),
            ],
        ),
        sample_rate=44_100,
        block_size=128,
    ),
    Fixture(
        "f18_hold_and_scales_32k",
        "Sample & hold (spec §4.13) and Quantizer (§4.14) at 32 kHz in chunks of 100: a ramp "
        "into C major (C2–C6, low 0.1, high 0.9); Rössler maxima held at each gate rise into "
        "E blues upside down (low 0.9, high 0.2); a held triangle without a gate cable (it "
        "follows) into C octaves over D3–A3 (no scale note: every semitone); Rössler y held "
        "by a square clock into F# whole-tone. Each feeds a voice with the same range.",
        patch_doc(
            [
                {
                    "id": "ramp",
                    "type": "modulator",
                    "params": {"shape": "ramp_up", "period_s": 0.011},
                },
                {
                    "id": "tri",
                    "type": "modulator",
                    "params": {"shape": "triangle", "period_s": 0.017},
                },
                {
                    "id": "clk",
                    "type": "modulator",
                    "params": {"shape": "square", "period_s": 0.007},
                },
                {
                    "id": "ch",
                    "type": "chaos",
                    "params": {"system": "rossler", "period_s": 0.01, "section": "y"},
                },
                {"id": "sh1", "type": "sample_hold"},
                {"id": "sh2", "type": "sample_hold"},
                {"id": "sh3", "type": "sample_hold"},
                {
                    "id": "q1",
                    "type": "quantizer",
                    "params": {
                        "scale": "major",
                        "root": "C",
                        "low": 0.1,
                        "high": 0.9,
                        "pitch_min": "C2",
                        "pitch_max": "C6",
                    },
                },
                {
                    "id": "q2",
                    "type": "quantizer",
                    "params": {"scale": "blues", "root": "E", "low": 0.9, "high": 0.2},
                },
                {
                    "id": "q3",
                    "type": "quantizer",
                    "params": {
                        "scale": "octaves",
                        "root": "C",
                        "low": 0.0,
                        "high": 1.0,
                        "pitch_min": "D3",
                        "pitch_max": "A3",
                    },
                },
                {
                    "id": "q4",
                    "type": "quantizer",
                    "params": {"scale": "whole_tone", "root": "F#", "low": 0.0, "high": 1.0},
                },
                {
                    "id": "v1",
                    "type": "dynamical",
                    "params": {"system": "rossler", "pitch_min": "C2", "pitch_max": "C6"},
                },
                {"id": "v2", "type": "dynamical", "params": {"system": "lorenz"}},
                {
                    "id": "v3",
                    "type": "dynamical",
                    "params": {"system": "duffing", "pitch_min": "D3", "pitch_max": "A3"},
                },
                {"id": "v4", "type": "dynamical", "params": {"system": "chua"}},
                {"id": "mix", "type": "sum", "params": {"gain": 0.5}},
                {"id": "out", "type": "output"},
            ],
            [
                ("ramp.out", "q1.in"),
                ("ch.x", "sh1.in"),
                ("ch.gate", "sh1.gate"),
                ("sh1.out", "q2.in"),
                ("tri.out", "sh2.in"),
                ("sh2.out", "q3.in"),
                ("ch.y", "sh3.in"),
                ("clk.out", "sh3.gate"),
                ("sh3.out", "q4.in"),
                ("q1.out", "v1.pitch"),
                ("q2.out", "v2.pitch"),
                ("q3.out", "v3.pitch"),
                ("q4.out", "v4.pitch"),
            ]
            + [(f"v{k}.out", "mix.in") for k in range(1, 5)]
            + [("mix.out", "out.in")],
        ),
        sample_rate=32_000,
        block_size=100,
    ),
    Fixture(
        "f19_keyboard_events",
        "Keyboard (spec §4.10) with key events on exact frames (spec §6): a gliding, "
        "retriggering keyboard over C2–C6 (overlapping keys, a fall back to a held key, a key "
        "outside the range, a release tail) and a legato one without glide; each drives a "
        "voice's pitch and, through an envelope, its amp.",
        patch_doc(
            [
                {
                    "id": "kb",
                    "type": "keyboard",
                    "params": {"glide": 0.3, "pitch_min": "C2", "pitch_max": "C6"},
                },
                {"id": "leg", "type": "keyboard", "params": {"retrigger": False, "note": "E3"}},
                {
                    "id": "env",
                    "type": "envelope",
                    "params": {"attack": 0.1, "decay": 0.3, "sustain": 0.5, "release": 0.2},
                },
                {"id": "env2", "type": "envelope", "params": {"attack": 0.05}},
                {
                    "id": "v",
                    "type": "dynamical",
                    "params": {"system": "rossler", "pitch_min": "C2", "pitch_max": "C6"},
                },
                {"id": "v2", "type": "dynamical", "params": {"system": "rikitake"}},
                {"id": "mix", "type": "sum"},
                {"id": "out", "type": "output"},
            ],
            [
                ("kb.pitch", "v.pitch"),
                ("kb.gate", "env.gate"),
                ("env.out", "v.amp"),
                ("leg.pitch", "v2.pitch"),
                ("leg.gate", "env2.gate"),
                ("env2.out", "v2.amp"),
                ("v.out", "mix.in"),
                ("v2.out", "mix.in"),
                ("mix.out", "out.in"),
            ],
        ),
        block_size=128,
        events=tuple(
            KeyEvent(f, t, b, m)
            for f, t, b, m in [
                (0, "noteOn", "kb", 60),
                (0, "noteOn", "leg", 52),
                (300, "noteOn", "kb", 67),
                (300, "noteOn", "leg", 55),
                (700, "noteOff", "kb", 67),
                (900, "noteOn", "kb", 100),
                (1000, "noteOff", "leg", 52),
                (1200, "noteOff", "kb", 100),
                (1500, "noteOff", "kb", 60),
                (1600, "noteOn", "kb", 48),
                (1600, "noteOff", "leg", 55),
                (1601, "noteOn", "leg", 40),
                (2000, "noteOn", "kb", 72),
                (48_000, "noteOff", "kb", 72),
                (96_000, "noteOff", "kb", 48),
                (100_000, "noteOn", "kb", 55),
                (200_000, "noteOff", "kb", 55),
                (250_000, "noteOn", "leg", 45),
                (300_000, "noteOff", "leg", 40),
                (330_000, "noteOff", "leg", 45),
            ]
        ),
    ),
    Fixture(
        "f20_coupling",
        "Coupling (spec §4.2 step 6, ADR 0026): a locked Lorenz pair (default couple y and "
        "coupling 0.5); a Chua pair through x below its threshold; a Rössler chain A → B → C; "
        "a Rikitake follower with a different parameter; a Duffing follower whose coupling a "
        "triangle moves (through 0, the skip rule); a Lorenz pulled through x by a foreign "
        "drive (a loud square-ish Chua, clipped at μ ± 1.2π).",
        patch_doc(
            [
                {
                    "id": "tri",
                    "type": "modulator",
                    "params": {"shape": "triangle", "period_s": 0.03},
                },
                {"id": "sq", "type": "modulator", "params": {"shape": "square", "period_s": 0.02}},
                {"id": "l1", "type": "dynamical", "params": {"system": "lorenz"}},
                {"id": "l2", "type": "dynamical", "params": {"system": "lorenz"}},
                {"id": "c1", "type": "dynamical", "params": {"system": "chua", "note": "E3"}},
                {
                    "id": "c2",
                    "type": "dynamical",
                    "params": {"system": "chua", "note": "E3", "couple": "x", "coupling": 0.2},
                },
                {"id": "r1", "type": "dynamical", "params": {"system": "rossler", "note": "A2"}},
                {"id": "r2", "type": "dynamical", "params": {"system": "rossler", "note": "A2"}},
                {
                    "id": "r3",
                    "type": "dynamical",
                    "params": {"system": "rossler", "note": "A2", "coupling": 1.0},
                },
                {"id": "k1", "type": "dynamical", "params": {"system": "rikitake", "note": "C4"}},
                {"id": "k2", "type": "dynamical", "params": {"system": "rikitake", "note": "C4"}},
                {"id": "d1", "type": "dynamical", "params": {"system": "duffing", "note": "G3"}},
                {"id": "d2", "type": "dynamical", "params": {"system": "duffing", "note": "G3"}},
                {"id": "src", "type": "dynamical", "params": {"system": "chua", "note": "A1"}},
                {
                    "id": "l3",
                    "type": "dynamical",
                    "params": {"system": "lorenz", "note": "A4", "couple": "x", "coupling": 0.8},
                },
                {"id": "mix", "type": "sum", "params": {"gain": 0.3}},
                {"id": "out", "type": "output"},
            ],
            [
                ("l1.sync", "l2.drive"),
                ("c1.sync", "c2.drive"),
                ("r1.sync", "r2.drive"),
                ("r2.sync", "r3.drive"),
                ("sq.out", "k2.param"),
                ("k1.sync", "k2.drive"),
                ("d1.sync", "d2.drive"),
                ("tri.out", "d2.coupling"),
                ("src.out", "l3.drive"),
            ]
            + [(f"{v}.out", "mix.in") for v in ("l2", "c2", "r3", "k2", "d2", "l3")]
            + [("mix.out", "out.in")],
        ),
    ),
    Fixture(
        "f21_coupling_44k1",
        "Coupling at 44.1 kHz with blocks of 100: a Lorenz leader with pitch lock off and a "
        "moving parameter drives a follower through z (mirror locks), and a Duffing driven by "
        "white Noise.",
        patch_doc(
            [
                {"id": "lfo", "type": "modulator", "params": {"period_s": 0.02}},
                {"id": "hiss", "type": "noise", "params": {"amp": 1.0, "seed": 7}},
                {
                    "id": "lead",
                    "type": "dynamical",
                    "params": {"system": "lorenz", "pitch_lock": False},
                },
                {
                    "id": "fol",
                    "type": "dynamical",
                    "params": {"system": "lorenz", "couple": "z", "coupling": 0.4},
                },
                {"id": "duff", "type": "dynamical", "params": {"system": "duffing", "note": "D3"}},
                {"id": "mix", "type": "sum", "params": {"gain": 0.6}},
                {"id": "out", "type": "output"},
            ],
            [
                ("lfo.out", "lead.param"),
                ("lead.sync", "fol.drive"),
                ("hiss.out", "duff.drive"),
                ("lead.out", "mix.in"),
                ("fol.out", "mix.in"),
                ("duff.out", "mix.in"),
                ("mix.out", "out.in"),
            ],
        ),
        sample_rate=44_100,
        block_size=100,
    ),
    Fixture(
        "f22_noise",
        "Noise (spec §4.15): white, pink and a color moved by a triangle, an amp cable, an "
        "explicit seed, and rand sampled by a Sample & hold into a voice's pitch.",
        patch_doc(
            [
                {
                    "id": "tri",
                    "type": "modulator",
                    "params": {"shape": "triangle", "period_s": 0.02},
                },
                {
                    "id": "clk",
                    "type": "modulator",
                    "params": {"shape": "square", "period_s": 0.005},
                },
                {"id": "white", "type": "noise", "params": {"amp": 0.8}},
                {"id": "pink", "type": "noise", "params": {"color": 1.0, "seed": 12345}},
                {"id": "moving", "type": "noise", "params": {"seed": 2**31 - 1}},
                {"id": "hold", "type": "sample_hold"},
                {"id": "v", "type": "dynamical", "params": {"system": "rossler"}},
                {"id": "mix", "type": "sum", "params": {"gain": 0.5}},
                {"id": "out", "type": "output"},
            ],
            [
                ("tri.out", "moving.color"),
                ("tri.out", "pink.amp"),
                ("white.rand", "hold.in"),
                ("clk.out", "hold.gate"),
                ("hold.out", "v.pitch"),
                ("white.out", "mix.in"),
                ("pink.out", "mix.in"),
                ("moving.out", "mix.in"),
                ("v.out", "mix.in"),
                ("mix.out", "out.in"),
            ],
        ),
        block_size=128,
    ),
    Fixture(
        "f23_ringmod_32k",
        "Ring modulator (spec §4.16) at 32 kHz: two voices with the mix moved by a sine, a "
        "ring modulator with only input a (out = g_a·a), and one with the default mix.",
        patch_doc(
            [
                {"id": "lfo", "type": "modulator", "params": {"period_s": 0.03}},
                {"id": "a", "type": "dynamical", "params": {"system": "lorenz"}},
                {"id": "b", "type": "dynamical", "params": {"system": "duffing", "note": "E4"}},
                {"id": "ring", "type": "ringmod"},
                {"id": "half", "type": "ringmod", "params": {"mix": 0.3}},
                {"id": "full", "type": "ringmod"},
                {"id": "mix", "type": "sum", "params": {"gain": 0.5}},
                {"id": "out", "type": "output"},
            ],
            [
                ("a.out", "ring.a"),
                ("b.out", "ring.b"),
                ("lfo.out", "ring.mix"),
                ("a.out", "half.a"),
                ("b.out", "full.a"),
                ("a.out", "full.b"),
                ("ring.out", "mix.in"),
                ("half.out", "mix.in"),
                ("full.out", "mix.in"),
                ("mix.out", "out.in"),
            ],
        ),
        sample_rate=32_000,
        block_size=256,
    ),
    Fixture(
        "f24_moorespiegel",
        "Moore–Spiegel (ADR 0029) in every role: swept leader, follower through y, the top of "
        "the knob with pitch lock off, and a Chaos box.",
        system_tour("moorespiegel", other="z"),
    ),
    Fixture(
        "f25_aizawa_44k1",
        "Aizawa (ADR 0029) at 44.1 kHz with blocks of 100: swept leader, follower through z "
        "(its default), the top of the knob with pitch lock off, and a Chaos box.",
        system_tour("aizawa", other="z"),
        sample_rate=44_100,
        block_size=100,
    ),
    Fixture(
        "f26_rucklidge",
        "Rucklidge (ADR 0029) in every role: swept leader, follower through y, the top of the "
        "knob with pitch lock off, and a Chaos box.",
        system_tour("rucklidge", other="x"),
    ),
    Fixture(
        "f27_sprottjerk_32k",
        "Sprott's jerk (ADR 0029) at 32 kHz with blocks of 256: swept leader, follower through y "
        "(locked to its own kind: no resets), the top of the knob with pitch lock off, and a "
        "Chaos box.",
        system_tour("sprottjerk", other="z"),
        sample_rate=32_000,
        block_size=256,
    ),
    Fixture(
        "f28_route",
        "The route to chaos (spec v0.9, ADR 0033): a Rössler route leader swept across the "
        "whole knob (x, and z on the right), a chaos-range follower pulled by its sync, Chua "
        "in period 4 and Sprott's jerk past its period-3 window with pitch lock off (the "
        "route's u_default), and Rikitake, which has no route (it plays its chaotic range).",
        patch_doc(
            [
                {
                    "id": "tri",
                    "type": "modulator",
                    "params": {"shape": "triangle", "period_s": 0.05},
                },
                {
                    "id": "lead",
                    "type": "dynamical",
                    "params": {"range": "route", "observable_right": "z", "tonality": 0.0},
                },
                {"id": "fol", "type": "dynamical", "params": {"coupling": 0.8}},
                {
                    "id": "chua",
                    "type": "dynamical",
                    "params": {"system": "chua", "range": "route", "param": 0.5625, "note": "A2"},
                },
                {
                    "id": "sj",
                    "type": "dynamical",
                    "params": {
                        "system": "sprottjerk",
                        "range": "route",
                        "param": 0.95,
                        "pitch_lock": False,
                        "note": "E2",
                    },
                },
                {
                    "id": "rik",
                    "type": "dynamical",
                    "params": {"system": "rikitake", "range": "route", "note": "A3"},
                },
                {"id": "mix", "type": "sum", "params": {"gain": 0.3}},
                {"id": "out", "type": "output"},
            ],
            [
                ("tri.out", "lead.param"),
                ("lead.sync", "fol.drive"),
                ("lead.out", "mix.in"),
                ("fol.out", "mix.in"),
                ("chua.out", "mix.in"),
                ("sj.out", "mix.in"),
                ("rik.out", "mix.in"),
                ("mix.out", "out.in"),
            ],
        ),
    ),
    Fixture(
        "f29_route_follower_44k1",
        "A route follower (spec v0.9) at 44.1 kHz with blocks of 100: a Rössler chaos-range "
        "leader pulls a Rössler route box in chaos through y; a Chua route voice rides a "
        "ramp from period 1 across its first doublings.",
        patch_doc(
            [
                {
                    "id": "ramp",
                    "type": "modulator",
                    "params": {"shape": "ramp_up", "period_s": 0.04, "mode": "once"},
                },
                {"id": "lead", "type": "dynamical", "params": {"param": 0.6}},
                {
                    "id": "fol",
                    "type": "dynamical",
                    "params": {"range": "route", "param": 0.95, "coupling": 0.7},
                },
                {
                    "id": "chua",
                    "type": "dynamical",
                    "params": {"system": "chua", "range": "route", "note": "E3"},
                },
                {"id": "mix", "type": "sum", "params": {"gain": 0.4}},
                {"id": "out", "type": "output"},
            ],
            [
                ("ramp.out", "chua.param"),
                ("lead.sync", "fol.drive"),
                ("lead.out", "mix.in"),
                ("fol.out", "mix.in"),
                ("chua.out", "mix.in"),
                ("mix.out", "out.in"),
            ],
        ),
        sample_rate=44_100,
        block_size=100,
    ),
    # Hindmarsh–Rose (spec v0.9, ADR 0038): the bursting neuron runs only in a Chaos box.
    # Its refusal by a Dynamical box is a document rule (examples/documents.json, "neuron_*").
    Fixture(
        "f32_sum_even",
        "A Sum with law even (spec §4.3): three voices at gain 0.9 (divided by √3), then one "
        "cable into a second even Sum (divided by 1), beside a plain Sum of two.",
        patch_doc(
            [
                {"id": "a", "type": "dynamical", "params": {"note": "A2"}},
                {"id": "b", "type": "dynamical", "params": {"system": "lorenz", "note": "E3"}},
                {"id": "c", "type": "dynamical", "params": {"system": "chua", "note": "A3"}},
                {"id": "three", "type": "sum", "params": {"gain": 0.9, "law": "even"}},
                {"id": "one", "type": "sum", "params": {"gain": 0.7, "law": "even"}},
                {"id": "plain", "type": "sum", "params": {"gain": 0.8}},
                {"id": "out", "type": "output"},
            ],
            [
                ("a.out", "three.in"),
                ("b.out", "three.in"),
                ("c.out", "three.in"),
                ("three.out", "one.in"),
                ("one.out", "plain.in"),
                ("a.out", "plain.in"),
                ("plain.out", "out.in"),
            ],
        ),
    ),
    Fixture(
        "f38_neuron_chaos",
        "The bursting neuron (ADR 0038) in two Chaos boxes: one bursting every 10 ms, its knob "
        "moved by a sine, gating on z at threshold 0.3 (once per burst) into an envelope on a "
        "voice's amp; one at the bottom of the knob gating on x (once per spike), its x and y "
        "on the voice's param and tonality.",
        patch_doc(
            [
                {"id": "lfo", "type": "modulator", "params": {"period_s": 0.03}},
                {
                    "id": "burst",
                    "type": "chaos",
                    "params": {
                        "system": "hindmarshrose",
                        "period_s": 0.01,
                        "section": "z",
                        "threshold": 0.3,
                    },
                },
                {
                    "id": "spike",
                    "type": "chaos",
                    "params": {
                        "system": "hindmarshrose",
                        "period_s": 0.02,
                        "section": "x",
                        "threshold": 0.6,
                        "param": 0.0,
                        "seed": 5,
                    },
                },
                {
                    "id": "env",
                    "type": "envelope",
                    "params": {"attack": 0.0005, "decay": 0.004, "sustain": 0.4, "release": 0.002},
                },
                {"id": "v", "type": "dynamical", "params": {"note": "A3"}},
                {"id": "out", "type": "output"},
            ],
            [
                ("lfo.out", "burst.param"),
                ("burst.gate", "env.gate"),
                ("env.out", "v.amp"),
                ("spike.x", "v.param"),
                ("spike.y", "v.tonality"),
                ("v.out", "out.in"),
            ],
        ),
    ),
    # -- drive loops (spec v0.9 §4.2 step 6 "Drive loops", ADR 0039) -------------------
    Fixture(
        "f30_mutual",
        "Drive loops (spec v0.9, ADR 0039): two Rössler cycles (route, knob 0) 30 cents "
        "apart pulling each other at 0.3 (Huygens' clocks); a Lorenz A3 and a Rössler E4 "
        "(chaos) with unequal knobs, the Lorenz pulled through x; a ring of three Chua voices "
        "at C5, one of them with coupling 0 (it pulls the next but is not pulled).",
        patch_doc(
            [
                {"id": "h1", "type": "dynamical", "params": {"range": "route", "coupling": 0.3}},
                {
                    "id": "h2",
                    "type": "dynamical",
                    "params": {"range": "route", "cents": 30, "coupling": 0.3},
                },
                {
                    "id": "lz",
                    "type": "dynamical",
                    "params": {"system": "lorenz", "couple": "x", "coupling": 0.6},
                },
                {"id": "ro", "type": "dynamical", "params": {"note": "E4", "coupling": 0.2}},
                {"id": "c1", "type": "dynamical", "params": {"system": "chua", "note": "C5"}},
                {
                    "id": "c2",
                    "type": "dynamical",
                    "params": {"system": "chua", "note": "C5", "cents": 15, "coupling": 0},
                },
                {
                    "id": "c3",
                    "type": "dynamical",
                    "params": {"system": "chua", "note": "C5", "cents": -15, "tonality": 0},
                },
                {"id": "mix", "type": "sum", "params": {"gain": 0.3}},
                {"id": "out", "type": "output"},
            ],
            [
                ("h1.sync", "h2.drive"),
                ("h2.sync", "h1.drive"),
                ("lz.sync", "ro.drive"),
                ("ro.sync", "lz.drive"),
                ("c1.sync", "c2.drive"),
                ("c2.sync", "c3.drive"),
                ("c3.sync", "c1.drive"),
                ("h1.out", "mix.in"),
                ("h2.out", "mix.in"),
                ("lz.out", "mix.in"),
                ("ro.out", "mix.in"),
                ("c1.out", "mix.in"),
                ("c2.out", "mix.in"),
                ("c3.out", "mix.in"),
                ("mix.out", "out.in"),
            ],
        ),
    ),
    Fixture(
        "f31_mutual_44k1",
        "Drive loops at 44.1 kHz with blocks of 100: a Duffing (a phase variable) and a "
        "Rikitake at different notes pull each other, the Duffing's knob on a triangle; a "
        "Rössler pair whose coupling a square switches, with a pitch cable on one member and "
        "a one-way follower of the other; a Lorenz pair a semitone apart.",
        patch_doc(
            [
                {
                    "id": "tri",
                    "type": "modulator",
                    "params": {"shape": "triangle", "period_s": 0.02},
                },
                {"id": "sq", "type": "modulator", "params": {"shape": "square", "period_s": 0.016}},
                {"id": "duf", "type": "dynamical", "params": {"system": "duffing", "note": "E3"}},
                {
                    "id": "rik",
                    "type": "dynamical",
                    "params": {"system": "rikitake", "note": "B3", "coupling": 0.4},
                },
                {"id": "r1", "type": "dynamical", "params": {"note": "G3"}},
                {"id": "r2", "type": "dynamical", "params": {"note": "G3", "coupling": 0.15}},
                {"id": "fol", "type": "dynamical", "params": {"system": "lorenz", "note": "G2"}},
                {"id": "l1", "type": "dynamical", "params": {"system": "lorenz", "note": "C6"}},
                {
                    "id": "l2",
                    "type": "dynamical",
                    "params": {"system": "lorenz", "note": "C#6", "coupling": 0.35},
                },
                {"id": "mix", "type": "sum", "params": {"gain": 0.35}},
                {"id": "out", "type": "output"},
            ],
            [
                ("tri.out", "duf.coupling"),
                ("sq.out", "r1.coupling"),
                ("tri.out", "r2.pitch"),
                ("duf.sync", "rik.drive"),
                ("rik.sync", "duf.drive"),
                ("r1.sync", "r2.drive"),
                ("r2.sync", "r1.drive"),
                ("r1.sync", "fol.drive"),
                ("l1.sync", "l2.drive"),
                ("l2.sync", "l1.drive"),
                ("duf.out", "mix.in"),
                ("rik.out", "mix.in"),
                ("r1.out", "mix.in"),
                ("r2.out", "mix.in"),
                ("fol.out", "mix.in"),
                ("l1.out", "mix.in"),
                ("l2.out", "mix.in"),
                ("mix.out", "out.in"),
            ],
        ),
        sample_rate=44_100,
        block_size=100,
    ),
]


def b64(x: np.ndarray) -> str:
    """Base64 of little-endian float64."""
    return base64.b64encode(np.ascontiguousarray(x, dtype="<f8").tobytes()).decode("ascii")


def octave_bands_db(x: np.ndarray, fs: float) -> list[float]:
    """Energy per octave band (dB relative to total) from one Hann-windowed FFT.

    The FFT is zero-padded to the next power of two, like the radix-2 FFT of the TypeScript
    test, so both engines measure on the same frequency grid.
    """
    nfft = 1 << (len(x) - 1).bit_length()
    spec = np.abs(np.fft.rfft(x * np.hanning(len(x)), n=nfft)) ** 2
    freqs = np.arange(len(spec)) * (fs / nfft)
    total = spec[1:].sum()
    out = []
    for fc in BANDS_HZ:
        band = (freqs >= fc / np.sqrt(2)) & (freqs < fc * np.sqrt(2))
        share = spec[band].sum() / total if total > 0 else 0.0  # silence: every band −300 dB
        out.append(float(10 * np.log10(max(share, 1e-30))))
    return out


def statistics(audio: np.ndarray, fs: float, channels: int) -> dict[str, list[float]]:
    """Level (standard deviation), level per segment and octave bands, channel after channel."""
    seg = round(SEGMENT_S * fs)
    out: dict[str, list[float]] = {"std": [], "segment_std": [], "bands_db": []}
    for c in range(channels):
        x = audio[:, c]
        out["std"].append(float(np.std(x)))
        out["segment_std"] += [float(np.std(x[i : i + seg])) for i in range(0, len(x), seg)]
        out["bands_db"] += octave_bands_db(x, fs)
    return out


def solo(doc: Doc, voice: str) -> Doc:
    """``doc`` with every dynamical box except ``voice`` removed, with their cables."""
    others = {b["id"] for b in doc["blocks"] if b["type"] == "dynamical" and b["id"] != voice}
    return {
        **doc,
        "blocks": [b for b in doc["blocks"] if b["id"] not in others],
        "cables": [
            c
            for c in doc["cables"]
            if c["from"].split(".")[0] not in others and c["to"].split(".")[0] not in others
        ],
    }


def reseeded(doc: Doc, k: int) -> Doc:
    """``doc`` for ensemble member ``k``: each seed s becomes s + k·1000003 mod 2³¹.

    Every seeded box (voices and Chaos boxes) is reseeded. Boxes that share a seed keep
    sharing one, so the patch keeps its structure.
    """
    out = copy.deepcopy(doc)
    for b in out["blocks"]:
        if b["type"] in SEEDED_TYPES:
            params = b.get("params", {})
            seed = params.get("seed")
            seed = stable_seed(b["id"]) if seed is None else seed
            b["params"] = {**params, "seed": (seed + 1_000_003 * k) % 2**31}
    return out


def render(
    doc: Doc, fs: int, block: int, events: tuple[KeyEvent, ...] = (), **length: Any
) -> tuple[np.ndarray, Patch]:
    patch = Patch.from_dict(doc)
    return patch.render(sample_rate=fs, block_size=block, events=events, **length), patch


def stats_with_spread(
    doc: Doc,
    fs: int,
    block: int,
    channels: int,
    audio: np.ndarray | None = None,
    events: tuple[KeyEvent, ...] = (),
) -> dict[str, Any]:
    """Statistics of ``doc`` (rendered as ``audio`` if given) and their spread over the seeds."""
    if audio is None:
        audio = render(doc, fs, block, events, seconds=STATS_SECONDS)[0]
    value = statistics(audio, fs, channels)
    members = [value] + [
        statistics(
            render(reseeded(doc, k), fs, block, events, seconds=STATS_SECONDS)[0], fs, channels
        )
        for k in range(1, ENSEMBLE + 1)
    ]
    spread = {name: np.std([m[name] for m in members], axis=0, ddof=1).tolist() for name in value}
    return {"value": value, "spread": spread}


def modulator_windows(block: Modulator, fs: int) -> list[dict[str, Any]]:
    """Cut the first PREFIX samples and EDGE samples around each cycle edge k·T·fs."""
    edges = [round(k * block.params.period_s * fs) for k in range(1, WRAPS + 1)]
    m = Modulator(block.id, **block.params.to_dict())
    m.reset(fs)
    y = m.process(max(PREFIX, edges[-1] + EDGE + 1), {})["out"]
    starts = [(0, PREFIX)] + [(e - EDGE, e + EDGE + 1) for e in edges]
    return [{"start": a, "values_f64_b64": b64(y[a:b])} for a, b in starts]


def control_taps(patch: Patch) -> list[str]:
    """``"block.port"`` of every output of every playing box, in patch order."""
    return [
        f"{b.id}.{port.name}"
        for b in patch.blocks.values()
        if b.type_name in PLAYING_TYPES
        for port in b.OUTPUTS
    ]


def export(
    doc: Doc,
    patch_path: str,
    about: str,
    fs: int,
    block: int,
    events: tuple[KeyEvent, ...] = (),
) -> dict[str, Any]:
    patch = Patch.from_dict(doc)
    initial = {
        b.id: b.initial_state().tolist()
        for b in patch.blocks.values()
        if isinstance(b, Dynamical | Chaos)
    }
    modulators = {
        b.id: modulator_windows(b, fs) for b in patch.blocks.values() if isinstance(b, Modulator)
    }
    taps = control_taps(patch)
    prefix = patch.render(
        n_samples=PREFIX, sample_rate=fs, block_size=block, events=events, taps=taps
    )
    controls = {ref: b64(patch.last_taps[ref]) for ref in taps}
    long, long_patch = render(doc, fs, block, events, seconds=STATS_SECONDS)
    channels = 1 if np.array_equal(long[:, 0], long[:, 1]) else 2
    voices = [b for b in patch.blocks.values() if isinstance(b, Dynamical)]
    renders = [{"solo": None, **stats_with_spread(doc, fs, block, channels, long, events)}]
    if len(voices) > 1:
        renders += [
            {"solo": v.id, **stats_with_spread(solo(doc, v.id), fs, block, channels, None, events)}
            for v in voices
        ]
    last = long_patch.last_render
    stats: dict[str, Any] = {
        "seconds": STATS_SECONDS,
        "segment_s": SEGMENT_S,
        "channels": channels,
        "ensemble": ENSEMBLE,
        "band_centres_hz": BANDS_HZ,
        "safety_resets": last.safety_resets if last else {},
        "renders": renders,
    }
    pitched = (
        len(voices) == 1
        and voices[0].params.pitch_lock
        and not any(c.dst_block == voices[0].id for c in patch.cables)
    )
    if pitched:  # for engines that measure pitch (the TypeScript test does not)
        v = voices[0]
        stats["pitch_hz"] = measure_pitch(
            long[fs // 2 :, 0], fs, v.entry.period_method, v.frequency_hz
        )
        stats["pitch_method"] = v.entry.period_method
        stats["nominal_hz"] = v.frequency_hz
    out: dict[str, Any] = {
        "about": about,
        "patch": patch_path,
        "sample_rate": fs,
        "block_size": block,
        "initial_states": initial,
        "modulators": modulators,
    }
    if events:  # only in files that need them: older files stay byte-identical
        out["events"] = [e.to_dict() for e in events]
    if controls:
        out["controls"] = controls
    return out | {
        "prefix": {
            "n": PREFIX,
            "left_f64_b64": b64(prefix[:, 0]),
            "right_f64_b64": b64(prefix[:, 1]),
            "ts_max_abs_error": None,
            "ts_platform": None,
        },
        "stats": stats,
    }


def keep_typescript_record(data: dict[str, Any], path: Path) -> bool:
    """Copy the TypeScript record from the old file if the prefix is unchanged."""
    if not path.exists():
        return False
    old = json.loads(path.read_text(encoding="utf-8")).get("prefix", {})
    new = data["prefix"]
    if (old.get("left_f64_b64"), old.get("right_f64_b64")) != (
        new["left_f64_b64"],
        new["right_f64_b64"],
    ):
        return False
    new["ts_max_abs_error"] = old.get("ts_max_abs_error")
    new["ts_platform"] = old.get("ts_platform")
    return new["ts_max_abs_error"] is not None


def demo_events(name: str) -> tuple[KeyEvent, ...]:
    """Return the scripted key events a demo is rendered with (``render_demos.py``), if any."""
    if name != "18_keyboard_voice":
        return ()
    spec = importlib.util.spec_from_file_location(
        "render_demos", LAB / "scripts" / "render_demos.py"
    )
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module  # dataclasses look their module up here
    spec.loader.exec_module(module)
    return tuple(module.keyboard_events(fs=FS))


Source = tuple[str, Doc, str, str, int, int, tuple[KeyEvent, ...]]


def sources() -> list[Source]:
    """(name, patch, path relative to examples/, about, sample rate, block size, key events)."""
    demos = [
        (p.stem, json.loads(p.read_text(encoding="utf-8")), f"patches/{p.name}", "demo patch")
        for p in sorted(PATCHES.glob("*.json"))
    ]
    out: list[Source] = [
        (name, doc, rel, about, FS, BLOCK, demo_events(name)) for name, doc, rel, about in demos
    ]
    for f in FIXTURES:
        rel = f"golden/patches/{f.name}.json"
        out.append((f.name, f.doc, rel, f.about, f.sample_rate, f.block_size, f.events))
    return out


def write_fixture_patches() -> None:
    FIXTURE_PATCHES.mkdir(parents=True, exist_ok=True)
    for f in FIXTURES:
        text = json.dumps(f.doc, indent=2, ensure_ascii=False) + "\n"
        (FIXTURE_PATCHES / f"{f.name}.json").write_text(text, encoding="utf-8")


def main() -> None:
    write_fixture_patches()
    stale = []
    only = set(sys.argv[1:])  # optional: export only these names
    for name, doc, rel, about, fs, block, events in sources():
        if only and name not in only:
            continue
        data = export(doc, rel, about, fs, block, events)
        path = GOLDEN / f"{name}.json"
        if not keep_typescript_record(data, path):
            stale.append(name)
        path.write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
        level = data["stats"]["renders"][0]["value"]["std"][0]
        print(f"{name}: level {level:.3f}", flush=True)
    print(f"wrote {GOLDEN}")
    if stale:
        print(
            f"prefix changed or not yet measured for {', '.join(stale)}: record the TypeScript "
            "error with `GOLDEN_RECORD=1 npx vitest run packages/engine/test/golden.test.ts` "
            "(repository root)"
        )


if __name__ == "__main__":
    main()
