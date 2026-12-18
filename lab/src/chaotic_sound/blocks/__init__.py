"""Processing blocks (layer 4): the voices, mixers, effects and playing boxes.

Modulator, Dynamical, Sum, ControlSum, Output; Filter, Delay, Reverb; Keyboard, Envelope,
Chaos, Sample & hold and Quantizer; Noise and Ring modulator.
"""

from chaotic_sound.blocks.base import Block, BlockContext, BlockParams, Port, Signal, SignalType
from chaotic_sound.blocks.chaos import Chaos, ChaosParams
from chaotic_sound.blocks.control_sum import ControlSum, ControlSumParams
from chaotic_sound.blocks.delay import Delay, DelayParams
from chaotic_sound.blocks.dynamical import Dynamical, DynamicalParams
from chaotic_sound.blocks.envelope import Envelope, EnvelopeParams
from chaotic_sound.blocks.filter import Filter, FilterParams
from chaotic_sound.blocks.keyboard import Keyboard, KeyboardParams
from chaotic_sound.blocks.modulator import SHAPES, Modulator, ModulatorParams
from chaotic_sound.blocks.noise import Noise, NoiseParams
from chaotic_sound.blocks.output import Output, OutputParams
from chaotic_sound.blocks.quantizer import Quantizer, QuantizerParams
from chaotic_sound.blocks.reverb import Reverb, ReverbParams
from chaotic_sound.blocks.ringmod import RingMod, RingModParams
from chaotic_sound.blocks.sample_hold import SampleHold, SampleHoldParams
from chaotic_sound.blocks.sum import Sum, SumParams

_ALL: tuple[type[Block], ...] = (Modulator, Dynamical, Sum, ControlSum, Output)
_ALL += (Filter, Delay, Reverb, Keyboard, Envelope, Chaos, SampleHold, Quantizer)
_ALL += (Noise, RingMod)
BLOCK_TYPES: dict[str, type[Block]] = {cls.type_name: cls for cls in _ALL}
"""Registry used by the patch JSON loader: ``type`` field → block class."""

__all__ = [
    "BLOCK_TYPES",
    "SHAPES",
    "Block",
    "BlockContext",
    "BlockParams",
    "Chaos",
    "ChaosParams",
    "ControlSum",
    "ControlSumParams",
    "Delay",
    "DelayParams",
    "Dynamical",
    "DynamicalParams",
    "Envelope",
    "EnvelopeParams",
    "Filter",
    "FilterParams",
    "Keyboard",
    "KeyboardParams",
    "Modulator",
    "ModulatorParams",
    "Noise",
    "NoiseParams",
    "Output",
    "OutputParams",
    "Port",
    "Quantizer",
    "QuantizerParams",
    "Reverb",
    "ReverbParams",
    "RingMod",
    "RingModParams",
    "SampleHold",
    "SampleHoldParams",
    "Signal",
    "SignalType",
    "Sum",
    "SumParams",
]
