"""Playing boxes: Keyboard, Envelope, Chaos, Sample & hold, Quantizer (spec §3, §4.10–4.14).

Each test checks one rule of the spec. The blocks are driven directly (``reset`` then
``process`` per chunk) or through a patch with key events placed on exact frames (spec §6).
Most rules are exact (gates, held values, chosen notes); tolerances are stated where a
closed form is compared with a recurrence.
"""

from __future__ import annotations

import math
from collections.abc import Mapping, Sequence
from typing import Any

import numpy as np
import pytest

from chaotic_sound.blocks import (
    Block,
    Chaos,
    Dynamical,
    Envelope,
    Keyboard,
    Quantizer,
    SampleHold,
)
from chaotic_sound.catalog import Catalog
from chaotic_sound.dsp import (
    CHAOS_HYSTERESIS,
    ENVELOPE_ATTACK,
    ENVELOPE_DECAY,
    ENVELOPE_IDLE,
    ENVELOPE_RELEASE,
    KEYBOARD_MAX_KEYS,
    LN6,
    LN1000,
    SCALES,
    chaos_slew_coefficient,
    envelope_coefficients,
    envelope_seconds,
    glide_seconds,
    keyboard_pitch,
    schmitt_gate,
)
from chaotic_sound.patch import KeyEvent, Patch, PatchError
from chaotic_sound.systems import list_systems, systems_for

FS = 48_000


def run(
    block: Block,
    n: int,
    inputs: Mapping[str, np.ndarray] | None = None,
    chunk: int = 512,
    fs: float = FS,
) -> dict[str, np.ndarray]:
    """Reset ``block`` and render ``n`` samples, ``chunk`` at a time; outputs concatenated."""
    block.reset(fs)
    parts: dict[str, list[np.ndarray]] = {}
    for pos in range(0, n, chunk):
        m = min(chunk, n - pos)
        ins: dict[str, Any] = {k: v[pos : pos + m] for k, v in (inputs or {}).items()}
        for name, y in block.process(m, ins).items():
            parts.setdefault(name, []).append(y)
    return {k: np.concatenate(v) for k, v in parts.items()}


def keyboard_patch(**params: Any) -> Patch:
    """A Keyboard box ``kb`` alone (its outputs are read through taps)."""
    p = Patch()
    p.add_block("keyboard", "kb", **params)
    p.add_block("output", "out")
    return p


def play(
    patch: Patch,
    n: int,
    script: Sequence[tuple[int, str, int]],
    *,
    fs: float = FS,
    block_size: int = 512,
    taps: Sequence[str] = ("kb.pitch", "kb.gate"),
) -> dict[str, np.ndarray]:
    """Render with key events (frame, "noteOn"/"noteOff", note) on block ``kb``."""
    events = [KeyEvent(f, t, "kb", m) for f, t, m in script]
    patch.render(n_samples=n, sample_rate=fs, block_size=block_size, events=events, taps=taps)
    return patch.last_taps


def q(m: float, lo: float = 33.0, hi: float = 81.0) -> float:
    """Pitch control of MIDI note m in the default range A1 … A5."""
    return (m - lo) / (hi - lo)


# -- §3 gates --------------------------------------------------------------------------


def test_a_gate_is_high_at_half_and_rises_from_minus_one() -> None:
    # Sample & hold: the gate rises at 0.5 exactly, not at 0.4999…; a gate that starts high
    # rises on the first sample (g[−1] = 0).
    gate = np.array([0.6, 0.6, 0.0, 0.4999999999999999, 0.5, 0.5, 0.2, 1.0])
    x = np.arange(8, dtype=float) / 10
    out = run(SampleHold("sh"), 8, {"in": x, "gate": gate})["out"]
    np.testing.assert_array_equal(out, [0.0, 0.0, 0.0, 0.0, 0.4, 0.4, 0.4, 0.7])


# -- §4.10 Keyboard ------------------------------------------------------------------


