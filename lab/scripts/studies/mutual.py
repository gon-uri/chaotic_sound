"""Study: mutual coupling (Huygens' clocks), ADR 0039, docs/studies/mutual-coupling.md.

Usage (from ``lab/``)::

    caffeinate -is uv run python scripts/studies/mutual.py [part ...]   # a b c c2 d e f g h

Parts:

a. Arnold tongues: two voices of one system, B detuned by Δ cents above A (A3), symmetric
   knob c, for every system (chaotic range at its default knob, and the routes' period-1
   cycles at knob 0). Locked when the phase coherence over 1.5 s is ≥ 0.9 and the voices'
   loop rates agree within 2 cents. Also the common pitch and the safety resets.
b. Unequal knobs: where the common pitch lies between the notes (Rössler, Δ = 50 cents).
c. The scheme against a reference: the threshold c at a few detunings and notes, from the
   engine's kernel, from DOP853 on the true six-dimensional system, and from a scheme with a
   one-sample delay in the exchange.
d. Simple ratios: B a fifth, an octave or a twelfth above A (h: a few cents off them).
e. Different systems in one loop, and a ring of three.
f. The phase probe: its numbers over 0.5 s windows in free, in-step and copying pairs,
   one-way and mutual, to choose the levels a face should use.
g. Figures (from the cached results of a–f) and the tongue table (JSON).

Results are cached in ``outputs/studies/mutual/``; figures go to ``../docs/figures/``.
"""

from __future__ import annotations

import json
import math
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from mutual_core import (  # noqa: E402
    FS,
    Voice,
    compare,
    loop_times,
    run_delayed,
    run_engine,
    run_reference,
    sync_error,
)

LAB = Path(__file__).resolve().parents[2]
OUT = LAB / "outputs" / "studies" / "mutual"
FIG = LAB.parent / "docs" / "figures"
DOCS = LAB.parent / "docs" / "studies"
A3 = 220.0
SECONDS = 3.0
WINDOW = (1.5, 3.0)  # seconds: transient, then the measurement
DETUNE = [0, 5, 10, 20, 35, 50, 100, 200, 400, 700]
COUPLING = [0, 0.025, 0.05, 0.075, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.7, 1.0]
SYSTEMS = [
    ("lorenz", "chaos", None), ("rossler", "chaos", None), ("chua", "chaos", None),
    ("rikitake", "chaos", None), ("duffing", "chaos", None), ("moorespiegel", "chaos", None),
    ("aizawa", "chaos", None), ("rucklidge", "chaos", None), ("sprottjerk", "chaos", None),
    ("rossler", "route", 0.0), ("chua", "route", 0.0), ("sprottjerk", "route", 0.0),
]  # fmt: skip
LOCK_R = 0.9
LOCK_CENTS = 2.0


def label(system: str, rng: str) -> str:
    return system if rng == "chaos" else f"{system} (route, cycle)"


def cents(r: float) -> float:
    return 1200 * math.log2(r) if r > 0 and math.isfinite(r) else math.nan


def measure(voices, src=(1, 0), runner=run_engine, seconds=SECONDS, window=WINDOW):
    """Run a pair, return the numbers of B against A over the window."""
    res = runner(voices, list(src), seconds)
    st, ms = res[0], res[-1]
    resets = res[1].tolist() if runner is run_engine else [0, 0]
    t = [loop_times(st[m], ms[m]) for m in range(len(voices))]
    a, b = round(window[0] * FS), round(window[1] * FS)
    r, coh, ph = compare(t[1], t[0], a, b)
    fa = [(len(x[(x >= a) & (x < b)]) - 1) / ((x[(x >= a) & (x < b)][-1] - x[(x >= a) & (x < b)][0]) / FS)
          if len(x[(x >= a) & (x < b)]) > 2 else math.nan for x in t]  # fmt: skip
    err = sync_error(st[1][a:b], st[0][a:b], ms, 1, 0)
    return {"ratio": r, "coherence": coh, "phase": ph, "hz": fa, "sync_error": err,
            "resets": resets}  # fmt: skip


def locked(m) -> bool:
    return m["coherence"] >= LOCK_R and abs(cents(m["ratio"])) < LOCK_CENTS


# -- a: tongues -----------------------------------------------------------------------


def tongue_point(args):
    system, rng, u, d, c = args
    vs = [Voice(system, A3, c, rng, u), Voice(system, A3 * 2 ** (d / 1200), c, rng, u, phase0=0.43)]
    return {"system": system, "range": rng, "detune": d, "c": c, **measure(vs)}


