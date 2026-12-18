"""Keyboard box: plays notes from key presses (spec §4.10, ADR 0021).

Keys are performance events, not part of the patch (spec §6): :meth:`Keyboard.note_on` and
:meth:`Keyboard.note_off` take MIDI numbers. An offline render places them on exact frames
(``Patch.render(events=…)``). One note sounds at a time; the last key pressed wins.
"""

from __future__ import annotations

import math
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
)
from chaotic_sound.blocks.dynamical import check_note_settings
from chaotic_sound.dsp import KEYBOARD_MAX_KEYS, glide_seconds, keyboard_pitch, one_pole
from chaotic_sound.pitch import note_to_midi


@dataclass(frozen=True)
class KeyboardParams(BlockParams):
    """``note`` (the pitch before any key), the pitch range, ``glide`` and ``retrigger``."""

    note: str = "A3"
    pitch_min: str = "A1"
    pitch_max: str = "A5"
    glide: float = 0.0
    retrigger: bool = True

    def __post_init__(self) -> None:
        self.check_types()
        check_note_settings(self, ("note", "pitch_min", "pitch_max"))
        _check_unit("glide", self.glide)


def key_number(note: Any) -> int | None:
    """Return the MIDI number of a key event, or ``None`` if it is not an integer in [0, 127]."""
    if isinstance(note, bool) or not isinstance(note, int | float):
        return None
    if not (math.isfinite(note) and float(note).is_integer() and 0 <= note <= 127):
        return None
    return int(note)


class Keyboard(Block):
    """Pitch and gate from key events.

    ``pitch`` = clip((m − m_min)/(m_max − m_min), 0, 1) of the note playing, gliding with a
    one-pole of T_g = 0.002·500^glide s (no glide at 0); ``gate`` = 1 while a key is held.
    With ``retrigger`` a key pressed over a held one drops the gate for one sample.
    """

    type_name = "keyboard"
    Params = KeyboardParams
    OUTPUTS = (Port("pitch", SignalType.CONTROL), Port("gate", SignalType.CONTROL))
    params: KeyboardParams

    def __init__(
        self, block_id: str, *, context: BlockContext | None = None, **params: Any
    ) -> None:
        super().__init__(block_id, context=context, **params)
        self.midi_note = float(note_to_midi(self.params.note))
        self.midi_min = float(note_to_midi(self.params.pitch_min))
        self.midi_max = float(note_to_midi(self.params.pitch_max))

    def reset(self, sample_rate: float) -> None:
        """No key held; the pitch is the ``note`` setting; the next key jumps (no glide)."""
        self.sample_rate = float(sample_rate)
        self.held: list[int] = []
        self.target = self.midi_note
        self._y = keyboard_pitch(self.target, self.midi_min, self.midi_max)
        self._dip = False
        self._fresh = True
        t = glide_seconds(self.params.glide)
        self._alpha = 0.0 if t == 0.0 else 1.0 - math.exp(-1.0 / (t * self.sample_rate))

    def note_on(self, note: Any) -> None:
        """Press a key (it applies before the next sample); invalid numbers are ignored."""
        m = key_number(note)
        if m is None:
            return
        held = len(self.held) > 0
        if m in self.held:
            self.held.remove(m)
        self.held.append(m)
        if len(self.held) > KEYBOARD_MAX_KEYS:
            del self.held[0]  # the oldest key is forgotten
        self.target = float(m)
        if held and self.params.retrigger:
            self._dip = True
        if self._fresh:
            self._y = keyboard_pitch(self.target, self.midi_min, self.midi_max)
            self._fresh = False

    def note_off(self, note: Any) -> None:
        """Release a key; the most recent key still held takes over (no new rise)."""
        m = key_number(note)
        if m is None or m not in self.held:
            return
        top = self.held[-1] == m
        self.held.remove(m)
        if top and self.held:
            self.target = float(self.held[-1])

    def process(self, n: int, inputs: Mapping[str, Signal | None]) -> dict[str, Signal]:
        """Next ``n`` samples of ``pitch`` and ``gate`` (spec §4.10, per-sample steps)."""
        q = keyboard_pitch(self.target, self.midi_min, self.midi_max)
        pitch = np.empty(n)
        if self._alpha == 0.0:
            pitch[:] = q
            if n > 0:
                self._y = q
        else:
            state = np.array([self._y])
            one_pole(np.full(n, q), state, self._alpha, pitch)
            self._y = float(state[0])
        gate = np.full(n, 1.0 if self.held else 0.0)
        if self._dip and n > 0:
            gate[0] = 0.0
            self._dip = False
        return {"pitch": pitch, "gate": gate}
