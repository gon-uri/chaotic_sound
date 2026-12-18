"""Study: synchronization of chaos by one-way diffusive coupling (spec v0.8 §4.2, ADR 0026).

Usage (from ``lab/``; about 10 minutes)::

    caffeinate -is uv run python scripts/studies/coupling.py > outputs/coupling.md

Questions (``docs/ideas/coupling-and-synchronization.md``)
---------------------------------------------------------
1. For each system and each variable: does a follower with the same parameter lock onto
   its leader, and from which coupling? This fixes ``default_coupling`` and C.
2. How fast does it lock, and what does the lock do to the follower's pitch and level?
3. Different parameters: how large is the remaining error (generalized synchronization)?
4. Different notes (an octave, a fifth): does the follower lock 2:1 or 3:2?
5. Different systems: a Rössler driven by a Lorenz, and so on.
6. Cost of the extra term, and the worst number of RK4 sub-steps.

Plus the safety check: a full-scale square wave and white noise into ``drive`` at c = 1.

Method
------
The coupling is dv/dτ = f_v(x) + ε·(v★ − v), with κ = ε·P the strength in "pulls per loop"
(P the characteristic period at the follower's knob). Part A works on the kernels alone
(:func:`chaotic_sound.integrate.rk4_step_coupled`), at audio rate: 48 kHz, A3 (220 Hz), so
one sample is Δτ = P·220/48000 ≈ P/218 of system time, split into the engine's sub-steps,
with v★ held at the leader's value after the sample (exactly as the engine does). Part B
renders real patches (:class:`chaotic_sound.patch.Patch`) with the final constant C.

- **Conditional Lyapunov exponent** λ_c(κ): the largest exponent of the follower alone, given
  the drive (two followers 1e-8 apart, both driven by the same leader; Benettin
  renormalization every 1/8 loop, 300 loops after 50 loops of transient). It is in nats per
  loop (λ_c·P). The follower can lock only where λ_c < 0 (Pecora and Carroll 1990).
- **Lock test**: 6 followers started at other points of the attractor (the leader's orbit
  shifted by 7, 13, … loops); after 250 loops, the error over the last 50 loops,
  max_j mean|x_L,j − x_F,j| / π_j (π the catalog's robust peak). Locked: error < 0.02.
  For Lorenz and Rikitake the mirror image (−x, −y, z) is also a solution of the coupled
  system when z is the coupled variable; the table says when the follower locks onto it.
"""

from __future__ import annotations

import math
import os
import sys
import time

import numpy as np
from numba import njit

from chaotic_sound.catalog import CatalogEntry, load_default_catalog
from chaotic_sound.integrate import rk4_step, rk4_step_coupled, trajectory, wrap_phases
from chaotic_sound.systems import SystemDef, get_system

FS = 48_000.0
F0 = 220.0
SYSTEMS = tuple(
    os.environ.get("COUPLING_SYSTEMS", "lorenz,rossler,chua,rikitake,duffing").split(",")
)
"""The systems studied; ``COUPLING_SYSTEMS=a,b`` runs the study on others (ADR 0029)."""
KAPPAS = (0.25, 0.5, 1.0, 1.5, 2.0, 3.0, 5.0, 7.0, 10.0, 15.0, 20.0, 30.0)
LOCK_ERROR = 0.02
N_FOLLOWERS = 6
MIRROR = {
    "lorenz": (-1.0, -1.0, 1.0),
    "rikitake": (-1.0, -1.0, 1.0),
    "rucklidge": (-1.0, -1.0, 1.0),
    "moorespiegel": (-1.0, -1.0, -1.0),
}
"""Symmetries (x, y, z) → (−x, −y, z) of the systems that have one."""
DRIVE_LIMIT = 1.2
"""v★ is clipped to μ ± 1.2·π (part A4): the drive asks only for values the variable reaches."""
COUPLING_C = 20.0
"""The constant C chosen from part A (spec §4.2 step 6): κ = C·c²."""
DEFAULT_COUPLING = {
    "lorenz": "y", "rossler": "y", "chua": "y", "rikitake": "y", "duffing": "y",
    "moorespiegel": "y", "rucklidge": "y", "sprottjerk": "y", "aizawa": "z",
}  # fmt: skip
"""The catalog's ``default_coupling`` chosen from part A."""


# ---------------------------------------------------------------------------------------
# Kernels (study only)
# ---------------------------------------------------------------------------------------


