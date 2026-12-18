"""Screening for ADR 0029: which four dysts flows join the five systems of the catalog?

Two stages, both on the dysts kernels wrapped by ``fifth_system_verify.make_system`` (the
systems are registered in-process only; nothing under ``src/`` or ``catalog/`` changes):

``scan``
    Every genuine parameter of every candidate, 41 values over [0.5, 1.5] × its dysts value
    (or the window given in ``SCAN_WINDOWS``), quick settings, continuation from the dysts
    value. Prints, per (system, parameter): bounded points, chaotic points (λ·P_ref > 0.05),
    the most pitched variable and its prominence (min / median), and the period span.

``build [job ...]``
    The production build (``BuildSettings()``: 241/129) of the chosen (system, parameter,
    candidate range), then the engine check of ``fifth_system_verify.engine_check`` (pitch in
    cents at the default and across the knob, slow and fast full-range LFOs) and the
    multi-initial-condition check. Writes ``outputs/studies/screening/four_more/<job>.json``
    and ``build_<job>.png``.

Run from ``lab/`` (the scan takes a few minutes with 8 processes)::

    caffeinate -is uv run python scripts/studies/screening/four_more_systems.py scan
    caffeinate -is uv run python scripts/studies/screening/four_more_systems.py build JOB ...
"""

from __future__ import annotations

import json
import math
import sys
import time
from dataclasses import replace
from multiprocessing import get_context
from pathlib import Path
from typing import Any

import numpy as np

LAB = Path(__file__).resolve().parents[3]
OUT = LAB / "outputs" / "studies" / "screening" / "four_more"
sys.path.insert(0, str(LAB / "scripts"))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from fifth_system_verify import make_system, multi_ic_check  # noqa: E402

from chaotic_sound.analysis.catalog_builder import BuildSettings, build_system  # noqa: E402
from chaotic_sound.analysis.sweep import QUICK_SETTINGS, reference_scale, sweep  # noqa: E402
from chaotic_sound.systems.base import SystemDef  # noqa: E402

CANDIDATES = (
    "MooreSpiegel",
    "HindmarshRose",
    "Thomas",
    "SprottJerk",
    "Halvorsen",
    "Rucklidge",
    "NoseHoover",
    "Aizawa",
    "Chen",
    "Lorenz84",
)
# Parameters whose dysts value is a fixed constant of the model, not a knob.
SKIP = {"HindmarshRose": ("d", "s")}
SCAN_WINDOWS: dict[tuple[str, str], tuple[float, float]] = {
    ("SprottJerk", "mu"): (1.9, 2.2),
    ("Thomas", "a"): (1.0, 2.6),
    ("NoseHoover", "a"): (0.2, 4.0),
}

# job -> (dysts class, parameter, candidate range)
JOBS: dict[str, tuple[str, str, tuple[float, float]]] = {
    "moorespiegel_a": ("MooreSpiegel", "a", (4.0, 20.0)),
    "sprottjerk_mu": ("SprottJerk", "mu", (2.0, 2.1)),
    "halvorsen_a": ("Halvorsen", "a", (0.7, 2.1)),
    "rucklidge_b": ("Rucklidge", "b", (4.6, 7.6)),
    "rucklidge_a": ("Rucklidge", "a", (1.2, 3.2)),
    "aizawa_e": ("Aizawa", "e", (0.1, 0.3)),
    "lorenz84_a": ("Lorenz84", "a", (1.0, 2.4)),
    "nosehoover_a": ("NoseHoover", "a", (1.0, 4.0)),
    "thomas_a": ("Thomas", "a", (1.75, 2.0)),
    # Second round: ends set by hand (see ADR 0029).
    "moorespiegel_a75": ("MooreSpiegel", "a", (7.5, 20.0)),
    "sprottjerk_wide": ("SprottJerk", "mu", (2.0, 2.3)),
    "hindmarshrose_c": ("HindmarshRose", "c", (0.02, 0.045)),
}