def test_keyboard_without_events_plays_its_note_with_the_gate_low() -> None:
    p = keyboard_patch(note="E4")
    t = play(p, 1000, [])
    np.testing.assert_array_equal(t["kb.pitch"], np.full(1000, q(64)))
    np.testing.assert_array_equal(t["kb.gate"], np.zeros(1000))


def test_keyboard_last_key_wins_and_release_falls_back_without_a_rise() -> None:
    p = keyboard_patch(retrigger=False)
    script = [(10, "noteOn", 57), (20, "noteOn", 60), (30, "noteOn", 64), (40, "noteOff", 64),
              (50, "noteOff", 57), (60, "noteOff", 60)]  # fmt: skip
    t = play(p, 80, script)
    pitch, gate = t["kb.pitch"], t["kb.gate"]
    assert pitch[9] == q(57) and pitch[10] == q(57)  # A3 is the `note`: no change
    assert pitch[20] == q(60) and pitch[30] == q(64)
    assert pitch[40] == q(60)  # back to the most recent key still held
    assert pitch[50] == q(60)  # releasing a key below the top changes nothing
    assert pitch[79] == q(60)  # the pitch stays after the last release
    np.testing.assert_array_equal(gate[:10], 0.0)
    np.testing.assert_array_equal(gate[10:60], 1.0)  # legato: no dips, no new rise
    np.testing.assert_array_equal(gate[60:], 0.0)


def test_keyboard_retrigger_drops_the_gate_for_exactly_one_sample() -> None:
    p = keyboard_patch()
    script = [(10, "noteOn", 57), (20, "noteOn", 60), (30, "noteOff", 60), (40, "noteOn", 62)]
    gate = play(p, 60, script)["kb.gate"]
    expected = np.zeros(60)
    expected[10:] = 1.0
    expected[20] = 0.0  # pressed over a held key: one sample low
    expected[40] = 0.0
    np.testing.assert_array_equal(gate, expected)  # no dip when 60 falls back to 57


def test_keyboard_dip_survives_a_chunk_boundary_and_any_chunk_size() -> None:
    p = keyboard_patch(glide=0.4)
    script = [(0, "noteOn", 45), (128, "noteOn", 69), (300, "noteOff", 69), (301, "noteOn", 50)]
    ref = play(p, 700, script, block_size=128)
    for size in (1, 7, 128, 4096):
        t = play(p, 700, script, block_size=size)
        for k in ref:
            np.testing.assert_array_equal(t[k], ref[k], err_msg=f"{k} with chunks of {size}")
    assert ref["kb.gate"][128] == 0.0 and ref["kb.gate"][127] == 1.0


def test_keyboard_glide_is_a_one_pole_and_the_first_note_jumps() -> None:
    u = 0.5
    p = keyboard_patch(glide=u)
    pitch = play(p, 3000, [(100, "noteOn", 45), (1000, "noteOn", 69)])["kb.pitch"]
    assert pitch[99] == q(57)  # `note` before any key
    np.testing.assert_array_equal(pitch[100:1000], q(45))  # the first key jumps
    t_g = 0.002 * 500.0**u
    assert glide_seconds(u) == t_g
    alpha = 1.0 - math.exp(-1.0 / (t_g * FS))
    k = np.arange(1, 2001)
    closed = q(69) + (q(45) - q(69)) * (1.0 - alpha) ** k
    # The recurrence and the closed form differ by rounding only (2000 steps: < 1e-13).
    np.testing.assert_allclose(pitch[1000:], closed, rtol=0, atol=1e-13)


def test_keyboard_glide_zero_jumps_and_keys_outside_the_range_clip() -> None:
    p = keyboard_patch(pitch_min="C3", pitch_max="C4")
    pitch = play(p, 40, [(10, "noteOn", 72), (20, "noteOn", 20), (30, "noteOn", 55)])["kb.pitch"]
    assert pitch[10] == 1.0 and pitch[20] == 0.0
    assert pitch[30] == keyboard_pitch(55, 48, 60) == 7 / 12


