"""Characteristic-frequency estimators for (chaotic) signals.

Two estimators of the characteristic period of a scalar observable s(τ):

- :func:`spectral_peak`: the most prominent peak of the power spectral density (Welch
  estimate). It reports both the interpolated maximum and the **peak centroid**, the
  power-weighted mean frequency within ±10 % of the maximum. Chaotic peaks are broad and
  have sub-structure, so the maximum jumps between sub-peaks while the centroid is 2–4×
  more stable; the centroid is the project's definition of P (ADR 0010).
- :func:`mean_return_time`: the mean time between successive local maxima above the mean
  (a Poincaré return time). Used as a cross-check: for phase-coherent attractors both agree.
- :func:`section_return_time`: the mean time between upward crossings of the mean (a
  Poincaré section crossed once per loop). The route to chaos tunes by it (ADR 0033): it
  measures the time of one loop, which stays continuous through a period doubling.

All times are in the units of ``sample_spacing`` (system time in the lab).
"""

from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np
from numpy.typing import NDArray
from scipy.signal import welch

PROMINENCE_BANDWIDTH = 0.03
"""Half-width, relative to the peak frequency, of the band counted as "the peak"."""
CENTROID_BANDWIDTH = 0.10
"""Half-width, relative to the maximum, of the band over which the peak centroid is taken."""


@dataclass(frozen=True)
class PeakEstimate:
    """Result of :func:`spectral_peak`.

    Attributes
    ----------
    frequency
        Peak frequency, in cycles per unit of ``sample_spacing``.
    period
        ``1 / frequency``.
    prominence
        Fraction of the signal power (above ``f_min``) within ±3 % of the peak frequency.
        It measures how pitched the signal is: about 1 for a sine, small for broadband noise.
    centroid_frequency
        Power-weighted mean frequency within ±10 % of the maximum (the peak centroid).
    centroid_period
        ``1 / centroid_frequency``.
    """

    frequency: float
    period: float
    prominence: float
    centroid_frequency: float
    centroid_period: float


def spectral_peak(
    signal: NDArray[np.float64],
    sample_spacing: float,
    *,
    nperseg: int,
    f_min: float = 0.0,
) -> PeakEstimate:
    """Locate the dominant spectral peak of ``signal``.

    Parameters
    ----------
    signal : float64[n]
        Uniformly sampled observable.
    sample_spacing
        Time between samples.
    nperseg
        Welch segment length in samples; the frequency resolution is
        ``1 / (nperseg · sample_spacing)`` before interpolation.
    f_min
        Ignore frequencies below this (removes DC and very slow drifts, e.g. Lorenz lobe
        switching when looking for the loop frequency).
    """
    fs = 1.0 / sample_spacing
    freqs, psd = welch(
        signal, fs=fs, nperseg=nperseg, noverlap=nperseg // 2, window="hann", detrend="constant"
    )
    valid = freqs > max(f_min, 0.0)
    if not np.any(valid):
        raise ValueError("no frequencies above f_min")
    idx = np.flatnonzero(valid)
    k = int(idx[np.argmax(psd[idx])])
    df = freqs[1] - freqs[0]
    f_peak = float(freqs[k])
    # Parabolic interpolation of the log-PSD, only at a genuine local maximum whose left
    # neighbour is a valid bin; the offset is clamped to ±½ bin.
    if (
        0 < k < len(psd) - 1
        and valid[k - 1]
        and psd[k] >= psd[k - 1]
        and psd[k] >= psd[k + 1]
        and np.all(psd[k - 1 : k + 2] > 0)
    ):
        a, b, c = np.log(psd[k - 1 : k + 2])
        denom = a - 2.0 * b + c
        if denom < 0:  # proper maximum of the parabola
            f_peak += float(np.clip(0.5 * (a - c) / denom, -0.5, 0.5)) * df
    band = valid & (np.abs(freqs - f_peak) <= PROMINENCE_BANDWIDTH * f_peak)
    total = float(np.sum(psd[valid]))
    prominence = float(np.sum(psd[band]) / total) if total > 0 else 0.0
    lobe = valid & (np.abs(freqs - freqs[k]) <= CENTROID_BANDWIDTH * freqs[k])
    f_centroid = float(np.sum(freqs[lobe] * psd[lobe]) / np.sum(psd[lobe]))
    return PeakEstimate(
        frequency=f_peak,
        period=1.0 / f_peak,
        prominence=prominence,
        centroid_frequency=f_centroid,
        centroid_period=1.0 / f_centroid,
    )