def part_a():
    jobs = [(s, r, u, d, c) for s, r, u in SYSTEMS for d in DETUNE for c in COUPLING]
    with ProcessPoolExecutor(8) as pool:
        rows = list(pool.map(tongue_point, jobs, chunksize=4))
    save("a_tongues", rows)


# -- b: unequal knobs -----------------------------------------------------------------


def unequal_point(args):
    system, rng, u, ca, cb, d = args
    vs = [Voice(system, A3, ca, rng, u), Voice(system, A3 * 2 ** (d / 1200), cb, rng, u, phase0=0.43)]
    return {"system": system, "range": rng, "ca": ca, "cb": cb, "detune": d, **measure(vs)}


def part_b():
    knobs = [0.0, 0.1, 0.15, 0.2, 0.3, 0.5]
    jobs = [(s, r, u, ca, cb, 50) for s, r, u in [("rossler", "chaos", None), ("rossler", "route", 0.0)]
            for ca in knobs for cb in knobs if ca + cb > 0]  # fmt: skip
    with ProcessPoolExecutor(8) as pool:
        rows = list(pool.map(unequal_point, jobs))
    save("b_unequal", rows)


# -- c: the scheme against a reference ------------------------------------------------


def threshold(system, rng, u, d, hz, runner, lo=0.0, hi=0.6, steps=7):
    """Smallest c that locks (bisection; assumes one crossing in [lo, hi])."""
    seconds = SECONDS * A3 / hz if hz > A3 else SECONDS  # same number of loops at high notes
    window = (WINDOW[0] * seconds / SECONDS, seconds)

    def ok(c):
        vs = [Voice(system, hz, c, rng, u), Voice(system, hz * 2 ** (d / 1200), c, rng, u, phase0=0.43)]
        return locked(measure(vs, runner=runner, seconds=seconds, window=window))

    if not ok(hi):
        return math.nan
    for _ in range(steps):
        mid = 0.5 * (lo + hi)
        lo, hi = (lo, mid) if ok(mid) else (mid, hi)
    return 0.5 * (lo + hi)


def scheme_point(args):
    system, rng, u, d, hz, name = args
    runner = {"engine": run_engine, "reference": run_reference, "delayed": run_delayed}[name]
    return {"system": system, "range": rng, "detune": d, "hz": hz, "scheme": name,
            "c": threshold(system, rng, u, d, hz, runner)}  # fmt: skip


def part_c():
    jobs = [(s, r, u, d, hz, name)
            for s, r, u in [("rossler", "chaos", None), ("rossler", "route", 0.0)]
            for d in (20, 100) for hz in (A3, 1046.5, 2093.0)
            for name in ("engine", "reference", "delayed")]  # fmt: skip
    with ProcessPoolExecutor(8) as pool:
        rows = list(pool.map(scheme_point, jobs))
    save("c_scheme", rows)


def locked_point(args):
    rng, u, d, c, hz, name = args
    runner = {"engine": run_engine, "reference": run_reference, "delayed": run_delayed,
              "chunk": lambda v, s, t: run_delayed(v, s, t, delay=128)}[name]  # fmt: skip
    seconds = SECONDS * A3 / hz if hz > A3 else SECONDS
    window = (WINDOW[0] * seconds / SECONDS, seconds)
    vs = [Voice("rossler", hz, c, rng, u), Voice("rossler", hz * 2 ** (d / 1200), c, rng, u, phase0=0.43)]
    m = measure(vs, runner=runner, seconds=seconds, window=window)
    return {"range": rng, "detune": d, "c": c, "scheme": name,
            "common_cents": cents(m["hz"][0] / hz), **m, "note_hz": hz}  # fmt: skip


def part_c2():
    """Inside the tongue: the common pitch and the phase offset, per scheme."""
    jobs = [(r, u, 100, 0.3, hz, name) for r, u in [("chaos", None), ("route", 0.0)]
            for hz in (A3, 1046.5, 2093.0) for name in ("engine", "reference", "delayed", "chunk")]  # fmt: skip
    with ProcessPoolExecutor(8) as pool:
        rows = list(pool.map(locked_point, jobs))
    save("c2_locked", rows)


# -- d: simple ratios -----------------------------------------------------------------


