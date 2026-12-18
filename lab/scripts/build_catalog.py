"""Build ``catalog/systems.json`` and diagnostic plots (ADR 0003, ADR 0010).

Usage (from ``lab/``; takes about a minute)::

    caffeinate -is uv run python scripts/build_catalog.py [--systems lorenz rossler ...]

With ``--systems``, only those entries are rebuilt and merged into the existing catalog.
With ``--route-only``, the chaotic ranges are not rebuilt: the routes to chaos (ADR 0033)
of the chosen systems are computed and attached to the existing entries, whose other fields
stay byte-identical.

Writes:

- ``../catalog/systems.json``: the catalog consumed by engines (committed);
- ``outputs/catalog/<system>.png``: sweep diagnostics (Lyapunov exponent, period, levels);
- ``outputs/catalog/<system>_route.png``: the route's bifurcation diagram, knob map and P(u);
- ``outputs/catalog/summary.md``: a Markdown table of the results, for the docs.
"""

from __future__ import annotations

import argparse
import math
import time
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

from chaotic_sound.analysis.catalog_builder import (
    RouteBuild,
    SystemBuild,
    build_catalog,
    route_for_entry,
    with_route,
)
from chaotic_sound.catalog import Catalog, default_catalog_path
from chaotic_sound.integrate import trajectory
from chaotic_sound.systems import get_system, list_systems

LAB = Path(__file__).resolve().parents[1]
OUT = LAB / "outputs" / "catalog"


def plot_build(build: SystemBuild, path: Path) -> None:
    """Four-panel diagnostic figure for one system."""
    system, entry, ref = build.system, build.entry, build.reference
    vals = np.array([r.value for r in build.sweep_results])
    lam = np.array([r.lyapunov * ref.period if r.bounded else np.nan for r in build.sweep_results])
    obs = build.period_observable
    drive = system.drive_period()

    fig, axes = plt.subplots(2, 2, figsize=(12, 8))
    fig.suptitle(
        f"{system.display_name}: {system.modulated_param} ∈ [{entry.p_min:.4g}, {entry.p_max:.4g}]"
        f"  (default {entry.p_default:.4g}, dysts {entry.p_reference:g}; "
        f"tuning on {obs} by {build.period_method})"
    )
    for ax in axes.flat[:3]:
        ax.axvspan(entry.p_min, entry.p_max, color="tab:green", alpha=0.12, label="knob range")
        ax.axvline(entry.p_default, color="k", lw=1.0, label="default")
        ax.axvline(entry.p_reference, color="k", lw=0.8, ls=":", label="dysts value")
        for w in build.selection.windows:
            ax.axvspan(w[0] - 1e-9, w[1] + 1e-9, color="tab:red", alpha=0.25)
        ax.set_xlabel(system.modulated_param)

    ax = axes[0, 0]
    ax.plot(vals, lam, ".-", ms=3, lw=0.6)
    unb = [r.value for r in build.sweep_results if not r.bounded]
    if unb:
        ax.plot(unb, np.zeros(len(unb)), "rx", label="unbounded")
    ax.axhline(0.05, color="tab:red", lw=0.6, ls=":", label="chaos threshold")
    bad = [
        v for v, ok in zip(build.hysteresis_values, build.hysteresis_flags, strict=True) if not ok
    ]
    if bad:
        ax.plot(bad, np.zeros(len(bad)), "m^", label="hysteresis (last check)")
    ax.set_ylabel("λ_max · P_ref  (nats per period)")
    ax.set_title("Largest Lyapunov exponent (sweep, with continuation)")
    ax.legend(fontsize=7)

    ax = axes[0, 1]
    if build.period_method != "drive":
        peak = [
            r.variables[obs].centroid_period if r.bounded else np.nan for r in build.sweep_results
        ]
        ret = [r.variables[obs].return_time if r.bounded else np.nan for r in build.sweep_results]
        ax.plot(vals, peak, ".", ms=3, label=f"peak centroid of {obs} (sweep)")
        ax.plot(vals, ret, ".", ms=3, label=f"return time of {obs} (sweep)")
    p_grid = entry.param_value(entry.u_grid)
    ax.plot(p_grid, entry.period_table, "k-", lw=1.5, label="catalog P(u)")
    measured = np.array(entry.info["period_measured"])
    fixed = entry.info["period_corrected_indices"]
    if fixed:
        ax.plot(p_grid[fixed], measured[fixed], "rx", label="outliers replaced")
    if drive is not None:
        ax.axhline(drive, color="tab:purple", lw=0.8, label="drive period 2π/ω")
    lo, hi = np.nanmin(entry.period_table), np.nanmax(entry.period_table)
    ax.set_ylim(lo * 0.7, hi * 1.4)
    ax.set_ylabel("characteristic period P (system time)")
    ax.set_title("Tuning curve")
    ax.legend(fontsize=7)

    ax = axes[1, 0]
    for var, table in entry.observables.items():
        ax.plot(p_grid, table.std / table.std[0], "-", label=f"σ_{var}(u)/σ_{var}(0)")
        ax.plot(p_grid, table.peak / table.std, "--", lw=0.8, label=f"crest π/σ {var}")
        ax.plot(p_grid, table.prominence, ":", label=f"prominence {var}")
    ax.set_title("Level, crest factor and pitch clarity (tables)")
    ax.legend(fontsize=7)

    ax = axes[1, 1]
    dt = ref.period / 64
    params = system.params_array(**{system.modulated_param: entry.p_default})
    traj, _ = trajectory(system, params, entry.initial_condition, dt=dt, n_samples=64 * 150,
                         h_max=entry.h_max)  # fmt: skip
    audio = list(system.audio_variables)
    i, j = system.variable_index(audio[0]), system.variable_index(audio[-1])
    if system.name == "lorenz":
        i, j = 0, 2
    ax.plot(traj[:, i], traj[:, j], lw=0.3)
    ax.set_xlabel(system.variables[i])
    ax.set_ylabel(system.variables[j])
    ax.set_title(f"Attractor at the default {system.modulated_param} = {entry.p_default:.4g}")
    fig.tight_layout()
    fig.savefig(path, dpi=110)
    plt.close(fig)


