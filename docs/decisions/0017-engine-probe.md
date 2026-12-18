# 0017. Live probes: a data-only window into the running engine

- Status: Proposed (made by Claude while building the live displays; listed in `docs/REVIEW.md`)
- Date: 2026-12-18

## Context

Nothing on screen moved while the sound played. The boxes are to show what they do: the
attractor drawn live on each dynamical box, knobs that show their modulated value, level
meters. The UI runs on the main thread, the engine on the audio thread, so the values must
travel by message.

Constraints:
- ADR 0011: only plain data and flat buffers cross `EnginePort`, so a future C++/WebAssembly
  core can offer the same thing.
- The sound must not change, and probing must cost nothing when it is off.
- `process()` must not allocate (ADR 0016 budget).
- New block types (filter, delay, reverb) were on their way; they had to work without a
  probe at first (they report one now, see point 2).
- ADR 0016 left an open item: two golden checks read TypeScript internals.

## Decision

1. **Port.** `EnginePort` gets three methods:
   - `setProbing(on)`: off by default; it survives `load`, `edit` and `reset`.
   - `probeLayout()`: plain data. For each probed block, in patch order: id, type, the names
     of its scalar values, their offset, and its trail shape (`trailDim`, `trailCapacity`,
     `trailOffset`). The `version` changes only when the layout changes.
   - `readProbes(out)`: writes one frame into a caller's `Float32Array` or `Float64Array`,
     restarts the peak meters, returns the layout version. It allocates nothing.
2. **Values.** Read at the end of the latest chunk:
   - modulator, control_sum: `out`;
   - dynamical: `param`, `amp`, `tonality` (the smoothed values in use, so they follow a
     cable), `hz` (the fundamental heard: f with pitch lock, f·P(u_default)/P(u) without),
     `level`;
   - sum: `level`; output: `level_l`, `level_r` (after volume and soft clip).
   - filter: `cutoff`, `resonance` (the smoothed controls, knob or cable), `level`;
     delay: `time` (the control), `seconds` (the delay length the tape slew has reached),
     `mix`, `level`; reverb: `mix`, `level`. (Added with the effect boxes, ADR 0018.)
   - A level is the peak of |out| since the last read. A value with no chunk rendered since
     the last reset is NaN (the UI leaves it out).
3. **Trail.** Each dynamical block keeps a ring of 256 recent states (all variables, system
   units). It takes one state every stride = max(1, round(fs / (32·f))) samples, with f the
   `hz` above, so about 32 points per oscillation and 8 oscillations whatever the note. The
   spacing continues across chunks. With probing on at t = 0, the first point is the
   initial state, so the trail is x(k·stride). A recreated block starts a fresh trail.
4. **Block hooks.** `BlockRuntime` gets an optional `probeInfo` and the optional methods
   `setProbing` and `readProbe`. A block without them is left out of the frames.
   - Values that are just "the last sample" are read lazily from the block's own buffers
     (it only remembers the chunk length), so they cost nothing in `process()`.
   - Peaks and the trail run only while probing, one branch per chunk. State lives in typed
     arrays (`core/probe.ts`: `PeakMeter`, `Trail`), so nothing is boxed.
5. **Worklet transport** (`adapters/worklet/probe-sender.ts`, `protocol.ts`).
   - The UI sends `{ type: "probe", enabled, framesPerSecond }` (default 30).
   - While playing, the worklet posts `probeFrame` messages: one `Float32Array`, transferred
     (moved, not copied). The layout goes as `probeLayout` only when its version changes,
     always before the first frame that uses it.
   - The UI decodes a frame (`decodeProbeFrame`, which copies the trails out) and sends the
     buffer back (`probeBuffer`). The worklet keeps up to 4 spare buffers and reuses one of
     the right length; it allocates only at start, after a layout change, or if the UI keeps
     buffers. So per frame the audio thread allocates only the message object.
6. **Web bridge.** Probing is on while playing and while the page is visible. A page that
   stays hidden for one second pauses it; a shorter blip changes nothing, because pausing
   restarts the trails. Stop and a crashed engine clear the probe store.
7. **Golden checks.** The initial-state and modulator checks in `test/golden.test.ts` now read
   only through `EnginePort` (the trail's first point; the modulator's `out` after each
   sample of a window). This closes the open item of ADR 0016.

## Consequences

- Measured (M1, Node 24, under heavy machine load, so ±20%): with probes on, rendering
  costs about 1–2% more (06_chaotic_chord: 842 → 859 ms per 10 s of audio). With probes
  off, no difference is measurable. `readProbes` takes 4–10 µs per frame; decoding a frame on
  the main thread about 14 µs.
- A frame is 4 bytes per float: about 3 KB per dynamical box (5 values + 1 + 256 × 3), 15 KB
  for the five-voice chord, 30 times a second. The layout message is about 1 KB.
- Allocation probe: unchanged with probes on (the same ~20 bytes per quantum as before, from
  the dynamical kernel); nothing from the probe code, `readProbes` included.
- Audio is bit-identical with probes on, off, or toggled while playing (all demo patches).
- The main thread allocates per frame (a Map, small objects and the trail copies, about
  100 KB/s for five voices). That is well within what its garbage collector handles.
- The golden modulator check now reads the windows one sample at a time instead of in
  `block_size` chunks; chunk boundaries inside a window are no longer exercised there (the
  modulator's arithmetic does not depend on them).
- A new block type may add a probe later by implementing the three hooks.

## Alternatives considered

- **A `SharedArrayBuffer` ring** written by the worklet and read by the UI: the textbook
  answer (no messages at all). It needs cross-origin isolation (`COOP`/`COEP` headers), and
  GitHub Pages cannot set headers. It is the upgrade path if the site moves to a host that
  can; the frame layout would stay the same.
- **One message per block, or JSON values**: many more objects per frame on the audio thread.
- **A new buffer per frame**: simpler, but about 450 KB/s of garbage on the audio thread for
  the chord patch. Recycling costs a few lines.
- **Callbacks or events from the core**: they would make the core push data at the UI; a
  polled, data-only read fits the port (and a C++ core) better.
- **Computing the values in the worklet adapter from the output buffers**: the smoothed knob
  values and the ODE states are internal to the blocks; only the core can report them.