def test_keyboard_forgets_the_oldest_of_too_many_keys() -> None:
    p = keyboard_patch(retrigger=False)
    notes = list(range(40, 40 + KEYBOARD_MAX_KEYS + 1))  # 17 keys
    script = [(i, "noteOn", m) for i, m in enumerate(notes)]
    # Release every key but the oldest: the gate drops although 40 was never released.
    script += [(100 + i, "noteOff", m) for i, m in enumerate(notes[1:])]
    t = play(p, 200, script)
    last = 100 + KEYBOARD_MAX_KEYS - 1  # the 16th release
    assert t["kb.gate"][last - 1] == 1.0
    np.testing.assert_array_equal(t["kb.gate"][last:], 0.0)
    assert t["kb.pitch"][199] == q(56)  # the top key stays the pitch after the release


@pytest.mark.parametrize("note", [-1, 128, 60.5, math.nan, True, "60", None])
def test_keyboard_ignores_invalid_key_numbers(note: Any) -> None:
    kb = Keyboard("kb")
    kb.reset(FS)
    kb.note_on(note)
    out = kb.process(4, {})
    np.testing.assert_array_equal(out["gate"], 0.0)
    np.testing.assert_array_equal(out["pitch"], q(57))


def test_keyboard_accepts_an_integer_written_as_a_float_and_unknown_ids_are_ignored() -> None:
    p = keyboard_patch()
    events = [KeyEvent(0, "noteOn", "kb", 60.0), KeyEvent(0, "noteOn", "nobody", 61),  # type: ignore[arg-type]
              KeyEvent(0, "noteOn", "out", 62)]  # fmt: skip
    p.render(n_samples=4, events=events, taps=["kb.pitch"])
    np.testing.assert_array_equal(p.last_taps["kb.pitch"], q(60))


def test_keyboard_reset_forgets_held_keys() -> None:
    kb = Keyboard("kb", glide=0.3)
    kb.reset(FS)
    kb.note_on(60)
    assert kb.process(4, {})["gate"][0] == 1.0
    kb.reset(FS)
    out = kb.process(4, {})
    np.testing.assert_array_equal(out["gate"], 0.0)
    np.testing.assert_array_equal(out["pitch"], q(57))


def test_keyboard_scripted_sequence_matches_the_typescript_engine() -> None:
    """The same script and hard-coded samples are in packages/engine/test/rules-playing.test.ts."""
    p = keyboard_patch(glide=0.5, pitch_min="C2", pitch_max="C6")
    script = [(3, "noteOn", 60), (10, "noteOn", 67), (20, "noteOff", 67), (25, "noteOff", 60),
              (30, "noteOn", 72)]  # fmt: skip
    t = play(p, 40, script, fs=1000, block_size=4)
    expected_pitch = {
        2: 0.4375, 3: 0.5, 10: 0.5032247443658973, 19: 0.5292206995679323,
        20: 0.5285745558904515, 29: 0.5233657330542909, 30: 0.5283771907145361,
        39: 0.5687765570055077,
    }  # fmt: skip
    for i, v in expected_pitch.items():
        assert t["kb.pitch"][i] == pytest.approx(v, abs=1e-15), i
    np.testing.assert_array_equal(np.flatnonzero(t["kb.gate"]), [*range(3, 10), *range(11, 25),
                                                                *range(30, 40)])  # fmt: skip


# -- §4.11 Envelope --------------------------------------------------------------------


def gate_signal(n: int, on: int, off: int) -> np.ndarray:
    g = np.zeros(n)
    g[on:off] = 1.0
    return g


def test_envelope_coefficients_follow_the_spec() -> None:
    a, d, r = envelope_coefficients(0.25, 0.6, 0.65, FS)
    assert envelope_seconds(0.25) == 0.001 * 10000.0**0.25
    assert a == 1.0 - math.exp(-LN6 / (0.001 * 10000.0**0.25 * FS))
    assert d == 1.0 - math.exp(-LN1000 / (0.001 * 10000.0**0.6 * FS))
    assert r == 1.0 - math.exp(-LN1000 / (0.001 * 10000.0**0.65 * FS))
    assert envelope_seconds(0.0) == 0.001 and envelope_seconds(1.0) == 10.0