def plot_route(build: RouteBuild, path: Path) -> None:
    """Route diagnostics: bifurcation diagram against the knob, knob map, P(u), levels."""
    system, route = build.system, build.route
    param = system.modulated_param
    ua, pa = build.anchors
    order = np.argsort(pa)
    fig, axes = plt.subplots(2, 2, figsize=(12, 8))
    fig.suptitle(f"{system.display_name}: route to chaos ({param} {pa[0]:.5g} → {pa[-1]:.5g})")
    ax = axes[0, 0]
    for r in build.scan:
        u = np.interp(r.value, pa[order], ua[order])
        ax.plot(np.full(r.sections.size, u), r.sections, ",k", alpha=0.5)
    for name, mark in route.landmarks.items():
        for u in np.atleast_1d(mark["u"]):
            ax.axvline(float(u), color="tab:red", lw=0.6, ls=":")
        ax.text(float(np.atleast_1d(mark["u"])[0]), ax.get_ylim()[1], name, fontsize=6,
                rotation=90, va="top")  # fmt: skip
    ax.set_xlabel("knob u")
    ax.set_title(f"maxima of {build.observable} (one per loop)")
    ax = axes[0, 1]
    ax.plot(route.u_grid, route.p_table, "k-")
    ax.plot(ua, pa, "ro", ms=3)
    ax.set_xlabel("knob u")
    ax.set_ylabel(param)
    ax.set_title("knob map p(u)")
    ax = axes[1, 0]
    for m, vals in route.info["period_by_method"].items():
        ax.plot(route.u_grid, vals, ".", ms=3, label=m)
    ax.plot(route.u_grid, route.period_table, "k-", lw=1, label="catalog P(u)")
    ax.set_ylim(0.9 * route.period_table.min(), 1.15 * route.period_table.max())
    ax.set_xlabel("knob u")
    ax.set_title("period estimators (system time)")
    ax.legend(fontsize=7)
    ax = axes[1, 1]
    for var, t in route.observables.items():
        ax.plot(route.u_grid, t.std, label=f"σ {var}")
        ax.plot(route.u_grid, t.prominence, ":", label=f"prominence {var}")
    ax.set_xlabel("knob u")
    ax.legend(fontsize=7)
    fig.tight_layout()
    fig.savefig(path, dpi=110)
    plt.close(fig)


