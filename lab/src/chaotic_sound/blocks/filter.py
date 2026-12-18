"""Filter box: a 12 dB/octave state-variable filter (spec §4.7, ADR 0018)."""

from __future__ import annotations

import math
from collections.abc import Mapping
from dataclasses import dataclass

import numpy as np

from chaotic_sound.blocks.base import BlockParams, Port, Signal, SignalType, _check_unit
from chaotic_sound.blocks.effect import Effect
from chaotic_sound.dsp import FILTER_MODES, svf_filter


@dataclass(frozen=True)
class FilterParams(BlockParams):
    """``mode`` (setting), ``cutoff`` and ``resonance`` (knobs in [0, 1])."""

    mode: str = "lowpass"
    cutoff: float = 0.6
    resonance: float = 0.3

    def __post_init__(self) -> None:
        self.check_types()
        if self.mode not in FILTER_MODES:
            raise ValueError(f"mode must be one of {FILTER_MODES}, got {self.mode!r}")
        _check_unit("cutoff", self.cutoff)
        _check_unit("resonance", self.resonance)


class Filter(Effect):
    """Low-pass, band-pass or high-pass filter with a resonant peak.

    The cut-off is f = 20·1000^u Hz (20 Hz … 20 kHz, at most 0.45·fs) and the quality factor
    Q = 0.5·24^r (0.5 … 12). The output is scaled by c = 1/√max(1, √2·Q), which keeps the
    level of a broadband sound about constant as the resonance grows (spec §4.7).
    """

    type_name = "filter"
    Params = FilterParams
    INPUTS = (
        Port("in", SignalType.AUDIO),
        Port("cutoff", SignalType.CONTROL),
        Port("resonance", SignalType.CONTROL),
    )
    OUTPUTS = (Port("out", SignalType.AUDIO),)
    params: FilterParams

    def reset(self, sample_rate: float) -> None:
        """Clear the filter memories and the knob smoothers."""
        self._reset_smoothers(sample_rate)
        self._coef = np.full(7, math.nan)
        self._state = np.zeros(4)
        mode = self.params.mode
        self._weights = tuple(1.0 if mode == m else 0.0 for m in FILTER_MODES)

    def process(self, n: int, inputs: Mapping[str, Signal | None]) -> dict[str, Signal]:
        """Next ``n`` samples of the filtered stereo signal."""
        x = self._audio_in(n, inputs)
        u = self._knob("cutoff", n, inputs)
        r = self._knob("resonance", n, inputs)
        w = [np.full(n, v) for v in self._weights]
        out = np.empty((n, 2))
        svf_filter(x, u, r, w[0], w[1], w[2], self.sample_rate, self._coef, self._state, out)
        if not np.all(np.isfinite(self._state)):  # defense in depth (spec §4.6)
            self._state[:] = 0.0
            self.resets += 1
        return {"out": out}
