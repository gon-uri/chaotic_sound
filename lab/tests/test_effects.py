"""Effect boxes: Filter, Delay and Reverb (spec §4.6–4.9, ADR 0018).

Each test checks one property of the spec with a tolerance that says why it is that value.
The blocks are driven directly (``reset`` then ``process`` per chunk), so any test signal
(an impulse, a sine burst, noise) can be fed into them.
"""

from __future__ import annotations

import itertools
import math
from collections.abc import Mapping
from typing import Any

import numpy as np
import pytest

from chaotic_sound.blocks import Block, Delay, Filter, Reverb
from chaotic_sound.dsp import (
    REVERB_LINES,
    delay_buffer_length,
    diffuser_lengths,
    reverb_buffer_length,
    reverb_lengths,
)
from chaotic_sound.patch import Patch, PatchError

FS = 48_000


def run(
    block: Block,
    x: np.ndarray,
    chunk: int = 512,
    controls: Mapping[str, np.ndarray] | None = None,
    fs: float = FS,
) -> np.ndarray:
    """Reset ``block`` and feed it ``x`` (n, 2) ``chunk`` samples at a time."""
    block.reset(fs)
    n = x.shape[0]
    out = np.empty((n, 2))
    for pos in range(0, n, chunk):
        m = min(chunk, n - pos)
        inputs: dict[str, Any] = {"in": x[pos : pos + m]}
        for name, signal in (controls or {}).items():
            inputs[name] = signal[pos : pos + m]
        out[pos : pos + m] = block.process(m, inputs)["out"]
    return out


def impulse(n: int, left: float = 1.0, right: float = 1.0) -> np.ndarray:
    x = np.zeros((n, 2))
    x[0] = (left, right)
    return x


def noise(n: int, seed: int = 0, level: float = 0.5, limit: float = 1.0) -> np.ndarray:
    """Gaussian noise clipped to ±limit (limit < 0.9: below the delay's soft-clip knee)."""
    return np.clip(np.random.default_rng(seed).normal(0.0, level, (n, 2)), -limit, limit)


# -- Filter (spec §4.7) ---------------------------------------------------------------------


def analytic_filter(mode: str, cutoff: float, resonance: float, w: np.ndarray) -> np.ndarray:
    """The prototype 1/D, s/D or s²/D through the prewarped bilinear transform, times c."""
    fc = min(20.0 * 1000.0**cutoff, 0.45 * FS)
    g = math.tan(math.pi * fc / FS)
    q = 0.5 * 24.0**resonance
    c = 1.0 / math.sqrt(max(1.0, math.sqrt(2.0) * q))
    z = np.exp(1j * w)
    s = (1.0 - 1.0 / z) / (1.0 + 1.0 / z) / g
    d = s * s + s / q + 1.0
    numerator = {"lowpass": 1.0, "bandpass": s, "highpass": s * s}[mode]
    return c * numerator / d


@pytest.mark.parametrize("mode", ["lowpass", "bandpass", "highpass"])
@pytest.mark.parametrize(("cutoff", "resonance"), [(0.6, 0.3), (0.2, 1.0), (0.95, 0.0)])
def test_filter_response_is_the_analytic_one(mode: str, cutoff: float, resonance: float) -> None:
    # 2^17 samples hold the impulse response down to e^-50 even at Q = 12 and 80 Hz, so the
    # only error left is float64 round-off in the recursion and the FFT (about 1e-14).
    n = 1 << 17
    h = run(Filter("f", mode=mode, cutoff=cutoff, resonance=resonance), impulse(n), chunk=n)
    measured = np.fft.rfft(h[:, 0])
    w = np.linspace(0.0, math.pi, measured.size)
    expected = analytic_filter(mode, cutoff, resonance, w)
    np.testing.assert_allclose(measured[1:-1], expected[1:-1], rtol=0, atol=1e-10)
    np.testing.assert_array_equal(h[:, 0], h[:, 1])  # same coefficients, separate states