def _scan_one(job: tuple[str, str]) -> dict[str, Any]:
    name, par = job
    import dysts.flows

    p0 = float(getattr(dysts.flows, name)().params[par])
    lo, hi = SCAN_WINDOWS.get((name, par), (0.5 * p0, 1.5 * p0) if p0 > 0 else (1.5 * p0, 0.5 * p0))
    if p0 == 0.0:
        lo, hi = -1.0, 1.0
    system = make_system(name, par, (min(lo, p0) - 1e-9, max(hi, p0) + 1e-9))
    out: dict[str, Any] = {"system": name, "param": par, "dysts": p0, "window": [lo, hi]}
    try:
        ref = reference_scale(system, QUICK_SETTINGS)
        values = np.unique(np.append(np.linspace(lo, hi, 41), p0))
        res = sweep(system, values, ref, QUICK_SETTINGS)
    except Exception as exc:
        out["error"] = repr(exc)
        return out
    bounded = [r for r in res if r.bounded]
    chaotic = [r for r in bounded if r.lyapunov * ref.period > 0.05]
    out["bounded"] = f"{len(bounded)}/{len(res)}"
    out["chaotic"] = f"{len(chaotic)}/{len(res)}"
    out["chaotic_values"] = [round(r.value, 6) for r in chaotic]
    if bounded:
        at_ref = min(bounded, key=lambda r: abs(r.value - p0))
        var = max(at_ref.variables, key=lambda v: at_ref.variables[v].prominence)
        prom = [r.variables[var].prominence for r in chaotic] or [0.0]
        per = [r.variables[var].centroid_period for r in chaotic] or [math.nan]
        out.update(
            variable=var,
            prominence_ref={v: round(s.prominence, 3) for v, s in at_ref.variables.items()},
            lyap_ref=at_ref.lyapunov * ref.period,
            prominence_chaotic=[float(np.min(prom)), float(np.median(prom))],
            period_chaotic=[float(np.nanmin(per)), float(np.nanmax(per))],
            P_ref=ref.period,
        )
    return out


def scan() -> None:
    import dysts.flows

    jobs = []
    for name in CANDIDATES:
        for par, v in getattr(dysts.flows, name)().params.items():
            if par in SKIP.get(name, ()):
                continue
            jobs.append((name, par))
    with get_context("spawn").Pool(8) as pool:
        rows = pool.map(_scan_one, jobs)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "scan.json").write_text(json.dumps(rows, indent=1))
    for r in rows:
        if "error" in r:
            print(f"{r['system']:14s} {r['param']:4s} ERROR {r['error'][:80]}")
            continue
        print(
            f"{r['system']:14s} {r['param']:4s} [{r['window'][0]:.4g}, {r['window'][1]:.4g}] "
            f"bounded {r['bounded']:6s} chaotic {r['chaotic']:6s} "
            f"var {r.get('variable', '-')} prom(ref) {r.get('prominence_ref')} "
            f"λP(ref) {r.get('lyap_ref', math.nan):.3f} "
            f"prom chaotic min/med {np.round(r.get('prominence_chaotic', [0, 0]), 2)} "
            f"P {np.round(r.get('period_chaotic', [0, 0]), 3)}"
        )