@njit
def _substeps(d, h_max):  # type: ignore[no-untyped-def]
    q = d / h_max
    if q > 1.0:
        return math.ceil(q)
    return 1


@njit
def run_pair(rhs, xl, xf, pl, pf, dl, df, h_max, ci, eps, n, wrap, lo, hi, out_l, out_f, vmap):  # type: ignore[no-untyped-def]
    """Leader and follower at audio rate; v★ from the leader's v after the sample.

    ``vmap`` = (μ_L, s_L, μ_F, s_F, 1.2·π_F): the leader's sync output read back through the
    follower's own tables, with the engine's clip (spec §4.2 step 6). ``dl``/``df``: Δτ per
    sample of leader and follower. Returns the number of follower escapes (resets to its
    starting state), as the engine's safety reset.
    """
    dim = xl.shape[0]
    k1 = np.empty(dim)
    k2 = np.empty(dim)
    k3 = np.empty(dim)
    k4 = np.empty(dim)
    tmp = np.empty(dim)
    x0 = xf.copy()
    nl = _substeps(dl, h_max)
    nf = _substeps(df, h_max)
    hl = dl / nl
    hf = df / nf
    resets = 0
    for i in range(n):
        for _ in range(nl):
            rk4_step(rhs, xl, pl, hl, k1, k2, k3, k4, tmp)
        wrap_phases(xl, wrap)
        # The engine's chain: sync = s_L·(v_L − μ_L), then v★ = μ_F + clip(sync/s_F, ±1.2·π_F).
        dlt = (vmap[1] * (xl[ci] - vmap[0])) / vmap[3]
        lim = vmap[4]
        dlt = -lim if dlt < -lim else (lim if dlt > lim else dlt)
        v = vmap[2] + dlt
        for _ in range(nf):
            rk4_step_coupled(rhs, xf, pf, hf, ci, eps, v, k1, k2, k3, k4, tmp)
        wrap_phases(xf, wrap)
        bad = False
        for j in range(dim):
            if not math.isfinite(xf[j]) or xf[j] < lo[j] or xf[j] > hi[j]:
                bad = True
        if bad:
            xf[:] = x0
            resets += 1
        for j in range(dim):
            out_l[i, j] = xl[j]
            out_f[i, j] = xf[j]
    return resets


@njit
def run_foreign(rhs_f, xf, pf, df, h_max, ci, eps, drive, wrap, lo, hi, out_f):  # type: ignore[no-untyped-def]
    """A follower driven by a given v★ sequence (another system, noise, a square wave)."""
    dim = xf.shape[0]
    k1 = np.empty(dim)
    k2 = np.empty(dim)
    k3 = np.empty(dim)
    k4 = np.empty(dim)
    tmp = np.empty(dim)
    x0 = xf.copy()
    nf = _substeps(df, h_max)
    hf = df / nf
    resets = 0
    for i in range(drive.shape[0]):
        for _ in range(nf):
            rk4_step_coupled(rhs_f, xf, pf, hf, ci, eps, drive[i], k1, k2, k3, k4, tmp)
        wrap_phases(xf, wrap)
        bad = False
        for j in range(dim):
            if not math.isfinite(xf[j]) or xf[j] < lo[j] or xf[j] > hi[j]:
                bad = True
        if bad:
            xf[:] = x0
            resets += 1
        for j in range(dim):
            out_f[i, j] = xf[j]
    return resets