@pytest.mark.parametrize("mode", ["lowpass", "bandpass"])
def test_filter_level_compensation_holds_noise_power(mode: str) -> None:
    # c = 1/√(√2·Q) keeps the white-noise power gain constant for Q ≥ 1/√2 (spec §4.7). At
    # 632 Hz the digital low-pass follows the analog rule within 0.01 dB, the band-pass
    # within 0.25 dB (the bilinear transform warps its wide skirts at low Q).
    def power_db(resonance: float) -> float:
        h = run(Filter("f", mode=mode, cutoff=0.5, resonance=resonance), impulse(1 << 16))
        return float(10 * np.log10(np.sum(h[:, 0] ** 2)))

    q_butterworth = math.log(math.sqrt(2.0)) / math.log(24.0)  # Q = 1/√2
    levels = [power_db(r) for r in (q_butterworth, 0.5, 0.75, 1.0)]
    assert max(levels) - min(levels) < 0.3


def test_filter_peak_is_bounded() -> None:
    # The largest gain over every knob and mode is at Q = 12: c·Q/√(1 − 1/(4Q²)) = 2.916
    # (the low-pass peak lies a little below f_c and above Q). Spec §4.7: at most 2.92.
    worst = 0.0
    for mode, cutoff, resonance in itertools.product(
        ("lowpass", "bandpass", "highpass"), (0.1, 0.5, 0.9), (0.0, 0.5, 1.0)
    ):
        h = run(Filter("f", mode=mode, cutoff=cutoff, resonance=resonance), impulse(1 << 16))
        worst = max(worst, float(np.max(np.abs(np.fft.rfft(h[:, 0])))))
    assert worst <= 2.92
    assert worst > 2.9  # the strongest setting does reach it


def test_filter_cutoff_is_exponential_and_limited_below_nyquist() -> None:
    # The low-pass gain at f_c is c·Q (spec §4.7): find the −3 dB point at Q = 1/√2.
    r = math.log(math.sqrt(2.0)) / math.log(24.0)
    cases = [(0.0, 20.0, FS), (0.5, 20.0 * math.sqrt(1000.0), FS), (1.0, 20_000.0, FS),
             (1.0, 0.45 * 40_000.0, 40_000.0)]  # fmt: skip
    for cutoff, fc, fs in cases:
        h = run(Filter("f", cutoff=cutoff, resonance=r), impulse(1 << 18), chunk=1 << 18, fs=fs)
        spectrum = np.abs(np.fft.rfft(h[:, 0]))
        freqs = np.fft.rfftfreq(h.shape[0], 1.0 / fs)
        # Interpolated −3 dB frequency; the FFT grid is 0.18 Hz, so 1 % covers 20 Hz.
        below = np.nonzero(spectrum < 1.0 / math.sqrt(2.0))[0][0]
        f3 = np.interp(
            1.0 / math.sqrt(2.0), spectrum[[below, below - 1]], freqs[[below, below - 1]]
        )
        assert f3 == pytest.approx(fc, rel=0.01)


# -- Delay (spec §4.8) ----------------------------------------------------------------------


def test_delay_impulse_arrives_after_exactly_t() -> None:
    # time = 0: T = 10 ms = 480 samples, an integer, so the cubic read is exact (t = 0).
    # Below the soft-clip knee (0.9) the line stores the input unchanged.
    y = run(Delay("d", time=0.0, feedback=0.0, mix=1.0), impulse(2000, 0.8, -0.5))
    expected = np.zeros((2000, 2))
    expected[480] = (0.8, -0.5)
    np.testing.assert_array_equal(y, expected)


def test_delay_dry_and_wet_ends_are_exact() -> None:
    x = noise(4000, limit=0.85)
    np.testing.assert_array_equal(run(Delay("d", mix=0.0), x), x)  # sin(π/2) = 1, sin 0 = 0
    wet = run(Delay("d", time=0.0, feedback=0.0, mix=1.0), x)
    np.testing.assert_array_equal(wet[480:], x[:-480])
    np.testing.assert_array_equal(wet[:480], 0.0)


def burst(n: int, f: float = 100.0, length_s: float = 0.05) -> np.ndarray:
    """A Hann-windowed sine burst at the start (low frequency: the feedback low-pass and the
    cubic read pass it almost unchanged)."""
    m = round(length_s * FS)
    t = np.arange(m) / FS
    x = np.zeros((n, 2))
    x[:m, 0] = x[:m, 1] = np.sin(2 * np.pi * f * t) * np.hanning(m)
    return x


