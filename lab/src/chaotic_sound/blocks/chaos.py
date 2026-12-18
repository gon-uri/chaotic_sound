"""Chaos box: a slow attractor as three modulators and a Poincaré-section clock.

Spec §4.12, ADR 0021. The ODE runs exactly as in a Dynamical box (same integration, safety
resets and seeding, spec §4.2 steps 6, 8, 9), at the time scale k = P(u)/T, so that one
characteristic loop takes T = ``period_s`` seconds whatever the parameter does. Each state
variable becomes a control in [0, 1] (0.5 is its mean); the gate is high while the
``section`` variable is above the ``threshold`` plane.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

import numpy as np

from chaotic_sound.blocks.base import (
    Block,
    BlockContext,
    BlockParams,
    Port,
    Signal,
    SignalType,
    _check_unit,
    check_signal,
)
from chaotic_sound.blocks.dynamical import SEED_LIMIT, seeded_initial_state
from chaotic_sound.catalog import CatalogEntry
from chaotic_sound.dsp import (
    CHAOS_HYSTERESIS,
    CHAOS_PERIOD_MAX,
    CHAOS_PERIOD_MIN,
    chaos_output,
    chaos_phase_output,
    chaos_slew_coefficient,
    one_pole,
    schmitt_gate,
)
from chaotic_sound.integrate import render_tuned
from chaotic_sound.rng import stable_seed
from chaotic_sound.systems import SYSTEMS, get_system

CHAOS_VARIABLES = ("x", "y", "z")
"""The Chaos box's outputs, one per state variable (every v1 system has x, y and z)."""


@dataclass(frozen=True)
class ChaosParams(BlockParams):
    """Settings and knobs of a Chaos box (spec §4.12 table).

    ``param`` defaults to ``None``, meaning the catalog's ``u_default``.
    """

    system: str = "lorenz"
    period_s: float = 1.0
    param: float | None = None
    section: str = "x"
    threshold: float = 0.5
    seed: int | None = None

    def __post_init__(self) -> None:
        self.check_types()
        if self.system not in SYSTEMS:
            raise ValueError(f"unknown system {self.system!r}; available: {sorted(SYSTEMS)}")
        if not SYSTEMS[self.system].serves("chaos"):  # spec v0.9 §7 `boxes`, ADR 0038
            raise ValueError(f"{self.system} does not run in a Chaos box (its catalog `boxes`)")
        if not CHAOS_PERIOD_MIN <= self.period_s <= CHAOS_PERIOD_MAX:
            raise ValueError(
                f"period_s must be in [{CHAOS_PERIOD_MIN}, {CHAOS_PERIOD_MAX}], got {self.period_s}"
            )
        variables = get_system(self.system).variables
        if self.section not in variables:
            raise ValueError(f"section {self.section!r} is not a variable of {self.system}")
        if self.param is not None:
            _check_unit("param", self.param)
        _check_unit("threshold", self.threshold)
        if self.seed is not None and not 0 <= self.seed < SEED_LIMIT:
            raise ValueError(f"seed must be in [0, 2**31), got {self.seed}")


class Chaos(Block):
    """A chaotic system running at a loop every ``period_s`` seconds (spec §4.12).

    Outputs ``x``, ``y``, ``z``: clip(0.5 + 0.5·(v − μ_v(u))/π_v(u), 0, 1) with the catalog's
    mean and robust peak tables (a phase variable comes out as phase/2π). ``gate``: 1 while
    the ``section`` output is at or above ``threshold`` (it falls 0.01 below it).
    """

    type_name = "chaos"
    Params = ChaosParams
    INPUTS = (Port("param", SignalType.CONTROL),)
    OUTPUTS = (
        Port("x", SignalType.CONTROL),
        Port("y", SignalType.CONTROL),
        Port("z", SignalType.CONTROL),
        Port("gate", SignalType.CONTROL),
    )
    params: ChaosParams

    def __init__(
        self, block_id: str, *, context: BlockContext | None = None, **params: Any
    ) -> None:
        super().__init__(block_id, context=context, **params)
        p = self.params
        self.system = get_system(p.system)
        if tuple(self.system.variables) != CHAOS_VARIABLES:
            raise ValueError(f"chaos '{block_id}': {p.system} does not have variables x, y, z")
        self.entry: CatalogEntry = self.context.require_catalog()[p.system]
        self.entry.check_against(self.system)
        self.knob_param = self.entry.u_default if p.param is None else float(p.param)
        self.seed = stable_seed(block_id) if p.seed is None else p.seed
        self.resets = 0

    def initial_state(self) -> np.ndarray:
        """Catalog initial condition plus the seeded perturbation (spec §4.2 step 9)."""
        return seeded_initial_state(self.system, self.entry, self.seed)

    def reset(self, sample_rate: float) -> None:
        """Restart at t = 0 from the seeded initial condition, gate low."""
        self.sample_rate = float(sample_rate)
        self._x = self.initial_state()
        self._x_reset = self._x.copy()
        self._p = self.system.params_array()
        self._wrap = self.system.wrap_mask()
        self._alpha = chaos_slew_coefficient(self.params.period_s, self.sample_rate)
        self._u_state: np.ndarray | None = None  # starts at the first control value
        self._gate_state = np.zeros(1)
        self.resets = 0

    def process(self, n: int, inputs: Mapping[str, Signal | None]) -> dict[str, Signal]:
        """Next ``n`` samples of ``x``, ``y``, ``z`` and ``gate`` (spec §4.12 steps 1–5)."""
        if n == 0:
            return {name: np.zeros(0) for name in (*CHAOS_VARIABLES, "gate")}
        u_in = check_signal("param", inputs.get("param"), n)
        u_raw = np.full(n, self.knob_param) if u_in is None else np.ascontiguousarray(u_in)
        if self._u_state is None:
            self._u_state = np.array([u_raw[0]])
        u = np.empty(n)
        one_pole(u_raw, self._u_state, self._alpha, u)

        entry, system = self.entry, self.system
        p_values = entry.param_value(u)
        dtau = (entry.period(u) / self.params.period_s) / self.sample_rate
        traj = np.empty((n, system.dim))
        self.resets += int(
            render_tuned(
                system.rhs, self._x, self._p, system.modulated_index, p_values, dtau,
                entry.h_max, self._wrap, entry.bounds_lo, entry.bounds_hi, self._x_reset, traj,
            )
        )  # fmt: skip

        out: dict[str, Signal] = {}
        for j, name in enumerate(CHAOS_VARIABLES):
            v = traj[:, j]
            if j in system.phase_indices:
                out[name] = chaos_phase_output(v)
            else:
                out[name] = chaos_output(v, entry.mean(name, u), entry.peak(name, u))
        gate = np.empty(n)
        schmitt_gate(out[self.params.section], self.params.threshold, CHAOS_HYSTERESIS,
                     self._gate_state, gate)  # fmt: skip
        out["gate"] = gate
        self.last_u = u
        return out

    def diagnostics(self) -> dict[str, int]:
        """Safety resets of the ODE (spec §4.2 step 8)."""
        return {"safety_resets": self.resets}
