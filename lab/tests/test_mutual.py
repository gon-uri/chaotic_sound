"""Drive loops: voices that drive each other (spec v0.9 §4.2 step 6, ADR 0039)."""

import numpy as np
import pytest
from scipy.integrate import solve_ivp

from chaotic_sound.blocks.dynamical import _rhs_any
from chaotic_sound.catalog import Catalog
from chaotic_sound.integrate import render_loop, render_tuned
from chaotic_sound.patch import Patch
from chaotic_sound.systems import get_system, list_systems

FS = 48_000


def loop_args(catalog: Catalog, names: list[str], u: float, dtaus: list[float], n: int):
    """Arguments of render_loop for members running ``names`` at knob ``u`` (constant)."""
    count = len(names)
    systems = [get_system(s) for s in names]
    entries = [catalog[s] for s in names]
    x = np.array([e.initial_condition for e in entries])
    p = np.zeros((count, max(len(s.param_names) for s in systems)))
    for m, s in enumerate(systems):
        p[m, : len(s.param_names)] = s.params_array()
    sid = np.array([list_systems().index(s) for s in names], dtype=np.int64)
    dims = np.full(count, 3, dtype=np.int64)
    mod = np.array([s.modulated_index for s in systems], dtype=np.int64)
    pv = np.array([np.full(n, float(e.param_value(u))) for e in entries])
    dt = np.array([np.full(n, d) for d in dtaus])
    h_max = np.array([e.h_max for e in entries])
    wrap = np.array([s.wrap_mask() for s in systems])
    lo = np.array([e.bounds_lo for e in entries])
    hi = np.array([e.bounds_hi for e in entries])
    return sid, dims, x, p, mod, pv, dt, h_max, wrap, lo, hi, x.copy()


def test_loop_kernel_without_coupling_is_the_plain_kernel(catalog: Catalog) -> None:
    """ε = 0 adds ±0 to every stage: each member's states equal render_tuned's (==)."""
    n = 3000
    names = ["lorenz", "rossler", "chua"]
    dtaus = [2.3 * catalog[s].h_max for s in names]  # three sub-steps for every member
    sid, dims, x, p, mod, pv, dt, h_max, wrap, lo, hi, x_reset = loop_args(
        catalog, names, 0.4, dtaus, n
    )
    out = np.empty((3, n, 3))
    zeros = np.zeros((3, n))
    ones = np.ones((3, n))
    resets = np.zeros(3, dtype=np.int64)
    ci = np.ones(3, dtype=np.int64)
    src = np.array([1, 2, 0], dtype=np.int64)
    render_loop(_rhs_any(), sid, dims, x.copy(), p.copy(), mod, pv, dt, h_max, wrap, lo, hi,
                x_reset, out, ci, src, zeros, ones, zeros, ones, resets)  # fmt: skip
    for m, name in enumerate(names):
        s = get_system(name)
        ref = np.empty((n, 3))
        render_tuned(s.rhs, x[m].copy(), p[m].copy(), mod[m], pv[m], dt[m], h_max[m], wrap[m],
                     lo[m], hi[m], x_reset[m], ref)  # fmt: skip
        np.testing.assert_array_equal(out[m], ref)
    assert resets.tolist() == [0, 0, 0]


@pytest.mark.parametrize(("names", "notes"), [(["rossler", "rossler"], [220.0, 223.0]),
                                              (["lorenz", "rossler"], [220.0, 330.0])])  # fmt: skip
