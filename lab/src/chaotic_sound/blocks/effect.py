"""Shared parts of the effect boxes Filter, Delay and Reverb (spec §4.6, ADR 0018).

Every effect takes stereo audio on ``in`` and writes stereo audio on ``out``. Its knobs go
through the declick smoother of spec §4.2 step 2 (a one-pole of 5 ms whose state starts at
the first control value, so a render without changes has no initial glide). A connected
control cable replaces its knob (spec §3).
"""

from __future__ import annotations

from collections.abc import Mapping

import numpy as np

from chaotic_sound.blocks.base import Block, Signal, check_signal
from chaotic_sound.dsp import one_pole, one_pole_coefficient

DECLICK_TIME_S = 0.005
"""Time constant of the knob smoothers (spec §4.2 step 2)."""


class Effect(Block):
    """Base class of the effect boxes: input checks and knob smoothing."""

    def _reset_smoothers(self, sample_rate: float) -> None:
        self.sample_rate = float(sample_rate)
        self._alpha = one_pole_coefficient(DECLICK_TIME_S, self.sample_rate)
        self._smooth: dict[str, np.ndarray] = {}
        self.resets = 0

    def _audio_in(self, n: int, inputs: Mapping[str, Signal | None]) -> Signal:
        """Return the ``in`` signal, or silence when nothing is connected."""
        x = check_signal("in", inputs.get("in"), n)
        return np.zeros((n, 2)) if x is None else np.ascontiguousarray(x, dtype=np.float64)

    def _knob(self, name: str, n: int, inputs: Mapping[str, Signal | None]) -> Signal:
        """Return the smoothed knob ``name``: its cable if connected, else the knob value.

        The smoother's state starts at the first value it sees (spec §4.6).
        """
        raw = self._raw(name, n, inputs)
        if n == 0:
            return raw
        state = self._smooth.get(name)
        if state is None:
            state = self._smooth[name] = np.array([raw[0]])
        out = np.empty(n)
        one_pole(raw, state, self._alpha, out)
        return out

    def _raw(self, name: str, n: int, inputs: Mapping[str, Signal | None]) -> Signal:
        """Return the unsmoothed control: the cable of the same name if connected, else the knob."""
        cable = check_signal(name, inputs.get(name), n) if name in inputs else None
        value = float(getattr(self.params, name))
        return np.full(n, value) if cable is None else np.ascontiguousarray(cable)

    def diagnostics(self) -> dict[str, int]:
        """Safety resets: recoveries from a non-finite internal state (spec §4.6)."""
        return {"safety_resets": self.resets}
