"""Moore–Spiegel oscillator (1966): a thermally excited model of a pulsating star.

D. W. Moore and E. A. Spiegel followed a parcel of gas in a star's outer layers: buoyancy
pushes it, a magnetic field (or rotation) pulls it back, and it trades heat with its
surroundings. The model is a third-order ODE for the parcel's height x; y is its velocity
and z (up to a factor a) its acceleration. Values from dysts (commit 2a03f1ae7b06), class
``MooreSpiegel``.
"""

from numba import njit

from chaotic_sound.systems.base import SystemDef


@njit(cache=True)
def moorespiegel_rhs(x, p, out):  # type: ignore[no-untyped-def]
    """Moore–Spiegel RHS. ``p = (a, b, eps)``; ``a`` scales the thermal forcing."""
    a, b, eps = p[0], p[1], p[2]
    out[0] = x[1]
    out[1] = a * x[2]
    out[2] = -x[2] + eps * x[1] - x[1] * (x[0] * x[0]) - b * x[0]


MOORESPIEGEL = SystemDef(
    name="moorespiegel",
    display_name="Moore–Spiegel",
    variables=("x", "y", "z"),
    param_names=("a", "b", "eps"),
    default_params=(10.0, 4.0, 9.0),
    initial_condition=(-3.4733266, 19.666962, -3.8262485),
    modulated_param="a",
    # ADR 0029: below a ≈ 7.5 the fundamental of x (P ≈ 1.45–1.65) sits next to the
    # analysis cut-off 0.25/P_ref (period 1.58), which biases the table P by up to 150 cents
    # (engine issue 5 of docs/studies/fifth-system-screening.md). The low end is set by hand.
    candidate_range=(7.5, 20.0),
    rhs=moorespiegel_rhs,
    dysts_name="MooreSpiegel",
    period_hint=1.2887,
    default_coupling="y",
    equations_latex=(
        r"\dot x = y,\quad \dot y = a z,\quad"
        r" \dot z = -z + \varepsilon y - y x^2 - b x"
    ),
)
