"""Study: the route to chaos (ADR 0033, ``docs/studies/route-to-chaos.md``).

Usage (from ``lab/``)::

    caffeinate -is uv run python scripts/studies/route.py [scan] [periods] [pitch] [click]
        [coupling] [cost]

Parts (all by default):

- ``scan``: bifurcation diagrams of all nine systems over wide parameter windows (maxima of
  the tuning variable, one per loop), and the cascade landmarks of the candidates.
- ``periods``: along each catalog route, the period by three estimators (peak centroid,
  return time between maxima, mean return time to the mean-crossing section).
- ``pitch``: renders of a route box (the Python reference engine) at fixed knob positions:
  the frequency of the component at the note in cents, and the levels of the components
  one and two octaves below it; at A2, A3 and A4, three seeds, 48 kHz.
- ``click``: a slow ramp across each route: the largest sample-to-sample step against the
  steady ones, near the landmarks.
- ``coupling``: a route follower driven by a chaos-range leader, and the other way round.
- ``cost``: RK4 sub-steps per sample across each route at A4, 48 kHz.

Writes figures to ``outputs/studies/route/`` and copies the small ones the study page shows
to ``../docs/figures/``; prints the tables of the page.
"""

from __future__ import annotations

import math
import shutil
import sys
import time
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from scipy.signal import welch

from chaotic_sound.analysis.route import find_landmarks, scan_route, section_values
from chaotic_sound.catalog import load_default_catalog
from chaotic_sound.integrate import trajectory
from chaotic_sound.patch import Patch
from chaotic_sound.pitch import note_to_hz
from chaotic_sound.systems import get_system, list_systems

LAB = Path(__file__).resolve().parents[2]
OUT = LAB / "outputs" / "studies" / "route"
FIGS = LAB.parent / "docs" / "figures"
FS = 48_000
ROUTES = ("rossler", "chua", "sprottjerk")

WIDE = {
    "lorenz": (330.0, 90.0, 0.2),
    "rossler": (1.5, 7.0, None),
    "chua": (12.0, 15.0, None),  # below about 12 the orbit settles on an equilibrium
    "rikitake": (2.5, 0.2, None),
    "duffing": (0.05, 0.5, None),
    "moorespiegel": (0.05, 14.0, None),
    "aizawa": (0.45, 0.07, None),
    "rucklidge": (2.5, 12.0, None),
    "sprottjerk": (2.2, 2.018, None),
}
"""Scan windows (start, end, loop time if not the catalog's reference period)."""
CANDIDATES = {
    "lorenz": (330.0, 205.0, 0.2),
    "duffing": (0.29, 0.40, None),
    "rossler": (2.5, 5.7, None),
    "chua": (12.6, 14.05, None),
    "sprottjerk": (2.16, 2.0265, None),
}


def scan_all() -> None:
    """Bifurcation diagrams of the nine systems, and landmarks of the candidates."""
    cat = load_default_catalog()
    fig, axes = plt.subplots(3, 3, figsize=(13, 9))
    for ax, name in zip(axes.flat, list_systems(), strict=True):
        s, e = get_system(name), cat[name]
        a, b, loop = WIDE[name]
        loop = loop or e.info["reference_period"]
        scan = scan_route(s, np.linspace(a, b, 360), e.initial_condition, e.period_observable,
                          loop, transient_loops=150.0, record_loops=80.0)  # fmt: skip
        for r in scan:
            ax.plot(np.full(r.sections.size, r.value), r.sections, ",k", alpha=0.5,
                    rasterized=True)  # fmt: skip
        if s.route_interval is not None:
            ax.axvspan(*sorted(s.route_interval), color="tab:green", alpha=0.12)
        ax.set_title(f"{s.display_name}: maxima of {e.period_observable}", fontsize=9)
        ax.set_xlabel(s.modulated_param, fontsize=8)
        ax.tick_params(labelsize=7)
    fig.suptitle("Bifurcation diagrams (green: the route shipped in the catalog)")
    fig.tight_layout()
    fig.savefig(OUT / "route_bifurcation_all.png", dpi=72)
    plt.close(fig)
    print("\n| System | Scan | 1st | 2nd | 3rd | chaos | period-3 window |")
    print("|---|---|---|---|---|---|---|")
    for name, (a, b, loop) in CANDIDATES.items():
        s, e = get_system(name), cat[name]
        loop = loop or e.info["reference_period"]
        scan = scan_route(s, np.linspace(a, b, 400), e.initial_condition, e.period_observable,
                          loop)  # fmt: skip
        m = find_landmarks(s, scan, e.period_observable, loop)
        w = "none" if m.period3 is None else f"{m.period3[0]:.6g}–{m.period3[1]:.6g}"
        print(f"| {s.display_name} | {a:g} → {b:g} | {m.first_doubling:.6g} | "
              f"{m.second_doubling:.6g} | {m.third_doubling:.6g} | {m.chaos:.6g} | {w} |")  # fmt: skip
        d1, d2, d3 = m.first_doubling, m.second_doubling, m.third_doubling
        print(f"  ratio (d2−d1)/(d3−d2) = {(d2 - d1) / (d3 - d2):.3f} (Feigenbaum 4.669)")


