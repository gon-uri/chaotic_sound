"""Study: a bursting neuron as a voice (Hindmarsh–Rose and Chay; ADR 0038, batch 4 agent H).

Usage (from ``lab/``)::

    uv run python scripts/studies/bursting.py <part> [<part> ...]
    caffeinate -is uv run python scripts/studies/bursting.py all > outputs/studies/bursting/report.md

Parts, in the order of ``docs/studies/bursting.md`` (measured run times, 10-core M1 Pro, 8
worker processes; about 15 minutes in all):

- ``reject``  (Q1, 3 s)      Why the catalog builder rejects Hindmarsh–Rose: dysts' form and
  the standard form, through the builder's own functions.
- ``map``     (Q2, 90 s)     Regimes of the standard model over (I, r): spikes, bursts, λ.
- ``width``   (Q2, 130 s)    Fine scans of I at a few r: how wide is the chaos, and the knob
  ranges the builder's own range selection gives with P = P_spike and with P = P_burst.
- ``burst``   (Q2, 6 s)      Spike period, intra-burst drift (cents), burst period and spikes per
  burst at the chosen points.
- ``sound``   (Q3, 7 s)      Offline renders with the engine's kernel (``render_tuned``), WAVs to
  ``outputs/studies/bursting/``, and measurements: spectrum, glide, burst rhythm.
- ``tuning``  (Q4, 70 s)     Three period estimators along the knob, and the pitch they give.
- ``chaosbox``(Q5, 3 s)      The Chaos box's gate (spec §4.12) on x, y and z.
- ``coupling``(Q6, 40 s)     One-way coupling (spec §4.2 step 6) between two neurons: burst
  and spike synchronization against κ, through x, y and z, for two pairs.
- ``alternatives`` (Q7, 8 min) Chay's excitable cell (dysts ``ExcitableCell``; stiff, so slow)
  and dysts' own Hindmarsh–Rose, by the same measurements.
- ``figures`` (7 s)          The figures of the study, into ``../docs/figures/bursting-*.png``.
- ``tonality`` (phase 2)     The committed catalog entry played by a Dynamical block with the
  ``boxes`` rule lifted for this script only: harmonicity and level wobble against tonality.

Every part prints Markdown and stores its numbers in ``outputs/studies/bursting/<part>.json``
(later parts read earlier ones: ``sound``, ``tuning``, ``chaosbox`` and ``coupling`` need
``width``). Deterministic: no random numbers; parallel work is reassembled in input order.

The model (Hindmarsh & Rose 1984, the "standard" three-variable form)::

    x' = y − a x³ + b x² − z + I,   y' = c − d x² − y,   z' = r (s (x − x_R) − z)

with a = 1, b = 3, c = 1, d = 5, s = 4, x_R = −1.6. x is the membrane potential, y a fast
recovery current, z a slow adaptation current; r ≪ 1 sets the slow time scale.

Definitions used throughout
---------------------------
- **Spike**: a maximum of x with prominence ≥ ``spike_prominence`` (HR: 0.8; the spikes are
  ≈ 2.5 high), its time refined by a parabola through three samples.
- **Burst**: a run of spikes between two gaps. A gap is an interval in which x falls to the
  silent (hyperpolarized) level; the troughs between consecutive spikes are split in two
  classes by Otsu's threshold (see :func:`split_bursts`: ISIs alone cannot do it).
- **P_spike**: median intra-burst ISI (system time). **P_burst**: mean interval between burst
  onsets. **spb**: spikes per burst.
- **Drift**: per burst with ≥ 3 spikes, 1200·log2(last ISI / first ISI) in cents (positive:
  the spikes slow down, the pitch falls). "core" excludes the last ISI (bursts ≥ 4 spikes).
- **λ**: largest Lyapunov exponent (Benettin, the lab's ``max_lyapunov_kernel``), given per
  spike (λ·P_spike, the builder's convention with P_ref = the spike period) and per burst.
"""

from __future__ import annotations

import json
import math
import os
import sys
import time
from collections.abc import Callable
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
from numba import njit
from numpy.typing import NDArray
from scipy.signal import find_peaks, welch

from chaotic_sound.analysis.spectrum import measure_pitch, spectral_peak
from chaotic_sound.analysis.sweep import (
    QUICK_SETTINGS,
    SWEEP_SETTINGS,
    PointResult,
    RangeCriteria,
    analyze_point,
    reference_scale,
    select_playable_range,
    sweep,
)
from chaotic_sound.analysis.catalog_builder import (
    choose_period_method,
    choose_tuning_observable,
    point_period,
)
from chaotic_sound.integrate import (
    integrate_sampled,
    max_lyapunov_kernel,
    render_coupled,
    render_tuned,
)
from chaotic_sound.pitch import note_to_hz
from chaotic_sound.systems.base import SystemDef
from chaotic_sound.wav import write_wav

OUT = Path(__file__).resolve().parents[2] / "outputs" / "studies" / "bursting"
FIGURES = Path(__file__).resolve().parents[3] / "docs" / "figures"
FS = 48_000.0
WORKERS = max(1, (os.cpu_count() or 2) - 2)
LYAP_SPIKE = 0.05
"""The builder's chaos threshold, λ·P_ref > 0.05 nats per period, with P_ref = P_spike."""
LYAP_BURST = 0.1
"""Chaos on the slow scale: λ·P_burst > 0.1 nats per burst (and the burst pattern varies)."""
COUPLING_C = 20.0
"""spec §4.2 step 6: κ = C·c² pulls per period P."""


# ---------------------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------------------


@njit(cache=True)
def hr_rhs(x, p, out):  # type: ignore[no-untyped-def]
    """Standard Hindmarsh–Rose. ``p = (a, b, c, d, r, s, xR, I)``."""
    a, b, c, d, r, s, xr, i_ext = p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7]
    out[0] = x[1] - a * x[0] ** 3 + b * x[0] ** 2 - x[2] + i_ext
    out[1] = c - d * x[0] ** 2 - x[1]
    out[2] = r * (s * (x[0] - xr) - x[2])


@njit(cache=True)
def hr_dysts_rhs(x, p, out):  # type: ignore[no-untyped-def]
    """dysts' ``HindmarshRose`` (Marhl & Perc 2005 scaling). ``p = (a, b, c, d, s, tx, tz)``."""
    a, b, c, d, s, tx, tz = p[0], p[1], p[2], p[3], p[4], p[5], p[6]
    out[0] = -x[0] + x[1] / tx - a / tx * x[0] ** 3 + b / tx * x[0] ** 2 + x[2] / tx
    out[1] = -a * x[0] ** 3 - (d - b) * x[0] ** 2 + x[2]
    out[2] = -s / tz * x[0] - x[2] / tz + c / tz


@njit(cache=True)
def chay_rhs(x, p, out):  # type: ignore[no-untyped-def]
    """Chay (1985) excitable cell, dysts ``ExcitableCell`` constants. ``p = (gkc,)``.

    v in mV, time in seconds; n is the K⁺ gate, c the intracellular Ca²⁺ (slow).
    """
    gkc = p[0]
    v, n, c = x[0], x[1], x[2]
    e1 = 1.0 - math.exp(-0.1 * v - 2.5)
    if abs(e1) < 1e-12:  # removable singularity at v = −25 mV
        e1 = 1e-12
    alpham = 0.1 * (25.0 + v) / e1
    betam = 4.0 * math.exp(-v / 18.0 - 2.7777777777777777)
    minf = alpham / (alpham + betam)
    alphah = 0.07 * math.exp(-0.05 * v - 2.5)
    betah = 1.0 / (1.0 + math.exp(-0.1 * v - 2.0))
    hinf = alphah / (alphah + betah)
    e2 = 1.0 - math.exp(-0.1 * v - 2.0)
    if abs(e2) < 1e-12:  # removable singularity at v = −20 mV
        e2 = 1e-12
    alphan = 0.01 * (20.0 + v) / e2
    betan = 0.125 * math.exp(-0.0125 * v - 0.375)
    ninf = alphan / (alphan + betan)
    rate = 230.0 * (alphan + betan)
    ca = c / (1.0 + c)
    m3h = minf**3 * hinf
    out[0] = 1800.0 * m3h * (100.0 - v) + 1700.0 * n**4 * (-75.0 - v) + gkc * ca * (-75.0 - v)
    out[0] += 7.0 * (-40.0 - v)
    out[1] = (ninf - n) * rate
    out[2] = 0.27 * (m3h * (100.0 - v) - 0.183333 * c)


HR_NAMES = ("a", "b", "c", "d", "r", "s", "xR", "I")
HR_DEFAULTS = (1.0, 3.0, 1.0, 5.0, 0.006, 4.0, -1.6, 3.25)

HR_STD = SystemDef(
    name="hindmarshrose",
    display_name="Hindmarsh–Rose",
    variables=("x", "y", "z"),
    param_names=HR_NAMES,
    default_params=HR_DEFAULTS,
    initial_condition=(-1.3, -7.5, 3.1),
    modulated_param="I",
    candidate_range=(2.6, 3.6),
    rhs=hr_rhs,
    dysts_name="HindmarshRose",
    period_hint=15.0,
)
"""The standard form (r = 0.006, I = 3.25: Hindmarsh & Rose's chaotic burster)."""

