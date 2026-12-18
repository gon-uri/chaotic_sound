# 0042. The face of the neuron, a lesson on bursts, and its rhythm in Learn more

- Status: Proposed
- Date: 2026-12-18

## Context

ADR 0038 added the Hindmarsh–Rose neuron, a system that only the Chaos box runs: its period
P is the time from one burst to the next, and its gate on z near 30 % fires once per burst.
The box showed it as any other Chaos box: an orbit in space, which hides what matters, the
spikes in groups and the silences between them. There was no lesson, and the exhibit's
"Its rhythm" panel drew a spectrum with 1/P marks that mean little for a system with no
note. In Spanish at about 800 px the exhibit's title column was narrower than its longest
word ("HINDMARSH–").

Constraints: the first load was 213.5 of 300 kB gzip and should grow by about 1 kB at most;
three themes, 375 px, a text alternative, `?fakeprobes`; no sound in tests; every claim of a
lesson measured.

## Decision

1. **A dense trail for bursters (engine).** The Chaos block's live trail keeps 8 times as
   many points per period for a system whose catalog `period_method` is `burst`
   (`BURST_TRAIL_DETAIL = 8`, 256 points a period, `BURST_TRAIL_CAPACITY = 1024`, so 4
   periods): at the usual 32 points a period one burst of 5 spikes is 6 points and the
   spikes vanish. Other systems keep `TRAIL_CAPACITY` and their stride. Probes still never
   change a sample, and the allocation test runs with probes on.
2. **The face.** A Chaos box that runs a burster (`learn/bursters.ts`) shows, by default, a
   scrolling spike train: x above, z beneath (and y when the section is y), each lane in the
   box's output units (0 to 1), the section's threshold as a dashed line on its lane, a tick
   at the bottom at each rise of the gate, and the spike count above each burst. Under it, a
   counter of the spikes in the last 8 bursts (DOM text, so a screen reader reads it) and a
   Spikes / Orbit toggle; the view is local state of the face, not saved in the patch. The
   canvas has `role=img` and a description. The face is its own chunk (`nodes/neuronFace.tsx`,
   `React.lazy`), downloaded only when a box runs a burster.
3. **Bursts are found as the lab finds them** (`learn/neuron.ts`, after
   `lab/.../analysis/bursts.py`): a spike is a rise of x through 0; the lowest x between two
   spikes is a trough; Otsu's split of the troughs separates the silences from the slow
   spikes; a burst begins at the first spike after a silence. The face takes the split from
   a still run at the knob (the trail is too short to split well) and falls back to −1.05.
4. **Runs at 1024 points a period.** `integrateOrbit` near its largest step (256 points a
   period gives h ≈ 0.093) falls at the bottom of the knob into a regular orbit (bursts of 5
   or 6 spikes, CV 0.14) while the playing box, with much finer steps, is chaotic there. At
   1024 points a period the offline run agrees with the box. The face's still picture, the
   lesson's widget and the exhibit's rhythm use 1024.
5. **The lesson "A neuron that keeps time"** (`neuron`, 7 steps, both languages). Its patch
   is the preset Neuron Drummer with the tick muted and the line on z at 50 %; the class
   moves the line to 30 % (one beat per burst), reads the histogram of the time between
   bursts (a widget, `burstRhythm`), turns the current, puts the section on x (a roll), and
   the last step loads the drummer. Every number is measured in
   `test/lessons.experiments.test.ts` ("lesson 8"). The road-to-chaos lesson now names it as
   `next` (the chain test requires it).
6. **What the knob does, said as measured.** The brief and the preset's tryThis line say
   the bursts lengthen as the current grows. Measured in the box over the knob's range, the
   mean spikes per burst stay between 4.5 and 5.2 and the longest bursts have 8 to 13
   spikes; the time between bursts keeps a spread of 28–38 % and a mean within 5 % of P (the
   box rescales time to keep P, as a voice keeps its note). The lesson says the spread
   stays; it does not say the bursts lengthen.
7. **The teacher's plan and worksheet**, a key picture (x and z over 4 periods from the
   lesson's own patch, a dashed mark at each gate), and a fifth class in the course.
8. **Learn more.** For a system that is not a voice the "Its rhythm" panel shows the two
   histograms (time between bursts in units of P, spikes per burst) instead of the
   spectrum, and the waveform is titled a spike train. The exhibit's header wraps its
   actions to a new line before the titles shrink below 24rem, and a title may break
   anywhere as a last resort.

## Consequences

- The first load grows by the toggle and the face's loader only; the face, the burst
  finder and the rhythm run are a chunk of their own.
- A box that runs the neuron is about 40 px taller in the spikes view; the editor's layout
  size for a Chaos box (`boxSize`) was not changed.
- `?fakeprobes` publishes a dense trail for a burster, so the face can be checked without
  the engine.
- The system page's line that P "grows from 152 to 177" is not what the period table shows
  (roughly flat, 162 at u = 0 and 164 at u = 1); left for the page's owner.
- If another bursting system is added, it needs only a line in `learn/bursters.ts` and a
  catalog `period_method` of `burst`.
