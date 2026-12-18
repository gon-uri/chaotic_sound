"""Definition of a dynamical system as used by the engine (architecture layer 1).

A system is an autonomous ODE ``dx/dτ = F(x; p)`` in its own time units τ ("system time").
Forced systems are written autonomously with an explicit phase variable (e.g. Duffing's
drive phase ``z' = ω``), listed in :attr:`SystemDef.phase_indices` so engines can wrap it
modulo 2π.

The right-hand side is a numba ``@njit`` function with the uniform signature::

    rhs(x: float64[:], p: float64[:], out: float64[:]) -> None

which writes ``F(x; p)`` into ``out`` without allocating. ``p`` is ordered as
:attr:`SystemDef.param_names`.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

import numpy as np
from numpy.typing import NDArray

BOXES = ("dynamical", "chaos")
"""Box types that run a system (spec v0.9 §7 ``boxes``, ADR 0038)."""

RhsFunc = Callable[[NDArray[np.float64], NDArray[np.float64], NDArray[np.float64]], None]
"""Type of a system right-hand side; in practice a numba dispatcher."""


@dataclass(frozen=True)
class SystemDef:
    """Static description of one dynamical system.

    Parameters
    ----------
    name
        Registry key, lowercase ASCII (e.g. ``"rossler"``).
    display_name
        Human-readable name (e.g. ``"Rössler"``).
    variables
        Names of the state variables, in state-vector order.
    param_names
        Names of the parameters, in the order the RHS reads them from ``p``.
    default_params
        Default parameter values (from dysts), same order as ``param_names``.
    initial_condition
        A point on (or very near) the attractor at the default parameters (from dysts).
    modulated_param
        Name of the one parameter users can move in v1 (spec §7).
    candidate_range
        Wide interval ``(lo, hi)`` of the modulated parameter that the lab sweeps when
        searching for the chaotic range. Not used by the engine.
    rhs
        The numba-compiled right-hand side (see module docstring).
    dysts_name
        Class name of the same system in dysts, used by the tests and the catalog builder;
        ``""`` when dysts has no class with the same equations (Hindmarsh–Rose: dysts uses
        another scaling, ADR 0038).
    period_hint
        Rough time scale in system time (dysts' ``period`` estimate). The lab uses it only to
        choose step sizes and analysis windows before measuring the real period.
    phase_indices
        Indices of variables that are angles (wrapped modulo 2π, never heard).
    drive_frequency_param
        For forced systems, the parameter holding the angular drive frequency ω (in rad per
        unit of system time); the characteristic period is then exactly ``2π/ω``.
    default_coupling
        The variable a Dynamical box couples through by default (spec §4.2 step 6): chosen by
        ``docs/studies/coupling.md`` and copied into the catalog as ``default_coupling``.
    equations_latex
        The equations in LaTeX (KaTeX-compatible), for documentation and the Learn-more page.
    route_interval
        ``(start, end)`` of the modulated parameter for the route to chaos (spec §4.2
        ``range = "route"``, ADR 0033): ``start`` is a period-1 limit cycle a little before
        the first period doubling, ``end`` lies inside chaos. ``end`` may be below ``start``
        (the cascade then runs downward in the parameter). ``None``: the system has no clean
        period-doubling cascade and no route (``docs/studies/route-to-chaos.md``).
    boxes
        The boxes that may run the system (spec v0.9 §7 ``boxes``, ADR 0038): a subset of
        :data:`BOXES`, copied into the catalog. ``None`` (every system before ADR 0038): all
        of them, and the catalog entry has no ``boxes`` field.
    period_method
        Forces the catalog builder's period method (ADR 0010, ADR 0038) instead of letting it
        choose from the spectrum: ``"burst"`` for a bursting neuron, whose P is the mean
        interval between burst onsets (:mod:`chaotic_sound.analysis.bursts`). ``None``: the
        builder chooses (drive, peak centroid or return time).
    period_observable
        With ``period_method``: the variable P is measured on (a burster's membrane potential).
    """

    name: str
    display_name: str
    variables: tuple[str, ...]
    param_names: tuple[str, ...]
    default_params: tuple[float, ...]
    initial_condition: tuple[float, ...]
    modulated_param: str
    candidate_range: tuple[float, float]
    rhs: Any  # numba dispatcher implementing RhsFunc
    dysts_name: str
    period_hint: float
    phase_indices: tuple[int, ...] = ()
    drive_frequency_param: str | None = None
    default_coupling: str | None = None
    equations_latex: str = ""
    route_interval: tuple[float, float] | None = None
    boxes: tuple[str, ...] | None = None
    period_method: str | None = None
    period_observable: str | None = None
    notes: str = field(default="", compare=False)

    def __post_init__(self) -> None:
        if len(self.param_names) != len(self.default_params):
            raise ValueError(f"{self.name}: param_names and default_params differ in length")
        if len(self.variables) != len(self.initial_condition):
            raise ValueError(f"{self.name}: variables and initial_condition differ in length")
        if self.modulated_param not in self.param_names:
            raise ValueError(f"{self.name}: unknown modulated_param {self.modulated_param!r}")
        if self.default_coupling is not None and self.default_coupling not in self.audio_variables:
            raise ValueError(f"{self.name}: default_coupling must be an audible variable")
        if self.boxes is not None and (not self.boxes or not set(self.boxes) <= set(BOXES)):
            raise ValueError(f"{self.name}: boxes must be a non-empty subset of {BOXES}")
        if (self.period_method is None) != (self.period_observable is None):
            raise ValueError(f"{self.name}: period_method and period_observable go together")
        if self.period_observable is not None and self.period_observable not in self.variables:
            raise ValueError(f"{self.name}: unknown period_observable {self.period_observable!r}")
        lo, hi = self.candidate_range
        if not lo < self.default_value < hi:
            raise ValueError(f"{self.name}: default value must lie inside candidate_range")

    def serves(self, box: str) -> bool:
        """Whether a box of type ``box`` (``"dynamical"`` or ``"chaos"``) may run the system."""
        return self.boxes is None or box in self.boxes

    @property
    def dim(self) -> int:
        """Number of state variables."""
        return len(self.variables)

    @property
    def modulated_index(self) -> int:
        """Index of the modulated parameter in the parameter vector."""
        return self.param_names.index(self.modulated_param)

    @property
    def default_value(self) -> float:
        """Default value of the modulated parameter."""
        return self.default_params[self.param_names.index(self.modulated_param)]

    @property
    def audio_variables(self) -> tuple[str, ...]:
        """Variables that can be heard (all except phase variables)."""
        return tuple(v for i, v in enumerate(self.variables) if i not in self.phase_indices)

    @property
    def coupled_variable(self) -> str:
        """The default coupled variable (``default_coupling``); a new system must choose one."""
        if self.default_coupling is None:
            raise ValueError(f"{self.name}: no default_coupling (see docs/studies/coupling.md)")
        return self.default_coupling

    def variable_index(self, name: str) -> int:
        """Index of a state variable by name."""
        try:
            return self.variables.index(name)
        except ValueError:
            raise KeyError(f"{self.name} has no variable {name!r}") from None

    def params_array(self, **overrides: float) -> NDArray[np.float64]:
        """Parameter vector with optional overrides by name.

        Examples
        --------
        >>> from chaotic_sound.systems import get_system
        >>> get_system("lorenz").params_array(rho=35.0)
        array([10.   , 35.   ,  2.667])
        """
        values = dict(zip(self.param_names, self.default_params, strict=True))
        for key, value in overrides.items():
            if key not in values:
                raise KeyError(f"{self.name} has no parameter {key!r}")
            values[key] = float(value)
        return np.array([values[k] for k in self.param_names], dtype=np.float64)

    def initial_state(self) -> NDArray[np.float64]:
        """Return the initial condition as a fresh float64 array."""
        return np.array(self.initial_condition, dtype=np.float64)

    def wrap_mask(self) -> NDArray[np.bool_]:
        """Boolean mask of phase variables, for the integration kernels."""
        mask = np.zeros(self.dim, dtype=np.bool_)
        mask[list(self.phase_indices)] = True
        return mask

    def drive_period(self, params: NDArray[np.float64] | None = None) -> float | None:
        """Exact period ``2π/ω`` of the drive for forced systems, else ``None``."""
        if self.drive_frequency_param is None:
            return None
        p = self.params_array() if params is None else params
        omega = float(p[self.param_names.index(self.drive_frequency_param)])
        return 2.0 * np.pi / omega
