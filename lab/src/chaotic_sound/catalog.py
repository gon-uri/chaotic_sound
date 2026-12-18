"""The system catalog: generated tables that engines need to tune and normalize a system.

The catalog (``catalog/systems.json``, ADR 0003) is the contract between the lab and every
engine. Per system it holds:

- the modulated parameter's range ``[p_min, p_max]`` (the knob u ∈ [0, 1] maps onto it);
- on a grid of u values: the system's characteristic period P(u) (system time), and for each
  audible variable its mean μ(u), standard deviation σ(u) and robust peak π(u) (the 99.9th
  percentile of |x − μ|);
- the integration resolution ``h_max``, a safety bounding box and the initial condition;
- (spec v0.9, ADR 0033) for systems with a period-doubling cascade, a ``route`` object: the
  same kind of tables for the route to chaos, on their own u grid, with a monotone table
  p(u) instead of the linear map, and the knob positions of the route's landmarks.

This module only reads, writes and interpolates catalogs; producing one is the job of
:mod:`chaotic_sound.analysis.catalog_builder`.
"""

from __future__ import annotations

import json
import os
from dataclasses import dataclass, field
from functools import cache
from pathlib import Path
from typing import Any

import numpy as np
from numpy.typing import ArrayLike, NDArray

CATALOG_FORMAT = "chaotic-sound-catalog"
CATALOG_VERSION = 2
CATALOG_ENV_VAR = "CHAOTIC_SOUND_CATALOG"

PeriodMethod = str
"""How P was obtained: ``"peak_centroid"``, ``"return_time"`` or ``"drive"`` (ADR 0010),
``"section_return_time"`` (a route, ADR 0033) or ``"burst"`` (a bursting neuron, ADR 0038)."""


def _arr(values: ArrayLike) -> NDArray[np.float64]:
    return np.asarray(values, dtype=np.float64)


@dataclass(frozen=True)
class ObservableTable:
    """Normalization tables of one audible variable, on the entry's u grid.

    Attributes
    ----------
    mean, std
        Mean μ(u) and standard deviation σ(u) of the variable.
    peak
        Robust peak π(u): the 99.9th percentile of ``|x − μ|``. Used to keep spiky signals
        (high crest factor) below the clipper (spec §4.2 step 6).
    prominence
        Fraction of the variable's power in its own spectral peak (informative: how pitched
        it sounds; e.g. Lorenz z ≈ 0.4 but Lorenz x ≈ 0.03).
    """

    mean: NDArray[np.float64]
    std: NDArray[np.float64]
    peak: NDArray[np.float64]
    prominence: NDArray[np.float64]

    def to_dict(self) -> dict[str, Any]:
        """JSON-ready representation."""
        return {
            "mean": self.mean.tolist(),
            "std": self.std.tolist(),
            "peak": self.peak.tolist(),
            "prominence": self.prominence.tolist(),
        }

    @classmethod
    def from_dict(cls, d: dict[str, Any]) -> ObservableTable:
        """Inverse of :meth:`to_dict`."""
        return cls(
            mean=_arr(d["mean"]),
            std=_arr(d["std"]),
            peak=_arr(d["peak"]),
            prominence=_arr(d["prominence"]),
        )


RANGES = ("chaos", "route")
"""Values of a Dynamical box's ``range`` setting (spec §4.2, ADR 0033)."""