@pytest.mark.parametrize("feedback", [0.25, 0.5, 1.0])
def test_delay_echoes_decay_by_the_feedback_gain(feedback: float) -> None:
    u = 0.4
    period = round(0.01 * 300.0**u * FS)  # 98.7 ms: the echoes do not overlap the burst
    y = run(Delay("d", time=u, feedback=feedback, mix=1.0), burst(6 * period))
    energies = [np.sum(y[k * period : (k + 1) * period, 0] ** 2) for k in range(1, 6)]
    ratios = np.sqrt(np.array(energies[1:]) / np.array(energies[:-1]))
    # Each pass multiplies by 0.9·feedback and by the 4 kHz one-pole's gain at 100 Hz
    # (0.9997); the cubic read loses less than 1e-4 at 100 Hz. Hence 0.1 %.
    np.testing.assert_allclose(ratios, 0.9 * feedback, rtol=1e-3)


def test_delay_ping_pong_alternates_sides() -> None:
    period = 480  # time = 0: integer length, exact reads; a burst shorter than the delay
    y = run(
        Delay("d", time=0.0, feedback=1.0, mix=1.0, ping_pong=True),
        burst(8 * period, 1000.0, 0.005),
    )
    left = [np.sum(y[k * period : (k + 1) * period, 0] ** 2) for k in range(1, 7)]
    right = [np.sum(y[k * period : (k + 1) * period, 1] ** 2) for k in range(1, 7)]
    for k in range(6):
        on, off = (left[k], right[k]) if k % 2 == 0 else (right[k], left[k])
        assert off == 0.0 and on > 0.0  # echoes 1, 3, 5 left; 2, 4, 6 right; nothing leaks
    # Mono input: the left line takes (L + R)/2 = the input itself.
    straight = run(Delay("d", time=0.0, feedback=0.0, mix=1.0), burst(2 * period, 1000.0, 0.005))
    np.testing.assert_array_equal(y[period : 2 * period, 0], straight[period:, 0])