@njit
def cond_lyapunov(rhs, xl, xf, p, d, h_max, ci, eps, n_trans, n_renorm, per, d0, wrap):  # type: ignore[no-untyped-def]
    """Conditional Lyapunov exponent (1/system time) of a follower driven by the leader."""
    dim = xl.shape[0]
    k1 = np.empty(dim)
    k2 = np.empty(dim)
    k3 = np.empty(dim)
    k4 = np.empty(dim)
    tmp = np.empty(dim)
    ns = _substeps(d, h_max)
    h = d / ns
    for _ in range(n_trans):
        for _ in range(ns):
            rk4_step(rhs, xl, p, h, k1, k2, k3, k4, tmp)
        wrap_phases(xl, wrap)
        v = xl[ci]
        for _ in range(ns):
            rk4_step_coupled(rhs, xf, p, h, ci, eps, v, k1, k2, k3, k4, tmp)
        wrap_phases(xf, wrap)
    y = xf.copy()
    nfree = 0
    for j in range(dim):
        if not wrap[j]:
            nfree += 1
    for j in range(dim):
        if not wrap[j]:
            y[j] += d0 / math.sqrt(nfree)
    total = 0.0
    for _ in range(n_renorm):
        for _ in range(per):
            for _ in range(ns):
                rk4_step(rhs, xl, p, h, k1, k2, k3, k4, tmp)
            wrap_phases(xl, wrap)
            v = xl[ci]
            for _ in range(ns):
                rk4_step_coupled(rhs, xf, p, h, ci, eps, v, k1, k2, k3, k4, tmp)
                rk4_step_coupled(rhs, y, p, h, ci, eps, v, k1, k2, k3, k4, tmp)
            wrap_phases(xf, wrap)
            wrap_phases(y, wrap)
        d2 = 0.0
        for j in range(dim):
            dj = y[j] - xf[j]
            if wrap[j]:
                dj = (dj + math.pi) % (2 * math.pi) - math.pi
            d2 += dj * dj
        dist = math.sqrt(d2)
        if dist == 0.0 or not math.isfinite(dist):
            return math.nan
        total += math.log(dist / d0)
        for j in range(dim):
            dj = y[j] - xf[j]
            if wrap[j]:
                dj = (dj + math.pi) % (2 * math.pi) - math.pi
            y[j] = xf[j] + dj * (d0 / dist)
    return total / (n_renorm * per * d)


# ---------------------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------------------


def setup(name: str, u: float | None = None) -> tuple[SystemDef, CatalogEntry, float, np.ndarray]:
    """System, catalog entry, knob u and parameter vector."""
    s = get_system(name)
    e = load_default_catalog()[name]
    u = e.u_default if u is None else u
    p = s.params_array(**{s.modulated_param: float(e.param_value(u))})
    return s, e, u, p


def on_attractor(s: SystemDef, e: CatalogEntry, p: np.ndarray, loops: float, u: float) -> np.ndarray:
    """A point of the attractor: the catalog IC advanced by ``loops`` periods (plus 20)."""
    period = float(e.period(u))
    _, x = trajectory(s, p, e.initial_condition, dt=period, n_samples=int(20 + loops),
                      h_max=e.h_max)  # fmt: skip
    return x


def dtau(e: CatalogEntry, u: float, f: float = F0) -> float:
    return float(e.period(u)) * f / FS


def peaks(s: SystemDef, e: CatalogEntry, u: float) -> np.ndarray:
    """π_j per variable (1 for phase variables, never compared)."""
    return np.array([float(e.peak(v, u)) if v in e.observables else math.inf for v in s.variables])


def lock_error(s: SystemDef, tl: np.ndarray, tf: np.ndarray, pk: np.ndarray, sign: np.ndarray) -> float:
    """max_j mean|x_L,j·sign_j − x_F,j| / π_j over the given samples (audible variables)."""
    errs = [np.mean(np.abs(tl[:, j] * sign[j] - tf[:, j])) / pk[j]
            for j in range(s.dim) if j not in s.phase_indices]  # fmt: skip
    return float(max(errs))


def pair(name: str, var: str, kappa: float, start_loops: float, loops: float,
         u_l: float | None = None, u_f: float | None = None, f_l: float = F0, f_f: float = F0,
         ) -> tuple[np.ndarray, np.ndarray, int, SystemDef, CatalogEntry]:  # fmt: skip
    """Leader and follower trajectories (same system); κ is pulls per loop of the follower."""
    s, e, ul, pl = setup(name, u_l)
    _, _, uf, pf = setup(name, u_f)
    ci = s.variable_index(var)
    xl = on_attractor(s, e, pl, 0.0, ul)
    xf = on_attractor(s, e, pf, start_loops, uf)
    n = int(loops * FS / f_l)
    out_l = np.empty((n, s.dim))
    out_f = np.empty((n, s.dim))
    sl = min(0.25 / float(e.std(var, ul)), 0.8 / float(e.peak(var, ul)))
    sf = min(0.25 / float(e.std(var, uf)), 0.8 / float(e.peak(var, uf)))
    vmap = np.array([float(e.mean(var, ul)), sl, float(e.mean(var, uf)), sf,
                     DRIVE_LIMIT * float(e.peak(var, uf))])  # fmt: skip
    eps = kappa / float(e.period(uf))
    r = run_pair(s.rhs, xl, xf, pl, pf, dtau(e, ul, f_l), dtau(e, uf, f_f), e.h_max, ci, eps,
                 n, s.wrap_mask(), e.bounds_lo, e.bounds_hi, out_l, out_f, vmap)  # fmt: skip
    return out_l, out_f, int(r), s, e


