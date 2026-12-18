"""Envelope box: attack, decay, sustain and release, started by a gate (spec §4.11)."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass

import numpy as np

from chaotic_sound.blocks.base import (
    Block,
    BlockParams,
    Port,
    Signal,
    SignalType,
    _check_unit,
    check_signal,
)
from chaotic_sound.dsp import ENVELOPE_IDLE, envelope, envelope_coefficients


@dataclass(frozen=True)
class EnvelopeParams(BlockParams):
    """Knobs in [0, 1]: times T = 0.001·10000^u s for attack, decay and release; ``sustain``."""

    attack: float = 0.25
    decay: float = 0.6
    sustain: float = 0.6
    release: float = 0.65

    def __post_init__(self) -> None:
        self.check_types()
        for name in ("attack", "decay", "sustain", "release"):
            _check_unit(name, getattr(self, name))


class Envelope(Block):
    """An ADSR envelope with analog-style one-pole stages.

    A rise of the gate starts the attack from the current level: a one-pole toward 1.2
    that stops at 1, reached after T_attack from 0. The decay falls toward ``sustain`` and
    the release (gate low) toward 0, both losing 60 dB of their distance in their time.
    """

    type_name = "envelope"
    Params = EnvelopeParams
    INPUTS = (Port("gate", SignalType.CONTROL),)
    OUTPUTS = (Port("out", SignalType.CONTROL),)
    params: EnvelopeParams

    def reset(self, sample_rate: float) -> None:
        """Level 0, idle, gate low."""
        self.sample_rate = float(sample_rate)
        p = self.params
        self._coef = envelope_coefficients(p.attack, p.decay, p.release, self.sample_rate)
        self._state = np.array([0.0, float(ENVELOPE_IDLE), 0.0])  # [y, stage, gate was high]

    @property
    def stage(self) -> int:
        """The current stage: 0 idle, 1 attack, 2 decay (sustain), 3 release."""
        return int(self._state[1])

    def process(self, n: int, inputs: Mapping[str, Signal | None]) -> dict[str, Signal]:
        """Next ``n`` samples of the envelope (spec §4.11, per-sample steps)."""
        g = check_signal("gate", inputs.get("gate"), n)
        out = np.empty(n)
        a, d, r = self._coef
        gate = np.zeros(n) if g is None else np.ascontiguousarray(g)
        envelope(gate, g is not None, a, d, r, self.params.sustain, self._state, out)
        return {"out": out}