HR_DYSTS = SystemDef(
    name="hindmarshrose_dysts",
    display_name="Hindmarsh–Rose (dysts)",
    variables=("x", "y", "z"),
    param_names=("a", "b", "c", "d", "s", "tx", "tz"),
    default_params=(0.49, 1.0, 0.0322, 1.0, 1.0, 0.03, 0.8),
    initial_condition=(0.03111184, -0.02155706, 0.04147505),
    modulated_param="c",
    candidate_range=(0.0322 * 0.25, 0.0322 * 1.75),
    rhs=hr_dysts_rhs,
    dysts_name="HindmarshRose",
    period_hint=1.752,
)
"""dysts' version, the one batch B screened (``docs/studies/screening-batch-b.md``)."""


@dataclass(frozen=True)
class Model:
    """How to integrate and read one model (system-time units)."""

    name: str
    rhs: Any
    x0: tuple[float, float, float]
    h: float
    dt: float
    spike_prominence: float
    renorm: float
    """Lyapunov renormalization interval."""


HR = Model("hr", hr_rhs, (-1.3, -7.5, 3.1), h=0.02, dt=0.1, spike_prominence=0.8, renorm=0.5)
CHAY = Model(
    "chay", chay_rhs, (-44.57779976, 0.13121644, 0.46585336), h=2e-5, dt=2e-4,
    spike_prominence=3.0, renorm=2e-3,
)  # fmt: skip


def hr_params(i_ext: float, r: float) -> NDArray[np.float64]:
    return HR_STD.params_array(I=i_ext, r=r)


# ---------------------------------------------------------------------------------------
# Spike and burst analysis
# ---------------------------------------------------------------------------------------


def spike_times(s: NDArray[np.float64], dt: float, prominence: float) -> NDArray[np.float64]:
    """Times of the spikes (maxima of prominence ≥ ``prominence``), parabola-refined."""
    k, _ = find_peaks(s, prominence=prominence)
    k = k[(k > 0) & (k < len(s) - 1)]
    a, b, c = s[k - 1], s[k], s[k + 1]
    den = a - 2.0 * b + c
    with np.errstate(divide="ignore", invalid="ignore"):
        delta = np.where(den < 0, 0.5 * (a - c) / den, 0.0)
    return (k + delta) * dt


def otsu(values: NDArray[np.float64]) -> tuple[float, float, float, int, int]:
    """Otsu's two-class split of ``values``. Returns (threshold, low mean, high mean, n_low, n_high)."""
    v = np.sort(values)
    n = v.size
    if n < 4 or v[-1] - v[0] <= 0:
        return -math.inf, float(v.mean()) if n else math.nan, math.nan, n, 0
    csum = np.cumsum(v)
    k = np.arange(1, n)
    m1 = csum[:-1] / k
    m2 = (csum[-1] - csum[:-1]) / (n - k)
    var_b = k * (n - k) * (m1 - m2) ** 2
    var_b[np.diff(v) <= 0] = -1.0  # split only between distinct values
    kb = int(np.argmax(var_b)) + 1
    thr = 0.5 * (v[kb - 1] + v[kb])
    return float(thr), float(m1[kb - 1]), float(m2[kb - 1]), kb, n - kb


@dataclass
class Bursts:
    """Spike train split into bursts."""

    bursting: bool
    spikes: NDArray[np.float64]
    isi: NDArray[np.float64]
    threshold: float
    """Trough level below which an interval counts as a gap between bursts."""
    ratio: float
    """Median gap ISI over median intra-burst ISI (a diagnostic)."""
    onsets: NDArray[np.float64]
    spb: NDArray[np.int64]
    intra: list[NDArray[np.float64]]
    """Intra-burst ISIs, one array per complete burst."""


def split_bursts(t: NDArray[np.float64], s: NDArray[np.float64], dt: float) -> Bursts:
    """Split spikes at ``t`` (times) of the signal ``s`` (sampled every ``dt``) into bursts.

    ISIs alone cannot do it: the last intervals of a Hindmarsh–Rose burst slow down until they
    are as long as 1/3 of the silent gap (a homoclinic ending). What separates a gap from a
    slow spike is how deep the potential falls between the two spikes: to the silent
    (hyperpolarized) level in a gap, only to the saddle's level inside a burst. So the
    troughs between consecutive spikes are split in two classes (Otsu), and the neuron
    bursts if the classes are more than 3 % of the spike height apart and there are ≥ 3 gaps.
    """
    isi = np.diff(t)
    empty = Bursts(False, t, isi, -math.inf, 1.0, t[:0], np.zeros(0, np.int64), [])
    if t.size < 6:
        return empty
    k = np.clip(np.round(t / dt).astype(np.int64), 0, s.size - 1)
    troughs = np.array([s[a:b + 1].min() for a, b in zip(k[:-1], k[1:], strict=True)])
    thr, deep, shallow, n_deep, n_shallow = otsu(troughs)
    height = float(np.median(s[k]) - np.median(troughs))
    if not (shallow - deep > 0.03 * height and n_deep >= 3 and n_shallow >= 1):
        return empty
    gap = troughs < thr
    long_ = np.flatnonzero(gap)  # the interval after spike long_[j] is a gap
    starts = long_ + 1
    onsets = t[starts]
    spb, intra = [], []
    for a, b in zip(starts[:-1], long_[1:], strict=True):  # complete bursts only
        spb.append(b - a + 1)
        intra.append(isi[a:b])
    pooled = np.concatenate(intra) if intra else np.zeros(0)
    ratio = float(np.median(isi[gap]) / np.median(pooled)) if pooled.size else math.inf
    return Bursts(True, t, isi, thr, ratio, onsets, np.array(spb, np.int64), intra)


def burst_metrics(bu: Bursts) -> dict[str, float]:
    """P_spike, P_burst, spb statistics and intra-burst drift (cents)."""
    if not bu.bursting:
        return {}
    pooled = np.concatenate(bu.intra) if bu.intra else np.zeros(0)
    if pooled.size == 0:  # every burst is a single spike
        return {}
    ibi = np.diff(bu.onsets)
    drift = [1200 * math.log2(i[-1] / i[0]) for i in bu.intra if i.size >= 2]
    core = [1200 * math.log2(i[-2] / i[0]) for i in bu.intra if i.size >= 3]
    first2med = [1200 * math.log2(np.median(i) / i[0]) for i in bu.intra if i.size >= 2]
    return {
        "p_spike": float(np.median(pooled)),
        "p_spike_mean": float(pooled.mean()),
        "isi_min": float(pooled.min()),
        "isi_max": float(pooled.max()),
        "p_burst": float(ibi.mean()) if ibi.size else math.nan,
        "ibi_cv": float(ibi.std() / ibi.mean()) if ibi.size > 1 else math.nan,
        "spb_mean": float(bu.spb.mean()),
        "spb_min": int(bu.spb.min()),
        "spb_max": int(bu.spb.max()),
        "spb_distinct": len(set(bu.spb.tolist())),
        "n_bursts": int(bu.spb.size),
        "drift_median": float(np.median(drift)) if drift else math.nan,
        "drift_max": float(np.max(drift)) if drift else math.nan,
        "drift_core_median": float(np.median(core)) if core else math.nan,
        "first_to_median": float(np.median(first2med)) if first2med else math.nan,
        "spike_fraction": float(pooled.sum() / (bu.onsets[-1] - bu.onsets[0])) if ibi.size else 0,
    }


def simulate(
    model: Model,
    p: NDArray[np.float64],
    t_transient: float,
    t_record: float,
    x0: NDArray[np.float64] | None = None,
) -> tuple[NDArray[np.float64], NDArray[np.float64]]:
    """Trajectory sampled every ``model.dt`` after a transient. Returns (record, x_end)."""
    x = np.array(model.x0 if x0 is None else x0, dtype=np.float64)
    steps = max(1, round(model.dt / model.h))
    wrap = np.zeros(3, np.bool_)
    tr = np.empty((max(1, int(t_transient / model.dt)), 3))
    integrate_sampled(model.rhs, x, p, model.dt / steps, steps, tr, wrap)
    rec = np.empty((int(t_record / model.dt), 3))
    integrate_sampled(model.rhs, x, p, model.dt / steps, steps, rec, wrap)
    return rec, x


def lyapunov(model: Model, p: NDArray[np.float64], x: NDArray[np.float64], t: float) -> float:
    steps = max(1, round(model.renorm / model.h))
    n = max(1, round(t / model.renorm))
    wrap = np.zeros(3, np.bool_)
    return float(max_lyapunov_kernel(model.rhs, x.copy(), p, model.h, 0, n, steps, 1e-8, wrap))


def analyze(
    model: Model, p: NDArray[np.float64], t_transient: float, t_record: float, t_lyap: float
) -> dict[str, Any]:
    """Regime, spike/burst metrics and λ at one parameter vector."""
    rec, x_end = simulate(model, p, t_transient, t_record)
    if not np.all(np.isfinite(rec)):
        return {"regime": "unbounded"}
    s = rec[:, 0]
    t = spike_times(s, model.dt, model.spike_prominence)
    lam = lyapunov(model, p, x_end, t_lyap)
    out: dict[str, Any] = {
        "n_spikes": int(t.size),
        "lyap": lam,
        "x_min": float(s.min()),
        "x_max": float(s.max()),
        "x_end": x_end.tolist(),
    }
    if t.size < 5:
        out["regime"] = "quiescent"
        return out
    bu = split_bursts(t, s, model.dt)
    m = burst_metrics(bu)
    if m:
        out.update(m)
        out["ratio"] = bu.ratio
        chaotic = lam * m["p_burst"] > LYAP_BURST and (m["ibi_cv"] > 0.01 or m["spb_distinct"] > 1)
        out["regime"] = "chaotic bursting" if chaotic else "regular bursting"
        out["lyap_spike"] = lam * m["p_spike"]
        out["lyap_burst"] = lam * m["p_burst"]
        return out
    isi = np.diff(t)
    out["p_spike"] = float(np.median(isi))
    out["isi_cv"] = float(isi.std() / isi.mean())
    out["lyap_spike"] = lam * out["p_spike"]
    if out["lyap_spike"] > LYAP_SPIKE and out["isi_cv"] > 0.01:
        out["regime"] = "chaotic spiking"
    elif model.name == "hr" and s.min() < -1.2:
        out["regime"] = "slow spiking"  # one spike per slow cycle, below the bursting band
    else:
        out["regime"] = "tonic spiking"
    return out