def lock_trials(name: str, var: str, kappa: float, loops: float = 250.0,
                u: float | None = None) -> tuple[int, int, int, float]:  # fmt: skip
    """(locked, mirror-locked, escaped, median error) over N_FOLLOWERS followers."""
    locked = mirror = escaped = 0
    errs = []
    for k in range(N_FOLLOWERS):
        tl, tf, r, s, e = pair(name, var, kappa, 7.0 + 6.0 * k, loops, u_l=u, u_f=u)
        uu = e.u_default if u is None else u
        pk = peaks(s, e, uu)
        tail = int(50 * FS / F0)
        err = lock_error(s, tl[-tail:], tf[-tail:], pk, np.ones(s.dim))
        errs.append(err)
        if r > 0:
            escaped += 1
        elif err < LOCK_ERROR:
            locked += 1
        elif name in MIRROR and lock_error(s, tl[-tail:], tf[-tail:], pk,
                                             np.array(MIRROR[name])) < LOCK_ERROR:  # fmt: skip
            mirror += 1
    return locked, mirror, escaped, float(np.median(errs))


def conditional_exponent(name: str, var: str, kappa: float, u: float | None = None) -> float:
    """λ_c·P (nats per loop) at knob u."""
    s, e, u, p = setup(name, u)
    xl = on_attractor(s, e, p, 0.0, u)
    xf = on_attractor(s, e, p, 11.0, u)
    period = float(e.period(u))
    d = dtau(e, u)
    per = max(1, round(FS / F0 / 8))
    lam = cond_lyapunov(s.rhs, xl, xf, p, d, e.h_max, s.variable_index(var), kappa / period,
                        int(50 * FS / F0), 8 * 300, per, 1e-8, s.wrap_mask())  # fmt: skip
    return float(lam) * period


def threshold(values: list[float], kappas: tuple[float, ...]) -> float:
    """First κ from which λ_c stays negative (log-interpolated); inf if never."""
    for i in range(len(values)):
        if all(v < 0 for v in values[i:]) and not any(math.isnan(v) for v in values[i:]):
            if i == 0:
                return kappas[0]
            a, b = values[i - 1], values[i]
            if math.isnan(a):
                return kappas[i]
            t = a / (a - b)
            return float(math.exp(math.log(kappas[i - 1]) + t * math.log(kappas[i] / kappas[i - 1])))
    return math.inf


def fmt(x: float, digits: int = 2) -> str:
    return "—" if not math.isfinite(x) else f"{x:.{digits}f}"


# ---------------------------------------------------------------------------------------
# Part A: kernels
# ---------------------------------------------------------------------------------------


def part_a() -> dict[tuple[str, str], float]:
    print("## A1. Conditional Lyapunov exponent λ_c·P (nats per loop) at the default knob\n")
    print("| System | var | " + " | ".join(f"κ={k:g}" for k in KAPPAS) + " | κ_th |")
    print("|---|---|" + "---|" * (len(KAPPAS) + 1))
    thresholds: dict[tuple[str, str], float] = {}
    for name in SYSTEMS:
        s = get_system(name)
        for var in s.audio_variables:
            lam = [conditional_exponent(name, var, k) for k in KAPPAS]
            th = threshold(lam, KAPPAS)
            thresholds[(name, var)] = th
            cells = " | ".join("esc" if math.isnan(v) else f"{v:+.2f}" for v in lam)
            print(f"| {name} | {var} | {cells} | {fmt(th, 1)} |", flush=True)
    print()
    print("## A2. Lock test at the default knob: locked / mirror / escaped of 6 followers\n")
    print("| System | var | " + " | ".join(f"κ={k:g}" for k in KAPPAS) + " |")
    print("|---|---|" + "---|" * len(KAPPAS))
    for name in SYSTEMS:
        s = get_system(name)
        for var in s.audio_variables:
            cells = []
            for k in KAPPAS:
                lk, mi, es, _ = lock_trials(name, var, k)
                cell = f"{lk}"
                if mi:
                    cell += f"+{mi}m"
                if es:
                    cell += f" ({es} esc)"
                cells.append(cell)
            print(f"| {name} | {var} | " + " | ".join(cells) + " |", flush=True)
    print()
    return thresholds