def test_envelope_attack_reaches_one_after_the_attack_time() -> None:
    for u in (0.0, 0.25, 0.5):
        n_attack = envelope_seconds(u) * FS
        env = Envelope("e", attack=u, sustain=1.0)
        y = run(env, int(n_attack) + 50, {"gate": np.ones(int(n_attack) + 50)})["out"]
        first = int(np.argmax(y >= 1.0))
        # 1.2·(1 − (1 − a)^k) ≥ 1 first at k = ceil(N): sample index ceil(N) − 1 (± 1 ulp).
        assert abs(first + 1 - n_attack) <= 1.0, (u, first, n_attack)
        assert np.all(np.diff(y[: first + 1]) > 0)  # rising all the way, no overshoot
        assert y.max() == 1.0


def test_envelope_decay_and_release_lose_60_db_in_their_time() -> None:
    env = Envelope("e", attack=0.0, decay=0.5, sustain=0.25, release=0.5)
    t = envelope_seconds(0.5)
    on = int(3 * t * FS)
    n = 2 * on
    y = run(env, n, {"gate": gate_signal(n, 0, on)})["out"]
    top = int(np.argmax(y >= 1.0))
    k = round(t * FS)
    # Distance to sustain after T_d: 1/1000 of the start (0.75), within rounding of k.
    dist = (y[top + k] - 0.25) / 0.75
    assert dist == pytest.approx(1e-3, rel=1e-3)
    level = y[on - 1]
    assert level == pytest.approx(0.25, abs=1e-6)
    assert y[on - 1 + k] / level == pytest.approx(1e-3, rel=1e-3)


def test_envelope_stages_and_idle_after_the_release() -> None:
    env = Envelope("e", attack=0.0, decay=0.0, sustain=0.5, release=0.0)
    env.reset(FS)
    assert env.stage == ENVELOPE_IDLE
    env.process(5, {"gate": np.ones(5)})
    assert env.stage == ENVELOPE_ATTACK
    env.process(200, {"gate": np.ones(200)})
    assert env.stage == ENVELOPE_DECAY
    env.process(10, {"gate": np.zeros(10)})
    assert env.stage == ENVELOPE_RELEASE
    y = env.process(FS, {"gate": np.zeros(FS)})["out"]
    assert env.stage == ENVELOPE_IDLE and y[-1] == 0.0  # flushed below 1e-30


def test_envelope_rise_restarts_the_attack_from_the_current_value() -> None:
    env = Envelope("e")
    n = 4800
    g = gate_signal(n, 0, 1000)
    g[1200:] = 1.0  # a new rise during the release
    y = run(env, n, {"gate": g})["out"]
    # No jump: the step at the new rise is an attack step from the current level.
    a, _, _ = envelope_coefficients(0.25, 0.6, 0.65, FS)
    assert y[1200] == y[1199] + a * (1.2 - y[1199])
    assert 0.0 < y[1199] < 1.0 and y[1200] > y[1199]


def test_envelope_without_a_gate_is_zero_and_never_exceeds_one() -> None:
    np.testing.assert_array_equal(run(Envelope("e"), 1000)["out"], 0.0)
    rng = np.random.default_rng(1)
    g = (rng.random(20000) < 0.01).astype(float)  # many short gates
    y = run(Envelope("e", attack=0.1, sustain=1.0), 20000, {"gate": g}, chunk=37)["out"]
    assert y.min() >= 0.0 and y.max() <= 1.0


# -- §4.12 Chaos -----------------------------------------------------------------------

SYSTEM_NAMES = tuple(list_systems())


@pytest.mark.parametrize("system", systems_for("dynamical"))
def test_chaos_seeds_like_a_dynamical_box(system: str, catalog: Catalog) -> None:
    c = Chaos("same_id", system=system)
    d = Dynamical("same_id", system=system)
    np.testing.assert_array_equal(c.initial_state(), d.initial_state())
    assert Chaos("x", seed=12).seed == 12


