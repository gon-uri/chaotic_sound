"""Shared machinery of the mutual-coupling study (ADR 0039): run a drive loop with the
engine's own kernel, a reference integrator and a delayed scheme, and measure phases."""

from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np
from numba import njit
from scipy.integrate import solve_ivp

from chaotic_sound.blocks.dynamical import COUPLING_C, DRIVE_LIMIT, PEAK_TARGET, RMS_TARGET, _rhs_any
from chaotic_sound.catalog import load_default_catalog
from chaotic_sound.integrate import MAX_SUBSTEPS, render_loop, trajectory
from chaotic_sound.systems import get_system, list_systems

CAT = load_default_catalog()
FS = 48_000


@dataclass(frozen=True)
class Voice:
    system: str
    hz: float
    c: float  # coupling knob
    range: str = "chaos"
    u: float | None = None
    couple: str | None = None
    phase0: float = 0.0  # initial offset along the free orbit, in loops

    @property
    def entry(self):
        return CAT[self.system].for_range(self.range)

    @property
    def knob(self) -> float:
        return self.entry.u_default if self.u is None else self.u


def members(voices: list[Voice]):
    """Constant per-member arrays (u, ε, s, μ, B) and initial states."""
    out = []
    for v in voices:
        s, e = get_system(v.system), v.entry
        u = v.knob
        var = v.couple or CAT[v.system].default_coupling
        P = float(e.period(u))
        p = s.params_array()
        p[s.modulated_index] = float(e.param_value(u))
        x0 = e.initial_condition.copy()
        if v.phase0 > 0:
            # run free for phase0 loops (from the IC) so the voices start apart
            h = e.h_max
            n = max(1, round(v.phase0 * P / h))
            x0 = trajectory(s, p, x0, dt=h * n, n_samples=1, h_max=h)[1]
        out.append(dict(
            s=s, e=e, u=u, P=P, p=p, x0=x0, k=P * v.hz,
            ci=s.variable_index(var), var=var,
            sc=min(RMS_TARGET / float(e.std(var, u)), PEAK_TARGET / float(e.peak(var, u))),
            mu=float(e.mean(var, u)), bd=DRIVE_LIMIT * float(e.peak(var, u)),
            eps=COUPLING_C * v.c * v.c / P,
            obs=e.period_observable,
            obs_i=s.variable_index(e.period_observable),
            obs_mu=float(e.mean(e.period_observable, u)),
            obs_sd=float(e.std(e.period_observable, u)),
        ))
    return out


def run_engine(voices: list[Voice], src: list[int], seconds: float, fs: float = FS):
    """The engine's loop kernel (render_loop) with constant knobs. Returns states (N, n, 3)."""
    ms = members(voices)
    nm, n = len(ms), round(seconds * fs)
    names = list_systems()
    sid = np.array([names.index(m["s"].name) for m in ms], dtype=np.int64)
    dims = np.full(nm, 3, dtype=np.int64)
    pw = max(len(m["p"]) for m in ms)
    x = np.zeros((nm, 3)); p = np.zeros((nm, pw))
    for i, m in enumerate(ms):
        x[i] = m["x0"]; p[i, : len(m["p"])] = m["p"]
    mod = np.array([m["s"].modulated_index for m in ms], dtype=np.int64)
    full = lambda key: np.array([np.full(n, m[key]) for m in ms])
    pv = np.array([np.full(n, m["p"][m["s"].modulated_index]) for m in ms])
    dtau = np.array([np.full(n, m["k"] / fs) for m in ms])
    h_max = np.array([m["e"].h_max for m in ms])
    wrap = np.array([m["s"].wrap_mask() for m in ms])
    lo = np.array([m["e"].bounds_lo for m in ms]); hi = np.array([m["e"].bounds_hi for m in ms])
    out = np.empty((nm, n, 3))
    resets = np.zeros(nm, dtype=np.int64)
    render_loop(_rhs_any(), sid, dims, x, p, mod, pv, dtau, h_max, wrap, lo, hi, x.copy(), out,
                np.array([m["ci"] for m in ms], dtype=np.int64), np.asarray(src, dtype=np.int64),
                full("eps"), full("sc"), full("mu"), full("bd"), resets)
    return out, resets, ms


@njit
def _delayed(rhs_any, sid, x, p, k, h_max, fs, n, ci, src, eps, sc, mu, bd, out, delay):
    """A delayed exchange: each member advances one sample alone (RK4 sub-steps), with v★
    held at its source's state ``delay`` samples before the end of the previous sample
    (delay 1: a Jacobi scheme; delay 128: a chunk of the AudioWorklet)."""
    nm = x.shape[0]
    k1 = np.zeros(3); k2 = np.zeros(3); k3 = np.zeros(3); k4 = np.zeros(3); tmp = np.zeros(3)
    hist = np.empty((delay, nm, 3))
    for r in range(delay):
        hist[r] = x
    for i in range(n):
        prev = hist[i % delay]
        for m in range(nm):
            s = src[m]
            d = sc[s] * (prev[s, ci[s]] - mu[s])
            delta = min(max(d / sc[m], -bd[m]), bd[m])
            vs = mu[m] + delta
            dt = k[m] / fs
            q = dt / h_max[m]
            nsub = 1 if q <= 1 else math.ceil(q)
            h = dt / nsub
            c = ci[m]
            xm = x[m]
            for _ in range(nsub):
                rhs_any(sid[m], xm, p[m], k1); k1[c] += eps[m] * (vs - xm[c])
                for j in range(3): tmp[j] = xm[j] + 0.5 * h * k1[j]
                rhs_any(sid[m], tmp, p[m], k2); k2[c] += eps[m] * (vs - tmp[c])
                for j in range(3): tmp[j] = xm[j] + 0.5 * h * k2[j]
                rhs_any(sid[m], tmp, p[m], k3); k3[c] += eps[m] * (vs - tmp[c])
                for j in range(3): tmp[j] = xm[j] + h * k3[j]
                rhs_any(sid[m], tmp, p[m], k4); k4[c] += eps[m] * (vs - tmp[c])
                for j in range(3): xm[j] += (h / 6.0) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j])
        for m in range(nm):
            for j in range(3):
                hist[i % delay, m, j] = x[m, j]
                out[m, i, j] = x[m, j]


