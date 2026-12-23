"""Patch graph: blocks + cables, validation, ordering, rendering, JSON (architecture layer 5).

Example
-------
>>> from chaotic_sound.patch import Patch
>>> patch = Patch()
>>> _ = patch.add_block("modulator", "lfo", shape="sine", period_s=8.0)
>>> _ = patch.add_block("dynamical", "ross", system="rossler", note="A3")
>>> _ = patch.add_block("output", "out")
>>> _ = patch.connect("lfo.out", "ross.param")
>>> _ = patch.connect("ross.out", "out.in")
>>> audio = patch.render(seconds=0.1)
>>> audio.shape
(4800, 2)
"""

from __future__ import annotations

import json
import math
import re
import typing
from collections.abc import Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import numpy as np
from numpy.typing import NDArray

from chaotic_sound.blocks import BLOCK_TYPES, Block, BlockContext, SignalType
from chaotic_sound.blocks.base import check_block_id
from chaotic_sound.blocks.dynamical import Dynamical, process_loop
from chaotic_sound.blocks.sum import Sum
from chaotic_sound.catalog import Catalog

PATCH_FORMAT = "chaotic-sound-patch"
PATCH_VERSION = 0
DEFAULT_SAMPLE_RATE = 48_000
DEFAULT_BLOCK_SIZE = 512
_TOP_KEYS = {"format", "version", "blocks", "cables", "ui"}
_BLOCK_KEYS = {"id", "type", "params", "ui"}
_CABLE_KEYS = {"from", "to"}
_UNPAIRED_SURROGATE = re.compile("[\ud800-\udfff]")


class PatchError(ValueError):
    """An invalid patch (bad cable, cycle, missing or duplicate output, and so on)."""


@dataclass(frozen=True)
class Cable:
    """A connection from ``src_block.src_port`` (an output) to ``dst_block.dst_port``."""

    src_block: str
    src_port: str
    dst_block: str
    dst_port: str

    @staticmethod
    def _split(ref: Any) -> tuple[str, str]:
        # Block ids never contain '.', so the first '.' separates block and port (spec §5).
        if not isinstance(ref, str):
            raise PatchError(f"port reference must be a string, got {ref!r}")
        block, sep, port = ref.partition(".")
        if not sep or not block or not port:
            raise PatchError(f"port reference must look like 'block.port', got {ref!r}")
        return block, port

    @classmethod
    def parse(cls, src: str, dst: str) -> Cable:
        """Build a cable from ``"block.port"`` strings."""
        sb, sp = cls._split(src)
        db, dp = cls._split(dst)
        return cls(sb, sp, db, dp)

    def to_dict(self) -> dict[str, str]:
        """Patch-JSON representation."""
        return {
            "from": f"{self.src_block}.{self.src_port}",
            "to": f"{self.dst_block}.{self.dst_port}",
        }


@dataclass(frozen=True)
class RenderStats:
    """Diagnostics of the last render, per block (e.g. ``{"lor": {"safety_resets": 0}}``)."""

    sample_rate: float
    n_samples: int
    diagnostics: dict[str, dict[str, int]] = field(default_factory=dict)

    @property
    def safety_resets(self) -> dict[str, int]:
        """Safety resets per dynamical block."""
        return {b: d["safety_resets"] for b, d in self.diagnostics.items() if "safety_resets" in d}


KEY_EVENT_TYPES = ("noteOn", "noteOff")


@dataclass(frozen=True)
class KeyEvent:
    """A key event placed on an exact frame of an offline render (spec §6).

    Key presses are performance events, not part of the patch; an offline render may place
    them on frames for tests and fixtures. The event applies before sample ``frame`` is
    rendered. ``block_id`` names a Keyboard box (an unknown id or a block without keys
    ignores it, as in a real-time engine) and ``note`` is a MIDI number.
    """

    frame: int
    type: str
    block_id: str
    note: int

    def __post_init__(self) -> None:
        if isinstance(self.frame, bool) or not isinstance(self.frame, int) or self.frame < 0:
            raise ValueError(f"event frame must be an integer ≥ 0, got {self.frame!r}")
        if self.type not in KEY_EVENT_TYPES:
            raise ValueError(f"event type must be one of {KEY_EVENT_TYPES}, got {self.type!r}")

    def to_dict(self) -> dict[str, Any]:
        """JSON form ``{"frame", "type", "blockId", "note"}`` (as the worklet's messages)."""
        return {"frame": self.frame, "type": self.type, "blockId": self.block_id, "note": self.note}

    @classmethod
    def from_dict(cls, d: dict[str, Any]) -> KeyEvent:
        """Inverse of :meth:`to_dict`."""
        return cls(int(d["frame"]), str(d["type"]), str(d["blockId"]), d["note"])