def _hr_job(args: tuple[float, float]) -> dict[str, Any]:
    i_ext, r = args
    t_tr = max(5000.0, 20.0 / r)
    t_rec = max(30000.0, 80.0 / r)
    t_ly = max(20000.0, 40.0 / r)
    res = analyze(HR, hr_params(i_ext, r), t_tr, t_rec, t_ly)
    res.update({"I": i_ext, "r": r})
    return res


def _chay_job(gkc: float) -> dict[str, Any]:
    res = analyze(CHAY, np.array([gkc]), 20.0, 200.0, 120.0)
    res.update({"gkc": gkc})
    return res


def parallel(fn: Callable[[Any], dict[str, Any]], jobs: list[Any]) -> list[dict[str, Any]]:
    with ProcessPoolExecutor(WORKERS) as ex:
        return list(ex.map(fn, jobs, chunksize=4))


def save(name: str, data: Any) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{name}.json").write_text(json.dumps(data, indent=1, default=float))


def load(name: str) -> Any:
    path = OUT / f"{name}.json"
    if not path.exists():
        raise SystemExit(f"run part {name!r} first ({path} is missing)")
    return json.loads(path.read_text())


def fmt(v: float, nd: int = 3) -> str:
    return "—" if v is None or (isinstance(v, float) and not math.isfinite(v)) else f"{v:.{nd}g}"


# ---------------------------------------------------------------------------------------
# Q1. Why the builder rejects Hindmarsh–Rose
# ---------------------------------------------------------------------------------------


def builder_walk(system: SystemDef, values: NDArray[np.float64]) -> dict[str, Any]:
    """The builder's steps 1–3 (reference, observable, method, sweep, range selection)."""
    reference = reference_scale(system, SWEEP_SETTINGS)
    ref_point = analyze_point(system, system.default_value, reference, SWEEP_SETTINGS)
    observable = choose_tuning_observable(ref_point)
    method = choose_period_method(system, ref_point, observable, 0.25)
    results = sweep(system, values, reference, QUICK_SETTINGS)

    def period_of(pt: PointResult) -> float:
        return point_period(pt, observable, method, None)

    def drift_of(pt: PointResult) -> float:
        return pt.variables[observable].drift if pt.bounded else math.inf

    def prom_of(pt: PointResult) -> float:
        return pt.variables[observable].prominence if pt.bounded else 0.0

    criteria = RangeCriteria(escape_margin=0.03 * (values[-1] - values[0]))
    try:
        sel = select_playable_range(
            results, system.default_value, reference.period, period_of, drift_of, prom_of,
            criteria,
        )  # fmt: skip
        verdict = f"range [{sel.lo:.5g}, {sel.hi:.5g}]"
    except RuntimeError as err:
        verdict = f"RuntimeError: {err}"
    periods = np.array([period_of(r) for r in results])
    jumps = np.abs(np.diff(periods) / periods[:-1])
    chaotic = [r.is_chaotic(reference.period, 0.05) for r in results]
    rows = []
    for r, ch in zip(results, chaotic, strict=True):
        rows.append({
            "value": r.value,
            "bounded": r.bounded,
            "lyap_per_pref": r.lyapunov * reference.period if r.bounded else math.nan,
            "period": period_of(r),
            "prominence": prom_of(r),
            "drift": drift_of(r),
            "chaotic": ch,
        })  # fmt: skip
    return {
        "system": system.name,
        "p_ref": reference.period,
        "observable": observable,
        "method": method,
        "ref_vars": {
            v: {
                "prominence": s.prominence,
                "peak_period": s.peak_period,
                "centroid_period": s.centroid_period,
                "return_time": s.return_time,
            }
            for v, s in ref_point.variables.items()
        },
        "ref_lyap_per_pref": ref_point.lyapunov * reference.period,
        "verdict": verdict,
        "n_chaotic": int(sum(chaotic)),
        "n_points": len(results),
        "n_pitched": int(sum(prom_of(r) >= 0.15 for r in results)),
        "max_jump": float(np.nanmax(jumps)),
        "n_jumps": int(np.sum(jumps > 0.15)),
        "rows": rows,
    }


def part_reject() -> None:
    print("## Q1. Why the builder rejects Hindmarsh–Rose\n")
    out = {}
    lo, hi = HR_DYSTS.candidate_range
    out["dysts"] = builder_walk(HR_DYSTS, np.linspace(lo, hi, 41))
    out["standard"] = builder_walk(HR_STD, np.linspace(2.6, 3.6, 41))
    for key, w in out.items():
        print(f"### {key} form ({w['system']}), knob {'c' if key == 'dysts' else 'I'}\n")
        print(f"- P_ref = {w['p_ref']:.4g}; tuning observable {w['observable']} by {w['method']}")
        for v, s in w["ref_vars"].items():
            print(
                f"  - {v}: prominence {s['prominence']:.3f}, peak period {s['peak_period']:.4g},"
                f" centroid {s['centroid_period']:.4g}, return time {s['return_time']:.4g}"
            )
        print(f"- λ·P_ref at the default: {w['ref_lyap_per_pref']:.3f}")
        print(
            f"- sweep: {w['n_chaotic']} of {w['n_points']} points chaotic (λ·P_ref > 0.05), "
            f"{w['n_pitched']} pitched (prominence ≥ 0.15), {w['n_jumps']} steps with a period "
            f"jump > 15 % (largest {100 * w['max_jump']:.0f} %)"
        )
        print(f"- `select_playable_range`: {w['verdict']}\n")
        print("| value | λ·P_ref | P (method) | prominence | drift | chaotic |")
        print("|---|---|---|---|---|---|")
        for r in w["rows"][::4]:
            print(
                f"| {r['value']:.4g} | {fmt(r['lyap_per_pref'])} | {fmt(r['period'], 4)} | "
                f"{r['prominence']:.3f} | {fmt(r['drift'], 2)} | {r['chaotic']} |"
            )
        print()
    save("reject", out)


# ---------------------------------------------------------------------------------------
# Q2. Regimes over (I, r), widths, burst metrics
# ---------------------------------------------------------------------------------------

MAP_I = np.round(np.arange(1.0, 4.0001, 0.02), 4)
MAP_R = (0.0005, 0.001, 0.002, 0.003, 0.004, 0.006, 0.008, 0.012, 0.016)
WIDTH_R = (0.001, 0.002, 0.003, 0.004, 0.006)
WIDTH_I = np.round(np.arange(2.6, 3.5001, 0.0025), 5)


def part_map() -> None:
    jobs = [(float(i), r) for r in MAP_R for i in MAP_I]
    t0 = time.time()
    res = parallel(_hr_job, jobs)
    for r in res:
        r.pop("x_end", None)
    save("map", res)
    print("## Q2a. Regimes of the standard model over (I, r)\n")
    print(f"{len(jobs)} points, {time.time() - t0:.0f} s.\n")
    print("| r | quiescent | slow spiking | regular bursting | chaotic bursting | chaotic spiking |"
          " tonic spiking |")  # fmt: skip
    print("|---|---|---|---|---|---|---|")
    for r in MAP_R:
        row = [x for x in res if x["r"] == r]
        cells = []
        for reg in ("quiescent", "slow spiking", "regular bursting", "chaotic bursting",
                    "chaotic spiking", "tonic spiking"):  # fmt: skip
            iv = [x["I"] for x in row if x["regime"] == reg]
            cells.append(f"{min(iv):.2f}–{max(iv):.2f} ({len(iv)})" if iv else "—")
        print(f"| {r} | " + " | ".join(cells) + " |")
    print("\n(I range where the regime appears, number of grid points of step 0.02.)\n")