def part_a3(choice: dict[str, str]) -> None:
    print("## A3. Threshold κ_th across the knob range, for the default coupled variable\n")
    us = (0.0, 0.25, 0.5, 0.75, 1.0)
    print("| System | var | " + " | ".join(f"u={u:g}" for u in us) + " |")
    print("|---|---|" + "---|" * len(us))
    for name in SYSTEMS:
        var = choice[name]
        cells = []
        for u in us:
            lam = [conditional_exponent(name, var, k, u) for k in KAPPAS]
            cells.append(fmt(threshold(lam, KAPPAS), 1))
        print(f"| {name} | {var} | " + " | ".join(cells) + " |", flush=True)
    print()


def part_a4(c_const: float) -> None:
    print(f"## A4. Safety: full-scale square wave and white noise into drive at c = 1 (κ = {c_const:g})\n")
    print("Follower at the default knob, 10 s at A3. Resets per 10 s (escapes from the box), with v★ clipped to μ ± 1.2·π.\n")
    print("| System | var | square 110 Hz | square 5 Hz | white noise | silence (d = 0) |")
    print("|---|---|---|---|---|---|")
    rng = np.random.default_rng(1)
    n = int(10 * FS)
    t = np.arange(n) / FS
    drives = {
        "sq110": np.where((t * 110.0) % 1.0 < 0.5, 1.0, -1.0),
        "sq5": np.where((t * 5.0) % 1.0 < 0.5, 1.0, -1.0),
        "noise": rng.uniform(-1.0, 1.0, n),
        "zero": np.zeros(n),
    }
    for name in SYSTEMS:
        s, e, u, p = setup(name)
        for var in s.audio_variables:
            sc = min(0.25 / float(e.std(var, u)), 0.8 / float(e.peak(var, u)))
            cells = []
            for d in drives.values():
                pk = DRIVE_LIMIT * float(e.peak(var, u))
                vstar = float(e.mean(var, u)) + np.clip(d / sc, -pk, pk)
                xf = on_attractor(s, e, p, 3.0, u)
                out = np.empty((n, s.dim))
                r = run_foreign(s.rhs, xf, p, dtau(e, u), e.h_max, s.variable_index(var),
                                c_const / float(e.period(u)), vstar, s.wrap_mask(), e.bounds_lo,
                                e.bounds_hi, out)  # fmt: skip
                cells.append(str(int(r)))
            print(f"| {name} | {var} | " + " | ".join(cells) + " |", flush=True)
    print()


def part_a6() -> None:
    print("## A6. Cost of the drive term (Python/numba kernels)\n")
    print("ns per RK4 step, 2 s of 1 RK4 step per sample (the engines' kernels: see the "
          "TypeScript bench).\n")
    print("| System | uncoupled | coupled | ratio |")
    print("|---|---|---|---|")
    from chaotic_sound.integrate import render_coupled, render_tuned

    for name in SYSTEMS:
        s, e, u, p = setup(name)
        n = int(2 * FS)
        pv = np.full(n, float(e.param_value(u)))
        dt = np.full(n, e.h_max * 0.9)
        out = np.empty((n, s.dim))
        args = (s.rhs, e.initial_condition.copy(), p.copy(), s.modulated_index, pv, dt, e.h_max,
                s.wrap_mask(), e.bounds_lo, e.bounds_hi, e.initial_condition.copy(), out)  # fmt: skip
        render_tuned(*args)
        render_coupled(*args, 0, np.zeros(n), np.zeros(n))
        best_a = best_b = math.inf
        for _ in range(5):
            t0 = time.perf_counter()
            render_tuned(*args)
            best_a = min(best_a, time.perf_counter() - t0)
            t0 = time.perf_counter()
            render_coupled(*args, 0, np.full(n, 1.0), np.zeros(n))
            best_b = min(best_b, time.perf_counter() - t0)
        print(f"| {name} | {1e9 * best_a / n:.0f} | {1e9 * best_b / n:.0f} | {best_b / best_a:.2f} |")
    print()



# ---------------------------------------------------------------------------------------
# Part B: real patches (spec v0.8)
# ---------------------------------------------------------------------------------------

from scipy.signal import butter, hilbert, sosfiltfilt  # noqa: E402

from chaotic_sound.analysis.spectrum import spectral_peak  # noqa: E402
from chaotic_sound.patch import Patch  # noqa: E402

LOOP_S = 1.0 / F0


