"""Sample & hold box: takes its input at each rise of a gate and keeps it (spec §4.13)."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass

import numpy as np

from chaotic_sound.blocks.base import Block, BlockParams, Port, Signal, SignalType, check_signal
from chaotic_sound.dsp import sample_hold


@dataclass(frozen=True)
class SampleHoldParams(BlockParams):
    """The Sample & hold box has no settings."""

    def __post_init__(self) -> None:
        self.check_types()


class SampleHold(Block):
    """``out`` holds ``in`` from the last rise of ``gate`` (and from the first sample).

    Without a gate cable it follows its input; without an input cable the input is 0.
    """

    type_name = "sample_hold"
    Params = SampleHoldParams
    INPUTS = (Port("in", SignalType.CONTROL), Port("gate", SignalType.CONTROL))
    OUTPUTS = (Port("out", SignalType.CONTROL),)
    params: SampleHoldParams

    def reset(self, sample_rate: float) -> None:
        """Nothing held yet; the next sample is the first."""
        self.sample_rate = float(sample_rate)
        self._state = np.zeros(3)  # [h, gate was high, started]

    def process(self, n: int, inputs: Mapping[str, Signal | None]) -> dict[str, Signal]:
        """Next ``n`` samples of the held value."""
        x = check_signal("in", inputs.get("in"), n)
        g = check_signal("gate", inputs.get("gate"), n)
        out = np.empty(n)
        x_in = np.zeros(n) if x is None else np.ascontiguousarray(x)
        gate = np.zeros(n) if g is None else np.ascontiguousarray(g)
        sample_hold(x_in, gate, g is not None, self._state, out)
        return {"out": out}