@pytest.mark.parametrize("system", SYSTEM_NAMES)
def test_chaos_outputs_follow_the_catalog_scaling(system: str, catalog: Catalog) -> None:
    c = Chaos("c", system=system, period_s=0.05, param=0.3)
    out = run(c, 20000, chunk=333)
    e = c.entry
    for name in ("x", "y", "z"):
        y = out[name]
        assert y.min() >= 0.0 and y.max() <= 1.0
    # Rebuild x from its output: inside (0, 1) the scaling is invertible (u is steady).
    x = out["x"]
    inside = (x > 0) & (x < 1)
    v = e.mean("x", 0.3) + (x[inside] - 0.5) / 0.5 * e.peak("x", 0.3)
    assert np.all(np.isfinite(v)) and inside.mean() > 0.95
    if system == "duffing":  # z is the drive phase: a ramp from 0 to 1
        z = out["z"]
        assert np.sum(np.diff(z) < -0.5) == pytest.approx(20000 / FS / 0.05, abs=1)


def test_chaos_loops_take_period_s() -> None:
    # Duffing's period is the drive period: the phase ramp wraps once per period_s exactly
    # (to the sample), whatever the knob does.
    lfo = 0.5 + 0.5 * np.sin(np.linspace(0, 20, 96_000))
    out = run(Chaos("c", system="duffing", period_s=0.1), 96_000, {"param": lfo})
    wraps = np.flatnonzero(np.diff(out["z"]) < -0.5)
    np.testing.assert_allclose(np.diff(wraps), 4800, atol=1)
    # Rössler at period 0.25 s: its gate on x (one rise per loop) rises about 4 times a second.
    g = run(Chaos("c", system="rossler", period_s=0.25), 10 * FS)["gate"]
    rises = np.sum(np.diff(g) > 0)
    assert 36 <= rises <= 42


def test_chaos_parameter_smoother_is_capped() -> None:
    for t, tau in ((0.001, 0.005), (0.01, 0.02), (0.1, 0.2), (1.0, 0.25), (600.0, 0.25)):
        assert chaos_slew_coefficient(t, FS) == 1.0 - math.exp(-1.0 / (tau * FS))


def test_schmitt_gate_has_one_edge_per_crossing() -> None:
    s = np.array([0.4, 0.5, 0.495, 0.4901, 0.49, 0.489, 0.5, 0.2, 0.0, 1.0])
    out = np.empty_like(s)
    state = np.zeros(1)
    schmitt_gate(s, 0.5, CHAOS_HYSTERESIS, state, out)
    np.testing.assert_array_equal(out, [0, 1, 1, 1, 1, 0, 1, 0, 0, 1])
    # threshold 0: always high; threshold 1: only at the clip.
    schmitt_gate(np.array([0.0, 0.3]), 0.0, CHAOS_HYSTERESIS, np.zeros(1), out[:2])
    np.testing.assert_array_equal(out[:2], [1, 1])


def test_chaos_gate_watches_the_section_output() -> None:
    for section in ("x", "y", "z"):
        out = run(Chaos("c", period_s=0.05, section=section, threshold=0.6), 20000, chunk=100)
        s, g = out[section], out["gate"]
        assert np.all(s[g == 0] < 0.6 + 1e-12) and np.all(s[g == 1] >= 0.6 - CHAOS_HYSTERESIS)
        assert 0.0 < g.mean() < 1.0


def test_chaos_counts_safety_resets(catalog: Catalog) -> None:
    import dataclasses

    entry = catalog["lorenz"]
    tight = dataclasses.replace(entry, bounds_hi=entry.bounds_hi * 0 + 5.0)
    broken = Catalog({**catalog.entries, "lorenz": tight}, catalog.metadata)
    p = Patch(catalog=broken)
    p.add_block("chaos", "c", period_s=0.01)
    p.add_block("output", "out")
    p.render(n_samples=2000)
    assert p.last_render is not None and p.last_render.safety_resets["c"] > 0


# -- §4.13 Sample & hold ---------------------------------------------------------------