def render_pair(lead: dict, fol: dict, seconds: float, drive: bool = True,
                extra: tuple = ()) -> Patch:  # fmt: skip
    """Leader ``lead`` and follower ``fol`` (patch params); taps of both sync and out."""
    patch = Patch()
    patch.add_block("dynamical", "lead", **lead)
    patch.add_block("dynamical", "fol", **fol)
    patch.add_block("sum", "mix", gain=0.5)
    patch.add_block("output", "out")
    for blk in extra:
        patch.add_block(*blk[0], **blk[1])
    if drive:
        patch.connect("lead.sync", "fol.drive")
    patch.connect("lead.out", "mix.in")
    patch.connect("fol.out", "mix.in")
    patch.connect("mix.out", "out.in")
    patch.render(seconds, taps=["lead.sync", "fol.sync", "lead.out", "fol.out"])
    return patch


def error_signal(patch: Patch) -> np.ndarray:
    """|v★ − v|/π_v per sample, from the taps (same system and knob: v★ = the leader's v)."""
    fol = patch.blocks["fol"]
    e, var, u = fol.entry, fol.couple, fol.knob_param
    sp = min(0.25 / float(e.std(var, u)), 0.8 / float(e.peak(var, u))) * float(e.peak(var, u))
    return np.abs(patch.last_taps["lead.sync"][:, 0] - patch.last_taps["fol.sync"][:, 0]) / sp