def ratio_point(args):
    system, rng, u, d, c = args
    vs = [Voice(system, A3, c, rng, u), Voice(system, A3 * 2 ** (d / 1200), c, rng, u, phase0=0.43)]
    return {"system": system, "range": rng, "detune": d, "c": c, **measure(vs)}


def part_d():
    cs = [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7, 0.85, 1.0]
    jobs = [(s, r, u, d, c) for s, r, u in [("rossler", "chaos", None), ("rossler", "route", 0.0),
                                           ("lorenz", "chaos", None), ("chua", "route", 0.0)]
            for d in (702, 1200, 1902) for c in cs]  # fmt: skip
    with ProcessPoolExecutor(8) as pool:
        rows = list(pool.map(ratio_point, jobs))
    save("d_ratios", rows)


def part_h():
    """Near a simple ratio: does a pair a few cents off an octave or a fifth snap onto it?"""
    cs = [0, 0.025, 0.05, 0.075, 0.1, 0.125, 0.15, 0.2]
    exact = {"octave": 1200.0, "fifth": 1200 * math.log2(1.5)}
    jobs = [(s, r, u, exact[k] + off, c) for s, r, u in [("rossler", "chaos", None), ("rossler", "route", 0.0),
                                                       ("chua", "route", 0.0)]
            for k in exact for off in (-15, 8, 15) for c in cs]  # fmt: skip
    with ProcessPoolExecutor(8) as pool:
        rows = list(pool.map(ratio_point, jobs))
    save("h_near_ratios", rows)


# -- e: different systems, rings ------------------------------------------------------


def mixed_point(args):
    sa, sb, d, c = args
    vs = [Voice(sa, A3, c), Voice(sb, A3 * 2 ** (d / 1200), c, phase0=0.43)]
    return {"a": sa, "b": sb, "detune": d, "c": c, **measure(vs)}


def ring_point(args):
    rng, u, c = args
    vs = [Voice("rossler", A3, c, rng, u), Voice("rossler", A3 * 2 ** (20 / 1200), c, rng, u, phase0=0.3),
          Voice("rossler", A3 * 2 ** (-20 / 1200), c, rng, u, phase0=0.6)]  # fmt: skip
    st, resets, ms = run_engine(vs, [2, 0, 1], SECONDS)
    a, b = round(WINDOW[0] * FS), round(WINDOW[1] * FS)
    t = [loop_times(st[m], ms[m]) for m in range(3)]
    pairs = [compare(t[m], t[(m + 2) % 3], a, b) for m in range(3)]
    return {"range": rng, "c": c, "ratios": [p[0] for p in pairs],
            "coherence": [p[1] for p in pairs], "resets": resets.tolist()}  # fmt: skip


def part_e():
    cs = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.7, 1.0]
    pairs = [("lorenz", "rossler"), ("rossler", "chua"), ("rossler", "aizawa"),
             ("lorenz", "rucklidge"), ("duffing", "rossler"), ("sprottjerk", "rossler")]  # fmt: skip
    with ProcessPoolExecutor(8) as pool:
        mixed = list(pool.map(mixed_point, [(a, b, d, c) for a, b in pairs for d in (0, 50) for c in cs]))
        rings = list(pool.map(ring_point, [(r, u, c) for r, u in [("chaos", None), ("route", 0.0)]
                                           for c in [0, 0.05, 0.1, 0.15, 0.2, 0.3]]))  # fmt: skip
    save("e_mixed", {"pairs": mixed, "rings": rings})


# -- f: the phase probe ---------------------------------------------------------------

PROBE_S = 0.5


def probe_point(args):
    system, rng, u, d, c, mutual, hz = args
    vs = [Voice(system, hz, c if mutual else 0.0, rng, u),
          Voice(system, hz * 2 ** (d / 1200), c, rng, u, phase0=0.43)]  # fmt: skip
    st, resets, ms = run_engine(vs, [1, 0], 4.0)
    t = [loop_times(st[m], ms[m]) for m in range(2)]
    w = round(PROBE_S * FS)
    rows = []
    for k in range(2, 8):  # windows from 1 s to 4 s
        a, b = k * w, (k + 1) * w
        r, coh, ph = compare(t[1], t[0], a, b)
        rows.append({"ratio": r, "coherence": coh, "phase": ph,
                     "sync_error": sync_error(st[1][a:b], st[0][a:b], ms, 1, 0)})  # fmt: skip
    long = compare(t[1], t[0], 1.0 * FS, 4.0 * FS)
    return {"system": system, "range": rng, "detune": d, "c": c, "mutual": mutual, "hz": hz,
            "long": {"ratio": long[0], "coherence": long[1]}, "windows": rows}  # fmt: skip


