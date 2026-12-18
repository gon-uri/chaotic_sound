"""Aizawa's attractor (Aizawa and Uezu 1982; Langford 1984): chaos on a broken torus.

The x–y plane rotates at the constant rate d around the z axis while z rises and falls; for
some parameters the motion lives on a torus, which folds and breaks into a strange
attractor shaped like a sphere pierced by a tube. Because the rotation rate is fixed, the
main period stays 2π/d over the whole knob. Values from dysts (commit 2a03f1ae7b06), class
``Aizawa``.
"""

from numba import njit

from chaotic_sound.systems.base import SystemDef


@njit(cache=True)
def aizawa_rhs(x, p, out):  # type: ignore[no-untyped-def]
    """Aizawa RHS. ``p = (a, b, c, d, e, f)``; ``e`` couples the height z to the radius."""
    a, b, c, d, e, f = p[0], p[1], p[2], p[3], p[4], p[5]
    xx = x[0] * x[0]
    yy = x[1] * x[1]
    z = x[2]
    out[0] = x[0] * z - b * x[0] - d * x[1]
    out[1] = d * x[0] + x[1] * z - b * x[1]
    out[2] = c + a * z - (z * z * z) / 3.0 - xx - yy - e * z * xx - e * z * yy + f * z * (xx * x[0])


AIZAWA = SystemDef(
    name="aizawa",
    display_name="Aizawa",
    variables=("x", "y", "z"),
    param_names=("a", "b", "c", "d", "e", "f"),
    default_params=(0.95, 0.7, 0.6, 3.5, 0.25, 0.1),
    initial_condition=(-0.78450179, -0.62887672, -0.17620268),
    modulated_param="e",
    candidate_range=(0.1, 0.3),
    rhs=aizawa_rhs,
    dysts_name="Aizawa",
    period_hint=2.5837,
    default_coupling="z",  # docs/studies/coupling.md: x and y lock only half the followers
    equations_latex=(
        r"\dot x = (z - b)\,x - d\,y,\quad \dot y = d\,x + (z - b)\,y,\quad"
        r" \dot z = c + a z - \tfrac{z^3}{3} - (x^2 + y^2)(1 + e z) + f z x^3"
    ),
)
