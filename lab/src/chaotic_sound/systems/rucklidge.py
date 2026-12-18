"""Rucklidge's model of double convection (1992).

A. M. Rucklidge reduced two-dimensional convection in a fluid layer with a vertical
magnetic field (or rotation) to three ODEs, in the spirit of Lorenz's model. x is the
amplitude of the convective roll, y its time integral and z the distortion of the mean
temperature. Values from dysts (commit 2a03f1ae7b06), class ``Rucklidge``.
"""

from numba import njit

from chaotic_sound.systems.base import SystemDef


@njit(cache=True)
def rucklidge_rhs(x, p, out):  # type: ignore[no-untyped-def]
    """Rucklidge RHS. ``p = (a, b)``; ``b`` is the thermal driving (a Rayleigh number)."""
    a, b = p[0], p[1]
    out[0] = -a * x[0] + b * x[1] - x[1] * x[2]
    out[1] = x[0]
    out[2] = -x[2] + x[1] * x[1]


RUCKLIDGE = SystemDef(
    name="rucklidge",
    display_name="Rucklidge",
    variables=("x", "y", "z"),
    param_names=("a", "b"),
    default_params=(2.0, 6.7),
    initial_condition=(1.9257158, 3.1923835, 5.7829655),
    modulated_param="b",
    # docs/studies/fifth-system-screening.md: below b ≈ 4.4 the pitch jumps an octave and
    # depends on the start; above b ≈ 7.6 the prominence of z falls under 0.3 and the engine
    # plays 7–12 semitones flat. Both ends are set by hand (ADR 0029).
    candidate_range=(4.6, 7.6),
    rhs=rucklidge_rhs,
    dysts_name="Rucklidge",
    period_hint=6.0721,
    default_coupling="y",
    equations_latex=(r"\dot x = -a x + b y - y z,\quad \dot y = x,\quad \dot z = -z + y^2"),
)