def knob_range(rows: list[dict[str, Any]], per: str) -> dict[str, Any]:
    """The builder's own range selection, fed with the spike period (ADR 0012 rules).

    A point is safe if it bursts. ``per="spike"``: P = P_spike (a voice tuned on the spikes),
    chaotic if λ·P_spike > 0.05 (the builder's rule). ``per="burst"``: P = P_burst (a Chaos
    box whose loop is the burst), chaotic if λ·P_burst > 0.1. The 15 % period-jump rule
    applies to the chosen P.
    """
    pts = []
    for x in rows:
        bounded = "p_spike" in x
        pts.append(PointResult(value=x["I"], bounded=bounded, stationary=True,
                               lyapunov=x["lyap"] if bounded else math.nan))  # fmt: skip
    by = {x["I"]: x for x in rows}

    key = "p_spike" if per == "spike" else "p_burst"

    def period_of(pt: PointResult) -> float:
        return by[pt.value].get(key, math.nan)

    def unsafe(pt: PointResult) -> str | None:
        return None if "bursting" in by[pt.value]["regime"] else by[pt.value]["regime"]

    # is_chaotic(period_ref, thr) tests λ·period_ref > thr; express the per-burst test with a
    # typical P_burst, the per-spike one with a typical P_spike (medians over bursting points).
    bursting = [x for x in rows if "bursting" in x["regime"]]
    if not bursting:
        return {"error": "no bursting point"}
    p_ref = float(np.median([x["p_spike" if per == "spike" else "p_burst"] for x in bursting]))
    thr = LYAP_SPIKE if per == "spike" else LYAP_BURST
    ref_value = max(bursting, key=lambda x: x["lyap"])["I"]
    try:
        sel = select_playable_range(
            pts, ref_value, p_ref, period_of, lambda _: 0.0, lambda _: 1.0,
            RangeCriteria(lyapunov_threshold=thr, min_prominence=0.0), unsafe,
        )  # fmt: skip
    except RuntimeError as err:
        return {"error": str(err), "p_ref": p_ref}
    return {
        "lo": sel.lo, "hi": sel.hi, "lo_reason": sel.lo_reason, "hi_reason": sel.hi_reason,
        "windows": [list(w) for w in sel.windows], "chaotic_fraction": sel.chaotic_fraction,
        "p_ref": p_ref,
    }  # fmt: skip


def part_width() -> None:
    jobs = [(float(i), r) for r in WIDTH_R for i in WIDTH_I]
    t0 = time.time()
    res = parallel(_hr_job, jobs)
    print("## Q2b. How wide is the chaos in I (fine scans, step 0.0025)\n")
    print(f"{len(jobs)} points, {time.time() - t0:.0f} s.\n")
    print("| r | chaotic bursting: points (I span) | λ·P_spike max | λ·P_burst max | "
          "knob range with P = P_spike (voice) | knob range with P = P_burst (Chaos box) |")  # fmt: skip
    print("|---|---|---|---|---|---|")
    ranges = {}
    for r in WIDTH_R:
        rows = [x for x in res if x["r"] == r]
        cb = [x for x in rows if x["regime"] == "chaotic bursting"]
        ks, kb = knob_range(rows, "spike"), knob_range(rows, "burst")
        ranges[str(r)] = {"spike": ks, "burst": kb}
        span = f"{len(cb)} ({min(x['I'] for x in cb):.4g}–{max(x['I'] for x in cb):.4g})" if cb else "0"
        lsp = max((x.get("lyap_spike", 0) for x in cb), default=math.nan)
        lbu = max((x.get("lyap_burst", 0) for x in cb), default=math.nan)

        def show(k: dict[str, Any]) -> str:
            if "error" in k:
                return "none (" + k["error"].split(":")[0] + ")"
            w = len(k["windows"])
            return (f"[{k['lo']:.4g}, {k['hi']:.4g}], {100 * k['chaotic_fraction']:.0f} % "
                    f"chaotic, {w} windows")  # fmt: skip

        print(f"| {r} | {span} | {fmt(lsp)} | {fmt(lbu)} | {show(ks)} | {show(kb)} |")
        for name, k in (("P_spike", ks), ("P_burst", kb)):
            if "error" not in k:
                print(f"|  | {name}: low end {k['lo_reason']}; high end {k['hi_reason']} | | | | |")
    save("width", {"rows": res, "ranges": ranges})
    print()


SOUND_POINTS: list[tuple[str, float, float]] = []
"""(label, I, r): filled by :func:`sound_points` from the ``width`` results."""


def sound_points() -> list[tuple[str, float, float]]:
    """The points studied in Q2c–Q6: the classic one and the middle of each knob range."""
    data = load("width")
    pts = [("classic", 3.25, 0.006)]
    for r in WIDTH_R:
        k = data["ranges"][str(r)]["spike"]
        if "error" in k:
            k = data["ranges"][str(r)]["burst"]
        if "error" in k:
            continue
        rows = [x for x in data["rows"] if x["r"] == r and k["lo"] <= x["I"] <= k["hi"]
                and x["regime"] == "chaotic bursting"]  # fmt: skip
        mid = 0.5 * (k["lo"] + k["hi"])
        best = min(rows, key=lambda x: abs(x["I"] - mid))
        pts.append((f"r={r}", float(best["I"]), r))
    return pts


def part_burst() -> None:
    pts = sound_points()
    print("## Q2c. Time scales at the chosen points (long runs)\n")
    print("| point | I | r | λ·P_spike | λ·P_burst | P_spike | ISI min–max | P_burst | "
          "P_burst/P_spike | spb mean (min–max) | IBI CV | drift last/first (median, max) | "
          "drift core | first→median |")  # fmt: skip
    print("|" + "---|" * 14)
    out = []
    for label, i_ext, r in pts:
        res = analyze(HR, hr_params(i_ext, r), 20 / r, 400 / r, 100 / r)
        res.update({"label": label, "I": i_ext, "r": r})
        out.append(res)
        print(
            f"| {label} | {i_ext} | {r} | {fmt(res['lyap_spike'])} | {fmt(res['lyap_burst'])} | "
            f"{res['p_spike']:.3f} | {res['isi_min']:.2f}–{res['isi_max']:.2f} | "
            f"{res['p_burst']:.1f} | {res['p_burst'] / res['p_spike']:.1f} | "
            f"{res['spb_mean']:.1f} ({res['spb_min']}–{res['spb_max']}) | {res['ibi_cv']:.3f} | "
            f"{res['drift_median']:.0f}, {res['drift_max']:.0f} c | "
            f"{fmt(res['drift_core_median'])} c | {res['first_to_median']:.0f} c |"
        )
    save("burst", out)
    print()


# ---------------------------------------------------------------------------------------
# Q3. What would it sound like?
# ---------------------------------------------------------------------------------------

NOTES = ("A1", "A2", "A3", "A4")


def band(rate_hz: float) -> str:
    """Perceptual band of a modulation rate (Zwicker & Fastl: fluctuation < 20 Hz, peak 4 Hz;
    roughness 15–300 Hz, peak 70 Hz)."""
    if rate_hz < 0.5:
        return "slow events"
    if rate_hz <= 10:
        return "rhythm"
    if rate_hz <= 20:
        return "flutter"
    if rate_hz <= 300:
        return "roughness"
    return "a second tone"


def render_hr(
    i_ext: float, r: float, p_spike: float, f0: float, seconds: float, x0: NDArray[np.float64]
) -> NDArray[np.float64]:
    """Engine integration (spec §4.2 steps 5–6): k = P_spike·f0, Δτ = k/fs, h_max = P_spike/256."""
    n = int(seconds * FS)
    p = hr_params(i_ext, r)
    x = x0.copy()
    out = np.empty((n, 3))
    lo, hi = np.full(3, -1e9), np.full(3, 1e9)
    k = p_spike * f0
    render_tuned(
        hr_rhs, x, p, 7, np.full(n, i_ext), np.full(n, k / FS), p_spike / 256.0,
        np.zeros(3, np.bool_), lo, hi, x0.copy(), out,
    )  # fmt: skip
    return out


def nn_predictability(seq: NDArray[np.float64]) -> float:
    """Nearest-neighbour prediction error of seq[n+1] from seq[n], relative to the series' std.

    0 = a deterministic 1D return map, ≈ 1.4 = no memory (white noise).
    """
    a, b = seq[:-1], seq[1:]
    err = []
    for i in range(a.size):
        d = np.abs(a - a[i])
        d[i] = np.inf
        j = int(np.argmin(d))
        err.append(b[j] - b[i])
    return float(np.sqrt(np.mean(np.square(err))) / seq.std())


