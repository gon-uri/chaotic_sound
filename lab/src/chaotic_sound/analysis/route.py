"""The route to chaos: section values, period-doubling landmarks and the route knob map.

A Dynamical box's ``range = "route"`` (spec v0.9 §4.2, ADR 0033) sweeps a system from a
period-1 limit cycle through its period-doubling cascade into chaos. This module finds where
that happens and how the knob should travel through it:

1. :func:`section_values` reads one value per loop of the attractor: the local maxima of
   the tuning variable above its mean (the same maxima :func:`mean_return_time` uses). A
   period-n orbit gives n distinct values; chaos gives a continuum.
2. :func:`count_distinct` counts them (values closer than a tolerance are one value).
3. :func:`scan_route` walks the route by continuation and records the count at each value;
   :func:`find_landmarks` locates the first, second and third doubling, the onset of chaos
   and a period-3 window, refined by bisection.
4. :func:`route_anchors` turns the landmarks into a monotone, piecewise-linear knob map
   u → p that gives period 1, period 2 and period 4 each a hand's worth of knob travel
   (the cascade's intervals shrink by Feigenbaum's δ ≈ 4.669, so a linear map would give
   period 4 a sliver).
5. :func:`section_return_time` is the period estimator the route uses: the mean time
   between upward crossings of the variable's mean (a Poincaré section crossed once per
   loop). It stays continuous across each doubling, where the period of the orbit doubles
   but the time of one loop does not.

Time units: system time, as everywhere in ``analysis``.
"""

from __future__ import annotations

import math
from collections.abc import Callable
from dataclasses import dataclass, field

import numpy as np
from numpy.typing import NDArray

from chaotic_sound.analysis.spectrum import section_return_time
from chaotic_sound.integrate import trajectory
from chaotic_sound.systems.base import SystemDef

MANY = 64
"""A count of distinct section values at or above this is reported as "many" (chaos)."""
CHAOS_COUNT = 32
"""Counts above this are chaos (a period-32 orbit is out of reach of any knob)."""

KNOB_FIRST_DOUBLING = 0.25
KNOB_SECOND_DOUBLING = 0.5
KNOB_THIRD_DOUBLING = 0.625
KNOB_CHAOS = 0.75
KNOB_WINDOW = (108 / 128, 116 / 128)
"""Knob positions of the anchors around a period-3 window (with its margins), on the
129-point grid so that the table holds the piecewise-linear map exactly."""
WINDOW_MARGIN = 0.15
"""Chaos kept on each side of a period-3 window, as a fraction of the window's width."""


def section_values(signal: NDArray[np.float64]) -> NDArray[np.float64]:
    """Local maxima of ``signal`` above its mean, refined by a parabola through 3 samples.

    Parameters
    ----------
    signal : float64[n]
        One variable sampled uniformly (any spacing; several samples per loop).

    Returns
    -------
    float64[m]
        One value per loop of the attractor, in time order.
    """
    s = np.asarray(signal, dtype=np.float64)
    mid = s[1:-1]
    k = np.flatnonzero((mid > s[:-2]) & (mid >= s[2:]) & (mid > s.mean())) + 1
    a, b, c = s[k - 1], s[k], s[k + 1]
    den = a - 2.0 * b + c
    with np.errstate(divide="ignore", invalid="ignore"):
        top = np.where(den < 0, b - 0.125 * (a - c) ** 2 / den, b)
    return np.asarray(top, dtype=np.float64)


def count_distinct(values: NDArray[np.float64], tolerance: float) -> int:
    """Count the clusters of ``values``: sorted neighbours closer than ``tolerance`` join.

    Capped at :data:`MANY`.
    """
    if values.size == 0:
        return 0
    v = np.sort(values)
    return min(MANY, 1 + int(np.count_nonzero(np.diff(v) > tolerance)))


@dataclass(frozen=True)
class RoutePoint:
    """The route at one parameter value (continuation state included)."""

    value: float
    bounded: bool
    count: int
    sections: NDArray[np.float64] = field(repr=False)
    loop_time: float
    """:func:`section_return_time` of the tuning variable (system time)."""
    x_end: NDArray[np.float64] = field(repr=False)


