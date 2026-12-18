"""Hindmarsh–Rose (1984): a bursting neuron (ADR 0038).

The standard three-variable form (Hindmarsh & Rose, *Proc. R. Soc. B* 221, 87, 1984)::

    x' = y − a x³ + b x² − z + I,   y' = c − d x² − y,   z' = r (s (x − x_R) − z)

x is the membrane potential, y a fast recovery current, z a slow adaptation current and I the
injected current; r ≪ 1 makes z slow, so the cell fires in bursts. The constants are the
textbook ones, with r = 0.006 (Hindmarsh and Rose's chaotic example). dysts' class
``HindmarshRose`` is another scaling (Marhl & Perc 2005), so this definition is checked
against a hand-coded reference in ``tests/test_systems.py`` instead of dysts.

The neuron serves the Chaos box only (``boxes``): its spikes slow down by one to two octaves
inside every burst, so it has no pitch to tune a voice to (``docs/studies/bursting.md``).
Its period is the mean interval between burst onsets (``period_method = "burst"``).
"""

from numba import njit

from chaotic_sound.systems.base import SystemDef


@njit(cache=True)
def hindmarshrose_rhs(x, p, out):  # type: ignore[no-untyped-def]
    """Hindmarsh–Rose RHS. ``p = (a, b, c, d, r, s, xR, I)``."""
    a, b, c, d, r, s, xr, i_ext = p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7]
    x0 = x[0]
    x2 = x0 * x0
    out[0] = x[1] - a * x2 * x0 + b * x2 - x[2] + i_ext
    out[1] = c - d * x2 - x[1]
    out[2] = r * (s * (x0 - xr) - x[2])


HINDMARSHROSE = SystemDef(
    name="hindmarshrose",
    display_name="Hindmarsh–Rose neuron",
    variables=("x", "y", "z"),
    param_names=("a", "b", "c", "d", "r", "s", "xR", "I"),
    default_params=(1.0, 3.0, 1.0, 5.0, 0.006, 4.0, -1.6, 3.25),
    initial_condition=(-0.87598141, -3.01604021, 3.18474763),  # on the attractor
    modulated_param="I",
    candidate_range=(2.6, 3.6),
    rhs=hindmarshrose_rhs,
    dysts_name="",
    period_hint=15.0,
    default_coupling="y",  # docs/studies/bursting.md Q6: locks bursts and spikes from κ = 1
    equations_latex=(
        r"\dot x = y - a x^3 + b x^2 - z + I,\quad \dot y = c - d x^2 - y,\quad "
        r"\dot z = r\,\bigl(s\,(x - x_R) - z\bigr)"
    ),
    boxes=("chaos",),
    period_method="burst",
    period_observable="x",
)