def part_sound() -> None:
    pts = {p[0]: p for p in sound_points()}
    burst = {b["label"]: b for b in load("burst")}
    print("## Q3. What it would sound like\n")
    print("### Burst rate when the spikes are tuned to a note\n")
    print("| point | spb mean | P_burst/P_spike | " + " | ".join(NOTES) + " |")
    print("|---|---|---|" + "---|" * len(NOTES))
    for label, b in burst.items():
        ratio = b["p_burst"] / b["p_spike"]
        cells = [f"{note_to_hz(n) / ratio:.1f} Hz, {band(note_to_hz(n) / ratio)}" for n in NOTES]
        print(f"| {label} | {b['spb_mean']:.1f} | {ratio:.1f} | " + " | ".join(cells) + " |")
    print()
    print("### Offline renders (engine kernel `render_tuned`, 48 kHz, 30 s)\n")
    print("| point | note | spike pitch (median ISI), cents | spectral peak (cents), prominence | "
          "`measure_pitch` centroid (cents) | glide 1st→last ISI (cents, median) | "
          "bursts/s | IBI CV | IBI range (s) | spb values | return-map predictability |")  # fmt: skip
    print("|" + "---|" * 11)
    out = []
    for label, b in burst.items():
        _, i_ext, r = pts[label]
        x0 = np.array(b["x_end"])
        for note in ("A2", "A3", "A4") if label != "classic" else ("A3",):
            f0 = note_to_hz(note)
            states = render_hr(i_ext, r, b["p_spike"], f0, 30.0, x0)
            x = states[:, 0]
            mu, sd = x.mean(), x.std()
            pk = np.percentile(np.abs(x - mu), 99.9)
            audio = min(0.25 / sd, 0.8 / pk) * (x - mu)
            name = f"{label.replace('=', '')}_{note}.wav"
            write_wav(OUT / name, np.stack([audio, audio], axis=1), FS)
            t = spike_times(x, 1.0 / FS, HR.spike_prominence)
            bu = split_bursts(t, x, 1.0 / FS)
            m = burst_metrics(bu)
            spike_c = 1200 * math.log2(1.0 / (m["p_spike"] * f0))
            nper = 1 << 16
            sp = spectral_peak(audio, 1.0 / FS, nperseg=nper, f_min=0.25 * f0)
            heard = measure_pitch(audio, FS, "peak_centroid", f0)
            ibi = np.diff(bu.onsets)
            pred = nn_predictability(ibi)
            spb = sorted(set(bu.spb.tolist()))
            row = {
                "label": label, "note": note, "f0": f0, "spike_cents": spike_c,
                "peak_cents": 1200 * math.log2(sp.frequency / f0), "prominence": sp.prominence,
                "centroid_cents": 1200 * math.log2(heard / f0), "glide": m["drift_median"],
                "bursts_per_s": 1.0 / ibi.mean(), "ibi_cv": float(ibi.std() / ibi.mean()),
                "ibi_min": float(ibi.min()), "ibi_max": float(ibi.max()), "spb": spb,
                "predictability": pred, "wav": name,
            }  # fmt: skip
            # Per spike position: the mean frequency of the k-th ISI in a burst, in cents.
            pos: dict[int, list[float]] = {}
            for isi in bu.intra:
                for k_, v in enumerate(isi):
                    pos.setdefault(k_, []).append(1200 * math.log2(1.0 / (v * f0)))
            row["glide_by_position"] = [float(np.mean(pos[k_])) for k_ in sorted(pos)]
            row["glide_counts"] = [len(pos[k_]) for k_ in sorted(pos)]
            # Spectrum for the figure (coarse).
            fr, psd = welch(audio, fs=FS, nperseg=1 << 15)
            keep = fr < 4 * f0
            row["spectrum"] = [fr[keep][::2].tolist(), (10 * np.log10(psd[keep][::2] + 1e-20)).tolist()]
            row["ibi"] = ibi.tolist()
            row["spb_seq"] = bu.spb.tolist()
            out.append(row)
            print(
                f"| {label} | {note} | {spike_c:+.1f} | {row['peak_cents']:+.0f}, "
                f"{sp.prominence:.2f} | {row['centroid_cents']:+.0f} | {m['drift_median']:+.0f} | "
                f"{row['bursts_per_s']:.2f} | {row['ibi_cv']:.3f} | {row['ibi_min']:.3f}–"
                f"{row['ibi_max']:.3f} | {spb} | {pred:.2f} |"
            )
    save("sound", out)
    print()
    print("Glide by spike position (cents of each intra-burst ISI's frequency from the note, "
          "A3; count of bursts):\n")  # fmt: skip
    for row in out:
        if row["note"] == "A3":
            cells = ", ".join(
                f"{c:+.0f} ({n})" for c, n in zip(row["glide_by_position"], row["glide_counts"],
                                                   strict=True)
            )  # fmt: skip
            print(f"- {row['label']}: {cells}")
    print()


# ---------------------------------------------------------------------------------------
# Q4. Tuning for two time scales
# ---------------------------------------------------------------------------------------