def route_point(
    system: SystemDef,
    value: float,
    x0: NDArray[np.float64],
    variable: str,
    loop: float,
    *,
    transient_loops: float = 300.0,
    record_loops: float = 256.0,
    samples_per_loop: int = 64,
    steps_per_loop: int = 256,
    tolerance: float = 2e-3,
    escape: float = 1e4,
) -> RoutePoint:
    """Integrate at ``value`` from ``x0`` and count the distinct section values.

    ``loop`` is the rough loop time (system time) that sets the step and the windows;
    ``tolerance`` is relative to the standard deviation of ``variable``.
    """
    params = system.params_array(**{system.modulated_param: value})
    dt = loop / samples_per_loop
    h = loop / steps_per_loop
    n_tr = math.ceil(transient_loops * samples_per_loop)
    n_rec = math.ceil(record_loops * samples_per_loop)
    tr, x = trajectory(system, params, x0, dt=dt, n_samples=n_tr, h_max=h)
    rec, x_end = trajectory(system, params, x, dt=dt, n_samples=n_rec, h_max=h)
    i = system.variable_index(variable)
    ok = bool(np.all(np.isfinite(tr)) and np.all(np.isfinite(rec)) and np.abs(rec).max() < escape)
    if not ok:
        return RoutePoint(value, False, 0, np.empty(0), math.nan, np.asarray(x0, float).copy())
    sig = rec[:, i]
    secs = section_values(sig)
    std = float(sig.std())
    count = count_distinct(secs, tolerance * std) if std > 0 else 1
    return RoutePoint(value, True, count, secs, section_return_time(sig, dt), x_end)


def scan_route(
    system: SystemDef,
    values: NDArray[np.float64],
    x0: NDArray[np.float64],
    variable: str,
    loop: float,
    **kwargs: float,
) -> list[RoutePoint]:
    """:func:`route_point` along ``values`` in the given order, by continuation."""
    out: list[RoutePoint] = []
    x = np.asarray(x0, dtype=np.float64).copy()
    for v in values:
        r = route_point(system, float(v), x, variable, loop, **kwargs)  # type: ignore[arg-type]
        out.append(r)
        if r.bounded:
            x = r.x_end.copy()
    return out


@dataclass(frozen=True)
class Landmarks:
    """Parameter values where the route changes character (in the route's direction)."""

    first_doubling: float
    second_doubling: float
    third_doubling: float
    chaos: float
    period3: tuple[float, float] | None
    """A period-3 window past the onset of chaos, (start, end) in the route's direction."""


def _bisect(
    lo: RoutePoint,
    hi_value: float,
    predicate: Callable[[RoutePoint], bool],
    refine: Callable[[float, NDArray[np.float64]], RoutePoint],
    iterations: int,
) -> float:
    """Find the first value (in the route's direction) where ``predicate`` holds.

    Bisection between ``lo`` (where it is false) and ``hi_value`` (where it is true).
    """
    a, b, xa = lo.value, hi_value, lo.x_end
    for _ in range(iterations):
        m = 0.5 * (a + b)
        r = refine(m, xa)
        if r.bounded and predicate(r):
            b = m
        else:
            a, xa = m, (r.x_end if r.bounded else xa)
    return 0.5 * (a + b)


