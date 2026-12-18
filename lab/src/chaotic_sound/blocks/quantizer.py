"""Quantizer box: rounds a pitch control to the nearest note of a scale (spec §4.14)."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

import numpy as np

from chaotic_sound.blocks.base import (
    Block,
    BlockContext,
    BlockParams,
    Port,
    Signal,
    SignalType,
    _check_unit,
    check_signal,
)
from chaotic_sound.blocks.dynamical import check_note_settings
from chaotic_sound.dsp import NOTE_NAMES, SCALES, quantize, quantizer_tables
from chaotic_sound.pitch import note_to_midi


@dataclass(frozen=True)
class QuantizerParams(BlockParams):
    """``scale``, ``root``, the knobs ``low`` and ``high``, and the pitch range."""

    scale: str = "pentatonic_minor"
    root: str = "A"
    low: float = 0.25
    high: float = 0.75
    pitch_min: str = "A1"
    pitch_max: str = "A5"

    def __post_init__(self) -> None:
        self.check_types()
        if self.scale not in SCALES:
            raise ValueError(f"scale must be one of {tuple(SCALES)}, got {self.scale!r}")
        if self.root not in NOTE_NAMES:
            raise ValueError(f"root must be one of {NOTE_NAMES}, got {self.root!r}")
        _check_unit("low", self.low)
        _check_unit("high", self.high)
        check_note_settings(self, ("pitch_min", "pitch_max"))


class Quantizer(Block):
    """x = low + in·(high − low), m = m_min + x·(m_max − m_min), then the nearest scale note.

    The output is that note as a pitch control, (n − m_min)/(m_max − m_min). Only notes
    inside the pitch range are used; if the range holds no note of the scale, every
    semitone is allowed.
    """

    type_name = "quantizer"
    Params = QuantizerParams
    INPUTS = (Port("in", SignalType.CONTROL),)
    OUTPUTS = (Port("out", SignalType.CONTROL),)
    params: QuantizerParams

    def __init__(
        self, block_id: str, *, context: BlockContext | None = None, **params: Any
    ) -> None:
        super().__init__(block_id, context=context, **params)
        p = self.params
        self.midi_min = note_to_midi(p.pitch_min)
        self.midi_max = note_to_midi(p.pitch_max)
        self._lower, self._upper = quantizer_tables(p.scale, p.root, self.midi_min, self.midi_max)

    def reset(self, sample_rate: float) -> None:
        """Stateless; records the sample rate."""
        self.sample_rate = float(sample_rate)
        self.last_notes = np.zeros(0)

    def process(self, n: int, inputs: Mapping[str, Signal | None]) -> dict[str, Signal]:
        """Next ``n`` samples of the quantized pitch."""
        x = check_signal("in", inputs.get("in"), n)
        x_in = np.zeros(n) if x is None else np.ascontiguousarray(x)
        out = np.empty(n)
        notes = np.empty(n)
        p = self.params
        quantize(x_in, p.low, p.high, float(self.midi_min), float(self.midi_max),
                 self._lower, self._upper, out, notes)  # fmt: skip
        self.last_notes = notes
        return {"out": out}