def test_loop_kernel_is_rk4_of_the_joint_system(
    catalog: Catalog, names: list[str], notes: list[float]
) -> None:
    """Against DOP853 (rtol 1e-12) on the true six-dimensional system in real time.

    dx_m/dt = k_m·[F_m(x_m) + ε_m·e_c·(v★_m(x_src) − v_m)], v★ from the source's own value
    (no delay). Over 20 ms (4–7 loops, chaos has not yet amplified anything) the kernel
    agrees to 1e-5 of the bounding box: RK4's own global error at ≥ 256 steps per loop is
    up to 2e-6 here (measured with ε = 0), so the exchange adds no error of a larger order.
    """
    n = 960
    entries = [catalog[s] for s in names]
    systems = [get_system(s) for s in names]
    u = 0.5
    k = [float(e.period(u)) * f for e, f in zip(entries, notes, strict=True)]
    dtaus = [kk / FS for kk in k]
    sid, dims, x, p, mod, pv, dt, h_max, wrap, lo, hi, x_reset = loop_args(
        catalog, names, u, dtaus, n
    )
    for m in range(2):
        p[m, mod[m]] = pv[m, 0]
    ci = np.array([systems[m].variable_index(entries[m].default_coupling) for m in range(2)])
    src = np.array([1, 0], dtype=np.int64)
    var = [entries[m].default_coupling for m in range(2)]
    sc = [min(0.25 / float(entries[m].std(var[m], u)), 0.8 / float(entries[m].peak(var[m], u)))
          for m in range(2)]  # fmt: skip
    mu = [float(entries[m].mean(var[m], u)) for m in range(2)]
    bd = [1.2 * float(entries[m].peak(var[m], u)) for m in range(2)]
    eps = [20 * 0.5**2 / float(entries[m].period(u)) for m in range(2)]

    def vstar(m: int, xs: list[np.ndarray]) -> float:
        s = src[m]
        d = sc[s] * (xs[s][ci[s]] - mu[s])
        return mu[m] + float(np.clip(d / sc[m], -bd[m], bd[m]))

    def f(_t: float, y: np.ndarray) -> np.ndarray:
        xs = [y[:3], y[3:]]
        dy = np.empty(6)
        for m in range(2):
            out = np.empty(3)
            systems[m].rhs(xs[m], p[m], out)  # (padded rows: each RHS reads its own)
            out[ci[m]] += eps[m] * (vstar(m, xs) - xs[m][ci[m]])
            dy[3 * m : 3 * m + 3] = k[m] * out
        return dy

    t_end = n / FS
    ref = solve_ivp(f, (0, t_end), x.reshape(-1), method="DOP853", rtol=1e-12, atol=1e-12)
    out = np.empty((2, n, 3))
    resets = np.zeros(2, dtype=np.int64)
    full = lambda a: np.array([np.full(n, a[0]), np.full(n, a[1])])  # noqa: E731
    render_loop(_rhs_any(), sid, dims, x, p, mod, pv, dt, h_max, wrap, lo, hi, x_reset, out,
                ci, src, full(eps), full(sc), full(mu), full(bd), resets)  # fmt: skip
    for m in range(2):
        size = float(np.max(hi[m] - lo[m]))
        err = np.max(np.abs(out[m, -1] - ref.y[3 * m : 3 * m + 3, -1])) / size
        assert err < 1e-5, (names[m], err)


def pair(catalog: Catalog, a: dict, b: dict, *, loop: bool = True) -> Patch:
    p = Patch(catalog=catalog)
    p.add_block("dynamical", "a", **a)
    p.add_block("dynamical", "b", **b)
    p.add_block("sum", "mix")
    p.add_block("output", "out")
    p.connect("a.sync", "b.drive")
    if loop:
        p.connect("b.sync", "a.drive")
    p.connect("a.out", "mix.in")
    p.connect("b.out", "mix.in")
    p.connect("mix.out", "out.in")
    return p


def loop_rate(signal: np.ndarray) -> float:
    """Upward zero crossings per second over the signal (a sync output is centred)."""
    s = signal[:, 0]
    ups = np.flatnonzero((s[:-1] < 0) & (s[1:] >= 0))
    return (len(ups) - 1) / ((ups[-1] - ups[0]) / FS)


def test_two_detuned_voices_fall_into_step_between_their_notes(catalog: Catalog) -> None:
    """Huygens' clocks: Rössler at A3 and A3 + 30 cents beat when free; with each pulling
    the other (c = 0.3) they share one frequency between the two (ADR 0039)."""
    a, b = {"note": "A3", "tonality": 0.0}, {"note": "A3", "cents": 30, "tonality": 0.0}
    rates = []
    for loop in (False, True):
        p = pair(catalog, {**a, "coupling": 0.3}, {**b, "coupling": 0.3 if loop else 0.0},
                 loop=loop)  # fmt: skip
        p.render(seconds=3.0, block_size=512, taps=["a.sync", "b.sync"])
        tail = slice(FS, None)
        rates.append([loop_rate(p.last_taps[f"{v}.sync"][tail]) for v in "ab"])
        assert p.last_render is not None and set(p.last_render.safety_resets.values()) == {0}
    free, locked = rates
    assert free[1] / free[0] == pytest.approx(2 ** (30 / 1200), abs=2e-3)  # 30 cents apart
    assert locked[0] == pytest.approx(locked[1], rel=1e-3)  # one common frequency
    assert free[0] < locked[0] < free[1]  # between the two notes


def test_a_safety_reset_of_one_member_leaves_the_other_alone(catalog: Catalog) -> None:
    """Each member has its own bounds and reset (spec §4.2 step 8)."""
    p = pair(catalog, {"system": "lorenz"}, {"system": "lorenz", "cents": 5})
    a = p.blocks["a"]
    p.render(n_samples=10, block_size=10)
    a._x[:] = 1e9  # far outside the bounds: a resets on its next sample, b goes on
    p2 = p.blocks["b"]
    before = p2._x.copy()
    from chaotic_sound.blocks.dynamical import process_loop

    process_loop([a, p2], [1, 0], 4, [{}, {}])  # type: ignore[list-item]
    assert a.resets == 1 and p2.resets == 0
    assert np.all(np.isfinite(p2._x)) and not np.array_equal(p2._x, before)