@dataclass(frozen=True)
class RouteTables:
    """The route to chaos of one system (spec v0.9 §4.2 and §7, ADR 0033).

    The knob u ∈ [0, 1] maps onto the parameter through ``p_table`` (monotone, interpolated
    linearly on ``u_grid``) instead of the chaotic range's linear map. Knob 0 is a period-1
    limit cycle, knob 1 lies inside chaos. Every other table plays the role of the entry's
    own table of the same name.
    """

    u_grid: NDArray[np.float64]
    p_table: NDArray[np.float64]
    """p(u) on ``u_grid``: strictly monotone (increasing or decreasing)."""
    u_default: float
    period_table: NDArray[np.float64]
    period_method: PeriodMethod
    period_observable: str
    observables: dict[str, ObservableTable]
    h_max: float
    steps_per_period: int
    bounds_lo: NDArray[np.float64]
    bounds_hi: NDArray[np.float64]
    initial_condition: NDArray[np.float64]
    landmarks: dict[str, Any]
    """Knob positions ``u`` and parameter values ``p`` of ``first_doubling``,
    ``second_doubling``, ``third_doubling``, ``chaos`` and (when inside) ``period3``, whose
    ``u`` and ``p`` are ``[start, end]`` pairs."""
    info: dict[str, Any] = field(default_factory=dict, compare=False)

    def to_dict(self) -> dict[str, Any]:
        """JSON-ready representation."""
        return {
            "u_grid": self.u_grid.tolist(),
            "p": self.p_table.tolist(),
            "u_default": self.u_default,
            "period": self.period_table.tolist(),
            "period_method": self.period_method,
            "period_observable": self.period_observable,
            "observables": {k: v.to_dict() for k, v in self.observables.items()},
            "h_max": self.h_max,
            "steps_per_period": self.steps_per_period,
            "bounds": {"lo": self.bounds_lo.tolist(), "hi": self.bounds_hi.tolist()},
            "initial_condition": self.initial_condition.tolist(),
            "landmarks": self.landmarks,
            "info": self.info,
        }

    @classmethod
    def from_dict(cls, d: dict[str, Any]) -> RouteTables:
        """Inverse of :meth:`to_dict`."""
        return cls(
            u_grid=_arr(d["u_grid"]),
            p_table=_arr(d["p"]),
            u_default=float(d["u_default"]),
            period_table=_arr(d["period"]),
            period_method=str(d["period_method"]),
            period_observable=str(d["period_observable"]),
            observables={k: ObservableTable.from_dict(v) for k, v in d["observables"].items()},
            h_max=float(d["h_max"]),
            steps_per_period=int(d["steps_per_period"]),
            bounds_lo=_arr(d["bounds"]["lo"]),
            bounds_hi=_arr(d["bounds"]["hi"]),
            initial_condition=_arr(d["initial_condition"]),
            landmarks=dict(d["landmarks"]),
            info=dict(d.get("info", {})),
        )


