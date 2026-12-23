"""Sum block: adds audio signals (spec §4.3)."""

from __future__ import annotations

import math
from collections.abc import Mapping
from dataclasses import dataclass

import numpy as np

from chaotic_sound.blocks.base import Block, BlockParams, Port, Signal, SignalType, _check_unit

SUM_LAWS = ("sum", "even")


@dataclass(frozen=True)
class SumParams(BlockParams):
    """``gain`` ∈ [0, 1] scales the sum; ``law`` says whether more cables make it louder."""

    gain: float = 1.0
    law: str = "sum"

    def __post_init__(self) -> None:
        self.check_types()
        _check_unit("gain", self.gain)
        if self.law not in SUM_LAWS:
            raise ValueError(f"law must be one of {SUM_LAWS}, got {self.law!r}")


class Sum(Block):
    """Audio mixer: ``out = g · Σ inputs`` (spec §4.3).

    g is ``gain`` with ``law`` = ``sum``, and ``gain``/√(max(1, N)) with ``even``, where N is
    the number of cables (:attr:`cables`, set by the patch before a render). So independent
    voices keep about the same level however many there are.

    ``in`` is the only port that accepts several audio cables; the patch graph adds them, so
    this block only applies the gain. With nothing connected it outputs silence.
    """

    type_name = "sum"
    Params = SumParams
    INPUTS = (Port("in", SignalType.AUDIO, multi=True),)
    OUTPUTS = (Port("out", SignalType.AUDIO),)
    params: SumParams
    cables: int = 0
    """Cables connected to ``in``; the patch graph sets it (spec §4.3)."""

    def reset(self, sample_rate: float) -> None:
        """Stateless; only records the sample rate."""
        self.sample_rate = float(sample_rate)

    def process(self, n: int, inputs: Mapping[str, Signal | None]) -> dict[str, Signal]:
        """Next ``n`` samples of the mix."""
        x = inputs.get("in")
        if x is None:
            return {"out": np.zeros((n, 2))}
        gain = self.params.gain
        if self.params.law == "even":
            gain = gain / math.sqrt(max(1, self.cables))
        return {"out": gain * x}
