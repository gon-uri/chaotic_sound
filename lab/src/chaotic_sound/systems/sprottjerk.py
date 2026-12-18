"""Sprott's simplest dissipative chaotic flow (1997): the jerk equation x''' = −μx'' + x'² − x.

J. C. Sprott searched by computer for the algebraically simplest autonomous ODE with a
strange attractor. Written as a first-order system, x is the position, y = x' the velocity
and z = x'' the acceleration; the third derivative ("jerk") has a single quadratic term.
Values from dysts (commit 2a03f1ae7b06), class ``SprottJerk``.
"""

from numba import njit

from chaotic_sound.systems.base import SystemDef


@njit(cache=True)
def sprottjerk_rhs(x, p, out):  # type: ignore[no-untyped-def]
    """Sprott jerk RHS. ``p = (mu,)``; ``mu`` is the damping of the acceleration."""
    mu = p[0]
    out[0] = x[1]
    out[1] = x[2]
    out[2] = -x[0] + x[1] * x[1] - mu * x[2]


SPROTTJERK = SystemDef(
    name="sprottjerk",
    display_name="Sprott's jerk",
    variables=("x", "y", "z"),
    param_names=("mu",),
    default_params=(2.017,),
    initial_condition=(-0.54106056, 0.59383201, 0.45127217),
    modulated_param="mu",
    # Chaos lives only in a thin band: below μ ≈ 2.0167 orbits escape to infinity (a
    # boundary crisis), above μ ≈ 2.055 the flow is periodic. The wide candidate range is on
    # purpose (ADR 0029): the builder keeps 3 % of its width (0.009) away from the escape,
    # so the knob starts at 2.026. With (2.016, 2.1) it started at 2.0196, and a square
    # modulator on the knob took safety resets (2 in 8 s at A1).
    candidate_range=(2.0, 2.3),
    route_interval=(2.16, 2.0265),  # ADR 0033: the cascade runs downward in μ
    rhs=sprottjerk_rhs,
    dysts_name="SprottJerk",
    period_hint=11.921,
    default_coupling="y",
    equations_latex=r"\dot x = y,\quad \dot y = z,\quad \dot z = -x + y^2 - \mu z",
)