def find_landmarks(
    system: SystemDef,
    scan: list[RoutePoint],
    variable: str,
    loop: float,
    *,
    iterations: int = 14,
    refine_transient_loops: float = 1500.0,
) -> Landmarks:
    """Locate the doublings, the onset of chaos and a period-3 window on a route scan.

    The scan must start in period 1 and walk toward chaos. Each landmark is the first scan
    value whose count reaches 2, 4, 8 or more than :data:`CHAOS_COUNT`, refined by bisection
    from the previous scan point's state with a long transient (near a doubling the orbit
    converges slowly). The period-3 window is the longest run of scan points past the onset
    with exactly 3 distinct values, widened by bisection on both sides.
    """
    if not scan or scan[0].count != 1:
        raise ValueError(f"{system.name}: the route must start on a period-1 orbit")

    def refine(v: float, x: NDArray[np.float64]) -> RoutePoint:
        return route_point(system, v, x, variable, loop, transient_loops=refine_transient_loops)

    def first(pred: Callable[[RoutePoint], bool], start: int = 0) -> int:
        for k in range(max(start, 1), len(scan)):
            if scan[k].bounded and pred(scan[k]):
                return k
        raise ValueError(f"{system.name}: the route never reaches that landmark")

    marks: list[float] = []
    preds: list[Callable[[RoutePoint], bool]] = [
        lambda r: r.count >= 2,
        lambda r: r.count >= 4,
        lambda r: r.count >= 8,
        lambda r: r.count > CHAOS_COUNT,
    ]
    k = 0
    for pred in preds:
        k = first(pred, k)
        marks.append(_bisect(scan[k - 1], scan[k].value, pred, refine, iterations))

    # Period-3 window: the longest run of exactly-3 points after the onset of chaos.
    best: tuple[int, int] | None = None
    i = k
    while i < len(scan):
        if scan[i].bounded and scan[i].count == 3:
            j = i
            while j + 1 < len(scan) and scan[j + 1].bounded and scan[j + 1].count == 3:
                j += 1
            if best is None or j - i > best[1] - best[0]:
                best = (i, j)
            i = j + 1
        else:
            i += 1
    window: tuple[float, float] | None = None
    if best is not None:
        a, b = best
        start = _bisect(scan[a - 1], scan[a].value, lambda r: r.count == 3, refine, iterations)
        if b + 1 < len(scan):
            end = _bisect(scan[b], scan[b + 1].value, lambda r: r.count != 3, refine, iterations)
        else:
            end = scan[b].value
        window = (start, end)
    return Landmarks(marks[0], marks[1], marks[2], marks[3], window)


def route_anchors(
    start: float, end: float, marks: Landmarks
) -> tuple[NDArray[np.float64], NDArray[np.float64]]:
    """Knob anchors ``(u, p)`` of the piecewise-linear route map (ADR 0033).

    Knob 0 is ``start`` (period 1), the first doubling sits at 0.25, the second at 0.5, the
    third at 0.625, the onset of chaos at 0.75 and knob 1 at ``end``. A period-3 window
    between the onset and the end gets the knob stretch :data:`KNOB_WINDOW`, with
    :data:`WINDOW_MARGIN` of chaos on each side. Every anchor is a multiple of 1/128.
    """
    u = [0.0, KNOB_FIRST_DOUBLING, KNOB_SECOND_DOUBLING, KNOB_THIRD_DOUBLING, KNOB_CHAOS]
    p = [start, marks.first_doubling, marks.second_doubling, marks.third_doubling, marks.chaos]
    if marks.period3 is not None:
        w0, w1 = marks.period3
        pad = WINDOW_MARGIN * (w1 - w0)
        u += list(KNOB_WINDOW)
        p += [w0 - pad, w1 + pad]
    u.append(1.0)
    p.append(end)
    pa = np.array(p, dtype=np.float64)
    steps = np.diff(pa)
    if not (np.all(steps > 0) or np.all(steps < 0)):
        raise ValueError(f"route anchors are not monotone: {p}")
    return np.array(u, dtype=np.float64), pa


def route_param_table(
    u_grid: NDArray[np.float64], anchors: tuple[NDArray[np.float64], NDArray[np.float64]]
) -> NDArray[np.float64]:
    """p(u) on ``u_grid``: linear interpolation between the anchors (exact at the nodes)."""
    ua, pa = anchors
    table = np.interp(u_grid, ua, pa)
    for uk, pk in zip(ua, pa, strict=True):  # the anchors themselves, bit for bit
        table[np.flatnonzero(u_grid == uk)] = pk
    return np.asarray(table, dtype=np.float64)
