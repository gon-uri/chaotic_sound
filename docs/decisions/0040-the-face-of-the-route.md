# 0040. The face of the route: a Range switch, a live bifurcation diagram, a lesson and its class

- Status: Proposed
- Date: 2026-12-18

## Context

ADR 0033 (spec v0.9 §4.2) gave the dynamical box a `range` setting: `"chaos"` (the default)
or `"route"`, which hands the knob a second stretch of the parameter where the orbit walks
the period-doubling cascade into chaos, with its landmarks (three doublings, the onset of
chaos, the period-3 window) at fixed knob places. Only Rössler, Chua and Sprott's jerk have
a route. The engine and catalog were done; the editor showed none of it. A cascade is the
most famous road into chaos and the clearest one to hear (a tone an octave below fades in at
each doubling), and the app could not let anyone see where on the road they were.

Constraints: the index of systems (`systemFacts`) does not say which systems have a route
and is not this batch's to change (agent H owns it); a system's tables arrive later than the
box (ADR 0032); first-load budget 300 kB gzip; three themes, 375 px, keyboard and screen
readers; no sound in tests.

## Decision

1. **The switch.** A voice whose system has a route shows a vertical Chaos / Route switch
   at the end of its Param row (no extra row: a chaos voice keeps its height). It appears
   once the system's tables have loaded, because only they say whether a route exists. The
   switch writes one undoable edit `{range, param: null}`: changing the range **resets the
   knob to that range's default** (the route's is 0, one loop), because a knob position
   means another parameter on the other range. Choosing Chaos stores nothing (the default).
2. **A system without a route keeps the setting.** Changing the system of a voice on its
   route to Lorenz leaves `range: "route"` in the patch; the engine plays the chaotic range
   for a system without a route (ADR 0033), and the face shows the classic knob, no switch
   and no diagram. Changing back brings the route back. The patch stays valid throughout.
3. **Every reading goes through `entry.forRange(range)`.** The knob's readout and ticks
   (landmarks on the route), the phase screen, the exhibit's hero, twins, sound, λ and the
   poster, the gallery's miniatures. `orbitDiagramColumn` mapped p to u linearly; it now
   uses `knobOfParam`, the inverse of the (possibly decreasing) knob map.
4. **The picture.** Under the Param row of a voice on its route, a bifurcation diagram
   (`route/RouteDiagram.tsx`): the knob along the bottom, the loop's peaks of the heard
   variable up the side, a cursor at the knob (live from the probe when a cable moves it),
   the landmarks as dashed lines named under the axis (labels that do not fit are left out,
   except the window's), the window as a band, and the stretch in words ("Two loops: an
   octave below joins"). It is a slider: drag or click to set Param, arrows by 0.01, Page
   Up/Down to the next landmark, Home/End; when a cable drives Param it is a picture
   (`aria-disabled`) whose cursor follows. Its text alternative is the slider's value text
   ("Param 0.25: Two loops: an octave below joins").
5. **Computed off the main thread, once per system.** 192 columns of `bifurcationDiagram`
   (about 0.1–0.2 s) in a module worker (`route/route.worker.ts`), cached per system for the
   page's life; tests without workers compute in place. The diagram, its worker and its
   strings are a lazy chunk (RouteDiagram 4.1 kB gzip, the face's wrapper 0.3 kB, the worker
   21 kB raw), loaded only when a voice is on its route.
6. **The ladder.** Beside the words, four rungs ¼ ⅓ ½ f₀: the tones under the note that the
   present stretch adds. A rung is lit within 25 dB of the note, dim 25–50 dB under it, off
   below; chaos smears the low rungs. The table per stretch (`route/regime.ts`, `LADDER`) is
   pinned by measurement (`lessons.experiments.test.ts`) on all three systems.
7. **Where it fits at 375 px.** The diagram takes the box's width (about 240 px) and 92 px
   of height plus two lines of words; the layout reserves the room (`ROUTE_OPEN_HEIGHT`
   150). Nothing is hidden on a phone.
8. **Learn more.** On the route, the exhibit's scrubber gives way to the wide diagram (long
   labels and a strip where the lab measured λ > 0), with a button back to the chaotic
   range; off it, a short panel offers the route ("Play this voice on the route", or "Show
   the route" when the exhibit is not bound to a box, with a local range).
9. **The lesson "The road to chaos"** (lesson 7, after "Chaos or noise?"; 7 steps, tonality
   0, A4, Rössler): play; turn past 0.3 (two loops); the octave below; past 0.53 (four
   loops, "you may see it better than hear it": f₀/4 is about 41 dB under the note); past
   0.76 (chaos, "a breath of noise creeps around the tone", not "rough": on Rössler about
   88 % of the power stays on the lines at 0.8); a guess; and the end on the period-3
   window (85–90 %), where f₀/3 sounds about 20 dB under the note and the octave below is
   gone. Its widget (`routeDiagram`) is the same diagram, as a slider. Every claim is
   measured in `lessons.experiments.test.ts`. **Feigenbaum's δ is left out**: no page in
   `docs/` sources its history yet (ADR 0037).
10. **The class.** The teacher's plan and worksheet for the lesson (both languages), and the
    second cut of the course becomes **four classes**; class 4 is the road to chaos, a pairs
    activity and the preset Doubling Staircase.
11. **Three presets:** Doubling Staircase (a sample-and-hold walks Rössler's route one stair
    every 8 s: 1, 2, 4, 8 loops, chaos, then the window), Chord on the Route (Chua, Sprott
    and Rössler on three stretches of an A chord; the Rössler voice's window adds a low D),
    Road on the Keys (Sprott's jerk on the keyboard with Param as the road). All at −16 LUFS
    (the audit's window).
12. **Smaller chunks.** A system's chunk carried the lab's whole `info` block; the app reads
    only `candidate_range`, `lyapunov` and `lyapunov_per_period` (and, on a route, the
    last). `catalogPlugin.ts` keeps those, rounded to 4 significant digits: Rössler, Chua
    and Sprott's chunks go from about 42 to 34 kB gzip, the others from about 21 to 17 kB.
    A test checks that the engine reads a chunk and the full entry the same.

## Consequences

- A visitor can see and hear where on the road a voice is, and turn it there by hand.
- The pages of Rössler, Chua and Sprott's jerk describe their route, marking our own
  measurements as ours; Lorenz's and Duffing's say why they have none.
- First load: 208.6 kB gzip before this work, 210.0 kB after (budget 300). The growth is
  the switch, the range-aware face, the three presets' JSON and their words.
- The diagram of Chua's stretch of eight loops shows more than eight values: its cascade
  settles slowly within the transient the diagram allows. It reads as "crowding in", which
  is what the words say, but it is not a clean 8.

## Alternatives considered

- **The switch before the tables load** (from the index): needs a `route` flag in
  `systemFacts`, which another agent owns in this batch. Possible later; it would remove
  the switch's late appearance.
- **Keeping the knob position on a range change:** the same u means another parameter and
  another stretch; a jump to "chaos at 0.5" surprised more than a reset to one loop.
- **Clearing `range` when the system changes:** loses the visitor's choice when they look
  at another system and come back; the engine already plays the chaotic range there.
- **Its own Range row:** costs 52 px on every voice of a route system, also on the chaotic
  range.
- **Computing the diagram on the main thread:** up to 0.2 s per system blocks a knob turn;
  a worker costs one small chunk.
- **The diagram in place of the phase screen:** the orbit's shape is what changes most
  visibly at a doubling; both stay.
- **Stripping `prominence` too:** the engine checks its length; dropping it needs an engine
  and spec change.
