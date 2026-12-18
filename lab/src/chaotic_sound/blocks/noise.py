"""Noise box: white to pink noise, and a new random value per sample (spec §4.15, ADR 0026).

The honest comparison for chaos: noise and an attractor can sound alike, but only chaos has
a shape. ``rand`` feeds a Sample & hold for random melodies.
"""

from __future__ import annotations

import math
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

import numpy as np

from chaotic_sound.blocks.base import (
    BlockContext,
    BlockParams,
    Port,
    Signal,
    SignalType,
    _check_unit,
)
from chaotic_sound.blocks.effect import Effect
from chaotic_sound.dsp import AMP_EXPONENT, NOISE_RMS, noise, one_pole, pink_coefficients
from chaotic_sound.rng import stable_seed

SEED_LIMIT = 2**31


@dataclass(frozen=True)
class NoiseParams(BlockParams):
    """``color`` (0 white … 1 pink) and ``amp`` knobs, and the ``seed`` setting."""

    color: float = 0.0
    amp: float = 0.5
    seed: int | None = None

    def __post_init__(self) -> None:
        self.check_types()
        _check_unit("color", self.color)
        _check_unit("amp", self.amp)
        if self.seed is not None and not 0 <= self.seed < SEED_LIMIT:
            raise ValueError(f"seed must be in [0, 2**31), got {self.seed}")


class Noise(Effect):
    """Seeded noise: mulberry32 uniforms, a six-section pink filter, a perceptual amp.

    ``out`` = g(a)·0.25·(g_w·w + g_p·p), the same on both channels; ``rand`` = the uniform
    drawn for the sample. Knobs are smoothed like the effect boxes' (``color``) and like a
    voice's amp (``amp``, which fades in from 0).
    """

    type_name = "noise"
    Params = NoiseParams
    INPUTS = (Port("color", SignalType.CONTROL), Port("amp", SignalType.CONTROL))
    OUTPUTS = (Port("out", SignalType.AUDIO), Port("rand", SignalType.CONTROL))
    params: NoiseParams

    def __init__(
        self, block_id: str, *, context: BlockContext | None = None, **params: Any
    ) -> None:
        super().__init__(block_id, context=context, **params)
        self.seed = stable_seed(block_id) if self.params.seed is None else self.params.seed

    def reset(self, sample_rate: float) -> None:
        """Seed the generator and clear the pink filter (spec §4.15)."""
        self._reset_smoothers(sample_rate)
        self._rng = np.array([self.seed], dtype=np.int64)
        self._coef = pink_coefficients(self.sample_rate)
        self._state = np.zeros(12)
        self._scal = np.array([math.nan, 0.0, 0.0])
        self._amp_state = np.zeros(1)  # amp fades in from 0, like a voice

    def process(self, n: int, inputs: Mapping[str, Signal | None]) -> dict[str, Signal]:
        """Next ``n`` samples of noise and of ``rand``."""
        color = self._knob("color", n, inputs)
        a = np.empty(n)
        one_pole(self._raw("amp", n, inputs), self._amp_state, self._alpha, a)
        mixed = np.empty(n)
        rand = np.empty(n)
        noise(color, self._rng, self._coef, self._state, self._scal, mixed, rand)
        y = a**AMP_EXPONENT * (NOISE_RMS * mixed)
        return {"out": np.column_stack((y, y)), "rand": rand}

    def diagnostics(self) -> dict[str, int]:
        """No counters: nothing in the box can become non-finite."""
        return {}