@dataclass(frozen=True)
class ReturnTimes:
    """Result of :func:`mean_return_time` (times in units of ``sample_spacing``)."""

    mean: float
    std: float
    count: int


def mean_return_time(signal: NDArray[np.float64], sample_spacing: float) -> ReturnTimes:
    """Mean and spread of the time between successive local maxima above the signal mean.

    Each maximum's time is refined by parabolic interpolation over three samples, so the
    estimate is accurate well below the sample spacing.
    """
    s = np.asarray(signal, dtype=np.float64)
    mid = s[1:-1]
    is_max = (mid > s[:-2]) & (mid >= s[2:]) & (mid > s.mean())
    k = np.flatnonzero(is_max) + 1
    if k.size < 3:
        return ReturnTimes(mean=float("nan"), std=float("nan"), count=int(k.size))
    a, b, c = s[k - 1], s[k], s[k + 1]
    denom = a - 2.0 * b + c
    with np.errstate(divide="ignore", invalid="ignore"):
        delta = np.where(denom < 0, 0.5 * (a - c) / denom, 0.0)
    t = (k + delta) * sample_spacing
    gaps = np.diff(t)
    return ReturnTimes(mean=float(gaps.mean()), std=float(gaps.std()), count=int(k.size))


def section_return_time(signal: NDArray[np.float64], sample_spacing: float) -> float:
    """Mean time between upward crossings of the signal's mean (linear interpolation).

    The section is crossed once per loop, so through a period doubling this measures the
    time of one loop: half the orbit's period in period 2, a quarter in period 4.
    """
    s = np.asarray(signal, dtype=np.float64) - float(np.mean(signal))
    k = np.flatnonzero((s[:-1] < 0.0) & (s[1:] >= 0.0))
    if k.size < 3:
        return math.nan
    t = (k + s[k] / (s[k] - s[k + 1])) * sample_spacing
    return float(np.mean(np.diff(t)))


def measure_pitch(
    audio: NDArray[np.float64], sample_rate: float, method: str, nominal_hz: float
) -> float:
    """Frequency (Hz) of rendered audio, measured the way the catalog defines P.

    ``method`` is the catalog entry's ``period_method``:

    - ``"drive"``: the interpolated spectral maximum (the drive line is sharp, and the
      centroid would be biased by the broadband power next to it);
    - ``"peak_centroid"``: the peak centroid;
    - ``"return_time"``: the mean return time between maxima;
    - ``"section_return_time"`` (the route to chaos, ADR 0033): the peak centroid too. The
      route's P is the loop time, whose spectral line is the component at the note; the
      lines an octave and two below it (period 2 and 4) are the route's sub-octaves, not its
      pitch.

    ``nominal_hz`` (the expected pitch) sets the low-frequency cut-off at a quarter of it.
    Use at least ~2000 cycles of audio for a few-cent accuracy.
    """
    x = np.asarray(audio, dtype=np.float64)
    if method == "return_time":
        return 1.0 / mean_return_time(x, 1.0 / sample_rate).mean
    nperseg = min(2**17, 1 << int(np.log2(max(len(x) // 4, 256))))
    peak = spectral_peak(x, 1.0 / sample_rate, nperseg=nperseg, f_min=0.25 * nominal_hz)
    return peak.frequency if method == "drive" else peak.centroid_frequency