def periods() -> None:
    """Period estimators along each route (from the catalog's build diagnostics)."""
    cat = load_default_catalog()
    fig, axes = plt.subplots(1, 3, figsize=(13, 3.6))
    print("\n| System | estimator | max step between grid points (cents) | range vs loop time (cents) |")
    print("|---|---|---|---|")
    for ax, name in zip(axes, ROUTES, strict=True):
        r = cat[name].route
        assert r is not None
        ref = np.array(r.info["period_by_method"]["section_return_time"])
        for m, vals in r.info["period_by_method"].items():
            v = np.array(vals, dtype=float)
            cents = 1200 * np.log2(v / ref)
            step = np.nanmax(np.abs(1200 * np.diff(np.log2(v))))
            print(f"| {name} | {m} | {step:.1f} | {np.nanmin(cents):+.1f} … {np.nanmax(cents):+.1f} |")
            label = {"section_return_time": "loop time (section)",
                     "peak_centroid": "peak centroid",
                     "return_time": "return time between maxima"}[m]  # fmt: skip
            ax.plot(r.u_grid, 1200 * np.log2(v / v[0]), ".-", ms=2, lw=0.7, label=label)
        # The orbit's true period (n loops) where it is periodic with n = 1, 2 or 4: tuning
        # on it would drop the note by an octave at every doubling.
        n = np.asarray(r.info["section_counts"], dtype=float)
        true = np.where(np.isin(n, (1, 2, 4)), n * r.period_table, np.nan)
        ax.plot(r.u_grid, 1200 * np.log2(true / r.period_table[0]), "k--", lw=0.8,
                label="orbit period (n loops)")  # fmt: skip
        for mark in r.landmarks.values():
            for u in np.atleast_1d(mark["u"]):
                ax.axvline(float(u), color="0.6", lw=0.5, ls=":")
        ax.set_ylim(-300, 2700)
        ax.set_title(get_system(name).display_name, fontsize=9)
        ax.set_xlabel("knob u (route)")
        ax.set_ylabel("period vs knob 0 (cents)")
    axes[0].legend(fontsize=7)
    fig.tight_layout()
    fig.savefig(OUT / "route_periods.png", dpi=80)
    plt.close(fig)