def sanitize_control(x: NDArray[np.float64]) -> NDArray[np.float64]:
    """Non-finite control values become 0 (+inf → 1), then clip to [0, 1] (spec §3)."""
    return np.clip(np.nan_to_num(x, nan=0.0, posinf=1.0, neginf=0.0), 0.0, 1.0)


def _json_params(type_name: Any, params: dict[str, Any]) -> dict[str, Any]:
    """Params from patch JSON: drop ``null`` (= default) and read 7.0 as 7 for integers.

    A misspelled name stays an error even when its value is ``null`` (spec §5). JSON has a
    single number type, so an integer setting may be written ``7`` or ``7.0`` (spec §5);
    engines whose JSON parser cannot tell them apart behave the same way.
    """
    cls = BLOCK_TYPES.get(type_name) if isinstance(type_name, str) else None
    if cls is None:
        return params  # add_block reports the unknown type
    hints = typing.get_type_hints(cls.Params)
    out: dict[str, Any] = {}
    for k, v in params.items():
        if k not in hints:
            out[k] = v  # add_block reports the unknown name
        elif v is None:
            continue
        elif (
            isinstance(v, float)
            and v.is_integer()
            and (hints[k] is int or int in typing.get_args(hints[k]))
        ):
            out[k] = int(v)
        else:
            out[k] = v
    return out


def _reject_constant(name: str) -> Any:
    """``parse_constant`` hook of :func:`json.loads`: refuse ``NaN`` and ``±Infinity``."""
    raise PatchError(f"{name} is not valid JSON (a patch is standard JSON, spec §5)")