@dataclass(frozen=True)
class CatalogEntry:
    """Everything an engine needs to run one system (spec §4.2)."""

    name: str
    param: str
    p_min: float
    p_max: float
    p_default: float
    """Default parameter value (the knob's default position); may differ from dysts' value."""
    p_reference: float
    """The dysts parameter value the analysis started from (informative)."""
    u_grid: NDArray[np.float64]
    period_table: NDArray[np.float64]
    """Characteristic period P(u) of the system on ``u_grid`` (system time)."""
    period_method: PeriodMethod
    period_observable: str
    """Variable on which P was measured (the most pitched one)."""
    observables: dict[str, ObservableTable]
    default_observable: str
    default_coupling: str
    """The variable a Dynamical box couples through by default (spec §4.2 step 6, §7)."""
    h_max: float
    steps_per_period: int
    bounds_lo: NDArray[np.float64]
    bounds_hi: NDArray[np.float64]
    initial_condition: NDArray[np.float64]
    info: dict[str, Any] = field(default_factory=dict, compare=False)
    route: RouteTables | None = None
    """The route to chaos (ADR 0033), or ``None`` for a system without one."""
    boxes: tuple[str, ...] | None = None
    """The boxes that may run the system (spec v0.9 §7, ADR 0038), e.g. ``("chaos",)``;
    ``None`` (no field in the JSON): every box. Copied from ``SystemDef.boxes``."""
    param_table: NDArray[np.float64] | None = field(default=None, compare=False)
    """Only in the view :meth:`for_range` returns for the route: p(u) on ``u_grid``."""
    knob_default: float | None = field(default=None, compare=False)
    """Only in the route view: the knob's default position (else derived from p_default)."""

    @property
    def u_default(self) -> float:
        """Knob position of the default parameter value."""
        if self.knob_default is not None:
            return self.knob_default
        return (self.p_default - self.p_min) / (self.p_max - self.p_min)

    def param_value(self, u: ArrayLike) -> NDArray[np.float64]:
        """Map knob values u ∈ [0, 1] onto the parameter (spec §4.2 step 4).

        Linearly onto [p_min, p_max]; in the route view, by interpolating ``param_table``.
        """
        if self.param_table is not None:
            return self._interp(u, self.param_table)
        return self.p_min + np.clip(_arr(u), 0.0, 1.0) * (self.p_max - self.p_min)

    def for_range(self, range_name: str) -> CatalogEntry:
        """Return the tables a Dynamical box plays with ``range = range_name`` (spec §4.2).

        ``"chaos"``, or ``"route"`` for a system without a route, is this entry itself.
        ``"route"`` gives a view whose tables, knob map, ``h_max``, bounds, initial condition
        and default knob are the route's; the name, parameter, default observable and default
        coupling stay the entry's.
        """
        if range_name not in RANGES:
            raise ValueError(f"range must be one of {RANGES}, got {range_name!r}")
        r = self.route
        if range_name == "chaos" or r is None:
            return self
        p0 = float(np.interp(r.u_default, r.u_grid, r.p_table))
        return CatalogEntry(
            name=self.name,
            param=self.param,
            p_min=float(np.min(r.p_table)),
            p_max=float(np.max(r.p_table)),
            p_default=p0,
            p_reference=self.p_reference,
            u_grid=r.u_grid,
            period_table=r.period_table,
            period_method=r.period_method,
            period_observable=r.period_observable,
            observables=r.observables,
            default_observable=self.default_observable,
            default_coupling=self.default_coupling,
            h_max=r.h_max,
            steps_per_period=r.steps_per_period,
            bounds_lo=r.bounds_lo,
            bounds_hi=r.bounds_hi,
            initial_condition=r.initial_condition,
            info=r.info,
            boxes=self.boxes,
            param_table=r.p_table,
            knob_default=r.u_default,
        )

    def _interp(self, u: ArrayLike, table: NDArray[np.float64]) -> NDArray[np.float64]:
        return np.interp(np.clip(_arr(u), 0.0, 1.0), self.u_grid, table)

    def period(self, u: ArrayLike) -> NDArray[np.float64]:
        """P(u), linearly interpolated in u (system time). Used whatever variable is heard."""
        return self._interp(u, self.period_table)

    def mean(self, observable: str, u: ArrayLike) -> NDArray[np.float64]:
        """μ(u) of ``observable``."""
        return self._interp(u, self.observables[observable].mean)

    def std(self, observable: str, u: ArrayLike) -> NDArray[np.float64]:
        """σ(u) of ``observable``."""
        return self._interp(u, self.observables[observable].std)

    def peak(self, observable: str, u: ArrayLike) -> NDArray[np.float64]:
        """π(u) of ``observable`` (99.9th percentile of |x − μ|)."""
        return self._interp(u, self.observables[observable].peak)

    def check_against(self, system: Any) -> None:
        """Raise ``ValueError`` if this entry does not fit ``system`` (a ``SystemDef``)."""
        problems = []
        dim = len(system.variables)
        for name, arr in (("bounds_lo", self.bounds_lo), ("bounds_hi", self.bounds_hi),
                          ("initial_condition", self.initial_condition)):  # fmt: skip
            if arr.shape != (dim,):
                problems.append(f"{name} has shape {arr.shape}, expected ({dim},)")
        if self.param != system.modulated_param:
            problems.append(f"param {self.param!r} != {system.modulated_param!r}")
        if set(self.observables) != set(system.audio_variables):
            problems.append(f"observables {sorted(self.observables)} != {system.audio_variables}")
        if self.default_observable not in self.observables:
            problems.append(f"default observable {self.default_observable!r} has no table")
        if self.boxes != getattr(system, "boxes", None):
            problems.append(f"boxes {self.boxes} != the system's {system.boxes}")
        if self.default_coupling not in self.observables:
            problems.append(f"default coupling {self.default_coupling!r} is not audible")
        g = self.u_grid
        if g.size < 2 or g[0] != 0.0 or g[-1] != 1.0 or np.any(np.diff(g) <= 0):
            problems.append("u_grid must increase strictly from 0 to 1")
        tables = [self.period_table] + [
            a for t in self.observables.values() for a in (t.mean, t.std, t.peak, t.prominence)
        ]
        if any(t.shape != g.shape for t in tables):
            problems.append("a table does not match u_grid")
        # Level normalization divides by σ and π: they must be finite and positive.
        for name, t in self.observables.items():
            if not (
                np.all(np.isfinite(t.mean))
                and np.all(np.isfinite(t.std) & (t.std > 0))
                and np.all(np.isfinite(t.peak) & (t.peak > 0))
            ):
                problems.append(f"tables of {name} must be finite, with std and peak > 0")
        if not np.all(np.isfinite(self.period_table) & (self.period_table > 0)):
            problems.append("period table must be finite and positive")
        if not (self.p_min < self.p_max and self.p_min <= self.p_default <= self.p_max):
            problems.append("p_min < p_max and p_min ≤ p_default ≤ p_max are required")
        if self.param_table is not None:
            steps = np.diff(self.param_table)
            if self.param_table.shape != g.shape or not (np.all(steps > 0) or np.all(steps < 0)):
                problems.append("the route's p table must match u_grid and be monotone")
        if self.route is not None:
            try:
                self.for_range("route").check_against(system)
            except ValueError as err:
                problems.append(f"route: {err}")
        if problems:
            raise ValueError(f"catalog entry {self.name!r}: " + "; ".join(problems))

    def to_dict(self) -> dict[str, Any]:
        """JSON-ready representation."""
        return {
            "param": self.param,
            "p_min": self.p_min,
            "p_max": self.p_max,
            "p_default": self.p_default,
            "p_reference": self.p_reference,
            "u_default": self.u_default,
            "u_grid": self.u_grid.tolist(),
            "period": self.period_table.tolist(),
            "period_method": self.period_method,
            "period_observable": self.period_observable,
            "default_observable": self.default_observable,
            "default_coupling": self.default_coupling,
            "observables": {k: v.to_dict() for k, v in self.observables.items()},
            "h_max": self.h_max,
            "steps_per_period": self.steps_per_period,
            "bounds": {"lo": self.bounds_lo.tolist(), "hi": self.bounds_hi.tolist()},
            "initial_condition": self.initial_condition.tolist(),
            "info": self.info,
            **({} if self.route is None else {"route": self.route.to_dict()}),
            **({} if self.boxes is None else {"boxes": list(self.boxes)}),
        }

    @classmethod
    def from_dict(cls, name: str, d: dict[str, Any]) -> CatalogEntry:
        """Inverse of :meth:`to_dict`."""
        return cls(
            name=name,
            param=str(d["param"]),
            p_min=float(d["p_min"]),
            p_max=float(d["p_max"]),
            p_default=float(d["p_default"]),
            p_reference=float(d["p_reference"]),
            u_grid=_arr(d["u_grid"]),
            period_table=_arr(d["period"]),
            period_method=str(d["period_method"]),
            period_observable=str(d["period_observable"]),
            observables={k: ObservableTable.from_dict(v) for k, v in d["observables"].items()},
            default_observable=str(d["default_observable"]),
            default_coupling=str(d["default_coupling"]),
            h_max=float(d["h_max"]),
            steps_per_period=int(d["steps_per_period"]),
            bounds_lo=_arr(d["bounds"]["lo"]),
            bounds_hi=_arr(d["bounds"]["hi"]),
            initial_condition=_arr(d["initial_condition"]),
            info=dict(d.get("info", {})),
            route=RouteTables.from_dict(d["route"]) if "route" in d else None,
            boxes=tuple(str(b) for b in d["boxes"]) if "boxes" in d else None,
        )