def engine_check(system: SystemDef, build: Any) -> dict[str, Any]:
    """Pitch (cents) through the real Dynamical block, and full-range LFOs (A3 slow, A1 fast).

    As ``fifth_system_verify.engine_check``, with today's block API (a ``BlockContext``).
    """
    from chaotic_sound import systems as reg
    from chaotic_sound.analysis.spectrum import measure_pitch
    from chaotic_sound.blocks import BlockContext, Dynamical
    from chaotic_sound.catalog import Catalog
    from chaotic_sound.pitch import cents_between

    reg.SYSTEMS[system.name] = system
    ctx = BlockContext(catalog=Catalog(entries={system.name: build.entry}))
    fs = 48_000
    method = build.entry.period_method

    def measure(u: float | None, seed: int, cycles: float, note: str = "A3") -> tuple[float, int]:
        b = Dynamical("osc", context=ctx, system=system.name, note=note, seed=seed, param=u,
                      tonality=0.0)  # fmt: skip
        b.reset(fs)
        n = round((0.5 + cycles / b.frequency_hz) * fs)
        x = b.process(n, {})["out"][fs // 2 :, 0]
        f = measure_pitch(x, fs, method, b.frequency_hz)
        return float(cents_between(f, b.frequency_hz)), b.resets

    default = [measure(None, s, 2000) for s in (1, 2, 3, 4)]
    across = {str(u): [measure(u, s, 1000) for s in (1, 2)] for u in (0.0, 0.25, 0.5, 0.75, 1.0)}

    def lfo(note: str, period_s: float, seconds: float, seed: int, shape: str) -> dict[str, Any]:
        b = Dynamical("osc", context=ctx, system=system.name, note=note, seed=seed)
        b.reset(fs)
        t = np.arange(round(seconds * fs)) / fs
        ph = (t / period_s) % 1.0
        u = {"sine": 0.5 - 0.5 * np.cos(2 * np.pi * ph), "square": (ph < 0.5) * 1.0,
             "ramp": ph}[shape]  # fmt: skip
        x = b.process(len(t), {"param": u})["out"][:, 0]
        win = fs // 4
        w = x[fs // 2 :]
        rms_w = np.sqrt(np.mean(w[: len(w) // win * win].reshape(-1, win) ** 2, axis=1))
        return {
            "shape": shape,
            "resets": b.resets,
            "finite": bool(np.all(np.isfinite(x))),
            "peak_over_target_rms": float(np.max(np.abs(w)) / 0.25),
            "rms": float(np.std(w)),
            "quiet_windows": float(np.mean(rms_w < 0.1)),
        }

    lfos = [lfo("A3", 4.0, 24.0, s, "sine") for s in (1, 2)]
    lfos += [lfo("A1", 0.25, 8.0, s, sh) for s in (1, 2) for sh in ("sine", "square", "ramp")]
    b = Dynamical("osc", context=ctx, system=system.name, note="A3")
    b.reset(fs)
    return {
        "default_cents": [c for c, _ in default],
        "default_resets": sum(r for _, r in default),
        "across_cents": {u: [c for c, _ in v] for u, v in across.items()},
        "across_resets": sum(r for v in across.values() for _, r in v),
        "lfos": lfos,
        "substeps_A3": [b.substeps_per_sample(u) for u in (0.0, None, 1.0)],
    }


def run_job(job: str) -> dict[str, Any]:
    name, par, cand = JOBS[job]
    t0 = time.time()
    # The builder needs a default_coupling; the coupling study chooses the real one later.
    system = replace(make_system(name, par, cand), default_coupling="x")
    res: dict[str, Any] = {"job": job, "system": name, "param": par, "candidate_range": cand}
    log: list[str] = []
    try:
        build = build_system(system, BuildSettings(), progress=log.append)
    except Exception as exc:  # report, do not crash the pool
        res.update(error=repr(exc), log=log)
        return res
    e, i = build.entry, build.entry.info
    obs = e.period_observable
    prom = e.observables[obs].prominence
    lam = np.array(i["lyapunov_per_period"])
    P = e.period_table
    res.update(
        p_default=e.p_default,
        p_min=e.p_min,
        p_max=e.p_max,
        u_default=float(e.u_default),
        rel_width=(e.p_max - e.p_min) / abs(e.p_default),
        observable=obs,
        method=e.period_method,
        P_ref=build.reference.period,
        chaotic_fraction=i["chaotic_fraction"],
        windows=i["range_selection"]["periodic_windows"],
        lo_reason=i["range_selection"]["lo_reason"],
        hi_reason=i["range_selection"]["hi_reason"],
        corrected=i["period_corrected_indices"],
        prominence_table=[float(prom.min()), float(np.median(prom)), float(prom.max())],
        prominence_all_vars_default={
            v: float(np.interp(e.u_default, e.u_grid, e.observables[v].prominence))
            for v in system.audio_variables
        },
        lyap_per_period_table=[float(lam.min()), float(np.median(lam)), float(lam.max())],
        period_min=float(P.min()),
        period_max=float(P.max()),
        period_span_cents=float(1200 * math.log2(P.max() / P.min())),
        max_period_step=i["max_relative_period_step"],
        h_max=e.h_max,
        log=log,
        seconds_build=time.time() - t0,
    )
    try:
        from build_catalog import plot_build

        plot_build(build, OUT / f"build_{job}.png")
    except Exception as exc:
        res["plot_error"] = repr(exc)
    for key, check in (("multi_ic", multi_ic_check), ("engine", engine_check)):
        try:
            res[key] = check(system, build)
        except Exception as exc:  # keep the build's numbers
            res[key + "_error"] = repr(exc)
    res["seconds_total"] = time.time() - t0
    (OUT / f"{job}.json").write_text(json.dumps(res, indent=1, default=float))
    return res


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    mode = sys.argv[1] if len(sys.argv) > 1 else "scan"
    if mode == "scan":
        scan()
        return
    jobs = sys.argv[2:] or list(JOBS)
    with get_context("spawn").Pool(min(8, len(jobs))) as pool:
        for r in pool.imap_unordered(run_job, jobs):
            keys = ("job", "error", "p_min", "p_max", "p_default", "observable", "method",
                    "chaotic_fraction", "prominence_table", "period_span_cents",
                    "max_period_step", "seconds_total")  # fmt: skip
            print(json.dumps({k: r.get(k) for k in keys}, default=float))
            eng = r.get("engine")
            if eng:
                print("   engine default", np.round(eng["default_cents"], 1),
                      "across", {u: np.round(c, 1).tolist() for u, c in eng["across_cents"].items()},
                      "resets", eng["default_resets"], eng["across_resets"],
                      "lfo resets", [x["resets"] for x in eng["lfos"]],
                      "quiet", [round(x["quiet_windows"], 2) for x in eng["lfos"]],
                      "peak/rms", [round(x["peak_over_target_rms"], 1) for x in eng["lfos"]],
                      "substeps A3", eng["substeps_A3"])  # fmt: skip


if __name__ == "__main__":
    main()