def summary_table(builds: dict[str, SystemBuild]) -> str:
    """Markdown summary of the build (pasted into docs/math/tuning.md)."""
    rows = [
        "| System | Param | Range (knob 0 → 1) | Default (dysts) | Knob at default | Tuning on | "
        "Method | P across range | Chaotic | Windows | Min prominence | RK4 sub-steps @A4 |",
        "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ]
    for b in builds.values():
        e = b.entry
        substeps = math.ceil(float(np.max(e.period_table)) * 440.0 / 48_000.0 / e.h_max)
        prom = float(np.min(e.observables[b.period_observable].prominence))
        rows.append(
            f"| {b.system.display_name} | {e.param} | [{e.p_min:.4g}, {e.p_max:.4g}] | "
            f"{e.p_default:.4g} ({e.p_reference:g}) | {e.u_default:.2f} | {b.period_observable} | "
            f"{b.period_method} | {e.period_table.min():.4g}–{e.period_table.max():.4g} | "
            f"{100 * e.info['chaotic_fraction']:.0f}% | {len(b.selection.windows)} | {prom:.2f} | "
            f"{substeps} |"
        )
    rows.append("")
    for b in builds.values():
        sel = b.entry.info["range_selection"]
        rows.append(
            f"- **{b.system.display_name}**: low end: {sel['lo_reason']}; "
            f"high end: {sel['hi_reason']}."
        )
        extra = [n for n in b.notes if n.startswith(("hysteresis", "table pass"))]
        if extra:
            rows.append(f"  Build log: {'; '.join(extra)}.")
    return "\n".join(rows) + "\n"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--systems", nargs="*", default=list_systems())
    parser.add_argument("--no-plots", action="store_true")
    parser.add_argument("--output", type=Path, default=default_catalog_path())
    parser.add_argument("--route-only", action="store_true")
    args = parser.parse_args()

    start = time.time()
    OUT.mkdir(parents=True, exist_ok=True)
    if args.route_only:
        old = Catalog.load(args.output)
        entries = dict(old.entries)
        for name in args.systems:
            rb = route_for_entry(get_system(name), entries[name], progress=print)
            entries[name] = with_route(entries[name], None if rb is None else rb.route)
            if rb is not None and not args.no_plots:
                plot_route(rb, OUT / f"{name}_route.png")
        Catalog(entries=entries, metadata=old.metadata).save(args.output)
        print(f"wrote {args.output} (routes only) in {time.time() - start:.0f} s")
        return
    systems = [get_system(n) for n in args.systems]
    catalog, builds = build_catalog(systems, progress=print)
    if set(args.systems) != set(list_systems()) and args.output.exists():
        # Partial build: keep the other systems' entries from the existing catalog.
        old = Catalog.load(args.output)
        merged = {**old.entries, **catalog.entries}
        catalog = Catalog(entries={k: merged[k] for k in list_systems() if k in merged},
                          metadata=catalog.metadata)  # fmt: skip
        print(f"merged {sorted(builds)} into the existing catalog")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    catalog.save(args.output)
    print(f"wrote {args.output}")

    (OUT / "summary.md").write_text(summary_table(builds), encoding="utf-8")
    if not args.no_plots:
        for name, build in builds.items():
            plot_build(build, OUT / f"{name}.png")
            if build.route is not None:
                plot_route(build.route, OUT / f"{name}_route.png")
        print(f"plots in {OUT}")
    print(f"done in {time.time() - start:.0f} s")


if __name__ == "__main__":
    main()
