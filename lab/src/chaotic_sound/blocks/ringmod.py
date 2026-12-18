"""Ring modulator box: the product of two audio signals (spec §4.16, ADR 0026).

Two tones at f₁ and f₂ give f₁ + f₂ and |f₁ − f₂|; two attractors give bells and metal.
"""

from __future__ import annotations

import math
from collections.abc import Mapping
from dataclasses import dataclass

import numpy as np

from chaotic_sound.blocks.base import (
    BlockParams,
    Port,
    Signal,
    SignalType,
    _check_unit,
    check_signal,
)
from chaotic_sound.blocks.effect import Effect
from chaotic_sound.dsp import ring_modulate


@dataclass(frozen=True)
class RingModParams(BlockParams):
    """``mix``: 0 = input ``a`` alone, 1 = the product."""

    mix: float = 1.0

    def __post_init__(self) -> None:
        self.check_types()
        _check_unit("mix", self.mix)


class RingMod(Effect):
    """out = g_a·a + g_p·4·a·b per channel, with the equal-power mix law of spec §4.6."""

    type_name = "ringmod"
    Params = RingModParams
    INPUTS = (
        Port("a", SignalType.AUDIO),
        Port("b", SignalType.AUDIO),
        Port("mix", SignalType.CONTROL),
    )
    OUTPUTS = (Port("out", SignalType.AUDIO),)
    params: RingModParams

    def reset(self, sample_rate: float) -> None:
        """Clear the knob smoother."""
        self._reset_smoothers(sample_rate)
        self._scal = np.array([math.nan, 0.0, 0.0])

    def _input(self, name: str, n: int, inputs: Mapping[str, Signal | None]) -> Signal:
        x = check_signal(name, inputs.get(name), n)
        return np.zeros((n, 2)) if x is None else np.ascontiguousarray(x, dtype=np.float64)

    def process(self, n: int, inputs: Mapping[str, Signal | None]) -> dict[str, Signal]:
        """Next ``n`` samples of the mix of ``a`` and the product."""
        xa = self._input("a", n, inputs)
        xb = self._input("b", n, inputs)
        m = self._knob("mix", n, inputs)
        out = np.empty((n, 2))
        ring_modulate(xa, xb, m, self._scal, out)
        return {"out": out}

    def diagnostics(self) -> dict[str, int]:
        """No counters: the box has no state that could become non-finite."""
        return {}
