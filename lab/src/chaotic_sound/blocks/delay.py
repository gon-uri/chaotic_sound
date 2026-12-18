"""Delay box: a stereo echo with feedback and ping-pong (spec §4.8, ADR 0018)."""

from __future__ import annotations

import math
from collections.abc import Mapping
from dataclasses import dataclass

import numpy as np

from chaotic_sound.blocks.base import BlockParams, Port, Signal, SignalType, _check_unit
from chaotic_sound.blocks.effect import Effect
from chaotic_sound.dsp import (
    DELAY_DAMP_HZ,
    DELAY_SLEW_S,
    delay_buffer_length,
    delay_echo,
    one_pole_coefficient,
)


@dataclass(frozen=True)
class DelayParams(BlockParams):
    """``time``, ``feedback`` and ``mix`` (knobs in [0, 1]) and ``ping_pong`` (setting)."""

    time: float = 0.55
    feedback: float = 0.4
    mix: float = 0.35
    ping_pong: bool = False

    def __post_init__(self) -> None:
        self.check_types()
        _check_unit("time", self.time)
        _check_unit("feedback", self.feedback)
        _check_unit("mix", self.mix)


class Delay(Effect):
    """Stereo echo: T = 0.01·300^u seconds (10 ms … 3 s), feedback gain 0.9·feedback.

    The delay length follows the knob like a tape: a 100 ms slew limited to half a sample per
    sample, so a moving time bends the pitch instead of clicking. A one-pole low-pass at
    4 kHz in the feedback path darkens each echo, and a soft clip at the line's input keeps
    any feedback bounded. ``ping_pong`` sends the mono sum into the left line and crosses
    the feedback, so the echoes alternate between the sides (spec §4.8).
    """

    type_name = "delay"
    Params = DelayParams
    INPUTS = (
        Port("in", SignalType.AUDIO),
        Port("time", SignalType.CONTROL),
        Port("mix", SignalType.CONTROL),
    )
    OUTPUTS = (Port("out", SignalType.AUDIO),)
    params: DelayParams

    def reset(self, sample_rate: float) -> None:
        """Empty the lines (silence) and restart the slew from the first time value."""
        self._reset_smoothers(sample_rate)
        fs = self.sample_rate
        self._buf = np.zeros((2, delay_buffer_length(fs)))
        self._damp = np.zeros(2)
        beta = one_pole_coefficient(DELAY_SLEW_S, fs)
        a_damp = 1.0 - math.exp(-2.0 * math.pi * DELAY_DAMP_HZ / fs)
        # [u_last, D_target, D, β, a_damp, m_last, g_dry, g_wet, write index]
        self._scal = np.array([math.nan, 0.0, math.nan, beta, a_damp, math.nan, 0.0, 0.0, 0.0])

    def process(self, n: int, inputs: Mapping[str, Signal | None]) -> dict[str, Signal]:
        """Next ``n`` samples of the dry/wet mix."""
        x = self._audio_in(n, inputs)
        u = self._raw("time", n, inputs)  # smoothed by the tape slew inside the kernel
        fb = self._knob("feedback", n, inputs)
        mix = self._knob("mix", n, inputs)
        pp = np.full(n, 1.0 if self.params.ping_pong else 0.0)
        out = np.empty((n, 2))
        bad = delay_echo(x, u, fb, mix, pp, self.sample_rate, self._scal, self._buf,
                         self._damp, out)  # fmt: skip
        if bad or not np.all(np.isfinite(self._damp)):  # defense in depth (spec §4.6)
            self._buf[:] = 0.0
            self._damp[:] = 0.0
            self.resets += 1
        return {"out": out}