@dataclass(frozen=True)
class Catalog:
    """A set of catalog entries plus provenance metadata."""

    entries: dict[str, CatalogEntry]
    metadata: dict[str, Any] = field(default_factory=dict)

    def __getitem__(self, name: str) -> CatalogEntry:
        try:
            return self.entries[name]
        except KeyError:
            raise KeyError(f"system {name!r} is not in the catalog") from None

    def __contains__(self, name: object) -> bool:
        return name in self.entries

    def to_dict(self) -> dict[str, Any]:
        """JSON-ready representation (with format and version headers)."""
        return {
            "format": CATALOG_FORMAT,
            "catalog_version": CATALOG_VERSION,
            "metadata": self.metadata,
            "systems": {k: v.to_dict() for k, v in self.entries.items()},
        }

    @classmethod
    def from_dict(cls, d: dict[str, Any]) -> Catalog:
        """Inverse of :meth:`to_dict`; checks the format and version."""
        if d.get("format") != CATALOG_FORMAT:
            raise ValueError("not a chaotic_sound catalog")
        if d.get("catalog_version") != CATALOG_VERSION:
            raise ValueError(
                f"catalog version {d.get('catalog_version')} unsupported "
                f"(expected {CATALOG_VERSION}); rebuild it with scripts/build_catalog.py"
            )
        entries = {k: CatalogEntry.from_dict(k, v) for k, v in d["systems"].items()}
        return cls(entries=entries, metadata=dict(d.get("metadata", {})))

    def save(self, path: str | Path) -> None:
        """Write the catalog as indented JSON."""
        text = json.dumps(self.to_dict(), indent=1, ensure_ascii=False) + "\n"
        Path(path).write_text(text, encoding="utf-8")

    @classmethod
    def load(cls, path: str | Path) -> Catalog:
        """Read a catalog JSON file."""
        return cls.from_dict(json.loads(Path(path).read_text(encoding="utf-8")))


def default_catalog_path() -> Path:
    """Location of the catalog: ``$CHAOTIC_SOUND_CATALOG`` or ``<repo>/catalog/systems.json``."""
    env = os.environ.get(CATALOG_ENV_VAR)
    if env:
        return Path(env)
    # lab/src/chaotic_sound/catalog.py → repo root is three levels above the package.
    return Path(__file__).resolve().parents[3] / "catalog" / "systems.json"


@cache
def load_default_catalog() -> Catalog:
    """Load (once) the catalog at :func:`default_catalog_path`."""
    path = default_catalog_path()
    if not path.exists():
        raise FileNotFoundError(
            f"catalog not found at {path}; build it with `uv run python scripts/build_catalog.py`"
            f" or set {CATALOG_ENV_VAR}"
        )
    return Catalog.load(path)