def render_voice(system: str, u: float, note: str, seed: int, seconds: float = 4.0,
                 tonality: float = 0.0) -> np.ndarray:  # fmt: skip
    p = Patch()
    p.add_block("dynamical", "v", system=system, range="route", param=u, note=note,
                tonality=tonality, seed=seed)  # fmt: skip
    p.add_block("output", "out", volume=1.0)
    p.connect("v.out", "out.in")
    audio = p.render(seconds=seconds, sample_rate=FS)
    resets = sum(p.last_render.safety_resets.values()) if p.last_render else 0
    assert resets == 0, (system, u, note, seed)
    return audio[FS // 2 :, 0]


def band_power(f: np.ndarray, psd: np.ndarray, centre: float, rel: float = 0.03) -> float:
    return float(np.sum(psd[np.abs(f - centre) <= rel * centre]))


def components(x: np.ndarray, f0: float) -> tuple[float, float, float, float, float]:
    """(cents of the component at the note, dB of f0/2, f0/4 and 3f0/4 vs it, strongest Hz)."""
    f, psd = welch(x, fs=FS, nperseg=2**15, noverlap=2**14, window="hann")
    band = (f > 0.8 * f0) & (f < 1.25 * f0)
    k = np.flatnonzero(band)[np.argmax(psd[band])]
    lobe = np.abs(f - f[k]) <= 0.03 * f[k]
    fc = float(np.sum(f[lobe] * psd[lobe]) / np.sum(psd[lobe]))
    p0 = band_power(f, psd, fc)
    db = [10 * math.log10(band_power(f, psd, fc * q) / p0 + 1e-30) for q in (0.5, 0.25, 0.75)]
    above = f > f0 / 8
    strongest = float(f[np.flatnonzero(above)[np.argmax(psd[above])]])
    return 1200 * math.log2(fc / f0), db[0], db[1], db[2], strongest


def pitch() -> None:
    """The note across each route: cents of the f0 component and the sub-octave levels."""
    cat = load_default_catalog()
    knobs = np.linspace(0.0, 1.0, 33)
    fig, axes = plt.subplots(2, 3, figsize=(13, 6), sharex=True)
    print("\n| System | knob stretch | mean error | worst single | sub-octave f0/2 | f0/4 |")
    print("|---|---|---|---|---|---|")
    for col, name in enumerate(ROUTES):
        r = cat[name].route
        assert r is not None
        rows = []
        for u in knobs:
            for note in ("A2", "A3", "A4"):
                for seed in (1, 2, 3):
                    c, d2, d4, d34, strong = components(render_voice(name, float(u), note, seed),
                                                        note_to_hz(note))  # fmt: skip
                    rows.append((u, note, seed, c, d2, d4, d34, strong / note_to_hz(note)))
        a = np.array([(x[0], x[3], x[4], x[5], x[7]) for x in rows])
        np.save(OUT / f"pitch_{name}.npy", a)
        cents_mean = np.array([a[a[:, 0] == u, 1].mean() for u in knobs])
        axes[0, col].plot(a[:, 0], a[:, 1], ".", ms=2, color="0.6")
        axes[0, col].plot(knobs, cents_mean, "k-", lw=1)
        axes[0, col].set_ylim(-15, 15)
        axes[0, col].set_title(f"{get_system(name).display_name}: the note (cents)", fontsize=9)
        for k, (lab, colr) in enumerate((("f0/2", "tab:blue"), ("f0/4", "tab:orange"))):
            lev = np.array([a[a[:, 0] == u, 2 + k].mean() for u in knobs])
            axes[1, col].plot(knobs, lev, "-", color=colr, label=f"{lab} vs f0")
        axes[1, col].set_ylim(-80, 10)
        axes[1, col].set_xlabel("knob u (route)")
        axes[1, col].set_ylabel("dB")
        for mark in r.landmarks.values():
            for u in np.atleast_1d(mark["u"]):
                for ax in axes[:, col]:
                    ax.axvline(float(u), color="0.7", lw=0.5, ls=":")
        stretches = [("period 1", 0.0, 0.25), ("period 2", 0.25, 0.5), ("period 4", 0.5, 0.625),
                     ("cascade end", 0.625, 0.75), ("chaos", 0.75, 1.0)]  # fmt: skip
        for label, lo, hi in stretches:
            sel = (a[:, 0] >= lo) & (a[:, 0] <= hi)
            means = [a[sel & (a[:, 0] == u), 1].mean() for u in np.unique(a[sel, 0])]
            sub2 = np.median(a[sel & (a[:, 0] > lo) & (a[:, 0] < hi), 2]) if hi > lo else np.nan
            sub4 = np.median(a[sel & (a[:, 0] > lo) & (a[:, 0] < hi), 3])
            print(f"| {name} | {label} | {min(means):+.1f} … {max(means):+.1f} c | "
                  f"{np.max(np.abs(a[sel, 1])):.1f} c | {sub2:.0f} dB | {sub4:.0f} dB |")  # fmt: skip
        octave = a[:, 4] < 0.75
        print(f"  {name}: renders whose strongest component is an octave or more below: "
              f"{int(octave.sum())} of {len(a)} (knobs {sorted(set(np.round(a[octave, 0], 3)))})")
    axes[1, 0].legend(fontsize=7)
    fig.tight_layout()
    fig.savefig(OUT / "route_pitch.png", dpi=80)
    plt.close(fig)


def click() -> None:
    """A slow ramp across each route: steps between samples against the steady ones."""
    print("\n| System | ramp | largest |Δy| / 99.9th percentile of |Δy| | resets |")
    print("|---|---|---|---|")
    for name in ROUTES:
        p = Patch()
        p.add_block("modulator", "ramp", shape="ramp_up", period_s=40.0, mode="once")
        p.add_block("dynamical", "v", system=name, range="route", note="A3", tonality=0.0)
        p.add_block("output", "out", volume=1.0)
        p.connect("ramp.out", "v.param")
        p.connect("v.out", "out.in")
        y = p.render(seconds=40.0, sample_rate=FS)[:, 0]
        resets = sum(p.last_render.safety_resets.values()) if p.last_render else 0
        dy = np.abs(np.diff(y[FS // 10 :]))
        ratio = float(dy.max() / np.percentile(dy, 99.9))
        print(f"| {name} | 0 → 1 in 40 s | {ratio:.2f} | {resets} |")
        if name == "rossler":
            fig, ax = plt.subplots(figsize=(10, 3.2))
            ax.specgram(y, NFFT=8192, Fs=FS, noverlap=6144, cmap="magma", vmin=-140)
            ax.set_ylim(0, 1000)
            ax.set_xlabel("time (s): the knob goes 0 → 1 in 40 s")
            ax.set_ylabel("Hz")
            ax.set_title("Rössler route at A3: 220 Hz holds; 110 Hz, then 55 and 165 Hz appear")
            fig.tight_layout()
            fig.savefig(OUT / "route_rossler_ramp.png", dpi=80)
            plt.close(fig)


def coupling() -> None:
    """A route follower locked by a chaos-range leader of the same system, and reversed."""
    print("\n| Leader | Follower | knob | correlation of sync (last 2 s) | resets |")
    print("|---|---|---|---|---|")
    for lead_range, follow_range in (("chaos", "route"), ("route", "chaos"), ("route", "route")):
        for u in (0.4, 0.9):
            p = Patch()
            p.add_block("dynamical", "a", system="rossler", range=lead_range, param=u, seed=1)
            p.add_block("dynamical", "b", system="rossler", range=follow_range, param=u, seed=2,
                        coupling=0.8)  # fmt: skip
            p.add_block("sum", "mix")
            p.add_block("output", "out", volume=0.5)
            p.connect("a.sync", "b.drive")
            p.connect("a.out", "mix.in")
            p.connect("b.out", "mix.in")
            p.connect("mix.out", "out.in")
            p.render(seconds=6.0, sample_rate=FS, taps=("a.sync", "b.sync"))
            ta, tb = p.last_taps["a.sync"][-2 * FS :, 0], p.last_taps["b.sync"][-2 * FS :, 0]
            corr = float(np.corrcoef(ta, tb)[0, 1])
            resets = sum(p.last_render.safety_resets.values()) if p.last_render else 0
            print(f"| {lead_range} | {follow_range} | {u} | {corr:.3f} | {resets} |")


def cost() -> None:
    """RK4 sub-steps per sample across each route (A4, 48 kHz)."""
    cat = load_default_catalog()
    print("\n| System | P across route (loop time) | h_max | sub-steps @A4 (min–max) |")
    print("|---|---|---|---|")
    for name in ROUTES:
        v = cat[name].for_range("route")
        sub = np.ceil(v.period_table * 440.0 / FS / v.h_max)
        print(f"| {name} | {v.period_table.min():.5g}–{v.period_table.max():.5g} | "
              f"{v.h_max:.4g} | {int(sub.min())}–{int(sub.max())} |")  # fmt: skip


def attractor_strip() -> None:
    """The Rössler orbit at period 1, 2, 4 and in chaos, beside the route's diagram."""
    cat = load_default_catalog()
    v = cat["rossler"].for_range("route")
    s = get_system("rossler")
    fig, axes = plt.subplots(1, 4, figsize=(12, 3))
    for ax, (u, label) in zip(axes, ((0.125, "period 1"), (0.375, "period 2"),
                                     (0.5625, "period 4"), (0.97, "chaos")), strict=True):  # fmt: skip
        p = s.params_array(c=float(v.param_value(u)))
        loop = float(v.period(u))
        tr, x = trajectory(s, p, v.initial_condition, dt=loop / 64, n_samples=64 * 200,
                           h_max=loop / 256)  # fmt: skip
        tr, _ = trajectory(s, p, x, dt=loop / 64, n_samples=64 * 40, h_max=loop / 256)
        ax.plot(tr[:, 0], tr[:, 1], lw=0.5)
        n = section_values(tr[:, 0]).size
        ax.set_title(f"u = {u}: {label} ({n} loops shown)", fontsize=9)
        ax.set_xticks([])
        ax.set_yticks([])
    fig.tight_layout()
    fig.savefig(OUT / "route_rossler_orbits.png", dpi=80)
    plt.close(fig)


PARTS = {
    "scan": scan_all, "periods": periods, "pitch": pitch, "click": click,
    "coupling": coupling, "cost": cost, "orbits": attractor_strip,
}  # fmt: skip


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    parts = sys.argv[1:] or list(PARTS)
    for part in parts:
        t = time.time()
        PARTS[part]()
        print(f"[{part}: {time.time() - t:.0f} s]")
    for f in ("route_bifurcation_all.png", "route_periods.png", "route_pitch.png",
              "route_rossler_ramp.png", "route_rossler_orbits.png"):  # fmt: skip
        if (OUT / f).exists():
            shutil.copy(OUT / f, FIGS / f)


if __name__ == "__main__":
    main()