def test_delay_time_change_bends_pitch_without_clicks() -> None:
    # A 1 kHz sine through a fully wet delay; the time cable jumps from 0.2 to 0.6 (36 ms to
    # 306 ms) at 0.5 s. The tape slew moves the read head at most half a sample per sample,
    # so the echo's pitch stays within ×0.5 … ×1.5 and the waveform never jumps.
    n = 2 * FS
    t = np.arange(n) / FS
    x = np.stack([np.sin(2 * np.pi * 1000.0 * t)] * 2, axis=1)
    u = np.where(t < 0.5, 0.2, 0.6)
    y = run(Delay("d", feedback=0.0, mix=1.0), x, controls={"time": u})[:, 0]
    seg = y[FS // 2 + 200 : FS // 2 + 4000]  # inside the slew (it lasts about 0.4 s)
    crossings = np.nonzero(np.diff(np.signbit(seg)))[0]
    freq = FS / (2 * np.mean(np.diff(crossings)))
    assert 500.0 <= freq < 990.0  # the delay grows: pitch bends down, at most an octave
    # A 1 kHz sine of amplitude 1 moves at most 2π·1000/48000 = 0.131 per sample; the
    # cubic read adds < 0.1 % here. A click would be a step of order 1.
    assert np.max(np.abs(np.diff(y[1000:]))) < 0.132
    late = y[int(1.6 * FS) :]  # after the slew: steady 1 kHz again
    crossings = np.nonzero(np.diff(np.signbit(late)))[0]
    assert FS / (2 * np.mean(np.diff(crossings))) == pytest.approx(1000.0, rel=1e-3)


def test_delay_feedback_is_bounded_by_the_soft_clip() -> None:
    # A sustained full-scale input whose period divides the delay (the comb's peak, gain
    # 1/(1 − 0.9) = 10) saturates in the soft clip: the lines stay below 1 and the wet
    # signal below 1.25 (cubic overshoot, spec §4.8).
    n = 3 * FS
    t = np.arange(n) / FS
    x = np.stack([np.sin(2 * np.pi * 100.0 * t)] * 2, axis=1)  # 10 ms period
    y = run(Delay("d", time=0.0, feedback=1.0, mix=1.0), x)
    assert np.max(np.abs(y)) < 1.0  # integer delay here: the read is exact
    y = run(Delay("d", time=0.123, feedback=1.0, mix=1.0), noise(n, level=1.0))
    assert np.all(np.isfinite(y)) and np.max(np.abs(y)) < 1.25


# -- Reverb (spec §4.9) ---------------------------------------------------------------------


def test_reverb_lengths_are_mutually_prime_at_any_rate() -> None:
    for fs in (8_000, 22_050, 44_100, 48_000, 96_000, 192_000):
        for size in np.linspace(0.0, 1.0, 21):
            n = reverb_lengths(float(size), fs)
            assert len(n) == REVERB_LINES
            assert all(math.gcd(a, b) == 1 for a, b in itertools.combinations(n, 2))
            assert max(n) < reverb_buffer_length(fs)
        # Lengths follow the seconds: the adjustment moves them by a few samples only.
        n = reverb_lengths(0.5, fs)
        seconds = [0.040 * 2.0 ** (i / 7.0) for i in range(REVERB_LINES)]
        assert all(abs(a / fs - s) < 40 / fs for a, s in zip(n, seconds, strict=True))
    assert reverb_lengths(0.5, 48_000) == [1920, 2123, 2341, 2587, 2857, 3151, 3479, 3847]
    assert diffuser_lengths(48_000) == [230, 173, 610, 446]
    assert delay_buffer_length(48_000) >= 3 * 48_000 + 4


def reverb_t30(h: np.ndarray, fs: float = FS) -> float:
    """Reverberation time from the Schroeder energy decay curve, fitted from −5 to −35 dB."""
    edc = np.cumsum(h[::-1] ** 2)[::-1]
    db = 10 * np.log10(edc / edc[0])
    sel = (db < -5) & (db > -35)
    slope = np.polyfit(np.nonzero(sel)[0] / fs, db[sel], 1)[0]
    return float(-60.0 / slope)


@pytest.mark.slow
@pytest.mark.parametrize(("size", "decay"), [(0.0, 0.2), (0.5, 0.5), (1.0, 0.8)])
def test_reverb_decays_at_the_set_reverberation_time(size: float, decay: float) -> None:
    t60 = 0.3 * 100.0**decay
    n = round(FS * max(3.0, 0.8 * t60))  # −5 … −35 dB lies within 0.6·T60
    h = run(Reverb("r", size=size, decay=decay, damping=0.0, mix=1.0), impulse(n), chunk=8192)
    # With damping 0 every line loses exactly 60 dB per T60; the fit sees the statistical
    # fluctuation of the tail (about 1 %) and the diffuser's onset. Hence 3 %.
    assert reverb_t30(h[:, 0]) == pytest.approx(t60, rel=0.03)
    assert reverb_t30(h[:, 1]) == pytest.approx(t60, rel=0.03)


def band_t60(h: np.ndarray, lo: float, hi: float, frame: int = 2048) -> float:
    """Reverberation time in a frequency band, from the decay of short-time band energy
    (Hann frames, half overlap), fitted from 5 to 35 dB below its maximum."""
    hop = frame // 2
    win = np.hanning(frame)
    f = np.fft.rfftfreq(frame, 1.0 / FS)
    band = (f >= lo) & (f < hi)
    starts = range(0, h.size - frame, hop)
    db = np.array(
        [10 * np.log10(np.sum(np.abs(np.fft.rfft(h[a : a + frame] * win)[band]) ** 2))
         for a in starts]
    )  # fmt: skip
    db -= db.max()
    peak = int(np.argmax(db))
    first = peak + int(np.argmax(db[peak:] < -5))
    last = first + int(np.argmax(db[first:] < -35))
    t = (np.arange(db.size) * hop + frame / 2) / FS
    slope = np.polyfit(t[first:last], db[first:last], 1)[0]
    return float(-60.0 / slope)


@pytest.mark.slow
def test_reverb_damping_shortens_the_high_frequencies() -> None:
    n = 4 * FS
    h = run(Reverb("r", decay=0.5, damping=1.0, mix=1.0), impulse(n), chunk=8192)[:, 0]
    low = band_t60(h, 177.0, 354.0)
    high = band_t60(h, 16_000.0, 24_000.0)
    # Around 250 Hz the absorbent one-pole is at its DC gain: T60 = 3 s (within 5 %: the
    # fluctuation of a band-limited tail). Near Nyquist it approaches ρ·T60 = 0.3 s.
    assert low == pytest.approx(3.0, rel=0.05)
    assert 0.3 < high < 0.25 * low


def normalized_echo_density(h: np.ndarray, start_s: float, length_s: float = 0.02) -> float:
    """Abel and Huang's echo density: the fraction of samples beyond one standard deviation
    in a window, over the Gaussian value erfc(1/√2) = 0.3173 (1 for a dense tail)."""
    a = round(start_s * FS)
    seg = h[a : a + round(length_s * FS)]
    return float(np.mean(np.abs(seg) > np.std(seg)) / math.erfc(1 / math.sqrt(2)))


def test_reverb_echo_density_builds_up() -> None:
    h = run(Reverb("r", damping=0.0, mix=1.0), impulse(FS // 2), chunk=4096)[:, 0]
    # Gaussian-like from about 200 ms on: a dense tail scores 1 (±0.1 over 20 ms windows),
    # a sparse train of echoes far below. The first 20 ms hold only the input diffusion's
    # first echoes (the lines are at least 40 ms long here): sparse.
    late = [normalized_echo_density(h, s) for s in np.arange(0.2, 0.4, 0.02)]
    assert np.mean(late) > 0.93 and min(late) > 0.85
    assert normalized_echo_density(h, 0.1) > 0.75
    assert normalized_echo_density(h, 0.0) < 0.3


def test_reverb_level_of_a_sustained_sound_is_about_the_input_level() -> None:
    # c_in = √(1 − ḡ²) makes the steady tail about as loud as the input whatever the decay
    # (spec §4.9). Damping 0 for a clean comparison: within 1 dB (the line lengths spread
    # around their mean, and the tail's level fluctuates).
    x = noise(6 * FS)
    for decay in (0.0, 0.5, 1.0):
        y = run(Reverb("r", decay=decay, damping=0.0, mix=1.0), x, chunk=8192)
        ratio_db = 20 * np.log10(np.std(y[3 * FS :, 0]) / np.std(x[:, 0]))
        assert abs(ratio_db) < 1.0


@pytest.mark.slow
@pytest.mark.parametrize(
    ("size", "decay", "damping"), list(itertools.product((0.0, 1.0), repeat=3))
)
def test_reverb_stays_bounded_under_30_s_of_loud_input(
    size: float, decay: float, damping: float
) -> None:
    n = 30 * FS
    t = np.arange(n) / FS
    sine = np.stack([np.sin(2 * np.pi * 110.0 * t), np.sin(2 * np.pi * 165.0 * t)], axis=1)
    for x in (noise(n, level=1.0), sine):
        y = run(Reverb("r", size=size, decay=decay, damping=damping, mix=1.0), x, chunk=8192)
        assert np.all(np.isfinite(y))
        # Full-scale input (RMS 0.7–0.8): the tail's RMS stays near it (±3 dB above), and
        # the peaks of a Gaussian-like tail stay below 6 standard deviations. No growth:
        # the last 5 s are no louder than seconds 20–25.
        rms_in = np.std(x)
        assert np.std(y) < 1.5 * rms_in
        assert np.max(np.abs(y)) < 6 * 1.5 * rms_in
        assert np.std(y[-5 * FS :]) <= 1.05 * np.std(y[-10 * FS : -5 * FS]) + 1e-12


# -- All three: rules of spec §4.6 ----------------------------------------------------------

EFFECTS = [
    ("filter", lambda: Filter("e", mode="bandpass", resonance=0.8), "cutoff"),
    ("delay", lambda: Delay("e", time=0.05, feedback=0.8, ping_pong=True), "time"),
    ("reverb", lambda: Reverb("e", size=0.0, decay=0.7), "mix"),
]


@pytest.mark.parametrize(("name", "make", "port"), EFFECTS, ids=[e[0] for e in EFFECTS])
def test_block_size_independence_and_determinism(name: str, make: Any, port: str) -> None:
    n = FS // 5
    x = noise(n)
    control = 0.5 + 0.5 * np.sin(2 * np.pi * 7.0 * np.arange(n) / FS)  # moves every sample
    ref = run(make(), x, chunk=4096, controls={port: control})
    for chunk in (1, 37, 512):
        np.testing.assert_array_equal(run(make(), x, chunk=chunk, controls={port: control}), ref)
    np.testing.assert_array_equal(run(make(), x, chunk=4096, controls={port: control}), ref)


@pytest.mark.parametrize(("name", "make", "port"), EFFECTS, ids=[e[0] for e in EFFECTS])
def test_non_finite_input_reads_as_zero(name: str, make: Any, port: str) -> None:
    x = noise(4096)
    bad = x.copy()
    bad[100, 0] = np.nan
    bad[200, 1] = np.inf
    bad[300, 0] = -np.inf
    clean = x.copy()
    clean[100, 0] = clean[200, 1] = clean[300, 0] = 0.0
    block = make()
    np.testing.assert_array_equal(run(block, bad), run(make(), clean))
    assert block.diagnostics() == {"safety_resets": 0}


@pytest.mark.parametrize(("name", "make", "port"), EFFECTS, ids=[e[0] for e in EFFECTS])
def test_overflowing_state_is_reset_and_counted(name: str, make: Any, port: str) -> None:
    # Input near the float64 limit overflows the filter's and the reverb's sums to ±inf and
    # then NaN (spec §4.6): the guard clears the state after each such chunk, and the box
    # plays normally again. The delay cannot overflow: the soft clip bounds its lines.
    x = noise(16 * 512)
    x[: 6 * 512] = 1.7e308 * np.sign(x[: 6 * 512])
    block = make()
    y = run(block, x)
    resets = block.diagnostics()["safety_resets"]
    assert resets == 0 if name == "delay" else resets >= 1
    assert np.all(np.isfinite(y[-2048:]))


@pytest.mark.parametrize(("name", "make", "port"), EFFECTS, ids=[e[0] for e in EFFECTS])
def test_unconnected_input_is_silence(name: str, make: Any, port: str) -> None:
    block = make()
    block.reset(FS)
    out = block.process(256, {})["out"]
    np.testing.assert_array_equal(out, 0.0)


def test_knob_smoothing_has_no_initial_glide_and_follows_a_cable() -> None:
    # A cable that starts at 0.9 starts the smoother there (spec §4.6): the output equals the
    # knob set to 0.9 from the first sample.
    x = noise(2048)
    a = run(Filter("f", cutoff=0.9), x)
    b = run(Filter("f", cutoff=0.1), x, controls={"cutoff": np.full(2048, 0.9)})
    np.testing.assert_array_equal(a, b)


# -- Parameters and patches -----------------------------------------------------------------


@pytest.mark.parametrize(
    ("cls", "params"),
    [
        (Filter, {"mode": "notch"}),
        (Filter, {"cutoff": 1.5}),
        (Filter, {"resonance": -0.1}),
        (Delay, {"ping_pong": "yes"}),
        (Delay, {"time": 2.0}),
        (Delay, {"feedback": True}),
        (Reverb, {"size": -0.01}),
        (Reverb, {"decay": "long"}),
        (Reverb, {"room": 0.5}),
    ],
)
def test_invalid_params_are_rejected(cls: type[Block], params: dict[str, Any]) -> None:
    with pytest.raises(ValueError):
        cls("e", **params)


def test_effects_in_a_patch() -> None:
    p = Patch()
    p.add_block("modulator", "lfo", shape="triangle", period_s=0.5)
    p.add_block("dynamical", "osc", system="chua", note="E2")
    p.add_block("filter", "f", resonance=0.6)
    p.add_block("delay", "d", ping_pong=True)
    p.add_block("reverb", "r")
    p.add_block("output", "out")
    for a, b in [("lfo.out", "f.cutoff"), ("lfo.out", "r.mix"), ("osc.out", "f.in"),
                 ("f.out", "d.in"), ("d.out", "r.in"), ("r.out", "out.in")]:  # fmt: skip
        p.connect(a, b)
    audio = p.render(seconds=0.5)
    assert np.all(np.isfinite(audio)) and 0.01 < np.std(audio) < 1.0
    assert p.last_render is not None
    assert p.last_render.safety_resets == {"osc": 0, "f": 0, "d": 0, "r": 0}
    with pytest.raises(PatchError):
        p.connect("lfo.out", "r.size")  # size has no input
    with pytest.raises(PatchError):
        p.connect("osc.out", "d.in")  # one cable per audio input
    with pytest.raises(PatchError):
        p.connect("lfo.out", "f.in")  # control into audio
    again = Patch.from_json(p.to_json())
    assert again.to_dict() == p.to_dict()