class Patch:
    """A graph of blocks connected by cables (spec §3, §5, §6).

    Parameters
    ----------
    catalog
        Catalog handed to every block through its :class:`~chaotic_sound.blocks.BlockContext`
        (default: the repository catalog, loaded when a dynamical block first needs it).
    """

    def __init__(self, catalog: Catalog | None = None) -> None:
        self.context = BlockContext(catalog=catalog)
        self.blocks: dict[str, Block] = {}
        self.cables: list[Cable] = []
        self.ui: dict[str, Any] = {}
        self.top_ui: Any = None
        """The patch's own optional ``ui`` object (editor state), preserved as is (spec §5)."""
        self.last_render: RenderStats | None = None
        self.last_taps: dict[str, NDArray[np.float64]] = {}

    @property
    def catalog(self) -> Catalog | None:
        """The catalog given at construction (``None`` means the default one)."""
        return self.context.catalog

    # -- building ----------------------------------------------------------------------

    def add(self, block: Block) -> Block:
        """Add an existing block; ids must be unique and there is at most one output."""
        if block.id in self.blocks:
            raise PatchError(f"duplicate block id {block.id!r}")
        if block.IS_SINK and any(b.IS_SINK for b in self.blocks.values()):
            raise PatchError("a patch has exactly one output block")
        self.blocks[block.id] = block
        return block

    def add_block(self, type_name: str, block_id: str, /, **params: Any) -> Block:
        """Create a block of the given patch-JSON ``type`` and add it.

        ``type_name`` and ``block_id`` are positional-only (the ``/``), so a parameter of any
        name, even ``block_id`` or ``context``, reaches the unknown-parameter check and raises
        ``ValueError`` instead of a ``TypeError`` about the call.
        """
        cls = BLOCK_TYPES.get(type_name) if isinstance(type_name, str) else None
        if cls is None:
            raise PatchError(f"unknown block type {type_name!r}; known: {sorted(BLOCK_TYPES)}")
        check_block_id(block_id)  # before the lookup below, which needs a hashable id
        if block_id in self.blocks:
            raise PatchError(f"duplicate block id {block_id!r}")
        cls.check_param_names(block_id, params)
        return self.add(cls(block_id, context=self.context, **params))

    def connect(self, src: str, dst: str) -> Cable:
        """Connect output ``"block.port"`` to input ``"block.port"`` (spec §3 rules)."""
        cable = Cable.parse(src, dst)
        for bid in (cable.src_block, cable.dst_block):
            if bid not in self.blocks:
                raise PatchError(f"no block with id {bid!r}")
        src_block, dst_block = self.blocks[cable.src_block], self.blocks[cable.dst_block]
        try:
            out_port = src_block.output_port(cable.src_port)
            in_port = dst_block.input_port(cable.dst_port)
        except KeyError as exc:
            raise PatchError(str(exc.args[0])) from None
        if out_port.type is not in_port.type:
            raise PatchError(
                f"cannot connect {src} ({out_port.type.value}) to {dst} ({in_port.type.value})"
            )
        if cable in self.cables:
            raise PatchError(f"cable {src} → {dst} already exists")
        taken = any(
            c.dst_block == cable.dst_block and c.dst_port == cable.dst_port for c in self.cables
        )
        if taken and not in_port.multi:
            helper = "control_sum" if in_port.type is SignalType.CONTROL else "sum"
            raise PatchError(
                f"input {dst} accepts only one cable (combine signals with a {helper} block)"
            )
        self.cables.append(cable)
        try:
            self.order()
        except PatchError:
            self.cables.pop()
            raise
        return cable

    def disconnect(self, src: str, dst: str) -> None:
        """Remove a cable."""
        cable = Cable.parse(src, dst)
        try:
            self.cables.remove(cable)
        except ValueError:
            raise PatchError(f"no cable {src} → {dst}") from None

    def remove(self, block_id: str) -> None:
        """Remove a block and every cable attached to it."""
        if block_id not in self.blocks:
            raise PatchError(f"no block with id {block_id!r}")
        del self.blocks[block_id]
        self.ui.pop(block_id, None)
        self.cables = [c for c in self.cables if block_id not in (c.src_block, c.dst_block)]

    # -- validation and order ----------------------------------------------------------

    @property
    def output(self) -> Block:
        """The patch's single output (sink) block."""
        outputs = [b for b in self.blocks.values() if b.IS_SINK]
        if len(outputs) != 1:
            raise PatchError(f"a patch needs exactly one output block (found {len(outputs)})")
        return outputs[0]

    def order(self) -> list[str]:
        """Block ids in processing order (Kahn's algorithm, ties broken by insertion order).

        The members of a drive loop (:meth:`units`) come one after the other. Raises
        :class:`PatchError` if the cables form any other cycle (feedback is not in v1).
        """
        return [bid for unit in self.units() for bid in unit]

    def units(self) -> list[tuple[str, ...]]:
        """Return the processing order as units: one block id, or the members of a drive loop.

        A **drive loop** (spec v0.9 §3 and §4.2 step 6, ADR 0039) is a cycle of Dynamical
        boxes joined only by ``sync`` → ``drive`` cables: two voices driving each other, or a
        ring of three or more. It is processed as one unit (:func:`process_loop`). The
        order is Kahn's algorithm on the graph where each loop is one node, placed at its
        first member in insertion order; without loops it is the plain block order. Any
        other cycle, and a box driving itself, raise :class:`PatchError`.
        """
        ids = list(self.blocks)
        comp = self._components(ids)
        units: dict[int, list[str]] = {}
        for bid in ids:  # insertion order: a unit's position is its first member's
            units.setdefault(comp[bid], []).append(bid)
        for c in self.cables:
            inside = comp[c.src_block] == comp[c.dst_block]
            if not inside or (c.src_block != c.dst_block and self._loop_cable(c)):
                continue
            members = sorted(units[comp[c.dst_block]])
            raise PatchError(
                f"cables form a cycle through {members} (feedback is not supported; only "
                "dynamical boxes may drive each other, sync into drive)"
            )
        indegree = dict.fromkeys(units, 0)
        children: dict[int, list[int]] = {k: [] for k in units}
        for c in self.cables:
            a, b = comp[c.src_block], comp[c.dst_block]
            if a != b:
                indegree[b] += 1
                children[a].append(b)
        ready = [k for k in units if indegree[k] == 0]
        ordered: list[tuple[str, ...]] = []
        while ready:
            k = ready.pop(0)
            ordered.append(tuple(units[k]))
            for child in children[k]:
                indegree[child] -= 1
                if indegree[child] == 0:
                    ready.append(child)
        return ordered

    def _loop_cable(self, c: Cable) -> bool:
        """Return whether a drive loop may contain ``c`` (a voice's ``sync`` into a ``drive``)."""
        src, dst = self.blocks[c.src_block], self.blocks[c.dst_block]
        return (
            src.type_name == "dynamical"
            and dst.type_name == "dynamical"
            and c.src_port == "sync"
            and c.dst_port == "drive"
        )

    def _components(self, ids: list[str]) -> dict[str, int]:
        """Strongly connected component of each block (Kosaraju's algorithm, iterative)."""
        nxt: dict[str, list[str]] = {bid: [] for bid in ids}
        prv: dict[str, list[str]] = {bid: [] for bid in ids}
        for c in self.cables:
            nxt[c.src_block].append(c.dst_block)
            prv[c.dst_block].append(c.src_block)
        finished: list[str] = []
        seen: set[str] = set()
        for root in ids:
            if root in seen:
                continue
            seen.add(root)
            stack = [(root, iter(nxt[root]))]
            while stack:
                node, it = stack[-1]
                child = next(it, None)
                if child is None:
                    stack.pop()
                    finished.append(node)
                elif child not in seen:
                    seen.add(child)
                    stack.append((child, iter(nxt[child])))
        comp: dict[str, int] = {}
        count = 0
        for root in reversed(finished):
            if root in comp:
                continue
            comp[root] = count
            count += 1
            todo = [root]
            while todo:
                node = todo.pop()
                for parent in prv[node]:
                    if parent not in comp:
                        comp[parent] = comp[root]
                        todo.append(parent)
        return comp

    def loop_sources(self, unit: tuple[str, ...]) -> list[int]:
        """For a drive loop ``unit``: the index (in ``unit``) of the member driving each member."""
        index = {bid: k for k, bid in enumerate(unit)}
        src = [-1] * len(unit)
        for c in self.cables:
            if c.dst_block in index and c.src_block in index:
                src[index[c.dst_block]] = index[c.src_block]
        return src

    def validate(self) -> None:
        """Check the whole patch (one output, acyclic)."""
        _ = self.output
        self.order()

    # -- rendering ---------------------------------------------------------------------

    def render(
        self,
        seconds: float | None = None,
        *,
        n_samples: int | None = None,
        sample_rate: float = DEFAULT_SAMPLE_RATE,
        block_size: int = DEFAULT_BLOCK_SIZE,
        events: Sequence[KeyEvent] = (),
        taps: Sequence[str] = (),
    ) -> NDArray[np.float64]:
        """Render the patch offline from t = 0.

        Give either ``seconds`` or ``n_samples``. The result does not depend on
        ``block_size`` (spec §6). Returns stereo audio of shape ``(n, 2)``.

        ``events`` are key events placed on exact frames (spec §6): the render splits its
        chunks there and applies the events of a frame, in their order, before rendering
        it. ``taps`` names output ports (``"block.port"``) whose whole signal is kept in
        :attr:`last_taps` (for tests and golden vectors).
        """
        if (seconds is None) == (n_samples is None):
            raise ValueError("give exactly one of seconds or n_samples")
        if not (math.isfinite(sample_rate) and sample_rate > 0):
            raise ValueError(f"sample_rate must be a positive number, got {sample_rate}")
        n_total = round(seconds * sample_rate) if seconds is not None else int(n_samples or 0)
        if n_total < 0:
            raise ValueError("the render length must not be negative")
        if block_size < 1:
            raise ValueError("block_size must be ≥ 1")
        self.validate()
        units = self.units()
        loops = {unit: self.loop_sources(unit) for unit in units if len(unit) > 1}
        output_id = self.output.id
        incoming: dict[tuple[str, str], list[tuple[str, str]]] = {}
        for c in self.cables:
            incoming.setdefault((c.dst_block, c.dst_port), []).append((c.src_block, c.src_port))
        for block in self.blocks.values():
            block.reset(sample_rate)
            if isinstance(block, Sum):  # its `law` follows the number of cables (spec §4.3)
                block.cables = len(incoming.get((block.id, "in"), []))

        tapped = [Cable._split(ref) for ref in taps]
        for bid, tap_port in tapped:
            if bid not in self.blocks:
                raise PatchError(f"no block with id {bid!r}")
            try:
                self.blocks[bid].output_port(tap_port)
            except KeyError as exc:
                raise PatchError(str(exc.args[0])) from None
        tap_chunks: dict[str, list[NDArray[np.float64]]] = {ref: [] for ref in taps}
        pending = sorted(events, key=lambda e: e.frame)  # stable: same-frame order is kept
        next_event = 0

        out = np.empty((n_total, 2))
        pos = 0
        while pos < n_total:
            while next_event < len(pending) and pending[next_event].frame <= pos:
                self._apply_event(pending[next_event])
                next_event += 1
            n = min(block_size, n_total - pos)
            if next_event < len(pending):
                n = min(n, pending[next_event].frame - pos)
            signals: dict[tuple[str, str], NDArray[np.float64]] = {}
            for unit in units:
                if len(unit) == 1:
                    bid = unit[0]
                    inputs = self._inputs(bid, incoming, signals, set())
                    for name, signal in self.blocks[bid].process(n, inputs).items():
                        signals[(bid, name)] = signal
                    continue
                # A drive loop: its members' drive cables are computed inside the loop.
                members = [typing.cast(Dynamical, self.blocks[bid]) for bid in unit]
                loop_inputs = [self._inputs(bid, incoming, signals, {"drive"}) for bid in unit]
                results = process_loop(members, loops[unit], n, loop_inputs)
                for bid, result in zip(unit, results, strict=True):
                    for name, signal in result.items():
                        signals[(bid, name)] = signal
            out[pos : pos + n] = signals[(output_id, "main")]
            for ref, key in zip(taps, tapped, strict=True):
                tap_chunks[ref].append(np.array(signals[key], copy=True))
            pos += n
        self.last_taps = {
            ref: np.concatenate(chunks) if chunks else np.zeros(0)
            for ref, chunks in tap_chunks.items()
        }

        diagnostics = {b.id: d for b in self.blocks.values() if (d := b.diagnostics())}
        self.last_render = RenderStats(sample_rate, n_total, diagnostics)
        return out

    def _inputs(
        self,
        bid: str,
        incoming: dict[tuple[str, str], list[tuple[str, str]]],
        signals: dict[tuple[str, str], NDArray[np.float64]],
        skip: set[str],
    ) -> dict[str, NDArray[np.float64] | None]:
        """Return the prepared inputs of ``bid`` (spec §3); ports in ``skip`` read ``None``."""
        inputs: dict[str, NDArray[np.float64] | None] = {}
        for port in self.blocks[bid].INPUTS:
            sources = incoming.get((bid, port.name), [])
            if not sources or port.name in skip:
                inputs[port.name] = None
                continue
            # Each control cable is sanitized on its own; a multi-cable control input
            # (control_sum.in) receives the raw sum and applies its own gain and clip.
            clean = sanitize_control if port.type is SignalType.CONTROL else np.copy
            total = clean(signals[sources[0]])
            for src in sources[1:]:
                total = total + clean(signals[src])
            inputs[port.name] = total
        return inputs

    def _apply_event(self, event: KeyEvent) -> None:
        """Send a key event to its block; an unknown id or a block without keys ignores it."""
        block = self.blocks.get(event.block_id)
        name = "note_on" if event.type == "noteOn" else "note_off"
        handler = getattr(block, name, None)
        if handler is not None:
            handler(event.note)

    # -- serialization -----------------------------------------------------------------

    def to_dict(self) -> dict[str, Any]:
        """Patch JSON (spec §5); the optional ``ui`` objects (top level, blocks) are preserved."""
        blocks = []
        for b in self.blocks.values():
            d = b.to_dict()
            if b.id in self.ui:
                d["ui"] = self.ui[b.id]
            blocks.append(d)
        out: dict[str, Any] = {
            "format": PATCH_FORMAT,
            "version": PATCH_VERSION,
            "blocks": blocks,
            "cables": [c.to_dict() for c in self.cables],
        }
        if self.top_ui is not None:
            out["ui"] = self.top_ui
        return out

    @classmethod
    def from_dict(cls, data: dict[str, Any], catalog: Catalog | None = None) -> Patch:
        """Build a patch from its JSON form (spec §5); every invalid document raises PatchError.

        Unknown keys, types or params are errors. ``version`` is the number 0 (``0.0`` is the
        same JSON number; ``false`` is not). ``blocks`` and ``cables`` may be omitted or
        ``null``, which mean ``[]``, as in the TypeScript engine. The graph rules that need
        the whole patch (exactly one output) are checked by :meth:`validate` and
        :meth:`render`.
        """
        if not isinstance(data, dict) or data.get("format") != PATCH_FORMAT:
            raise PatchError("not a chaotic_sound patch (missing 'format')")
        version = data.get("version")
        # `False == 0` in Python, so exclude booleans explicitly (JSON's false is no number).
        if isinstance(version, bool) or version != PATCH_VERSION:
            raise PatchError(f"unsupported patch version {version!r}")
        if unknown := set(data) - _TOP_KEYS:
            raise PatchError(f"unknown top-level key(s) {sorted(unknown)}")
        blocks = data.get("blocks")
        cables = data.get("cables")
        blocks = [] if blocks is None else blocks
        cables = [] if cables is None else cables
        if not isinstance(blocks, list) or not isinstance(cables, list):
            raise PatchError("'blocks' and 'cables' must be arrays")
        patch = cls(catalog=catalog)
        for spec in blocks:
            if (
                not isinstance(spec, dict)
                or set(spec) - _BLOCK_KEYS
                or not {"id", "type"} <= set(spec)
            ):
                raise PatchError(
                    f"bad block entry {spec!r} (needs 'id' and 'type'; "
                    f"allowed keys: {sorted(_BLOCK_KEYS)})"
                )
            params = spec.get("params", {})
            if not isinstance(params, dict):
                raise PatchError(f"block {spec.get('id')!r}: 'params' must be an object")
            params = _json_params(spec["type"], params)
            try:
                patch.add_block(spec["type"], spec["id"], **params)
            except PatchError:
                raise
            except ValueError as exc:
                raise PatchError(str(exc)) from None
            if "ui" in spec:
                patch.ui[spec["id"]] = spec["ui"]
        for cable in cables:
            if not isinstance(cable, dict) or set(cable) != _CABLE_KEYS:
                raise PatchError(f"bad cable entry {cable!r} (it needs exactly 'from' and 'to')")
            patch.connect(cable["from"], cable["to"])
        if "ui" in data:
            patch.top_ui = data["ui"]
        return patch

    def to_json(self, indent: int = 2) -> str:
        """Patch JSON as a string.

        Non-ASCII text is written as is, except unpaired surrogates (possible in ``ui``
        strings), which are escaped like JavaScript's ``JSON.stringify`` does, so the text
        can always be saved as UTF-8.
        """
        text = json.dumps(self.to_dict(), indent=indent, ensure_ascii=False)
        return _UNPAIRED_SURROGATE.sub(lambda m: f"\\u{ord(m.group()):04x}", text)

    @classmethod
    def from_json(cls, text: str, catalog: Catalog | None = None) -> Patch:
        """Inverse of :meth:`to_json`.

        The text must be standard JSON: Python's parser also accepts ``NaN`` and
        ``Infinity``, which JSON (and JavaScript's ``JSON.parse``) does not, so they raise
        :class:`PatchError`.
        """
        try:
            data = json.loads(text, parse_constant=_reject_constant)
        except ValueError as exc:  # also Python's limit on integers of more than 4300 digits
            raise PatchError(f"not valid JSON: {exc}") from None
        return cls.from_dict(data, catalog=catalog)

    def save(self, path: str | Path) -> None:
        """Write the patch JSON to ``path`` (UTF-8)."""
        Path(path).write_text(self.to_json() + "\n", encoding="utf-8")

    @classmethod
    def load(cls, path: str | Path, catalog: Catalog | None = None) -> Patch:
        """Read a patch JSON file (UTF-8)."""
        return cls.from_json(Path(path).read_text(encoding="utf-8"), catalog=catalog)