def run_delayed(voices, src, seconds, fs=FS, delay=1):
    ms = members(voices)
    nm, n = len(ms), round(seconds * fs)
    names = list_systems()
    pw = max(len(m["p"]) for m in ms)
    x = np.array([m["x0"] for m in ms]); p = np.zeros((nm, pw))
    for i, m in enumerate(ms):
        p[i, : len(m["p"])] = m["p"]
    a = lambda key, dt=float: np.array([m[key] for m in ms], dtype=dt)
    out = np.empty((nm, n, 3))
    _delayed(_rhs_any(), np.array([names.index(m["s"].name) for m in ms], dtype=np.int64), x, p,
             a("k"), np.array([m["e"].h_max for m in ms]), float(fs), n, a("ci", np.int64),
             np.asarray(src, dtype=np.int64), a("eps"), a("sc"), a("mu"), a("bd"), out, delay)
    return out, ms


def run_reference(voices, src, seconds, fs=FS, rtol=1e-9):
    """DOP853 on the true joint system in real time, sampled at the sample times."""
    ms = members(voices)
    nm = len(ms)

    def f(_t, y):
        xs = y.reshape(nm, 3)
        dy = np.empty_like(xs)
        for m, mm in enumerate(ms):
            o = np.empty(3)
            mm["s"].rhs(xs[m], mm["p"], o)
            s = ms[src[m]]
            d = s["sc"] * (xs[src[m], s["ci"]] - s["mu"])
            vs = mm["mu"] + min(max(d / mm["sc"], -mm["bd"]), mm["bd"])
            o[mm["ci"]] += mm["eps"] * (vs - xs[m, mm["ci"]])
            dy[m] = mm["k"] * o
        return dy.reshape(-1)

    n = round(seconds * fs)
    t = np.arange(1, n + 1) / fs
    sol = solve_ivp(f, (0, t[-1]), np.concatenate([m["x0"] for m in ms]), method="DOP853",
                    rtol=rtol, atol=rtol, t_eval=t)
    return sol.y.reshape(nm, 3, n).transpose(0, 2, 1), ms


# -- phases ---------------------------------------------------------------------------

HYSTERESIS = 0.1  # in standard deviations of the loop variable


@njit
def crossings(sig, mu, arm):
    """Fractional sample indices where ``sig`` rises through ``mu`` after having been at or
    below ``mu − arm`` (a Schmitt trigger, so a wobble near the mean counts once)."""
    out = np.empty(sig.shape[0])
    k = 0
    armed = False
    for i in range(1, sig.shape[0]):
        if sig[i] <= mu - arm:
            armed = True
        if armed and sig[i - 1] < mu <= sig[i]:
            out[k] = i - 1 + (mu - sig[i - 1]) / (sig[i] - sig[i - 1])
            k += 1
            armed = False
    return out[:k]


def loop_times(states, m):
    sig = np.ascontiguousarray(states[:, m["obs_i"]])
    return crossings(sig, m["obs_mu"], HYSTERESIS * m["obs_sd"])


def best_fraction(r, top=4):
    best = (1, 1, abs(r - 1))
    for p in range(1, top + 1):
        for q in range(1, top + 1):
            if math.gcd(p, q) == 1 and abs(r - p / q) < best[2]:
                best = (p, q, abs(r - p / q))
    return best[0], best[1]


def compare(t_self, t_lead, start, end):
    """The phase probe's numbers over the window [start, end) (in samples):
    ratio = f_self/f_lead, coherence = |⟨exp(2πi·p·φ_lead(t_k))⟩| over own crossings t_k,
    with p/q the simplest fraction near the ratio, and the mean phase (turns)."""
    a = t_self[(t_self >= start) & (t_self < end)]
    b = t_lead[(t_lead >= start) & (t_lead < end)]
    if len(a) < 3 or len(b) < 3:
        return math.nan, math.nan, math.nan
    fa = (len(a) - 1) / (a[-1] - a[0])
    fb = (len(b) - 1) / (b[-1] - b[0])
    ratio = fa / fb
    p, _q = best_fraction(ratio)
    a = a[(a >= b[0]) & (a < b[-1])]
    if len(a) == 0:
        return ratio, math.nan, math.nan
    j = np.searchsorted(b, a, side="right") - 1
    phi = j + (a - b[j]) / (b[j + 1] - b[j])
    z = np.mean(np.exp(2j * np.pi * p * phi))
    return ratio, float(abs(z)), float(np.angle(z) / (2 * np.pi))


def sync_error(states_self, states_lead, ms, me, lead):
    """mean |v★ − v|/π over the run (the sync_error probe), v★ from the leader's state."""
    a, b = ms[me], ms[lead]
    d = b["sc"] * (states_lead[:, b["ci"]] - b["mu"])
    vs = a["mu"] + np.clip(d / a["sc"], -a["bd"], a["bd"])
    peak = a["bd"] / DRIVE_LIMIT
    return float(np.mean(np.abs(vs - states_self[:, a["ci"]])) / peak)