def estimators(i_ext: float, r: float) -> dict[str, float]:
    """The three candidate periods (system time) and the period the ear's spectrum gives."""
    rec, _ = simulate(HR, hr_params(i_ext, r), 20 / r, 300 / r)
    s = rec[:, 0]
    t = spike_times(s, HR.dt, HR.spike_prominence)
    bu = split_bursts(t, s, HR.dt)
    m = burst_metrics(bu)
    if not m:
        return {"I": i_ext, "r": r}
    f_burst = 1.0 / m["p_burst"]
    nper = 1 << int(math.log2(len(s) // 8))
    # M3: spectral peak centroid above 3× the burst rate.
    m3 = spectral_peak(s, HR.dt, nperseg=nper, f_min=3 * f_burst)
    out = {
        "I": i_ext,
        "r": r,
        "m1_median_isi": m["p_spike"],
        "m2_return_all": float((t[-1] - t[0]) / (t.size - 1)),
        "m2b_mean_isi": m["p_spike_mean"],
        "m3_spectral": m3.centroid_period,
        "m3_prominence": m3.prominence,
        "spb_mean": m["spb_mean"],
        "p_burst": m["p_burst"],
    }
    # What a listener's spectrum says for each method: render at f0 with period M means the
    # system's frequency f is heard at f·M·f0; the project's pitch measure is the peak centroid
    # above f0/4, i.e. above 0.25/M in system units.
    for key in ("m1_median_isi", "m2b_mean_isi", "m3_spectral", "m2_return_all"):
        mp = out[key]
        pk = spectral_peak(s, HR.dt, nperseg=nper, f_min=0.25 / mp)
        out[key + "_heard_cents"] = 1200 * math.log2(pk.centroid_frequency * mp)
        out[key + "_prominence"] = pk.prominence
    return out


def _est_job(args: tuple[float, float]) -> dict[str, float]:
    return estimators(*args)


def part_tuning() -> None:
    width = load("width")
    print("## Q4. Which period carries the pitch\n")
    out: dict[str, Any] = {}
    for r in WIDTH_R:
        k = width["ranges"][str(r)]["spike"]
        if "error" in k:
            k = width["ranges"][str(r)]["burst"]
        if "error" in k:
            continue
        grid = [float(i) for i in WIDTH_I if k["lo"] <= i <= k["hi"]]
        t0 = time.time()
        rows = parallel(_est_job, [(i, r) for i in grid])
        rows = [x for x in rows if "m1_median_isi" in x]
        out[str(r)] = rows
        print(f"### r = {r}, knob I ∈ [{k['lo']:.4g}, {k['hi']:.4g}] ({len(rows)} points, "
              f"{time.time() - t0:.0f} s)\n")  # fmt: skip
        print("| estimator | P range | max step | steps > 15 % | heard (spectral centroid) "
              "vs note: median, worst (cents) | prominence median |")  # fmt: skip
        print("|---|---|---|---|---|---|")
        for key, label in (
            ("m1_median_isi", "M1 median intra-burst ISI"),
            ("m2b_mean_isi", "M2b mean intra-burst ISI"),
            ("m2_return_all", "M2 mean return time (all spikes)"),
            ("m3_spectral", "M3 spectral peak above 3× burst rate"),
        ):
            p = np.array([x[key] for x in rows])
            steps = np.abs(np.diff(p) / p[:-1])
            heard = np.array([x[key + "_heard_cents"] for x in rows])
            prom = np.array([x[key + "_prominence"] for x in rows])
            print(
                f"| {label} | {p.min():.3f}–{p.max():.3f} | {100 * steps.max():.1f} % | "
                f"{int(np.sum(steps > 0.15))} | {np.median(heard):+.0f}, "
                f"{heard[np.argmax(np.abs(heard))]:+.0f} | {np.median(prom):.2f} |"
            )
        print()
    # The other knob: r at fixed I (the classic I = 3.25 and the middle of each range).
    rows_r = parallel(_est_job, [(3.1, float(r)) for r in np.geomspace(0.0008, 0.012, 33)])
    out["r_knob"] = [x for x in rows_r if "m1_median_isi" in x]
    print("### The other knob: r at I = 3.1\n")
    print("| r | M1 | spb mean | P_burst/M1 |")
    print("|---|---|---|---|")
    for x in out["r_knob"][::4]:
        print(f"| {x['r']:.4g} | {x['m1_median_isi']:.3f} | {x['spb_mean']:.1f} | "
              f"{x['p_burst'] / x['m1_median_isi']:.1f} |")  # fmt: skip
    print()
    # Over notes: rendered pitch with M1 at three notes, three knob points (engine kernel).
    print("### Over notes (engine renders, M1, 20 s)\n")
    print("| r | I | A2 | A3 | A4 | (median intra-burst spike frequency vs the note, cents) |")
    print("|---|---|---|---|---|---|")
    notes_rows = []
    for r in WIDTH_R:
        rows = out.get(str(r))
        if not rows:
            continue
        for x in (rows[0], rows[len(rows) // 2], rows[-1]):
            rec, x_end = simulate(HR, hr_params(x["I"], r), 20 / r, 10.0)
            cents = []
            for note in ("A2", "A3", "A4"):
                f0 = note_to_hz(note)
                st = render_hr(x["I"], r, x["m1_median_isi"], f0, 20.0, x_end)
                bu = split_bursts(spike_times(st[:, 0], 1 / FS, HR.spike_prominence), st[:, 0], 1 / FS)
                m = burst_metrics(bu)
                cents.append(1200 * math.log2(1 / (m["p_spike"] * f0)) if m else math.nan)
            notes_rows.append({"r": r, "I": x["I"], "cents": cents})
            print(f"| {r} | {x['I']:.4g} | " + " | ".join(f"{c:+.1f}" for c in cents) + " | |")
    out["notes"] = notes_rows
    save("tuning", out)
    print()


# ---------------------------------------------------------------------------------------
# Q5. The Chaos box's gate on a neuron
# ---------------------------------------------------------------------------------------


@njit(cache=True)
def schmitt(s, theta):  # type: ignore[no-untyped-def]
    """spec §4.12 step 5: rises of the gate (indices)."""
    high = False
    rises = []
    for i in range(s.shape[0]):
        if high:
            if s[i] < theta - 0.01:
                high = False
        elif s[i] >= theta:
            high = True
            rises.append(i)
    return np.array(rises, dtype=np.int64)


def part_chaosbox() -> None:
    pts = sound_points()
    print("## Q5. The Chaos box's gate on a neuron (spec §4.12)\n")
    print("Outputs scaled as the spec does, clip(0.5 + 0.5·(v − μ)/π, 0, 1), μ and π from a long "
          "run. Gate rises per burst and per spike, and the CV of the intervals.\n")  # fmt: skip
    print("| point | section | θ | rises per burst | rises per spike | interval CV | share of "
          "time clipped |")  # fmt: skip
    print("|---|---|---|---|---|---|---|")
    out = []
    for label, i_ext, r in pts:
        rec, _ = simulate(HR, hr_params(i_ext, r), 20 / r, 300 / r)
        t = spike_times(rec[:, 0], HR.dt, HR.spike_prominence)
        bu = split_bursts(t, rec[:, 0], HR.dt)
        n_b = bu.onsets.size
        for j, var in enumerate("xyz"):
            v = rec[:, j]
            mu = v.mean()
            pi = np.percentile(np.abs(v - mu), 99.9)
            o = np.clip(0.5 + 0.5 * (v - mu) / pi, 0, 1)
            for theta in (0.3, 0.5, 0.7):
                rises = schmitt(o, theta)
                iv = np.diff(rises) * HR.dt
                cv = float(iv.std() / iv.mean()) if iv.size > 1 else math.nan
                clip = float(np.mean((o <= 0) | (o >= 1)))
                row = {"label": label, "section": var, "theta": theta,
                       "per_burst": rises.size / n_b, "per_spike": rises.size / t.size,
                       "cv": cv, "clip": clip}  # fmt: skip
                out.append(row)
                print(f"| {label} | {var} | {theta} | {row['per_burst']:.2f} | "
                      f"{row['per_spike']:.2f} | {cv:.2f} | {100 * clip:.2f} % |")  # fmt: skip
    save("chaosbox", out)
    print()


# ---------------------------------------------------------------------------------------
# Q6. Coupling two neurons (spec §4.2 step 6)
# ---------------------------------------------------------------------------------------

KAPPAS = (0.05, 0.1, 0.2, 0.5, 1.0, 2.0, 5.0, 10.0, 20.0)


def coupled_pair(
    i_l: float, i_f: float, r: float, p_spike: float, ci: int, kappa: float,
    x_l: NDArray[np.float64], x_f: NDArray[np.float64], seconds: float,
    norm_l: tuple[float, float, float], norm_f: tuple[float, float, float],
) -> tuple[NDArray[np.float64], NDArray[np.float64]]:
    """Leader and follower at A3, the follower driven through variable ``ci`` (engine rule).

    ``norm`` = (μ, σ, π) of the coupled variable of each neuron. The leader's ``sync`` is
    s_L·(v_L − μ_L); the follower reads v★ = μ_F + clip(sync/s_F, ±1.2·π_F); ε = κ/P.
    """
    f0 = 220.0
    n = int(seconds * FS)
    k = p_spike * f0
    dtau = np.full(n, k / FS)
    wrap = np.zeros(3, np.bool_)
    lo, hi = np.full(3, -1e9), np.full(3, 1e9)
    lead = np.empty((n, 3))
    xl = x_l.copy()
    render_tuned(hr_rhs, xl, hr_params(i_l, r), 7, np.full(n, i_l), dtau, p_spike / 256, wrap,
                 lo, hi, x_l.copy(), lead)  # fmt: skip
    mu_l, sd_l, pi_l = norm_l
    mu_f, sd_f, pi_f = norm_f
    s_l = min(0.25 / sd_l, 0.8 / pi_l)
    s_f = min(0.25 / sd_f, 0.8 / pi_f)
    delta = np.clip(s_l * (lead[:, ci] - mu_l) / s_f, -1.2 * pi_f, 1.2 * pi_f)
    vstar = mu_f + delta
    eps = np.full(n, kappa / p_spike)
    foll = np.empty((n, 3))
    xf = x_f.copy()
    render_coupled(hr_rhs, xf, hr_params(i_f, r), 7, np.full(n, i_f), dtau, p_spike / 256, wrap,
                   lo, hi, x_f.copy(), foll, ci, eps, vstar)  # fmt: skip
    return lead, foll


def sync_measures(
    lead: NDArray[np.float64], foll: NDArray[np.float64], p_spike_s: float, start: int
) -> dict[str, float]:
    """Burst and spike synchronization over samples ``start:``."""
    tl = spike_times(lead[start:, 0], 1 / FS, HR.spike_prominence)
    tf = spike_times(foll[start:, 0], 1 / FS, HR.spike_prominence)
    bl = split_bursts(tl, lead[start:, 0], 1 / FS)
    bf = split_bursts(tf, foll[start:, 0], 1 / FS)
    out: dict[str, float] = {}
    if bl.bursting and bf.bursting and bl.onsets.size > 3 and bf.onsets.size > 3:
        ibi = np.diff(bl.onsets).mean()
        # Both ways: a follower that skips the leader's gaps (fewer, longer bursts) is not
        # locked even if each of its onsets sits on a leader onset.
        d_f = np.min(np.abs(bf.onsets[:, None] - bl.onsets[None, :]), axis=1)
        d_l = np.min(np.abs(bl.onsets[:, None] - bf.onsets[None, :]), axis=1)
        out["burst_lock"] = float(min(np.mean(d_f < 0.1 * ibi), np.mean(d_l < 0.1 * ibi)))
        out["burst_ratio"] = bf.onsets.size / bl.onsets.size
    else:
        out["burst_lock"] = 0.0
        out["burst_ratio"] = math.nan
    if tl.size and tf.size:
        d = np.min(np.abs(tf[:, None] - tl[None, :]), axis=1)
        out["spike_lock"] = float(np.mean(d < 0.1 * p_spike_s))
    else:
        out["spike_lock"] = 0.0
    out["z_corr"] = float(np.corrcoef(lead[start:, 2], foll[start:, 2])[0, 1])
    pi = np.percentile(np.abs(lead[start:, 0] - lead[start:, 0].mean()), 99.9)
    out["x_error"] = float(np.mean(np.abs(lead[start:, 0] - foll[start:, 0])) / pi)
    return out


def _coupling_job(args: tuple[Any, ...]) -> dict[str, Any]:
    case, i_l, i_f, r, p_spike, ci, kappa, x_l, x_f, seconds, norm_l, norm_f, start = args
    lead, foll = coupled_pair(i_l, i_f, r, p_spike, ci, kappa, np.array(x_l), np.array(x_f),
                              seconds, norm_l, norm_f)  # fmt: skip
    m = sync_measures(lead, foll, p_spike / (p_spike * 220.0), start)
    m.update({"case": case, "var": "xyz"[ci], "kappa": kappa})
    return m


def part_coupling() -> None:
    pts = {p[0]: p for p in sound_points()}
    burst = {b["label"]: b for b in load("burst")}
    # Two pairs: the rhythm point with the most spikes per burst that is chaotic per spike,
    # and the middle of the one wide knob range (r = 0.006).
    rhythm = max(
        (b for b in burst.values() if b["lyap_spike"] > LYAP_SPIKE),
        key=lambda b: b["spb_mean"],
    )["label"]  # fmt: skip
    print("## Q6. Coupling two neurons (A3, about 100 bursts measured after 40)\n")
    saved = {}
    for label in dict.fromkeys((rhythm, "r=0.006")):
        _, i_l, r = pts[label]
        p_spike = burst[label]["p_spike"]
        ratio = burst[label]["p_burst"] / p_spike
        seconds = 140 * ratio / 220.0  # ~140 bursts at A3
        start = int(40 * ratio / 220.0 * FS)  # 40 bursts of transient
        print(f"### {label}: I = {i_l}, r = {r}\n")

        def state_and_norm(i_ext: float, offset: float) -> tuple[list[float], tuple[float, float, float], NDArray[np.float64]]:
            rec, x_end = simulate(HR, hr_params(i_ext, r), 20 / r + offset, 200 / r)
            norms = []
            for j in range(3):
                v = rec[:, j]
                mu = float(v.mean())
                norms.append((mu, float(v.std()), float(np.percentile(np.abs(v - mu), 99.9))))
            return x_end.tolist(), norms, rec

        x_l, norm_l, _ = state_and_norm(i_l, 0.0)
        cases = [("same I, other state", i_l, 0.37 * burst[label]["p_burst"] * 3.3),
                 ("I + 0.02", i_l + 0.02, 0.0), ("I − 0.02", i_l - 0.02, 0.0)]  # fmt: skip
        jobs = []
        for case, i_f, offset in cases:
            x_f, norm_f, _ = state_and_norm(i_f, offset)
            for ci in range(3):
                for kappa in KAPPAS:
                    jobs.append((case, i_l, i_f, r, p_spike, ci, kappa, x_l, x_f, seconds,
                                 norm_l[ci], norm_f[ci], start))  # fmt: skip
            # Uncoupled reference (κ = 0).
            jobs.append((case, i_l, i_f, r, p_spike, 0, 0.0, x_l, x_f, seconds, norm_l[0],
                         norm_f[0], start))  # fmt: skip
        t0 = time.time()
        res = parallel(_coupling_job, jobs)
        print(f"{len(jobs)} pairs, {time.time() - t0:.0f} s. burst lock: share of the follower's "
              "burst onsets within 10 % of a burst period of a leader onset, and the same the other way round (the smaller share); spike lock: share of "
              "its spikes within 10 % of a spike period of a leader spike; x error: mean |x_L − x_F| "
              "over the robust peak; z corr: correlation of the slow variables (1 = the bursts' slow wave is shared).\n")  # fmt: skip
        for case, _, _ in cases:
            base = [x for x in res if x["case"] == case and x["kappa"] == 0.0][0]
            print(f"#### {case} (uncoupled: burst lock {base['burst_lock']:.2f}, spike lock "
                  f"{base['spike_lock']:.2f}, x error {base['x_error']:.2f}, z corr "
                  f"{base['z_corr']:.2f})\n")  # fmt: skip
            print("| κ | " + " | ".join(f"{v}: burst / spike / x err / z corr" for v in "xyz") + " |")
            print("|---|---|---|---|")
            for kappa in KAPPAS:
                cells = []
                for v in "xyz":
                    x = [y for y in res if y["case"] == case and y["var"] == v and y["kappa"] == kappa][0]
                    cells.append(f"{x['burst_lock']:.2f} / {x['spike_lock']:.2f} / {x['x_error']:.2f} / "
                                 f"{x['z_corr']:.2f}"
                                 + ("" if abs(x["burst_ratio"] - 1) < 0.05 or not math.isfinite(
                                     x["burst_ratio"]) else f" (×{x['burst_ratio']:.2f})"))  # fmt: skip
                print(f"| {kappa} | " + " | ".join(cells) + " |")
            print()
        saved[label] = {"I": i_l, "r": r, "rows": res}
    save("coupling", saved)


# ---------------------------------------------------------------------------------------
# Q7. Alternatives
# ---------------------------------------------------------------------------------------


def part_alternatives() -> None:
    print("## Q7. Alternatives\n")
    grid = [float(g) for g in np.round(np.arange(4.0, 20.0001, 0.05), 3)]
    t0 = time.time()
    res = parallel(_chay_job, grid)
    for x in res:
        x.pop("x_end", None)
    print(f"### Chay's excitable cell (dysts `ExcitableCell`), knob g_KC: {len(grid)} points, "
          f"{time.time() - t0:.0f} s\n")  # fmt: skip
    print("| regime | g_KC span (points) |")
    print("|---|---|")
    for reg in sorted({x["regime"] for x in res}):
        iv = [x["gkc"] for x in res if x["regime"] == reg]
        print(f"| {reg} | {min(iv):.2f}–{max(iv):.2f} ({len(iv)}) |")
    cb = [x for x in res if x["regime"] == "chaotic bursting"]
    if cb:
        def q(key: str) -> str:
            v = np.array([x[key] for x in cb], dtype=float)
            return f"{np.nanmin(v):.3g}–{np.nanmax(v):.3g} (median {np.nanmedian(v):.3g})"

        print()
        print("Over the chaotic-bursting points:\n")
        for key in ("p_spike", "p_burst", "spb_mean", "drift_median", "lyap_spike", "lyap_burst"):
            print(f"- {key}: {q(key)}")
        rows = sorted(res, key=lambda x: x["gkc"])
        pts = [PointResult(value=x["gkc"], bounded="p_spike" in x, stationary=True,
                           lyapunov=x["lyap"]) for x in rows]  # fmt: skip
        by = {x["gkc"]: x for x in rows}
        for per, thr in (("p_spike", LYAP_SPIKE), ("p_burst", LYAP_BURST)):
            p_ref = float(np.median([x[per] for x in cb]))
            try:
                sel = select_playable_range(
                    pts, max(cb, key=lambda x: x["lyap"])["gkc"], p_ref,
                    lambda pt: by[pt.value].get("p_spike", math.nan), lambda _: 0.0,
                    lambda _: 1.0, RangeCriteria(lyapunov_threshold=thr, min_prominence=0.0),
                    lambda pt: None if "bursting" in by[pt.value]["regime"] else "not bursting",
                )  # fmt: skip
                print(f"- knob range (chaos per {per[2:]}): [{sel.lo:.3g}, {sel.hi:.3g}], "
                      f"{100 * sel.chaotic_fraction:.0f} % chaotic, {len(sel.windows)} windows; "
                      f"{sel.lo_reason}; {sel.hi_reason}")  # fmt: skip
            except RuntimeError as err:
                print(f"- knob range (chaos per {per[2:]}): none ({err})")
    # dysts' HR at its default, by the same spike measurements.
    m = Model("hr_dysts", hr_dysts_rhs, HR_DYSTS.initial_condition, h=0.002, dt=0.01,
              spike_prominence=0.05, renorm=0.05)  # fmt: skip
    d = analyze(m, HR_DYSTS.params_array(), 200.0, 4000.0, 2000.0)
    d.pop("x_end", None)
    print("\n### dysts' Hindmarsh–Rose at its default, by the same spike measurements\n")
    print("- " + ", ".join(f"{k} = {fmt(v) if isinstance(v, float) else v}" for k, v in d.items()))
    save("alternatives", {"chay": res, "hr_dysts": d})
    print()


# ---------------------------------------------------------------------------------------
# Figures
# ---------------------------------------------------------------------------------------

REGIME_COLORS = {
    "quiescent": "#d9d9d9",
    "slow spiking": "#9ecae1",
    "regular bursting": "#6baed6",
    "chaotic bursting": "#d94801",
    "chaotic spiking": "#fdae6b",
    "tonic spiking": "#3182bd",
    "unbounded": "#000000",
}


def part_figures() -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from matplotlib.patches import Patch as LegendPatch

    FIGURES.mkdir(parents=True, exist_ok=True)
    plt.rcParams.update({"font.size": 9, "axes.spines.top": False, "axes.spines.right": False})

    # 1. Regime map + fine λ.
    mp, width = load("map"), load("width")
    fig, (a1, a2) = plt.subplots(1, 2, figsize=(10, 4.4), gridspec_kw={"width_ratios": [1.3, 1]})
    for k, r in enumerate(MAP_R):
        for x in (y for y in mp if y["r"] == r):
            a1.add_patch(plt.Rectangle((x["I"] - 0.01, k - 0.45), 0.02, 0.9,
                                       color=REGIME_COLORS[x["regime"]], lw=0))  # fmt: skip
    a1.set_xlim(1.0, 4.0)
    a1.set_ylim(-0.6, len(MAP_R) - 0.4)
    a1.set_yticks(range(len(MAP_R)), [str(r) for r in MAP_R])
    a1.set_xlabel("injected current I")
    a1.set_ylabel("slow rate r")
    a1.set_title("Regimes of the Hindmarsh–Rose neuron")
    a1.legend(handles=[LegendPatch(color=c, label=k) for k, c in REGIME_COLORS.items()
                       if k != "unbounded"], fontsize=7, loc="upper center",
              bbox_to_anchor=(0.5, -0.16), frameon=False, ncol=3)  # fmt: skip
    for r, col in zip(WIDTH_R, plt.cm.viridis(np.linspace(0, 0.85, len(WIDTH_R))), strict=True):
        rows = [x for x in width["rows"] if x["r"] == r]
        ii = np.array([x["I"] for x in rows])
        lb = np.array([x.get("lyap_burst", np.nan) if "bursting" in x["regime"] else np.nan
                       for x in rows])  # fmt: skip
        a2.plot(ii, lb, lw=0.8, color=col, label=f"r = {r}")
    a2.axhline(LYAP_BURST, color="k", lw=0.6, ls=":")
    a2.set_ylim(-0.2, 8)
    a2.set_xlabel("injected current I")
    a2.set_ylabel("λ · P_burst (nats per burst)")
    a2.set_title("Chaos per burst (bursting points only)")
    a2.legend(fontsize=7, frameon=False)
    fig.tight_layout()
    fig.savefig(FIGURES / "bursting-map.png", dpi=110)
    plt.close(fig)

    # 2. The voice: trace, glide, burst rhythm.
    sound = load("sound")
    burst = {b["label"]: b for b in load("burst")}
    pick = max((s for s in sound if s["note"] == "A3" and s["label"] != "classic"),
               key=lambda s: burst[s["label"]]["spb_mean"])  # fmt: skip
    b = burst[pick["label"]]
    pts = {p[0]: p for p in sound_points()}
    _, i_ext, r = pts[pick["label"]]
    f0 = 220.0
    st = render_hr(i_ext, r, b["p_spike"], f0, 1.5, np.array(b["x_end"]))
    fig = plt.figure(figsize=(10, 5.6))
    gs = fig.add_gridspec(2, 3, height_ratios=[1, 1])
    ax = fig.add_subplot(gs[0, :])
    tt = np.arange(st.shape[0]) / FS
    ax.plot(tt, st[:, 0], lw=0.5, color="#08519c", label="x (membrane potential)")
    ax.plot(tt, (st[:, 2] - st[:, 2].mean()) * 8 - 2.5, lw=0.9, color="#d94801",
            label="z (slow current, ×8, shifted)")  # fmt: skip
    ax.set_xlabel("seconds (spikes tuned to A3 = 220 Hz)")
    ax.set_title(f"Chaotic bursting at I = {i_ext}, r = {r}: {b['spb_mean']:.0f} spikes per burst"
                 f" on average, {pick['bursts_per_s']:.1f} bursts per second")  # fmt: skip
    ax.legend(fontsize=7, frameon=False, loc="lower left", ncol=2, bbox_to_anchor=(0, -0.02))
    ax.set_ylim(-6.5, 2.3)
    ax = fig.add_subplot(gs[1, 0])
    for s in sound:
        if s["label"] == pick["label"] or s["note"] != "A3":
            continue
    n_ok = sum(c >= 20 for c in pick["glide_counts"])  # positions seen in ≥ 20 bursts
    ax.plot(range(1, n_ok + 1), pick["glide_by_position"][:n_ok], "o-", ms=3, color="#08519c")
    ax.axhline(0, color="k", lw=0.5)
    ax.set_xlabel("interval number inside a burst")
    ax.set_ylabel("cents from A3")
    ax.set_title("The pitch falls inside a burst")
    ax = fig.add_subplot(gs[1, 1])
    ibi = np.array(pick["ibi"])
    ax.hist(ibi, bins=40, color="#d94801")
    ax.set_xlabel("interval between bursts (s)")
    ax.set_title(f"Burst intervals (CV {pick['ibi_cv']:.2f})")
    ax = fig.add_subplot(gs[1, 2])
    ax.plot(ibi[:-1], ibi[1:], ".", ms=3, color="#d94801")
    ax.set_xlabel("interval n (s)")
    ax.set_ylabel("interval n + 1 (s)")
    ax.set_title(f"Return map (predictability {pick['predictability']:.2f})")
    fig.tight_layout()
    fig.savefig(FIGURES / "bursting-voice.png", dpi=110)
    plt.close(fig)

    # 3. Tuning estimators along the knob.
    tuning = load("tuning")
    keys = [k for k in ("0.002", "0.006") if k in tuning]
    fig, axes = plt.subplots(1, len(keys), figsize=(3.3 * len(keys), 3.2), squeeze=False)
    for ax, k in zip(axes[0], keys, strict=True):
        rows = tuning[k]
        ii = [x["I"] for x in rows]
        for key, lab, col in (("m1_median_isi", "M1 median ISI", "#08519c"),
                              ("m2b_mean_isi", "M2b mean ISI", "#6baed6"),
                              ("m3_spectral", "M3 spectral", "#d94801"),
                              ("m2_return_all", "M2 all returns", "#969696")):  # fmt: skip
            ax.plot(ii, [x[key] for x in rows], lw=1, label=lab, color=col)
        ax.set_title(f"r = {k}")
        ax.set_xlabel("I")

    axes[0][0].set_ylabel("period (system time)")
    axes[0][0].legend(fontsize=7, frameon=False)
    fig.tight_layout()
    fig.savefig(FIGURES / "bursting-tuning.png", dpi=110)
    plt.close(fig)

    # 4. Coupling: rows = pairs, columns = cases.
    cp = load("coupling")
    labels = list(cp)
    cases = list(dict.fromkeys(x["case"] for x in cp[labels[0]]["rows"]))
    fig, axes = plt.subplots(len(labels), len(cases), figsize=(3.3 * len(cases), 2.8 * len(labels)),
                             squeeze=False, sharey=True)  # fmt: skip
    for row, label in zip(axes, labels, strict=True):
        for ax, case in zip(row, cases, strict=True):
            for v, col in zip("xyz", ("#08519c", "#31a354", "#d94801"), strict=True):
                rows = sorted((x for x in cp[label]["rows"] if x["case"] == case and x["var"] == v
                               and x["kappa"] > 0), key=lambda x: x["kappa"])  # fmt: skip
                kk = [x["kappa"] for x in rows]
                ax.plot(kk, [x["burst_lock"] for x in rows], "-o", ms=3, color=col,
                        label=f"via {v}: bursts")  # fmt: skip
                ax.plot(kk, [x["spike_lock"] for x in rows], "--", color=col, lw=1,
                        label=f"via {v}: spikes")  # fmt: skip
            ax.set_xscale("log")
            ax.set_title(f"{label}, I = {cp[label]['I']:.4g}: {case}", fontsize=8)
        row[0].set_ylabel("share locked")
    for ax in axes[-1]:
        ax.set_xlabel("κ (pulls per spike period)")
    axes[0][0].legend(fontsize=6, frameon=False)
    fig.tight_layout()
    fig.savefig(FIGURES / "bursting-coupling.png", dpi=110)
    plt.close(fig)
    print("figures written:", ", ".join(sorted(p.name for p in FIGURES.glob("bursting-*.png"))))


# --------------------------------------------------------------------------------------
# Phase 2 (ADR 0038): the catalog entry played as a voice, bypassing the `boxes` rule


def _voice_render(note: str, tau: float, seed: int, seconds: float) -> NDArray[np.float64]:
    """The neuron in a real Dynamical block (spec §4.2) from the committed catalog entry.

    A Dynamical box refuses ``hindmarshrose`` (spec v0.9 §7 ``boxes``); this study lifts the
    rule for itself only: a copy of the system and of its catalog entry with ``boxes`` unset.
    """
    from dataclasses import replace as dc_replace

    from chaotic_sound.blocks import BlockContext, Dynamical
    from chaotic_sound.catalog import Catalog, load_default_catalog
    from chaotic_sound.systems import SYSTEMS

    real = SYSTEMS["hindmarshrose"]
    cat = load_default_catalog()
    entries = dict(cat.entries)
    entries["hindmarshrose"] = dc_replace(cat["hindmarshrose"], boxes=None)
    SYSTEMS["hindmarshrose"] = dc_replace(real, boxes=None)
    try:
        block = Dynamical(
            "voice",
            context=BlockContext(catalog=Catalog(entries=entries, metadata=cat.metadata)),
            system="hindmarshrose",
            note=note,
            tonality=tau,
            seed=seed,
        )
        block.reset(FS_VOICE)
        n = round(seconds * FS_VOICE)
        out = np.concatenate([block.process(min(8192, n - k), {})["out"][:, 0]
                              for k in range(0, n, 8192)])  # fmt: skip
    finally:
        SYSTEMS["hindmarshrose"] = real
    return out


FS_VOICE = 48_000


def _voice_measures(y: NDArray[np.float64], f0: float) -> dict[str, float]:
    """Harmonicity (power within ±1 % of k·f0, as tests/test_tonality.py), the strongest
    partial (its harmonic number and its distance from that harmonic in cents), the level
    wobble (std/mean of the RMS in 50 ms windows) and the spectral flatness."""
    f, pw = welch(y, fs=FS_VOICE, nperseg=2**15)
    band = np.zeros_like(f, dtype=bool)
    for k in range(1, int(0.45 * FS_VOICE // f0) + 1):
        band |= np.abs(f - k * f0) <= 0.01 * k * f0
    valid = f > 0.5 * f0
    top = float(f[valid][np.argmax(pw[valid])])
    k_top = max(1, round(top / f0))
    seg = y[: y.size // 2400 * 2400].reshape(-1, 2400)
    rms = np.sqrt(np.mean(seg**2, axis=1))
    ps = pw[valid] + 1e-30
    return {
        "harmonicity": float(pw[band & valid].sum() / pw[valid].sum()),
        "peak_harmonic": float(k_top),
        "peak_cents": float(1200 * math.log2(top / (k_top * f0))),
        "wobble": float(rms.std() / rms.mean()),
        "flatness": float(np.exp(np.mean(np.log(ps))) / np.mean(ps)),
        "rms": float(np.sqrt(np.mean(y**2))),
    }


def part_tonality() -> None:
    """Phase 2: the catalog entry as a voice at A1 and A3, tonality 0 to 1, three seeds."""
    print("## Tonality: the neuron as a voice (phase 2, lab only)\n")
    print("A Dynamical box (spec §4.2) playing the catalog entry with the `boxes` rule lifted; "
          "3 s at 48 kHz, the first second dropped, three seeds averaged. Harmonicity: "
          "share of the power within ±1 % of the harmonics of f0 (tests/test_tonality.py "
          "asks ≥ 0.85 of every voice at τ = 1). Wobble: std/mean of the level in 50 ms "
          "windows.\n")
    rows = []
    print("| note | τ | harmonicity | strongest partial | its offset (cents) | wobble | flatness |")
    print("|---|---|---|---|---|---|---|")
    for note, f0 in (("A1", 55.0), ("A3", 220.0)):
        for tau in (0.0, 0.3, 0.5, 0.7, 1.0):
            ms = [_voice_measures(_voice_render(note, tau, seed, 3.0)[FS_VOICE:], f0)
                  for seed in range(3)]  # fmt: skip
            m = {k: float(np.mean([x[k] for x in ms])) for k in ms[0]}
            rows.append({"note": note, "tau": tau, **m})
            print(f"| {note} | {tau} | {m['harmonicity']:.2f} | {m['peak_harmonic']:.1f} | "
                  f"{m['peak_cents']:+.0f} | {m['wobble']:.2f} | {m['flatness']:.3f} |")
    save("tonality", rows)
    print()


PARTS: dict[str, Callable[[], None]] = {
    "reject": part_reject,
    "map": part_map,
    "width": part_width,
    "burst": part_burst,
    "sound": part_sound,
    "tuning": part_tuning,
    "chaosbox": part_chaosbox,
    "coupling": part_coupling,
    "alternatives": part_alternatives,
    "figures": part_figures,
    "tonality": part_tonality,
}


def main() -> None:
    args = sys.argv[1:] or ["all"]
    names = list(PARTS) if args == ["all"] else args
    for name in names:
        if name not in PARTS:
            raise SystemExit(f"unknown part {name!r}; parts: {', '.join(PARTS)}, all")
        t0 = time.time()
        PARTS[name]()
        print(f"_(part `{name}`: {time.time() - t0:.0f} s)_\n", flush=True)


if __name__ == "__main__":
    main()
