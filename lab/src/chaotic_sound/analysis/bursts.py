"""Bursts of a spiking signal: the period of a bursting neuron (ADR 0038, spec v0.9 §7).

A bursting neuron (Hindmarsh–Rose) has two time scales: fast spikes, grouped in bursts that
are separated by silent gaps. Its catalog period P is the **mean interval between burst
onsets** (``period_method = "burst"``). Finding the bursts takes care: near the end of a
burst the orbit passes close to a saddle and the last inter-spike intervals grow to a third
of the silent gap (a homoclinic ending), so a threshold on the intervals splits a burst in
two. What separates a gap from a slow spike is how deep the signal falls between the two
spikes: to the silent (hyperpolarized) level in a gap, only to the saddle's level inside a
burst (``docs/studies/bursting.md``).

The procedure (spec v0.9 §7, "burst"):

1. **Spikes**: maxima of the signal whose prominence is at least ``SPIKE_PROMINENCE`` of the
   signal's range (max − min), each time refined by a parabola through three samples.
2. **Troughs**: the minimum of the signal between each pair of consecutive spikes.
3. **Gaps**: Otsu's two-class split of the troughs. The signal bursts when the two classes'
   means are more than ``MIN_DEPTH`` of the spike height apart (the spike height is the
   median spike value minus the median trough) and there are at least three gaps; an
   interval whose trough lies below the split is a gap.
4. A burst starts at the first spike after a gap. P is the mean interval between consecutive
   burst onsets. Not bursting (rest, tonic firing): P is NaN.

All times are in the units of ``sample_spacing`` (system time in the lab).
"""

from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np
from numpy.typing import NDArray
from scipy.signal import find_peaks

SPIKE_PROMINENCE = 0.25
"""A spike's prominence must be at least this fraction of the signal's range."""
MIN_DEPTH = 0.03
"""Deep and shallow troughs must be this fraction of the spike height apart."""
MIN_GAPS = 3


@dataclass(frozen=True)
class BurstStats:
    """Bursts of one signal (times in units of the sample spacing).

    Attributes
    ----------
    period
        Mean interval between consecutive burst onsets (NaN if the signal does not burst).
    count
        Number of burst onsets.
    spikes
        Number of spikes.
    spikes_per_burst
        Mean number of spikes of the complete bursts (NaN if not bursting).
    interval_cv
        Standard deviation over mean of the intervals between burst onsets.
    """

    period: float
    count: int
    spikes: int
    spikes_per_burst: float
    interval_cv: float


def spike_times(signal: NDArray[np.float64], sample_spacing: float) -> NDArray[np.float64]:
    """Return the spike times (step 1), parabola-refined, in units of ``sample_spacing``."""
    s = np.asarray(signal, dtype=np.float64)
    span = float(s.max() - s.min()) if s.size else 0.0
    if span <= 0.0:
        return np.zeros(0)
    k, _ = find_peaks(s, prominence=SPIKE_PROMINENCE * span)
    k = k[(k > 0) & (k < s.size - 1)]
    a, b, c = s[k - 1], s[k], s[k + 1]
    den = a - 2.0 * b + c
    with np.errstate(divide="ignore", invalid="ignore"):
        delta = np.where(den < 0, 0.5 * (a - c) / den, 0.0)
    return np.asarray((k + delta) * sample_spacing, dtype=np.float64)


def otsu_split(values: NDArray[np.float64]) -> tuple[float, float, float, int, int]:
    """Otsu's two-class split (step 3): (threshold, low mean, high mean, n_low, n_high).

    The split maximizes the between-class variance; it is placed halfway between the two
    sorted values it separates, and only between distinct values.
    """
    v = np.sort(np.asarray(values, dtype=np.float64))
    n = v.size
    if n < 2 or v[-1] - v[0] <= 0:
        return -math.inf, float(v.mean()) if n else math.nan, math.nan, n, 0
    csum = np.cumsum(v)
    k = np.arange(1, n)
    m1 = csum[:-1] / k
    m2 = (csum[-1] - csum[:-1]) / (n - k)
    between = k * (n - k) * (m1 - m2) ** 2
    between[np.diff(v) <= 0] = -1.0
    kb = int(np.argmax(between)) + 1
    return float(0.5 * (v[kb - 1] + v[kb])), float(m1[kb - 1]), float(m2[kb - 1]), kb, n - kb


def burst_stats(signal: NDArray[np.float64], sample_spacing: float) -> BurstStats:
    """Find the bursts of ``signal`` (steps 1–4) and return their statistics."""
    s = np.asarray(signal, dtype=np.float64)
    t = spike_times(s, sample_spacing)
    none = BurstStats(math.nan, 0, int(t.size), math.nan, math.nan)
    if t.size < 2 * MIN_GAPS:
        return none
    k = np.clip(np.round(t / sample_spacing).astype(np.int64), 0, s.size - 1)
    troughs = np.minimum.reduceat(s, k)[:-1]  # min of s[k_i : k_(i+1)]
    thr, deep, shallow, n_deep, _ = otsu_split(troughs)
    height = float(np.median(s[k]) - np.median(troughs))
    if not (shallow - deep > MIN_DEPTH * height and n_deep >= MIN_GAPS):
        return none
    gaps = np.flatnonzero(troughs < thr)  # the interval after spike gaps[j] is a gap
    onsets = t[gaps + 1]
    if onsets.size < 2:
        return none
    intervals = np.diff(onsets)
    spb = np.diff(gaps)  # spikes of each complete burst
    return BurstStats(
        period=float(intervals.mean()),
        count=int(onsets.size),
        spikes=int(t.size),
        spikes_per_burst=float(spb.mean()),
        interval_cv=float(intervals.std() / intervals.mean()),
    )