def lock_time(err: np.ndarray, threshold: float = LOCK_ERROR) -> float:
    """Loops until the error, averaged per loop, stays below ``threshold`` (inf if never)."""
    n = int(round(FS * LOOP_S))
    per_loop = err[: len(err) // n * n].reshape(-1, n).mean(axis=1)
    above = np.flatnonzero(per_loop >= threshold)
    if len(above) == 0:
        return 0.0
    if above[-1] == len(per_loop) - 1:
        return math.inf
    return float(above[-1] + 1)


def level_db(x: np.ndarray) -> float:
    return float(20 * np.log10(np.std(x)))


def pitch_hz(x: np.ndarray) -> tuple[float, float]:
    """Centroid frequency (Hz) and prominence of the main spectral peak."""
    est = spectral_peak(x, 1.0 / FS, nperseg=2**14, f_min=40.0)
    return est.centroid_frequency, est.prominence


def phase(x: np.ndarray, f: float) -> np.ndarray:
    """Hilbert phase of ``x`` band-passed to [0.7·f, 1.4·f]."""
    sos = butter(4, [0.7 * f, 1.4 * f], btype="band", fs=FS, output="sos")
    return np.unwrap(np.angle(hilbert(sosfiltfilt(sos, x))))


def plv(a: np.ndarray, b: np.ndarray) -> float:
    """Phase-locking value |mean e^{i(a−b)}| (1 = locked, ~0 = independent)."""
    return float(np.abs(np.mean(np.exp(1j * (a - b)))))


def connect_later(lead: dict, fol: dict, seconds: float, at_s: float, chunk: int = 480,
                  ) -> tuple[np.ndarray, np.ndarray, np.ndarray, int]:  # fmt: skip
    """Run two boxes by hand; the drive cable is connected after ``at_s`` (a live connect).

    Returns the leader's sync, the follower's sync and out, and the follower's resets.
    """
    from chaotic_sound.blocks import Dynamical

    a = Dynamical("lead", **lead)
    b = Dynamical("fol", **fol)
    a.reset(FS)
    b.reset(FS)
    parts: dict[str, list[np.ndarray]] = {"l": [], "f": [], "o": []}
    n_total = int(seconds * FS)
    for pos in range(0, n_total, chunk):
        ya = a.process(chunk, {})
        drive = ya["sync"] if pos >= at_s * FS else None
        yb = b.process(chunk, {"drive": drive})
        parts["l"].append(ya["sync"][:, 0])
        parts["f"].append(yb["sync"][:, 0])
        parts["o"].append(yb["out"][:, 0])
    cat = {k: np.concatenate(v) for k, v in parts.items()}
    return cat["l"], cat["f"], cat["o"], b.resets


def scaled_error(name: str, sl: np.ndarray, sf: np.ndarray) -> np.ndarray:
    """|v★ − v|/π from two sync signals of the same system at the default knob."""
    e = load_default_catalog()[name]
    var, u = e.default_coupling, e.u_default
    sp = min(0.25 / float(e.std(var, u)), 0.8 / float(e.peak(var, u))) * float(e.peak(var, u))
    return np.abs(sl - sf) / sp


def q2() -> None:
    print("## B1 (Q2). Lock speed, pitch and level of an identical follower\n")
    print("Leader seed 1, follower seed 2, both at A3 and the default knob, default coupled "
          "variable, tonality 0.3. The drive cable is connected after 1 s of free running "
          "(the two orbits are then unrelated); 5 s per row. Lock: loops after the connection "
          "until the error per loop stays below 0.02. Error: |v★ − v|/π over the last "
          "second. Pitch and level of the follower's `out`: free over the first second, "
          "coupled over the last 3 s.\n")  # fmt: skip
    print("| System | c (κ) | lock after (loops) | error | pitch free → coupled (Hz) | "
          "level free → coupled (dB) |")  # fmt: skip
    print("|---|---|---|---|---|---|")
    one = int(FS)
    for name in SYSTEMS:
        for c in (0.3, 0.4, 0.6, 0.8, 1.0):
            sl, sf, fo, resets = connect_later({"system": name, "seed": 1},
                                               {"system": name, "seed": 2, "coupling": c},
                                               5.0, 1.0)  # fmt: skip
            pf, lf = pitch_hz(fo[: one])[0], level_db(fo[one // 10 : one])
            err = scaled_error(name, sl, sf)[one:]
            co = fo[2 * one :]
            r = f" ({resets} resets)" if resets else ""
            print(f"| {name} | {c:g} ({COUPLING_C * c * c:.1f}) | {fmt(lock_time(err), 0)} | "
                  f"{np.mean(err[-int(FS):]):.4f}{r} | {pf:.1f} → {pitch_hz(co)[0]:.1f} | "
                  f"{lf:.1f} → {level_db(co):.1f} |", flush=True)  # fmt: skip
    print()


def q2_notes() -> None:
    print("## B1b. Residual error of a locked pair against the note (Lorenz, c = 1)\n")
    print("| note | error |")
    print("|---|---|")
    for note in ("A1", "A3", "A5", "C7"):
        sl, sf, _, _ = connect_later({"system": "lorenz", "seed": 1, "note": note,
                                      "pitch_max": "C8"},
                                     {"system": "lorenz", "seed": 2, "note": note,
                                      "pitch_max": "C8", "coupling": 1.0}, 3.0, 1.0)  # fmt: skip
        print(f"| {note} | {np.mean(scaled_error('lorenz', sl, sf)[-int(FS):]):.4f} |")
    print()


def q3() -> None:
    print("## B2 (Q3). Different parameters: the follower's knob is u_L + δ\n")
    print("Error leader→follower and between two followers (seeds 2 and 3) driven by the same "
          "leader, over the last second of 4 s. The second column is the test of generalized "
          "synchronization (an auxiliary system): two followers that agree with each other "
          "but not with the leader follow a function of the leader's state.\n")  # fmt: skip
    print("| System | c | δ = 0.02 | δ = 0.05 | δ = 0.1 | δ = 0.2 |")
    print("|---|---|---|---|---|---|")
    for name in SYSTEMS:
        e = load_default_catalog()[name]
        for c in (0.6, 1.0):
            cells = []
            for delta in (0.02, 0.05, 0.1, 0.2):
                uf = min(1.0, e.u_default + delta)
                fol = {"system": name, "param": uf, "coupling": c}
                patch = Patch()
                patch.add_block("dynamical", "lead", system=name, seed=1)
                patch.add_block("dynamical", "f1", seed=2, **fol)
                patch.add_block("dynamical", "f2", seed=3, **fol)
                patch.add_block("sum", "mix")
                patch.add_block("output", "out")
                for a, b in (("lead.sync", "f1.drive"), ("lead.sync", "f2.drive"),
                             ("f1.out", "mix.in"), ("f2.out", "mix.in"), ("mix.out", "out.in")):
                    patch.connect(a, b)
                patch.render(4.0, taps=["lead.sync", "f1.sync", "f2.sync"])
                t = patch.last_taps
                tail = slice(-int(FS), None)
                ref = 0.8
                e_lf = np.mean(np.abs(t["lead.sync"][tail, 0] - t["f1.sync"][tail, 0])) / ref
                e_ff = np.mean(np.abs(t["f1.sync"][tail, 0] - t["f2.sync"][tail, 0])) / ref
                cells.append(f"{e_lf:.3f} / {e_ff:.3f}")
            print(f"| {name} | {c:g} | " + " | ".join(cells) + " |", flush=True)
    print()


RATIOS = {"A2 (octave below)": ("A2", 0.5, (2, 1)), "E4 (fifth above)": ("E4", 1.4983, (2, 3)),
          "A4 (octave above)": ("A4", 2.0, (1, 2))}  # fmt: skip
"""Follower note, nominal ratio f_F/f_L, and (m, n) for the phase difference m·φ_F − n·φ_L."""


def q4() -> None:
    print("## B3 (Q4). Different notes: leader at A3, follower an octave or a fifth away\n")
    print("Default coupled variable, 6 s. Columns: the follower's main peak (Hz) and its "
          "prominence, then PLV_mn = |mean e^{i(m·φ_F − n·φ_L)}| for the nominal ratio and "
          "PLV_11 for the leader's own frequency (Hilbert phases around each peak, from 2 s "
          "on). A follower that keeps its note and has PLV_mn near 1 locks m:n; PLV_11 near "
          "1 with the peak at 220 Hz means it gave up its note and copies the leader.\n")  # fmt: skip
    print("| System | follower | c | peak (Hz), prominence | PLV_mn | PLV_11 | resets |")
    print("|---|---|---|---|---|---|---|")
    for name in SYSTEMS:
        for label, (note, ratio, (m, k)) in RATIOS.items():
            for c in (0.0, 0.3, 0.5, 0.7, 1.0):
                pat = render_pair({"system": name, "seed": 1},
                                  {"system": name, "seed": 2, "note": note, "coupling": c},
                                  6.0)  # fmt: skip
                sl = pat.last_taps["lead.sync"][2 * int(FS):, 0]
                sf = pat.last_taps["fol.sync"][2 * int(FS):, 0]
                pk, prom = pitch_hz(pat.last_taps["fol.out"][2 * int(FS):, 0])
                fl = pitch_hz(sl)[0]
                ph_l = phase(sl, fl)
                ph_f = phase(sf, fl * ratio)
                ph_f1 = phase(sf, fl)
                res = pat.last_render.safety_resets["fol"] if pat.last_render else -1
                print(f"| {name} | {label} | {c:g} | {pk:.1f}, {prom:.2f} | "
                      f"{plv(m * ph_f, k * ph_l):.2f} | {plv(ph_f1, ph_l):.2f} | {res} |",
                      flush=True)  # fmt: skip
    print()


PAIRS = (("lorenz", "rossler"), ("rossler", "lorenz"), ("lorenz", "chua"),
         ("chua", "duffing"), ("rikitake", "lorenz"), ("duffing", "rossler"))  # fmt: skip


def q5() -> None:
    print("## B4 (Q5). Different systems, same note (A3), default coupled variables\n")
    print("| leader → follower | c | follower peak (Hz), prominence | PLV_11 | level (dB) | resets |")
    print("|---|---|---|---|---|---|")
    for lead, fol in PAIRS:
        for c in (0.0, 0.4, 0.7, 1.0):
            pat = render_pair({"system": lead, "seed": 1}, {"system": fol, "seed": 2,
                                                             "coupling": c}, 6.0)  # fmt: skip
            sl = pat.last_taps["lead.sync"][2 * int(FS):, 0]
            sf = pat.last_taps["fol.sync"][2 * int(FS):, 0]
            fo = pat.last_taps["fol.out"][2 * int(FS):, 0]
            pk, prom = pitch_hz(fo)
            fl = pitch_hz(sl)[0]
            res = pat.last_render.safety_resets["fol"] if pat.last_render else -1
            print(f"| {lead} → {fol} | {c:g} | {pk:.1f}, {prom:.2f} | "
                  f"{plv(phase(sf, fl), phase(sl, fl)):.2f} | {level_db(fo):.1f} | {res} |",
                  flush=True)  # fmt: skip
    print()

if __name__ == "__main__":
    which = set(sys.argv[1:]) or {"a", "b"}
    if "a" in which:
        part_a()
    if "a3" in which or "a" in which:
        part_a3(DEFAULT_COUPLING)
    if "a4" in which or "a" in which:
        part_a4(COUPLING_C)
    if "a6" in which or "a" in which:
        part_a6()
    if "b" in which or "q2" in which:
        q2()
        q2_notes()
    if "b" in which or "q3" in which:
        q3()
    if "b" in which or "q4" in which:
        q4()
    if "b" in which or "q5" in which:
        q5()
