"""Registry of the dynamical systems available to the engine.

Add a new system by writing a module like :mod:`chaotic_sound.systems.lorenz` and listing it
in ``_ALL`` below (see the project skill ``add-dynamical-system``).
"""

from chaotic_sound.systems.aizawa import AIZAWA
from chaotic_sound.systems.base import SystemDef
from chaotic_sound.systems.chua import CHUA
from chaotic_sound.systems.duffing import DUFFING
from chaotic_sound.systems.lorenz import LORENZ
from chaotic_sound.systems.moorespiegel import MOORESPIEGEL
from chaotic_sound.systems.rikitake import RIKITAKE
from chaotic_sound.systems.rossler import ROSSLER
from chaotic_sound.systems.rucklidge import RUCKLIDGE
from chaotic_sound.systems.sprottjerk import SPROTTJERK

_ALL: tuple[SystemDef, ...] = (
    LORENZ, ROSSLER, CHUA, RIKITAKE, DUFFING,
    MOORESPIEGEL, AIZAWA, RUCKLIDGE, SPROTTJERK,
)  # fmt: skip
"""Systems of the catalog. Thomas was replaced by Rikitake (ADR 0012); its module is kept in
the git history (commit c0cc275). The last four were added by ADR 0029."""
SYSTEMS: dict[str, SystemDef] = {s.name: s for s in _ALL}


def get_system(name: str) -> SystemDef:
    """Return the system registered under ``name`` (e.g. ``"lorenz"``)."""
    try:
        return SYSTEMS[name]
    except KeyError:
        raise KeyError(f"unknown system {name!r}; available: {sorted(SYSTEMS)}") from None


def list_systems() -> list[str]:
    """Names of all registered systems, in display order."""
    return [s.name for s in _ALL]


__all__ = ["SYSTEMS", "SystemDef", "get_system", "list_systems"]