def test_sample_hold_follows_without_a_gate_and_takes_the_first_sample() -> None:
    x = np.linspace(0, 1, 100)
    np.testing.assert_array_equal(run(SampleHold("s"), 100, {"in": x})["out"], x)
    out = run(SampleHold("s"), 100, {"in": x, "gate": np.zeros(100)})["out"]
    np.testing.assert_array_equal(out, x[0])
    np.testing.assert_array_equal(run(SampleHold("s"), 10, {"gate": np.ones(10)})["out"], 0.0)


def test_sample_hold_samples_at_each_rise_whatever_the_chunks() -> None:
    rng = np.random.default_rng(3)
    x = rng.random(5000)
    g = (np.sin(np.arange(5000) / 17.0) > 0.3).astype(float)
    ref = run(SampleHold("s"), 5000, {"in": x, "gate": g}, chunk=5000)["out"]
    rises = np.flatnonzero((g >= 0.5) & (np.concatenate([[0.0], g[:-1]]) < 0.5))
    for i in range(5000):
        last = rises[rises <= i]
        expected = x[last[-1]] if len(last) else x[0]
        assert ref[i] == expected
    for chunk in (1, 13, 128):
        np.testing.assert_array_equal(
            run(SampleHold("s"), 5000, {"in": x, "gate": g}, chunk=chunk)["out"], ref
        )


# -- §4.14 Quantizer -------------------------------------------------------------------


def notes_of(block: Quantizer, x: np.ndarray) -> np.ndarray:
    run(block, len(x), {"in": x}, chunk=len(x))
    return block.last_notes


def test_quantizer_defaults_cover_a2_to_a4_in_a_minor_pentatonic() -> None:
    x = np.linspace(0, 1, 2001)
    notes = notes_of(Quantizer("q"), x)
    assert notes[0] == 45 and notes[-1] == 69
    assert set(np.unique(notes)) == {45, 48, 50, 52, 55, 57, 60, 62, 64, 67, 69}
    out = run(Quantizer("q"), 2001, {"in": x})["out"]
    np.testing.assert_array_equal(out, (notes - 33) / 48)
    assert np.all(np.diff(notes) >= 0)


def test_quantizer_tie_goes_to_the_lower_note_and_low_above_high_inverts() -> None:
    # m = 33 + x·48 with x = in (low 0, high 1). The A minor pentatonic notes around 46.5
    # are 45 and 48: 46.5 is a tie (→ 45), and anything above it goes to 48.
    tie = (46.5 - 33) / 48
    q = Quantizer("q", low=0.0, high=1.0)
    assert notes_of(q, np.array([tie]))[0] == 45
    assert notes_of(q, np.array([tie + 1e-12]))[0] == 48
    inv = notes_of(Quantizer("q", low=0.75, high=0.25), np.array([0.0, 1.0]))
    np.testing.assert_array_equal(inv, [69, 45])


@pytest.mark.parametrize("scale", list(SCALES))
def test_quantizer_scales_use_only_their_notes(scale: str) -> None:
    q = Quantizer("q", scale=scale, root="D", low=0.0, high=1.0, pitch_min="C2", pitch_max="C6")
    notes = notes_of(q, np.linspace(0, 1, 5001))
    pcs = {int(n - 2) % 12 for n in notes}
    assert pcs == set(SCALES[scale])
    assert notes.min() >= 36 and notes.max() <= 84


def test_quantizer_falls_back_to_semitones_when_the_range_holds_no_scale_note() -> None:
    q = Quantizer("q", scale="octaves", root="C", low=0.0, high=1.0, pitch_min="D3",
                  pitch_max="A3")  # fmt: skip
    notes = notes_of(q, np.linspace(0, 1, 701))
    np.testing.assert_array_equal(np.unique(notes), np.arange(50, 58))
    # One note of the scale in range: every input goes to it.
    q = Quantizer("q", scale="octaves", root="F", low=0.0, high=1.0, pitch_min="D3",
                  pitch_max="A3")  # fmt: skip
    np.testing.assert_array_equal(np.unique(notes_of(q, np.linspace(0, 1, 701))), [53])


