"""Reverb box: an eight-line feedback delay network (spec §4.9, ADR 0018)."""

from __future__ import annotations

import math
from collections.abc import Mapping
from dataclasses import dataclass

import numpy as np

from chaotic_sound.blocks.base import BlockParams, Port, Signal, SignalType, _check_unit
from chaotic_sound.blocks.effect import Effect
from chaotic_sound.dsp import (
    REVERB_DIFFUSER_G,
    REVERB_INPUT_SIGNS,
    REVERB_LEFT_SIGNS,
    REVERB_RIGHT_SIGNS,
    diffuser_lengths,
    reverb_buffer_length,
    reverb_fdn,
    reverb_lengths,
)


@dataclass(frozen=True)
class ReverbParams(BlockParams):
    """``size``, ``decay``, ``damping`` and ``mix``: knobs in [0, 1]."""

    size: float = 0.5
    decay: float = 0.5
    damping: float = 0.4
    mix: float = 0.3

    def __post_init__(self) -> None:
        self.check_types()
        for name in ("size", "decay", "damping", "mix"):
            _check_unit(name, getattr(self, name))


class Reverb(Effect):
    """Algorithmic reverb: input diffusion, then an 8-line FDN with Hadamard feedback.

    ``size`` scales the line lengths (20–40 ms at 0, 80–160 ms at 1), ``decay`` sets the
    reverberation time T60 = 0.3·100^u seconds (0.3 … 30 s), and ``damping`` how much faster
    the highs die: at Nyquist the reverberation time is 10^(−damping)·T60 (an absorbent
    one-pole in every line, Jot's design). The input is
    scaled by √(1 − ḡ²) so the tail of a sustained sound has about the input's level
    whatever the decay (spec §4.9).
    """

    type_name = "reverb"
    Params = ReverbParams
    INPUTS = (Port("in", SignalType.AUDIO), Port("mix", SignalType.CONTROL))
    OUTPUTS = (Port("out", SignalType.AUDIO),)
    params: ReverbParams

    def reset(self, sample_rate: float) -> None:
        """Empty every line and all-pass (silence)."""
        self._reset_smoothers(sample_rate)
        fs = self.sample_rate
        self._lengths = np.array(reverb_lengths(self.params.size, fs), dtype=np.float64)
        self._coef = np.zeros(16)
        ap = diffuser_lengths(fs)
        self._ap_len = np.array(ap, dtype=np.float64)
        self._ap_buf = np.zeros((2, 4, max(ap)))
        self._ap_idx = np.zeros(4)
        self._ap_g = np.array(REVERB_DIFFUSER_G)
        self._lines = np.zeros((8, reverb_buffer_length(fs)))
        self._lp = np.zeros(8)
        self._signs = (
            np.array(REVERB_INPUT_SIGNS),
            np.array(REVERB_LEFT_SIGNS),
            np.array(REVERB_RIGHT_SIGNS),
        )
        # [decay_last, damping_last, m_last, c_in, unused, g_dry, g_wet, write index]
        self._scal = np.array([math.nan, math.nan, math.nan, 0.0, 0.0, 0.0, 0.0, 0.0])

    def _clear(self) -> None:
        self._ap_buf[:] = 0.0
        self._lines[:] = 0.0
        self._lp[:] = 0.0

    def process(self, n: int, inputs: Mapping[str, Signal | None]) -> dict[str, Signal]:
        """Next ``n`` samples of the dry/wet mix."""
        x = self._audio_in(n, inputs)
        decay = self._knob("decay", n, inputs)
        damping = self._knob("damping", n, inputs)
        mix = self._knob("mix", n, inputs)
        out = np.empty((n, 2))
        sig, tl, tr = self._signs
        bad = reverb_fdn(
            x, decay, damping, mix, self.sample_rate, self._scal, self._lengths, self._coef,
            self._ap_buf, self._ap_len, self._ap_idx, self._ap_g, self._lines, self._lp,
            sig, tl, tr, out,
        )  # fmt: skip
        if bad or not np.all(np.isfinite(self._lp)):  # defense in depth (spec §4.6)
            self._clear()
            self.resets += 1
        return {"out": out}