def part_f():
    systems = [s for s in SYSTEMS if s[0] in ("lorenz", "rossler", "chua", "aizawa", "rucklidge")]
    jobs = [(s, r, u, d, c, mutual, hz) for s, r, u in systems for d in (0, 20, 100)
            for c in (0, 0.1, 0.2, 0.3, 0.5, 0.8) for mutual in (False, True)
            for hz in (A3, 880.0)]  # fmt: skip
    with ProcessPoolExecutor(8) as pool:
        rows = list(pool.map(probe_point, jobs, chunksize=4))
    save("f_probe", rows)


# -- g: figures and table -------------------------------------------------------------


def part_g():
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    rows = load("a_tongues")
    FIG.mkdir(parents=True, exist_ok=True)
    fig, axes = plt.subplots(3, 4, figsize=(13, 9), sharex=True, sharey=True)
    table = {}
    for ax, (s, r, u) in zip(axes.flat, SYSTEMS, strict=True):
        sel = [x for x in rows if x["system"] == s and x["range"] == r]
        grid = np.full((len(COUPLING), len(DETUNE)), np.nan)
        for x in sel:
            i, j = COUPLING.index(x["c"]), DETUNE.index(x["detune"])
            grid[i, j] = x["coherence"]
        cmap = plt.get_cmap("viridis").copy()
        cmap.set_bad("#d9d9d9")
        ax.imshow(np.ma.masked_invalid(grid), origin="lower", aspect="auto", cmap=cmap, vmin=0, vmax=1)
        for x in sel:
            j, i = DETUNE.index(x["detune"]), COUPLING.index(x["c"])
            if locked(x):
                ax.plot(j, i, "w.", ms=5)
            elif not math.isfinite(x["coherence"]):
                ax.plot(j, i, "x", color="#b2182b", ms=4)
        resets = sum(sum(x["resets"]) for x in sel)
        ax.set_title(label(s, r) + (f"  ({resets} resets)" if resets else ""), fontsize=9)
        lock_from, silent_from, step_from = {}, {}, {}
        for d in DETUNE:
            here = sorted((x for x in sel if x["detune"] == d), key=lambda x: x["c"])
            # the lowest c from which every larger grid knob keeps step (coherence ≥ 0.9)
            steady = None
            for x in reversed(here):
                if x["c"] == 0 or not (x["coherence"] >= LOCK_R):
                    break
                steady = x["c"]
            step_from[str(d)] = steady
            lock_from[str(d)] = next((x["c"] for x in here if x["c"] > 0 and locked(x)), None)
            silent_from[str(d)] = next((x["c"] for x in here if not math.isfinite(x["coherence"])), None)
        table[label(s, r)] = {"system": s, "range": r, "lock_from_c": lock_from,
                              "step_from_c": step_from, "silent_from_c": silent_from,
                              "safety_resets": resets}  # fmt: skip
    for ax in axes[-1]:
        ax.set_xticks(range(len(DETUNE)), [str(d) for d in DETUNE], fontsize=7)
        ax.set_xlabel("detuning Δ (cents)")
    for ax in axes[:, 0]:
        ax.set_yticks(range(len(COUPLING)), [str(c) for c in COUPLING], fontsize=7)
        ax.set_ylabel("coupling c (both)")
    fig.suptitle("Two voices pulling each other, A3. Colour: phase coherence; white dots: "
                 "locked; red crosses: both stop (amplitude death)", fontsize=11)  # fmt: skip
    fig.tight_layout()
    fig.savefig(FIG / "mutual-tongues.png", dpi=100)
    plt.close(fig)
    (DOCS / "mutual-tongues.json").write_text(json.dumps({
        "about": "Two voices of one system, A3 and A3 + Δ cents, both with coupling knob c "
                 "(lab/scripts/studies/mutual.py part a; ADR 0039; "
                 "docs/studies/mutual-coupling.md). lock_from_c: the lowest c > 0 of the grid "
                 "at which they lock (phase coherence ≥ 0.9 over 1.5 s and loop rates within "
                 "2 cents; null: no c ≤ 1). step_from_c: the lowest c from which every larger c of "
                 "the grid keeps phase coherence ≥ 0.9 (null: none; the steadier reading for "
                 "Lorenz, Chua and Rucklidge, whose loop counts are noisy). silent_from_c: the lowest c at which the loops "
                 "stop (amplitude death: both voices fall to a steady state and go silent). "
                 "safety_resets: total over the grid.",
        "coupling_grid": COUPLING, "detune_cents": DETUNE, "systems": table}, indent=1) + "\n")

    # c2: the scheme
    rows = load("c2_locked")
    fig, ax = plt.subplots(figsize=(6, 3.6))
    names = ["reference", "engine", "delayed", "chunk"]
    notes = sorted({x["note_hz"] for x in rows})
    for k, name in enumerate(names):
        ys = [next(x["common_cents"] for x in rows if x["scheme"] == name and x["note_hz"] == hz
                   and x["range"] == "route") for hz in notes]  # fmt: skip
        ax.bar(np.arange(len(notes)) + 0.2 * (k - 1.5), ys, 0.2,
               label={"reference": "reference (DOP853, 6-D)", "engine": "engine (joint RK4)",
                      "delayed": "one-sample delay", "chunk": "128-sample delay"}[name])  # fmt: skip
    ax.set_xticks(range(len(notes)), ["A3", "C6", "C7"])
    ax.axhline(0, color="k", lw=0.5)
    ax.set_ylabel("common pitch above A (cents)")
    ax.set_title("Rössler cycles 100 cents apart, c = 0.3: where they meet", fontsize=10)
    ax.legend(fontsize=7)
    fig.tight_layout()
    fig.savefig(FIG / "mutual-scheme.png", dpi=100)
    plt.close(fig)

    # b: common pitch
    rows = load("b_unequal")
    fig, ax = plt.subplots(figsize=(5.5, 4))
    for rng, mk in (("chaos", "o"), ("route", "s")):
        xs, ys = [], []
        for x in rows:
            if x["range"] == rng and locked(x):
                pred = x["ca"] ** 2 / (x["ca"] ** 2 + x["cb"] ** 2)
                hz = x["hz"][0]
                lam = cents(hz / A3) / x["detune"]
                xs.append(pred)
                ys.append(lam)
        ax.plot(xs, ys, mk, label=f"Rössler {rng}", alpha=0.7)
    ax.plot([0, 1], [0, 1], "k--", lw=0.8, label="c_A²/(c_A² + c_B²)")
    ax.set_xlabel("predicted share of the way A moves")
    ax.set_ylabel("measured: (common pitch − A) / Δ")
    ax.set_title("Where the common pitch lies (Δ = 50 cents)", fontsize=10)
    ax.legend(fontsize=8)
    fig.tight_layout()
    fig.savefig(FIG / "mutual-common-pitch.png", dpi=100)
    plt.close(fig)

    # d: ratios
    rows = load("d_ratios")
    fig, axes = plt.subplots(1, 3, figsize=(12, 3.6), sharey=True)
    for ax, d in zip(axes, (702, 1200, 1902), strict=True):
        for (s, r), mk in ((("rossler", "chaos"), "o-"), (("rossler", "route"), "s-"),
                           (("lorenz", "chaos"), "^-"), (("chua", "route"), "d-")):  # fmt: skip
            sel = sorted((x for x in rows if x["system"] == s and x["range"] == r and x["detune"] == d),
                         key=lambda x: x["c"])  # fmt: skip
            ax.plot([x["c"] for x in sel], [cents(x["ratio"]) for x in sel], mk, ms=3,
                    label=label(s, r))  # fmt: skip
        ax.axhline(d, color="k", lw=0.5, ls=":")
        ax.set_xlim(-0.02, 1.02)  # missing points: both voices stopped (amplitude death)
        ax.set_title({702: "a fifth apart", 1200: "an octave apart", 1902: "a twelfth apart"}[d], fontsize=10)
        ax.set_xlabel("coupling c (both)")
    axes[0].set_ylabel("measured interval B/A (cents); gaps: both stop")
    axes[0].legend(fontsize=7)
    fig.tight_layout()
    fig.savefig(FIG / "mutual-ratios.png", dpi=100)
    plt.close(fig)


def save(name, data):
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{name}.json").write_text(json.dumps(data, default=float))
    print(f"saved {name}", flush=True)


def load(name):
    return json.loads((OUT / f"{name}.json").read_text())


if __name__ == "__main__":
    parts = sys.argv[1:] or list("abcdefgh")
    for p in parts:
        print(f"part {p}", flush=True)
        globals()[f"part_{p}"]()
