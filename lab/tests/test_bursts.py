"""Burst detection (spec v0.9 §7 "burst", ADR 0038)."""

import math

import numpy as np
import pytest

from chaotic_sound.analysis.bursts import burst_stats, otsu_split, spike_times


def bursting_signal(dt: float, slowing: bool) -> np.ndarray:
    """Bursts of 5 spikes every 100 time units, silent gaps at −1.5; inside a burst the
    signal only falls to −0.5. With ``slowing`` the last interval is 3x the first (a
    homoclinic ending), which an interval threshold would mistake for a gap."""
    t = np.arange(0.0, 2000.0, dt)
    s = np.full(t.size, -1.5)
    for onset in np.arange(10.0, 1990.0, 100.0):
        isi = [4.0, 5.0, 7.0, 12.0] if slowing else [5.0] * 4
        spikes = onset + np.concatenate([[0.0], np.cumsum(isi)])
        burst = (t >= onset - 1.0) & (t <= spikes[-1] + 1.0)
        s[burst] = -0.5
        for ts in spikes:
            s += 2.0 * np.exp(-(((t - ts) / 0.4) ** 2))
    return s


@pytest.mark.parametrize("slowing", [False, True])
def test_bursts_are_found_by_trough_depth(slowing: bool) -> None:
    dt = 0.05
    b = burst_stats(bursting_signal(dt, slowing), dt)
    assert b.period == pytest.approx(100.0, abs=1e-6)  # exact: equal shapes, equal shifts
    assert b.spikes_per_burst == pytest.approx(5.0)
    assert b.interval_cv < 1e-9
    assert b.spikes == 100 and b.count == 19  # the first burst has no gap before it


def test_tonic_firing_and_rest_do_not_burst() -> None:
    dt = 0.05
    t = np.arange(0.0, 500.0, dt)
    tonic = np.sin(2 * math.pi * t / 7.0) ** 21  # spikes, all troughs equally deep
    assert math.isnan(burst_stats(tonic, dt).period)
    assert math.isnan(burst_stats(np.zeros(1000), dt).period)


def test_spike_times_are_refined_between_samples() -> None:
    dt = 0.1
    t = np.arange(0.0, 50.0, dt)
    s = np.exp(-(((t - 25.03) / 1.0) ** 2))
    assert spike_times(s, dt)[0] == pytest.approx(25.03, abs=2e-3)


def test_otsu_split_separates_two_clusters() -> None:
    thr, lo, hi, n_lo, n_hi = otsu_split(np.array([0.0, 0.1, 0.05, 5.0, 5.1]))
    assert 0.1 < thr < 5.0 and (n_lo, n_hi) == (3, 2)
    assert lo == pytest.approx(0.05) and hi == pytest.approx(5.05)