def test_quantizer_feeds_a_voice_exact_notes(catalog: Catalog) -> None:
    # The quantized control, read by a voice with the same range, gives m(t) = the note.
    q = Quantizer("q", scale="major", root="C", pitch_min="C2", pitch_max="C6")
    out = run(q, 101, {"in": np.linspace(0, 1, 101)})["out"]
    midi = 36 + out * (84 - 36)
    np.testing.assert_allclose(midi, np.round(midi), atol=1e-12)


# -- parameters and the patch ----------------------------------------------------------


@pytest.mark.parametrize(
    ("type_name", "params"),
    [
        ("keyboard", {"note": "C9"}),
        ("keyboard", {"pitch_min": "A5", "pitch_max": "A1"}),
        ("keyboard", {"glide": 1.5}),
        ("keyboard", {"retrigger": "yes"}),
        ("envelope", {"attack": -0.1}),
        ("envelope", {"sustain": "high"}),
        ("chaos", {"period_s": 0.001}),
        ("chaos", {"period_s": 601}),
        ("chaos", {"section": "w"}),
        ("chaos", {"system": "thomas"}),
        ("chaos", {"threshold": 2}),
        ("chaos", {"seed": -1}),
        ("quantizer", {"scale": "ionian"}),
        ("quantizer", {"root": "H"}),
        ("quantizer", {"root": "Bb"}),
        ("quantizer", {"low": 1.1}),
        ("sample_hold", {"gain": 1.0}),
    ],
)
def test_invalid_settings_are_rejected(type_name: str, params: dict[str, Any]) -> None:
    p = Patch()
    with pytest.raises(ValueError):
        p.add_block(type_name, "b", **params)


def test_writers_omit_defaults_of_the_new_boxes() -> None:
    p = Patch()
    p.add_block("keyboard", "kb", note="A3", glide=0.0, retrigger=True)
    p.add_block("envelope", "env", attack=0.25, decay=0.6, sustain=0.6, release=0.65)
    p.add_block("chaos", "c", system="lorenz", period_s=1.0, section="x", threshold=0.5)
    p.add_block("sample_hold", "sh")
    p.add_block("quantizer", "qz", scale="pentatonic_minor", root="A", low=0.25, high=0.75)
    assert all(b["params"] == {} for b in p.to_dict()["blocks"])


def test_event_arguments_are_checked() -> None:
    with pytest.raises(ValueError):
        KeyEvent(-1, "noteOn", "kb", 60)
    with pytest.raises(ValueError):
        KeyEvent(0, "press", "kb", 60)
    p = keyboard_patch()
    with pytest.raises(PatchError):
        p.render(n_samples=10, taps=["kb.nothing"])


def test_a_playing_patch_does_not_depend_on_the_chunk_size(catalog: Catalog) -> None:
    p = Patch()
    p.add_block("keyboard", "kb", glide=0.3)
    p.add_block("chaos", "c", system="rossler", period_s=0.03, section="y")
    p.add_block("sample_hold", "sh")
    p.add_block("quantizer", "qz", scale="blues")
    p.add_block("envelope", "env", attack=0.1, decay=0.3, release=0.3)
    p.add_block("dynamical", "v", system="chua")
    p.add_block("output", "out")
    for a, b in [("c.x", "sh.in"), ("c.gate", "sh.gate"), ("sh.out", "qz.in"),
                 ("qz.out", "v.pitch"), ("c.gate", "env.gate"), ("env.out", "v.amp"),
                 ("v.out", "out.in"), ("kb.pitch", "c.param")]:  # fmt: skip
        p.connect(a, b)
    events = [KeyEvent(500, "noteOn", "kb", 60), KeyEvent(9000, "noteOn", "kb", 80),
              KeyEvent(15000, "noteOff", "kb", 80)]  # fmt: skip
    ref = p.render(n_samples=24000, block_size=512, events=events)
    for size in (1, 128, 4096):
        np.testing.assert_array_equal(
            p.render(n_samples=24000, block_size=size, events=events), ref, err_msg=str(size)
        )
