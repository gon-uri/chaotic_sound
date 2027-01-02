# Review: decisions waiting for the owner

- Last updated: 2026-12-31: section G, item 118 (the start page, after your notes from the phone).
- Before that: 2026-10-26, after the owner's third round of answers (section A3).
- Section A records how those answers were applied.
- Section B lists the new choices I made that need a look. Each has a recommendation; edit or
  strike freely.

> **How to listen:** `cd lab && uv run python scripts/render_demos.py`, then open
> `lab/outputs/demos/` (WAVs, spectrograms and `report.md`). There is also an interactive
> tour in `lab/notebooks/01_tour.ipynb`.

## A. Your answers, applied (engine v0.3, catalog v2)

| # | Your answer | What I did |
|---|---|---|
| 1 | Synthesis in the browser: OK | ADR 0001 accepted |
| 2 | TypeScript first, modular and hexagonal so that C++ later is easy | ADR 0002 accepted; **ADR 0011**: core, ports and adapters, a narrow data-only `EnginePort`, a C-style DSP kernel, and golden tests as the language-neutral contract |
| 3 | Lab → JSON catalog: OK | ADR 0003 accepted; catalog format v2 |
| 4 | One engine runs the patch: OK | ADR 0004 accepted |
| 5a | One cable per control input; use an "additive" block to combine | New **Control Sum** box: clip(gain · Σ in, 0, 1). A second cable is rejected with a hint (ADR 0013) |
| 5b | dB amp curve toggle, on by default, 0.5 = half the volume | `amp_curve = "perceptual"` (default): g = a^1.661, −10 dB per halving, i.e. half as loud. `"linear"` is available |
| 6–7 | OK | ADR 0006, 0007 accepted |
| 8 | Pitch input on dynamical boxes, overriding the note | `pitch` input: q ∈ [0, 1] maps linearly in semitones from `pitch_min` to `pitch_max` (default A1 … A5, so 0.5 = A3) |
| 9 | OK | |
| 10 | No need for chaos-only ranges; stability and musicality first; the default may move to mid-band; replace Thomas if needed | New range rules (**ADR 0012**): hysteresis test, a musicality criterion, chaos ≥ 60%, windows allowed, default at mid-range. **Thomas replaced by the Rikitake dynamo**, the screening's top pick |

The code review (55 confirmed findings, none high severity) is fixed. The spec now pins every
formula exactly (spec v0.3): the smoothers, the DC blocker, the modulator phase, portable
seeding, null and unknown-key handling, and the note grammar. The test suite went from 132
to 215 tests.

## A3. Your third round of answers, applied (spec v0.5)

| # | Your answer | What I did |
|---|---|---|
| B1–B8 | "I agree with all the recommendations" | Kept: the parameter slew, the peak-limited level, mid-range defaults (classic values kept as `p_reference`), absolute pitch mapping, Rikitake's top set by hand, notes C0–C8, the TypeScript tooling |
| B5 | Output volume perceptual, Sum gain linear | **Output volume now uses the amp curve**: v^1.661, so halving the knob is −10 dB. The default 0.8 is a gain of 0.69, so patches are about 1.3 dB quieter than before. Sum gain stays a linear mixing coefficient (spec §4.4) |
| Tonality | Design D, also as an input, default 0.3 | **Implemented** as the `tonality` knob and input of every dynamical box (spec §4.2 step 7, ADR 0015). Choices to check by ear: **B6** |

Still open from that list: **B3**, whether the Learn-more pages should offer a "classic
value" button that sets the knob to the dysts value (ρ = 28, c = 5.7, …). *My
recommendation: yes; it is one button and a nice bridge to the literature.*

## B2. Phase 2 (TypeScript engine), new and ready to try

```bash
npm install          # once
npm run playground   # then open http://localhost:5173, pick a patch, press Play
```

- **What exists:**
  - `packages/engine`: a hexagonal core, ports and adapters (ADR 0011);
  - `apps/playground`: a developer page that plays every example patch live in the browser,
    with live knobs and WAV export.
- **Parity with Python:** on all 15 fixtures, the initial states are bit-identical and the
  first 2048 samples agree to ≤ 3e-13 (usually exactly). The long-run statistics match.
- **Speed:** in Node, 20 s of your two-voice example renders in 0.7 s. In the browser, the
  worklet renders in real time with no errors.
- **Choices to check:**
  - (a) No build step: Node runs the TypeScript directly; Vite bundles it for the browser.
  - (b) The playground is a developer tool, not the Phase 3 editor.
  - (c) Live edits:
    - Knobs and the pitch settings change inside the running box, which keeps playing
      without a restart.
    - Structural settings (system, observable, seed, modulator settings) recreate that box.
    - Boxes that are not edited are never reset.

    See spec §6.
  - (d) An independent multi-lens review of the TS engine found 55 issues (one high: a test
    that could not detect a broken live knob); 36 were confirmed by skeptics, none refuted
    as harmful. The fixes and the decisions they needed are in **B5**.
  - (e) **CI** (`.github/workflows/ci.yml`) runs both test suites, but only on pull requests
    and on demand, to save Actions minutes on the private repo. Running it on every push is a
    one-line change. Do you want that?

## B3. Phase 3 (editor MVP), new and ready to try

```bash
npm run web   # then open http://localhost:5174
```

- **What it does:** add boxes from the toolbar, drag cables from an output (right) to an
  input (left), turn knobs, press Play, open "Learn more" on any dynamical box, load an
  example, save or open a JSON patch, undo with Cmd+Z.
- **Choices I made for you to judge:**
  - (a) A clean diagram look in dark and light themes: orange for audio, blue (dashed) for
    control.
  - (b) Patches without saved positions are laid out left to right by signal flow.
  - (c) Learn more = the 3D attractor at the box's current parameter + the knob's range +
    the system page. The pages are drafts and say so.
  - (d) Every edit is validated by the engine itself, so the editor cannot build a patch the
    engine would reject.
  - (e) All UI strings are in `apps/web/src/strings.ts`, ready for translation.
- Open questions are in `docs/design/web-app.md` §5: visual style, page order, default
  patch, mobile.

## B5. Engine review fixes (spec v0.4, ADR 0014: Proposed)

Decisions I made while fixing the review's findings. Each has a recommendation; nothing
changes the sound of a patch played without live changes (the golden vectors are unchanged).

1. **Every knob move is the same kind of edit.** `setParam` and an `edit` of `setParams`
   behave identically. Knobs and pitch settings change inside the running box, other
   settings recreate it, and invalid values roll back. *Recommendation: keep.*
2. **Loads and edits are atomic.** A bad patch (from a file or the editor) raises an error
   and the old patch keeps playing untouched. *Keep.*
3. **Sum/Control Sum gain, Output volume and the amp-curve toggle now glide over 5 ms** after
   a live change, instead of clicking. A steady value is applied exactly. *Keep.*
4. **Guards in both engines.** The pitch smoother restarts from a new cable's first value. A
   non-finite DC-blocker state is cleared and counted as a safety reset. The Output turns NaN
   into silence. The catalog check now requires finite tables with σ, π, P > 0. *Keep.*
5. **Patch files.** `{"foo": null}` is now an error in Python too (a typo stays a typo).
   `"seed": 7.0` is accepted as 7 in Python too: JavaScript cannot tell them apart. *Keep.*
6. **No allocation on the audio thread**, and a much stricter purity test for the core.
7. **The unused `DiagnosticsSink` port was removed.** The adapters poll diagnostics instead
   (ADR 0011 implementation notes).
8. **Still open:** two golden checks (initial states, modulator outputs) read TypeScript
   internals. A C++ core would need a small data-only probe on `EnginePort` for them. I would
   add it when the C++ work starts.
9. **Done**, see **B7**: tests that catch the review's surviving mutations, more golden
   fixtures, the Python edge cases of the patch format, and per-system integration kernels.

New for you: `docs/dev/typescript-for-python.md`, a short guide to the TypeScript idioms used
in the code, written for a Python programmer.

## B6. Tonality: choices to check by ear (ADR 0015)

Try it in the editor (`npm run web`, the **Tonality** knob on each dynamical box) or in the
demos. All demos now play at the default 0.3.

1. **Phase tracking instead of fixed-phase partials.** The prototype's partials beat against
   the raw sound at intermediate settings (a 2–4 dB tremolo at 0.3). Each partial now follows
   its band's slowly smoothed phase. *Recommendation: keep.*
2. **At 1 the tone is steady but alive**, not a static stack of sines: the partials keep the
   attractor's slow phase wander (90–100% harmonic).
3. **Mix law** (1 − τ)^0.75 / τ^0.75: level within about ±1.2 dB across systems and settings.
4. **Lorenz at intermediate settings reads about 8–10 cents sharp**, because of its broad
   spectrum. The other systems stay within about 6 cents (10 seeds). I found no variant that fixes this without
   bringing the beating back.
5. **8 harmonics** (over 99.9% of the power for all five systems over the whole knob
   range). Cost: about 0.9% of a core per voice.
6. **An independent verification found and I fixed** an overshoot after fast pitch drops
   (the band filter is now modulation-safe), a click when turning tonality to 0, sporadic
   ticks at the default setting (a coherence floor), and stale state when switching it on
   again. Details: ADR 0015, "Fixes after the independent verification".
7. **Open:** a second "brightness" knob (idea note, question 2).

## B7. Engine hardening (ADR 0016: Proposed)

Five pieces of work, each checked by an independent mutation-testing agent, then merged on
top of the tonality work.

1. **Tests.** The TypeScript engine has 610 tests (161 before) and the Python lab 450 (259).
   Almost all the plausible bugs the verifiers injected are now caught.
2. **Golden contract** (how the two engines must agree; spec §6). Choices to check:
   - The first 2048 samples within 1e-12 for TypeScript (17 of 23 goldens are bit-exact).
   - Long-run statistics within 10 standard deviations of a 13-seed ensemble.
   - Eight new golden-only fixtures.
   *Recommendation: keep.*
3. **Per-system kernels.** One hand-written integration kernel per system, bit-identical to
   the generic one. A voice is 1.4–2.8× faster, so at A7 one core runs 22–46 voices (about 10
   before). Adding a system now also needs a kernel; the add-system skill says so.
4. **Patch-file rules shared by both engines** (`examples/documents.json`, 146 cases):
   - standard JSON;
   - `version` 0 (`0.0` accepted);
   - `blocks`/`cables` may be null;
   - ids need a UTF-8 encoding;
   - names such as `toString` are unknown params;
   - writers (the editor's Save too) leave out default values;
   - the patch's own `ui` object is kept.
   *Recommendation: keep.*
5. **Real-time budget.** The audio loop now allocates almost nothing. The test allows 32 bytes
   per audio block, because exactly zero depends on V8's JIT and would make the test flaky.
6. **Two live-edit details:**
   - A pitch cable swapped for another between two audio blocks glides from the old pitch
     (5 ms) instead of jumping.
   - An edit whose values depend on each other (`pitch_min` and `pitch_max` moved past each
     other) rebuilds the box.
   *Recommendation: keep both.*
7. **Other fixes found by the review:**
   - rollback order;
   - glides on boxes with nothing connected;
   - Play after the audio engine crashed now restarts it;
   - an added box with a NaN param is rejected;
   - the purity test's tokenizer handles a regex after `=>` and `return`;
   - phase wrapping gives +0 like Python.
8. **Still open:**
   - a data-only probe on `EnginePort` for the two golden checks that read TypeScript
     internals (needed for a C++ core);
   - `test_golden.py` does not yet detect stale golden metadata or re-check the statistics on
     the Python side;
   - on Linux CI the TypeScript prefix check uses the 1e-12 bound instead of the exact records.

## B8. Hosting

- **Live** at <https://gon-uri.github.io/chaotic_sound/> (first deploy 2026-10-26, from the
  manual workflow `.github/workflows/pages.yml`: checks and tests, build, deploy). To update the
  site after changes: Actions → "Deploy to GitHub Pages" → Run workflow.
- **Tested locally under `/chaotic_sound/`** (the Pages sub-path): the editor loads, plays and
  opens Learn-more pages. Before sharing widely: the system pages are marked as unreviewed
  drafts, and the project has no license yet (section E).

## C. What to listen to (`lab/outputs/demos/`)

| File | Listen for |
|---|---|
| `01_voice_<system>.wav` | The five voices at A3. Is each one heard as A3? |
| `02_owner_example.wav` | Your example: an LFO on a Rössler parameter, an LFO on the Lorenz amplitude, summed |
| `03_lorenz_sweep_locked.wav` / `_free.wav` | Pitch lock on vs off while ρ sweeps the whole range |
| `04_chua_square.wav` | Chua flipping between both ends of its range (now with no resets) |
| `05_duffing_drive.wav` | The drive amplitude moving slowly; the pitch is exactly the drive |
| `06_chaotic_chord.wav` | All five systems in an A-major chord |
| `07_twins.wav` | Two identical Rössler boxes drifting apart |
| `08_rossler_A2_to_A5.wav` | Same timbre at four octaves |
| `09_pitch_glide.wav` | **New:** the pitch input gliding Rikitake A1 → A5 → A1 |
| `10_control_sum.wav` | **New:** a slow plus a fast modulator combined in a Control Sum box |
| `11_amp_envelope.wav` | **New:** the perceptual amp curve fading Lorenz out evenly |

## D. Studies (`docs/studies/`)

| Study | Main result |
|---|---|
| Fifth-system screening | 24 dysts flows evaluated; the Rikitake dynamo (μ) is recommended, then Rucklidge and Halvorsen |
| Aliasing | Below −110 dB up to A5; −80 dB is crossed above about F#6–E7 depending on the system. Oversampling only matters in the top octave |
| Resolution | 256 RK4 steps per period is sufficient and about 2× more than needed; 128 would do for most systems |
| Cost | One box costs 0.2–0.4% of a core at A3 in JavaScript, so more than 100 boxes run in real time. WebAssembly is not needed for speed |
| Modulation | Adiabatic for sweeps slower than about 100 oscillation periods; faster is real forcing (FM-like). Recommended the system-time slew, now implemented |

The four Phase-1 studies are being revised for engine v0.3 (Rikitake instead of Thomas, and
the reviewers' points addressed). Each report says which engine version its numbers come
from.

## E. Setup

- **uv** is in `~/.local/share/uv-bootstrap` (linked from `~/.local/bin/uv`); delete that
  folder to remove it. **Node** goes in `~/.local/node` (same idea).
- Python 3.14 with numba 0.68; dysts pinned at commit `2a03f1ae7b06` (a dev dependency).
- **License** (decided, round 4): code under AGPL-3.0-or-later, plus a section 7(b) term that
  keeps the attribution "Based on chaotic_sound by Gonzalo Uribarri" in copies, modified
  versions and the app's About dialog. Docs under CC BY-SA 4.0. Users' sounds and music are
  theirs. `CITATION.cff` added. dysts is Apache-2.0 or MIT; both are compatible, and
  `NOTICE.md` follows the stricter one. The repository is public.

## F. System pages (`docs/systems/`)

- The Lorenz, Rössler, Chua and Duffing pages were written, fact-checked by two independent
  agents (history and citations, and math), and revised.
- They are now being refreshed for catalog v2, and a new Rikitake page is being written and
  checked the same way.
- Thomas's page is archived in `docs/systems/archive/`.
- Each page's remaining doubts are in the agents' reports, summarized here when final.
  Everything needs your review before publishing.

## G. Improvement push (2026-12-18)

The owner asked for a push on design, content, functionality and technique, working
independently and boldly. The evaluation and the ordered plan are in `roadmap.md`
("Improvement plan"). Work happens on the branch `improve/batch-1`.

### G1. Foundation (done; choices to check)

1. **Visual identity** (`docs/design/visual-identity.md`): a laboratory instrument from the
   years chaos was discovered. Only signals glow; colour means signal type (audio warm,
   control cool). Three themes to judge in use: **Phosphor** (default, "early electronic"),
   **Neon** ("cyberpunk") and **Paper** (light, a chart recorder). *To decide: the default
   theme, and whether to keep all three.*
2. **Typefaces**, bundled with the app so no font service is called: Michroma (panel
   lettering), IBM Plex Mono (labels and numbers), IBM Plex Sans (reading). All under the
   SIL Open Font License.
3. **Live-data contract** (`apps/web/src/audio/probes.ts`): the engine publishes what each
   box is doing about 30 times a second; displays read it while drawing, outside React.
4. **A master analyser and a `?mute` flag** in the audio bridge. `?mute` in the address
   keeps the engine running but silences the speakers, for tests and unattended checks.
5. **Ideas judged** (roadmap, "Verdict on the ideas recorded below"): two dropped for now
   (per-system resolution, tuning by unstable periodic orbits), two parked (the Harmonizer
   box, one symbolic source for the systems). *Say so if you disagree.*

### G2. Batch 1 results

Four agents worked in parallel, each on its own branch; I merged and checked them together.
Try it: `npm run web`, then http://localhost:5174. Two address flags help when looking
around: `?mute` (the engine runs, the speakers stay silent) and `?genericfaces` (every box
drawn with the generic face that new box types get).

#### Instrument UI (agent B, ADR 0019, `docs/design/web-app.md` §4)

What changed: every box is a rack module with a live screen; each input port sits on the row
of its own knob; real rotary knobs (drag, Shift for fine steps, wheel, keys, double-click to
reset, click the number to type a value); sagging cables that show the signal flowing; a
header with the transport, a master scope and meter, the Add and File menus, the Atlas, and
the theme switch. Space plays and stops.

Choices to check:

1. **Secondary settings fold under "More"** (cents, heard variable left/right, pitch lock,
   amp curve, pitch range). Whether it is open is not saved in the patch.
2. **The Output box lost its Play button**: the header transport and the space bar replace
   it. It keeps Export WAV.
3. **A knob driven by a cable shows the live value** as a glowing arc in the cable's colour,
   and the hand-set pointer dims (the cable replaces the knob, spec §3).
4. **The "classic value" tick** on the parameter knob (ρ = 28, c = 5.7, …) sets the knob when
   clicked. This answers the open question B3 of section A3 with "yes".
5. **Stereo is now in the UI**: "heard variable" left and right.
6. **The attractor on a box sways slowly only while playing**; stopped, it is a still, dimmer
   portrait that follows the parameter knob.
7. **The modulator's period is a logarithmic knob**, 50 ms to 10 min; exact values can be
   typed.
8. **The automatic layout** stacks boxes by their real heights and wraps a tall column into
   a grid (see `06_chaotic_chord`).
9. Known rough edges: opening "More" can overlap the box below; long system names are cut
   in the title strip; no favicon yet.

#### Learn-more exhibit and the Atlas (agent C, ADR 0020)

What changed: Learn more is a full-screen exhibit. A large glowing 3D attractor with a
tracer; **"Release twins"** (two orbits 10⁻⁶ apart, with their distance plotted on a log
scale and the growth rate in words); the knob as a **scrubber over an orbit diagram**
computed in the background by the engine's own kernel; the waveform and spectrum of what you
hear; a fact card with **"Try it" experiments** that act on the box; and the page's text
split into Story / Equations / In the synth / Deep dive / References. The **Atlas** is a
gallery of all systems; a system opened from it can be added to the patch.

Choices to check:

1. **The system pages were not rewritten.** The exhibit only splits them by their headings.
   The new short texts are in `docs/systems/facts.json`: who, year, field, a summary of at
   most 40 words, four numbers and the experiments, each citing the page's references.
2. **Every sound claim is labelled "Prediction"**, also where the page states it without
   the word "hypothesis". Stricter than asked; relax it after your listening tests.
3. **The orbit diagram reaches beyond the knob's range** (shaded), but only inside the range
   the lab swept and only up to the first safety reset. So Rössler shows its period-doubling
   cascade from c ≈ 2.64 and Chua its doublings below the knob; Lorenz extends only upwards
   and Rikitake only downwards.
4. **The twins' sentence is the fit of one pair**, shown next to the catalog's long-run λ.
   One pair can differ from λ by tens of percent; the text says so.
5. **Twin B is drawn in the control colour.** That gives the colour a second meaning ("the
   other copy"), against rule 3 of the visual identity. A neutral would not glow. *My
   recommendation: keep; it is the clearest picture.*
6. **Facts to verify in `facts.json`** (the agent's own doubts):
   - Chua: "sketched on napkins … to make a circuit behave chaotically" (a paraphrase of the
     History section); the experiment value α = 14.25 for "one scroll".
   - Rössler: the field "Chemistry (abstract model)"; "the most clearly pitched system in
     the app" (from the page's "by our measurements").
   - Rikitake: "780 000 years"; "(1+√5)/2" as z at the equilibria for μ = 1.
   - Duffing: the card names Duffing 1918 and Holmes 1979; Ueda's 1961 chaos is only in the
     tabs.
   - Lorenz: "×10⁻⁶ per time unit" for "volumes shrink about a millionfold".
   - Experiment values picked inside each window: Rössler c = 5.28 and 6.72; Duffing
     γ = 0.4645 and 0.5001; Rikitake μ = 0.78.
7. Known gaps: the spectrum is of the raw variable, not of the sound after the tonality
   step; a sweep experiment adds undo entries; windows thinner than a diagram column
   (Lorenz's) do not show.

#### Engine probe (agent A, ADR 0017)

What changed: the engine can report what every box is doing. `EnginePort` gains
`setProbing`, `probeLayout` and `readProbes`: plain data and one flat buffer, so a C++ core
can implement them too. The worklet sends a frame 30 times a second while playing; the
screens, the live knob arcs and the meters read it.

Checked: the sound is bit-identical with probes on, off, or toggled (every demo patch);
nothing is allocated on the audio thread; probing costs 1–2% more CPU and nothing when off.

Choices to check:

1. **The transport** is a transferred `Float32Array` per frame, recycled through a pool of
   four buffers (about 3 kB per dynamical box per frame). A `SharedArrayBuffer` ring would be
   the textbook answer, but GitHub Pages cannot send the headers it needs. *Keep.*
2. **`hz` is the fundamental actually heard**: with pitch lock off it moves with the knob.
3. **The trail**: about 32 points per oscillation and 256 points, whatever the note.
4. **The two golden checks that read TypeScript internals now go through the port** (initial
   states, modulator outputs). This closes the open item of B5.8 and B7.8. The modulator
   check now reads one sample at a time, so it no longer exercises chunk boundaries there.
5. **A knob tick is validated by building only the box that changed** (0.06 ms instead of up
   to 1 ms with 16 voices). It relies on cables not depending on parameters, which holds
   today; a test compares it with the full validation for every parameter of every box.
6. **CI runs on every push to `main`** now that the repository is public. This answers
   B2 (e).

#### Two changes of mine after merging (audio bridge)

1. **The engine runs at most at 96 kHz.** Your audio interface runs at 352.8 kHz, and the
   engine used the device's rate, so every voice cost seven times more than at 48 kHz. The
   app now asks for the device's rate divided by a whole number (352.8 kHz → 88.2 kHz,
   192 kHz → 96 kHz; 44.1 and 48 kHz are unchanged), and the browser converts. The status bar
   shows the rate in use. *To decide: 96 kHz as the cap (my choice: it keeps some extra
   headroom against aliasing in the top octave), or 48 kHz to halve the cost again.*
2. **Probing pauses only after the page has been hidden for a second**, because pausing
   restarts the trails and browsers report "hidden" for an instant on some window operations.

#### Effects (agent D, ADR 0018, spec v0.6)

What changed: three new boxes in both engines, **Filter**, **Delay** and **Reverb**. Each
has a stereo input and output, knobs in [0, 1], and every setting can change while playing
without a click. Three new demos show them: `12_filter_sweep`, `13_ping_pong_echo`,
`14_chord_reverb` (File → Examples).

Checked: every golden file that existed before is byte-identical (no existing box changed).
Six new fixtures (f09–f14) and the three demos agree between the engines to 5·10⁻¹⁶ (the
contract is 10⁻⁹). Python: 545 tests pass. TypeScript: 792 engine and 95 web tests pass.
Cost per box, against one voice: negligible (Filter 4 µs, Delay 6 µs, Reverb 23 µs per
128 samples; a voice is about 100 µs).

Choices to check (listen to the three demos):

1. **Filter**: a 12 dB/octave state-variable filter (low, band, high). The cutoff knob is
   20 Hz to 20 kHz on a logarithmic scale; resonance is Q from 0.5 to 12. **The level is
   compensated**: as the resonance grows the peak stays below +9 dB and the rest drops, as
   on analog filters. *Listen: a sweep at full resonance should sing without jumping in
   level.*
2. **Delay**: 10 ms to 3 s. **Moving the time bends the pitch like a tape** (at most an
   octave) instead of clicking; the alternative was a cross-fade with no pitch bend.
   Feedback goes up to 0.9 per echo, and **a soft clip inside the loop** makes long trails
   saturate gently instead of growing without limit. Each echo is a little darker than the
   one before. Ping-pong alternates the echoes left and right.
3. **Reverb**: a network of eight delay lines (not a classic plate or Freeverb; the ADR
   says why). Decay is the real T60, from 0.3 to 30 s. Damping makes the highs die sooner
   without shortening the lows. **The wet level is normalized**, so a long decay is not
   louder than a short one. Size changes while playing by cross-fading over 50 ms (no
   pitch bend); it has no control input.
4. **Defaults**: Filter low-pass at 1.26 kHz, Q 1.3; Delay 230 ms, feedback 40 %, mix 35 %;
   Reverb decay 3 s, size 50 %, damping 40 %, mix 30 %.
5. **Delay time and Reverb decay are knobs in [0, 1]** in the patch file, not seconds. This
   breaks the convention "durations are in seconds", because a knob that a control cable can
   replace must use the same [0, 1] scale as the cable. The editor shows milliseconds and
   seconds.
6. **The live size cross-fade exists only in the TypeScript engine**: the Python reference
   has no live edits. Spec §6 pins it.
7. Left out on purpose (in the ADR): chorus and distortion, a 24 dB filter, a delay synced
   to a tempo, a reverb pre-delay.

#### Effect faces and three small things (mine, after merging)

1. **The effect boxes have their own faces** (ADR 0019, point 7). The Filter shows its
   response curve, the Delay one click and its echoes (left up, right down), the Reverb the
   tail of a click with the highs dying before the lows. These are pictures of the settings,
   drawn with the engine's formulas; they are not measurements of the sound. While playing
   they follow the live values, so a cable on the cutoff slides the curve. Readouts are in
   Hz, Q, ms and seconds, and you can type a value in the same unit ("1.2k", "230 ms").
2. **The effect boxes report a probe** (ADR 0017, point 2): their smoothed controls, the
   delay length the tape slew has reached, and their output level.
3. **Add puts a new box on a free spot** near the middle of the view, never on top of
   another box (ADR 0019, point 8).
4. **Spec §3 now states the browser's sample-rate rule** (the 96 kHz cap above).
5. Known gaps: the effect screens show nothing of the input sound (a spectrum behind the
   filter curve would be a nice next step); the Reverb picture shows size only as the start
   and the grain of the tail.

### G3. Batch 2 (in progress; branch `improve/batch-2`)

You said "start batch 2" (2026-12-18). Batch 1 stays on `improve/batch-1`; batch 2 builds on
it on its own branch. `main` is untouched.

#### Decisions I took before sending the agents (to check)

1. **The design of the five playing boxes** is `docs/ideas/playing-and-composing.md`
   (Keyboard, Envelope, Chaos, Sample & hold, Quantizer). The three questions that page
   asked are answered with their defaults: one note at a time; the Chaos box is a new box,
   not a switch on the Dynamical box; the Slew box and the Sequencer wait.
2. **The Chaos box has three outputs, `x`, `y` and `z`, and a gate**, like the chaos
   modules of hardware modular synths: one orbit can move three things at once. The first
   proposal had a single output. The gate is a Poincaré section: it is high while one chosen
   variable is above a threshold, and the threshold is a knob (the position of the plane).
3. **The Quantizer has `low` and `high` knobs** (defaults 0.25 and 0.75: two octaves, A2 to
   A4), so a melody does not jump over four octaves. `low` above `high` inverts the melody.
4. **Mute is engine state, not patch data** (spec §6, "Performance state"; ADR 0022 will
   record the editor side). A muted box keeps running and its sound fades in 5 ms, so
   un-muting never restarts it. It is not in the patch file format and offline renders do
   not know it; the editor's export applies it another way. The alternative, a `mute` field
   in the format, would have changed the format and both engines for a thing that belongs
   to the performance.
5. **Key presses are performance events too** (`noteOn`, `noteOff` on the engine port):
   not saved, not undone. A recorded performance could replay them later.
6. **The app has one slot per new feature** (`welcome/`, `presets/`, `share/`, `stage/`,
   `pwa/`), so each agent owns its files. Nothing to decide; it explains the new folders.

#### Results (five agents merged)

Checked together on the merged branch: `npm run check` clean, 939 engine tests and 289 web
tests, 663 Python tests, the production build inside its size budget (293 of 300 kB), and
11 end-to-end browser tests. Every golden file that existed before is byte-identical.

**How to try it:** `npm run web`, then http://localhost:5174. New address flags: `?nowelcome`
(skip the welcome) and `?nosw` (no offline worker). `npm run e2e` runs the browser tests.

##### Playing boxes and key events (agent E, ADR 0021, spec v0.7)

Keyboard, Envelope, Chaos, Sample & hold and Quantizer exist in both engines, with demos
15–18 in the Examples. The port and parameter names are exactly those of the design page.
Choices to check:

1. **Keyboard**: one note at a time, last key wins, up to 16 held keys remembered.
   Releasing a key falls back to the newest key still held, without a new attack. The pitch
   stays after the last release, so a release tail keeps its note. `retrigger` (on by
   default) restarts the envelope when a key is pressed over a held one. Glide: 2 ms to 1 s.
2. **Key timing**: a key applies from the next 128 samples (about 2.7 ms at 48 kHz). Offline
   renders can place keys on exact samples; the golden files use that to test the Keyboard
   across engines.
3. **Envelope**: analog shapes. The attack takes exactly its set time; decay and release
   lose 60 dB in their set time; times run from 1 ms to 10 s. A new gate restarts the attack
   from the current level, so fast notes never click.
4. **Chaos box**: the knob's slew is capped at 0.25 s (without the cap a slow box would
   answer the knob after minutes). The gate has a small hysteresis (0.01), so it cannot
   chatter at the plane. `system` and `seed` restart the box; everything else is live.
5. **Quantizer**: a tie goes to the lower note; a range that holds no note of the scale
   allows every semitone instead of going silent.
6. **What the study found** (`docs/studies/chaos-box.md`): at the default parameter every
   output uses the whole range. Some sections are **clocks** (Rössler x and y, Chua y,
   Rikitake z, and Duffing z, which is exact), others are **irregular triggers** (Lorenz x:
   one rise every four loops on average, gaps of 2 to 12; Rikitake x: gaps up to 24 loops).
   At the low end of the knob Chua and Rikitake collapse to one side and an output can sit
   at 0 or 1.
7. **The melody patch samples x when y crosses its plane**, not when x does: sampled at its
   own crossing, x always equals the threshold and every note is the same. With y it is a
   return map, which is the idea of a Poincaré section. *This is a nice thing to explain on
   the Chaos box's help.*
8. **The golden files gained two optional parts**: key events on exact frames, and the
   first samples of every control output of the new boxes. Old files do not have them and
   did not change.
9. Demo 18 (a Keyboard and a voice) is silent in an offline render: it waits for keys. The
   demo renderer and the golden vector play a short scripted phrase.

##### Editor ergonomics (agent F, ADR 0022)

Quick-add palette (double-click or A), a cable dropped on empty canvas offers only boxes it
fits and adds one already connected, copy/cut/paste/duplicate through the system clipboard,
mute (M) and solo (Shift+M), a minimap (N), fit (F), recording (R), export of 5 to 300 s
with a progress bar, and a cheat sheet in Help (`?`). Choices to check:

1. **Mute is saved in the patch file**, in the box's `ui` data (like its position); it is
   not an undo step. Solo is not saved. The engines ignore `ui`, so **the Python lab and the
   command-line renderer play muted boxes**; the editor's own WAV export honours mutes.
2. **Solo is for voices only**: while a voice is soloed the other voices are silent, and
   the effects and mixers after them keep working.
3. **Undo no longer moves boxes.** Undoing a knob turn used to also put boxes back where
   they were; now undo keeps positions and mutes as they are.
4. **Recording** is 16-bit at the engine's rate, at most 10 minutes (about 115 MB at
   48 kHz, kept in memory until Stop). Record while stopped starts Play.
5. **Export** is always 48 kHz, 16-bit, at most 300 s.
6. **A copied fragment is text** (JSON, format `chaotic-sound-fragment`), so it can be
   pasted into another tab or a message. Pasting a whole patch adds its boxes to the
   current one, without its Output.
7. **A voice's id moved to the foot of its box**, so long system names fit in the title.
   The open "More" section is drawn over the boxes below it.
8. Not checked in a real browser: the system's own ⌘C/⌘V (the handlers were checked with
   simulated events).

##### First run and sharing (agent G, ADR 0023)

A welcome with four presets that play at a press, a preset gallery (File → Presets…) with a
picture, a description, tags and a hint per patch, a Share button, and a poster export in
Learn more. Choices to check:

1. **The eight new presets were designed without listening** and checked only by numbers
   (no clipping, not silent, no safety reset). *They need your ear; rename or drop freely.*
   Featured on the welcome: Strange Attractor Choir, Butterfly Wings, Double Scroll Echoes,
   Butterfly Twins.
2. **The welcome shows at each visit until it is used** (a preset played, or a button
   chosen) or "Don't show again" is pressed. Closing it with ✕ or Esc means "not now".
3. **Welcome wording**: "A synthesizer whose voices are chaotic equations from the history
   of science, each tuned to a musical note." / "Weather, a circuit, a dynamo, a pendulum:
   press one and listen."
4. **Link format**: `…/#patch=1:<data>`. The patch travels in the part after `#`, which
   browsers never send to a server. Links are 200 to 630 characters. A link is untrusted
   input: it is size-bounded and validated by the engine before loading.
5. **Poster**: A4 at 300 dpi, portrait or landscape, in the current theme's colours (Paper
   prints as ink). It shows the catalog's parameter values, so Lorenz's default reads
   ρ = 48.03, not the classic 28.

##### Stage, browser tests, offline (agent H, ADR 0024)

The Stage (toolbar, or S) shows every voice's orbit in 3D, drawn as it plays, brighter when
louder. `npm run e2e` drives the installed Chrome through the main journey, the Stage,
offline use and an accessibility check; CI has a new job for it. The app can be installed
and works offline after one visit. Choices to check:

1. **Stage layout**: a grid on a shallow arc (a ring looked striking but orbits hid each
   other). Keys: S or Esc leave, H hides the labels, F is full screen, ←/→ show one voice.
2. **Updates**: a new version installs in the background and a toast asks to reload.
3. **The offline worker is written by hand** (about 110 lines) instead of using
   `vite-plugin-pwa`, which would bring Workbox and its own configuration.
4. **Size budget**: the build fails when the first load passes 300 kB gzipped JavaScript
   (it is at 287 kB) or 14 kB CSS. The catalog (281 kB of JSON before compression) is the
   largest part of it.
5. **Two new development dependencies**: `@playwright/test` and `@axe-core/playwright`. No
   browser is downloaded; the tests use the installed Chrome.
6. Not checked: the new CI job on GitHub's Linux runner (it has no sound card), the
   browser's install prompt, the update toast across a real redeploy.

##### Faces of the playing boxes, keys and MIDI (agent I, ADR 0025)

Every new box has its face: a playable piano on the Keyboard, the envelope's curve with a
dot that rides it, the Chaos box's live orbit **with its section plane drawn in it** and a
lamp at each crossing, a staircase scope on the Sample & hold, and a lit scale on the
Quantizer. The computer's letter keys, the on-screen keys and MIDI play the instrument.
Five new presets use the boxes, and the welcome's first card is now playable. Choices to
check:

1. **One Keyboard box is "armed" at a time** (the Keys button on the box; a status-bar
   light shows it). A new Keyboard box is armed, and so is the only Keyboard of a loaded
   patch. Esc disarms.
2. **While armed, every plain letter plays or is ignored**, so the one-letter shortcuts (A
   add, M mute, N minimap, R record, F fit, S Stage) wait until Esc. Space, undo and the
   ⌘/Ctrl shortcuts keep working.
3. **Key map**: A W S E D F T G Y H U J K O L P ; ' run from C up to the F above the next
   C; Z and X shift the octave; A is C3 at first. The map follows the position of the keys,
   not their letters, so other keyboard layouts get the same piano.
4. **A key pressed while stopped starts Play.** Every held note is released on Stop, when
   the window loses focus, and when the box is removed. Keys never create undo steps.
5. **MIDI**: the MIDI button asks the browser for access only when pressed. Every device
   and channel plays the armed box. Velocity is ignored (the engine has no velocity yet).
   *Not tested with a real device; only the message parser is.*
6. **The Chaos face says what its section does** ("Lorenz · x: an irregular trigger…"),
   from a copy of the study's table. If the study is redone the table must be updated by
   hand (a test pins it).
7. **New presets, designed without listening**: Play Me (the playable lead), Melody and
   Weather (a fast Chua orbit writes notes, a slow Lorenz moves the timbre), Dynamo
   Drummer (Rikitake's reversals), Clock and Trigger (a Duffing clock against a Lorenz
   kick), Weather Pad (one orbit moves three things). *They need your ear.*
8. **The welcome's four cards** are now Play Me, Strange Attractor Choir, Endless Melody
   and Butterfly Twins.
9. **The faces of the five boxes load a moment after the first paint**, to keep the first
   load small.
10. **Preset pictures draw 250 loops** instead of 100. The stray loop on the Choir card was
    not a start-up transient: it is one of Rikitake's field reversals, about one every 12
    loops. With more loops it is part of the shape. I lowered the line's opacity to match,
    because the longer orbit had turned the pictures into solid blobs.

##### Things I found while merging

1. **One browser test broke as expected** when the File menu became the preset gallery; I
   updated it.
2. **A report of memory allocated in the audio loop turned out to be temporary.** When a
   patch first starts clipping, V8 re-compiles the loop and for some seconds it creates
   garbage (about 1 KB per 128 samples); then it creates none. A new test pins the steady
   state. Warming every code path before Play would remove the transient; not done.
3. **A stale test cache hid new presets.** Vitest 5 keeps compiled modules on disk between
   runs; the file that lists the presets did not change when a preset was added, so the
   tests saw the old list. The on-disk cache is now off for the web tests (they take 8 s).
4. **Space does not start Play right after a toolbar button was clicked**: the button
   still has the focus, and Space presses it again. Standard browser behaviour; not changed.
5. **The Filter allocated about 85 bytes per chunk** since batch 1 (agent E found and fixed
   it; the test that should have caught it only failed when run alone).

### G4. Batch 3 (in progress; branch `improve/batch-3`, which contains batches 1 and 2)

#### Decisions I took before sending the agents

1. **Coupling is one-way** (a leader's `sync` output into a follower's `drive` input), as in
   Pecora and Carroll's experiment. Mutual coupling needs a cycle in the graph, and a cycle
   needs a delay of a whole chunk, which destroys the effect and makes the sound depend on
   the chunk size. It is left for a later box that integrates both systems together.
   Design: `docs/ideas/coupling-and-synchronization.md`.
2. **The coupling is diffusive and acts on one variable**: ε·(v★ − v) added to that
   variable's equation. It vanishes when the orbits agree, so a locked follower plays a
   true orbit of its own system. The variable is a setting (`couple`); its default per
   system comes from a study. *Lorenz locks through x and not through z: the box lets you
   hear that.*
3. **A separate `sync` output** carries the raw orbit, untouched by tonality, amp and the
   DC blocker, so the leader can sound any way it likes while it drives.
4. **The Coupling knob means "pulls per loop"** (ε = C·c²/P): the same position has the
   same meaning at every note and parameter value. C comes from the study.
5. **Lessons are data, not code** (`docs/ideas/guided-lessons.md`): steps with a text, an
   action, a target and a condition, read by one player. Everything a lesson does is a
   normal edit, so undo works.
6. **"The route to chaos" is not in this batch.** The Param knob only covers the chaotic
   range (ADR 0012), so period doubling cannot be reached with it. The lesson "Order inside
   chaos" uses the periodic windows that are inside the range.
7. **The engine work is two agents in a row** (coupling first, new systems after), because
   both rewrite the per-system kernels.
8. **Spanish goes last**, after every other agent of the batch has added its texts.

#### Results so far (lessons and touch merged; coupling in progress)

Checked together: `npm run check` clean, 939 engine tests, 346 web tests, 21 end-to-end
browser tests, the build inside its budgets (JS 289 of 300 kB, CSS 13.7 of 16 kB).

**How to try it:** `npm run web`, then press **Lessons** in the toolbar, or open
http://localhost:5174/?lesson=what-is-chaos. For the phone layout, make the window narrower
than 900 px, or use the browser's device toolbar.

##### Guided lessons (agent K, ADR 0027)

A lesson player and four lessons: "What is chaos?", "Why is it in tune?", "A section you
can hear" and "Order inside chaos". Each is five to eight steps on a rail beside the patch;
a step lights one control and waits for you to act. Four live pictures come with them: the
distance between twin orbits on a log scale (a straight climb: the Lyapunov exponent, read
off live), a return map, a loop clock, and an orbit-diagram strip. Choices to check:

1. **The wording of all four lessons.** It is in `apps/web/src/lessons/content/`. Each term
   is named only after it has been experienced. *Please read them as a physicist: lesson 1
   step 4 (the Lyapunov exponent) and lesson 3 step 7 (the link to Lorenz's 1963 map) are
   the ones to check first.*
2. **The twins of lesson 1 are two slow Lorenz Chaos boxes that each steer a voice's
   pitch**, not two audio voices: you hear one melody become two. They part after about 8 s
   at 48 kHz. The time depends on the sample rate (7 s at 44.1 kHz, 16 s at 96 kHz), so the
   lesson waits for the measured distance, not for a clock.
3. **The live estimate reads λ ≈ 1.12** per unit of Lorenz time against the lab's 1.18.
   Close enough to show; it is a fit over one divergence.
4. **Lesson 4 uses Rössler's period-3 window** (knob 0.21 to 0.27, c from 5.2 to 5.5): wide
   enough to land on with the arrow keys.
5. **The rail is a panel on the right, not a dialog**: the editor stays usable, and the
   view re-fits the patch into the space left. On phones it is a sheet across the top (my
   addition after merging).
6. **Opening a lesson replaces the patch**; the learner's own patch is kept and the Lessons
   menu can bring it back. Progress per lesson is remembered in the browser.

##### Touch, phones and accessibility (agent L, ADR 0028)

The app now works on a phone: a compact layout up to 900 px (a Tools drawer, a dock at the
bottom with Play and Add, dialogs as full-screen sheets), tap a port then tap another to
make a cable, double-tap a box to zoom it to the screen, knobs that turn under a finger.
Every action can be done from the keyboard (a "Connect to…" menu on each port). Choices to
check:

1. **One canvas, no separate phone UI.** Double-tap a box to focus it; tap the canvas to
   go back.
2. **A click on a port now also starts a cable on the desktop** (the reachable ports light
   up; click one). Dragging still works.
3. **Every port is a Tab stop**, so large patches need more Tab presses.
4. **Colour tokens changed in all three themes** to reach WCAG AA: lines a little
   brighter; on Paper the vermilion and the grey a little darker. A test now checks 20
   text/background pairs per theme.
5. **The desktop toolbar had been running past the right edge** between 1100 and 1400 px
   since batch 2 (Help and About out of reach). Fixed; a test checks 20 widths. Labels give
   way to icons in this order: Share, Stage, Atlas (below 1500 px), Lessons (below 1360).
6. **First load**: 293 → 289 kB of JavaScript, with lessons and touch included. The asked
   30 kB was not reached: what is left is the catalog (96 kB), React (67), React Flow (57),
   the app (55) and the engine (22). *Proposal for a later batch: ship an index of the
   catalog first and fetch the tuning tables after the first paint (about −85 kB). It makes
   the catalog asynchronous for the tuning code, so it needs its own careful change.*
7. **The CSS budget went from 14 to 16 kB**: the touch and accessibility rules are media
   queries that every visitor needs.
8. *Only emulated*: no real phone, no real screen reader, no iOS silent switch.

##### Things I found while merging

1. **The toolbar overflowed again** when the Lessons button (K) met the fitted toolbar (L).
   I moved the compact break point from 800 to 900 px and two label break points.
2. **A lesson pointed at a hidden Play button on phones** (the dock has its own). Lessons
   now point at the one that is on screen.

##### Coupling, Noise and Ring modulator (agent J, ADR 0026, spec v0.8)

A follower voice can now be pulled onto a leader's orbit: a cable from the leader's `sync`
output to the follower's `drive` input, and a Coupling knob. Both engines have it, with
new demos 19 to 23. Every golden file and catalog number that existed is unchanged. The
study is `docs/studies/coupling.md`; the mathematics is in `docs/math/synchronization.md`.
Choices and findings to check:

1. **The default coupled variable is y for all five systems.** y locks everywhere from 1
   to 2 pulls per loop, with no escapes and no mirror locks. The others are worse and
   instructive: Lorenz through x needs 6.8; Lorenz through z locks only in a band, and
   often onto the mirror image; Rössler through z never locks; Chua through x escapes.
2. **The knob's law is κ = 20·c² pulls per loop**, default c = 0.5 (κ = 5). The thresholds
   fall at c ≈ 0.22 to 0.32, as intended.
3. **A locked pair is a copy to within 0.3 to 0.5%**; pitch moves by less than 0.3 Hz and
   level by less than 0.3 dB. The error grows with the note (2.4% at C7), because the
   drive is held for one sample.
4. **Different parameters give generalized synchronization**: the follower becomes a
   function of the leader, not a copy (two followers agree with each other exactly, and
   differ from the leader by 0.3 to 7%).
5. **Different notes: no 2:1 or 3:2 locking.** I had hoped for self-harmonizing chaos; it
   does not happen. Instead the follower is *captured*: above c ≈ 0.3 to 0.5 it leaves its
   own note and plays the leader's. Demo 21 shows it. *An honest negative result, and a
   usable effect.*
6. **Different systems lock in phase** (a Rössler driven by a Lorenz keeps time with it,
   without copying it). Demo 20.
7. **Departures from my design, all sound**: the drive is clipped to a little beyond the
   variable's range (without it a full-scale square wave made followers escape); no
   stability rule was needed (ε·h stays below 0.08 by the way the catalog chooses its
   step); a muted leader keeps driving its followers.
8. **Noise** draws two random numbers per sample (white and pink from one draw were
   correlated); its default amp is 0.5. **Ring modulator**: out = 4·a·b at mix 1.
9. **Cost**: a coupled voice costs 1.2× a free one; a free voice costs what it did.

##### Coupling faces, two more lessons (agent N, ADR 0031)

A voice now has a Drive row. With a cable in it the row opens: the Coupling knob (it reads
"45 % · 4.1 pulls/loop"), the coupled variable with a one-line hint, and a **lock meter**
with a LOCKED lamp. The follower's screen draws the leader's orbit dashed behind its own:
free, two tangles; locked, one curve. The Stage draws a line from leader to follower that
shines when they lock. Noise and Ring modulator have their faces. Two lessons were added:
"Two become one" and "Chaos or noise?". Choices to check:

1. **The lamp means "a copy" only**: it lights when the error stays at or below 3% for a
   quarter of a second and goes out at 5%. Followers that only keep time with the leader
   (another system, another note, another parameter: error 10 to 30%) keep it dark. *A
   second lamp for phase locking would need a new probe in the engine.*
2. **The hint for Lorenz through z says "may lock … sometimes onto its mirror image"**,
   more cautious than the study: the lesson's own pair does not lock through z anywhere in
   the band.
3. **The wording of the two lessons** (`apps/web/src/lessons/content/twoBecomeOne.ts`,
   `chaosOrNoise.ts`). The line to check as a physicist: "z is the same on both wings of
   the butterfly, so it cannot tell the follower which wing the leader is on."
4. **"Chaos or noise?" asks the learner to guess**, and counts the step as done whether
   the guess is right or wrong. The patch is visible, so the cables give the answer away
   to anyone who looks.
5. **Two new presets, not listened to**: Held Unison (a held key pulls a second voice into
   unison; releasing it lets it drift) and Captured Choir (three followers captured one by
   one). The welcome's four cards did not change.
6. **A loop of drive cables is refused with a sentence** that says why (mutual coupling is
   not possible yet).
7. **Demo 22 had a bug**: its "chaos" melody sampled x at x's own section, so it played
   one note. Found by this agent; fixed by the systems agent, who owns the examples.

##### Four more systems (agent M, ADR 0029)

The catalog has nine systems. The four new ones, each with a page, an exhibit, an Atlas
card, a hand-written kernel, golden vectors and a preset:

| System | Story | Knob | Tuning error | Preset |
|---|---|---|---|---|
| Moore–Spiegel (1966) | a parcel of gas bobbing in a pulsating star | a, 7.5 to 19.9 | −3 c mean, 8 c worst | Pulsating Star |
| Aizawa | steady rotation, radius and height that swell and collapse | e, 0.127 to 0.251 | under 0.1 c | Spindle Clock |
| Rucklidge (1992) | convection rolls that rock and flip | b, 4.6 to 7.6 | −4 c mean, 9 c worst | Rocking Rolls |
| Sprott's jerk (1997) | the simplest chaotic jerk equation | μ, 2.026 to 2.055 | 0.4 c | Simplest Choir |

The five old catalog entries and every old golden file are identical (demo 22 excepted:
its bug was fixed). Choices and findings to check:

1. **Hindmarsh–Rose (the neuron) and Nosé–Hoover did not make it**: the catalog builder
   finds no playable chaotic range for them (2 of 41 scan points chaotic). Halvorsen
   escapes under coupling; Thomas plays 25 c flat; Chen has no pitch; Lorenz-84 has two
   attractors a ninth apart. *I had hoped for the neuron's bursts as rhythm. A bursting
   voice needs another tuning method (tune the burst, not the spike); it is an idea for
   later.*
2. **Sprott's jerk breaks a rule: it does not survive a foreign leader.** Driven by any
   other system at the default coupling it jumps off its attractor and is reset 115 to 440
   times in 2 s, which clicks. Driven by its own kind it never resets, and the sound is
   always finite. *Kept, because the story is strong; its hint on the face says to drive
   it only with its own kind. Say if you would rather drop it.*
3. **Moore–Spiegel locks late**: a twin needs a Coupling of about 70%, above the default
   50%. The hint says so.
4. **Aizawa is coupled through z**, the only system whose default is not y.
5. **Aizawa's pitch does not move with its knob** (its rotation rate is a constant of the
   equations), so pitch lock does nothing there. It makes a perfect clock for the Chaos
   box.
6. **Two ranges were set by hand** (Moore–Spiegel's low end, both ends of Rucklidge),
   with the reasons in the ADR.
7. **History marked "needs checking"** on the four pages: about twenty statements (who
   named the Aizawa system, what Rucklidge's variables mean in the fluid, how the dysts
   parameters map onto Moore and Spiegel's, three references not checked). *Please read
   these four pages as the specialist: they were written from memory, without sources.*
8. **The first load grew by 80 kB**, because the whole catalog is in it, and the agent
   raised the budget to get a green build. I did not accept that: see "Catalog off the
   first load" below.
9. **No listening was done.** The "Sound notes" of the four pages are empty.

##### Spanish (agent O, ADR 0030)

The whole interface has a Spanish version: every label, the Help sheet, the 50 presets,
the six lessons, the hints, and the exhibits and Atlas. The language is chosen from a
saved choice, then the browser's language, then English; `?lang=es` forces it; a switch
sits in the toolbar and on the welcome. Spanish lives in `*.es.ts` files beside the
English ones, and **a missing translation is a type error**, so the two cannot drift
apart. Spanish readers download one extra file (18 kB); English readers pay 1.8 kB.
Choices to check, as the native speaker:

1. **Register**: neutral international Spanish with "tú" ("Pulsa", "Gira"). No voseo.
   *Say if you want Rioplatense; it is one pass over the imperatives.*
2. **The glossary** (`docs/design/spanish-glossary.md`) is the place to correct words:
   box → módulo, knob → perilla, port → conector, Play/Stop → Tocar/Parar, Drive → Guía,
   lock → enganche, Learn more → Saber más, Stage → Escenario, pitch lock → Nota fija.
   Synth words stay in English (Delay, Reverb, Gate, Glide, Sync, patch, preset).
3. **Note names stay C D E** (as on the instrument), not do re mi. Decimal point kept.
4. **Changing the language reloads the page.**
5. **The licence and attribution lines in About stay in English**, with a Spanish note.
6. **The toolbar's break points moved** for both languages (the language button added
   width).
7. **A new English string, preset or lesson without Spanish fails the checks.** Strict on
   purpose.
8. **The nine system pages and the Atlas cards are translated** (`docs/systems/es/`).
   A Spanish reader downloads them only when opening an exhibit (4 to 10 kB each); an
   English reader never does. A test holds each Spanish page to its English one: same
   sections, same equations, same numbers, same references, same "needs checking" marks
   ("por comprobar"). *These pages were translated by helper agents and only three were
   read through afterwards (Lorenz, Moore–Spiegel, Aizawa). They are the texts that most
   need your eye.*
9. **Not translated**: the engine's validation messages (seen only with a broken file),
   the titles of references, and the documents in `docs/` other than the system pages.
10. **The coupling hints of the four new systems** use the pull at which all six test
    followers lock (what you hear), not the pull at which the conditional exponent turns
    negative, as the first five rows do. Every lock that needs more than the default pull
    now says so ("more than the default 50 %").
11. **Things the translators noticed in the English pages** (not changed): Moore–Spiegel
    lists real eigenvalues beside a "saddle-focus" bullet; Chua's reference 15 has pages
    "253–382"; Sprott's "from 0.25 up (κ ≈ 0.9)" and Duffing's "hops … 0.45 to 0.8 per
    cycle" are ambiguous; Rucklidge's "each is a saddle-focus" can be misread.

##### Catalog off the first load (agent P, ADR 0032)

The first load is **206 kB** of JavaScript (it was 294 before the new systems and 376
with them). The budget is back at 300. The app now holds a small index of every system
(names, ranges, defaults) and downloads a system's tables (about 21 kB each) when a patch
names it. A tenth system adds 0.1 kB to the first load. Choices to check:

1. **One file per system**, not one file for the catalog. A visitor who plays the seed
   patch downloads Rössler only.
2. **A box whose system has not arrived shows "Loading Rössler…"** on its screen, at the
   same size, with its knobs already there. If the download fails it says so and offers
   Retry. I tried both in the browser.
3. **Using a system for the first time while playing restarts the voices once.** The
   engine takes a catalog only with a full load. *An engine message that adds a system to
   a running engine would remove this; it is in the batch 4 proposal.* **Done in batch 4
   (ADR 0034): the other voices no longer restart.**
4. **Learn more waits for all nine systems** the first time (about 160 kB). **Done in
   batch 4 (ADR 0034): it loads the exhibit you open.**
5. **The offline app still has every system**: the service worker stores all the files,
   and a test checks it.
6. **A share link that names a system not yet downloaded now waits for it.** Before this
   fix (found by the agent) such a link would have been refused.

##### Things I found while merging batch 3

- After the lessons and touch merges the CSS went over its budget: most of the Stage's
  CSS moved to the Stage's own file, and the CSS budget went from 14 to 16 kB.
- The toolbar did not fit at several widths once it had a Lessons button, and again with
  the language button: the break points moved, and a test now checks 21 widths in both
  languages.
- The lesson rail covered the whole screen on a phone: it is a sheet across the top
  there.
- An end-to-end test picked "the first System menu" and failed when the boxes reached
  the page in another order: it names its box now.
- The systems agent raised the first-load budget to pass the build. I sent the catalog
  work instead (above).

##### Verification of the whole batch (2026-12-18, branch `improve/batch-3`)

`npm run check` clean. Engine 1094 tests, web 533, Python 818 (ruff and mypy clean),
end-to-end 39. First load 206.4 kB JS and 14.3 kB CSS after gzip. The five old catalog
entries and every old golden file are identical (demo 22 excepted: its bug was fixed).
Seen in the browser by me, muted: the lesson "What is chaos?", the phone layout, a locked
pair with its lamp, a Moore–Spiegel preset playing, the editor and the Atlas in Spanish,
a failed download and its Retry. **Nothing was listened to. No real phone, screen reader
or MIDI device was used.**

##### What waits for you after batch 3

1. A listening pass over the presets, lessons and new systems of batches 2 and 3.
2. The Spanish: the register, the glossary, the six lessons, the nine system pages.
3. The history on the four new system pages (about twenty "needs checking" marks).
4. Sprott's jerk: keep it with its warning, or drop it.
5. Historical photographs: still on hold until you say yes.
6. Merging `improve/batch-3` into `main`, and the deploy.

### G5. Batch 4 (in progress; branch `improve/batch-4`, which contains batches 1 to 3)

The cut into agents is in `docs/roadmap.md` ("Batch 4"). Decisions I took before sending
the agents (each is easy to undo while the batch is open):

1. **The route to chaos is a setting of the voice, not a wider knob.** A Dynamical box
   gets a `range` setting: `chaos` (today's range, the default) or `route` (from a simple
   loop, through period doubling, into chaos). Reason: widening the knob would change the
   sound of every existing patch. Old patches must render bit-identically (ADR 0033).
2. **Only systems with a clean cascade get a route.** Rössler must; the others are decided
   by a study. On a system without one, `route` should behave as `chaos`, so that changing
   a box's system never makes a patch invalid.
3. **The listening pass stays yours, but an agent prepares it**: every preset, lesson and
   demo is rendered and measured (level, clipping, silence, pitch, clicks), levels are
   evened out, and a developer page (`?booth`) lets you go through all of them with a
   verdict and a note each (ADR 0036).
4. **The neuron starts as a study only.** It joins the catalog in this batch only if the
   study finds a tuning method for two time scales (ADR 0038).
5. **Mutual coupling comes after the route**, because both change the Dynamical box and
   the golden vectors: one engine agent at a time.
6. **History gets sources**: an agent checks every historical statement on the nine system
   pages against the literature, and a page may no longer carry a "needs checking" mark
   (ADR 0037). It may only cite what it opened.
7. **A teacher's page and a curtain** ("hide the wiring": the boxes become A, B, C… while
   the patch plays) for the guessing lesson and for classes (ADR 0035).

#### Phase 1 results (six agents, all merged)

**Route to chaos (agent R, ADR 0033, spec v0.9).** Study: `docs/studies/route-to-chaos.md`.

1. **Three systems have a route: Rössler, Chua and Sprott's jerk.** Lorenz and Duffing do
   have a cascade, but it begins with a symmetry-breaking bifurcation: the voice would land
   on one of two mirror-image loops at random. The other four show no clean cascade.
   *Symmetrized tables for Lorenz and Duffing are an open idea.*
2. **The knob is anchored at the landmarks**: first doubling at 0.25, second at 0.5, third
   at 0.625, chaos at 0.75, a period-3 window near 0.85–0.90. A straight map of the
   parameter would give period 4 a sliver (the intervals shrink by Feigenbaum's ratio).
3. **Tuning is on the loop time** (mean time between upward crossings of the mean). In
   periods 1, 2 and 4 the note holds within 0.1 cent; in the chaotic part the mean error
   is at most 1.3 cents (Rössler, Chua) and 5.3 cents (Sprott's jerk; worst single render
   13 cents). **Check by ear:** the tone an octave below sits 16–23 dB under the note in
   period 2, and two octaves below 30–46 dB under in period 4. The first should be
   audible; the second may be something you see rather than hear.
4. **A route voice starts at knob 0** (a clean single loop), and demos and lessons use
   tonality 0, because the tonality resynthesis hides the sub-octaves.
5. **The three routed systems download twice as much** (about 42 kB instead of 21 kB
   each, when first used). The face agent of phase 2 is asked to slim the files.

**Systems into a running engine (agent V, ADR 0034).**

6. **`addSystems`**: picking a system for the first time while playing rebuilds only that
   box. Tests show the other boxes bit-identical to a render where nothing happened.
7. **Learn more loads the exhibit you open** (694 → 555 kB for "open Learn more on
   Lorenz"); Atlas cards load as they come near the screen.
8. **A read-only probe hook is exposed when the address has `?mute`**
   (`globalThis.chaoticSoundProbes`), for the end-to-end tests. It is in the shipped
   build. *Say if you would rather it were behind another flag.*
9. Found and left: a share link that names another system still downloads the saved
   patch's system first (about 21 kB wasted).

**Teacher's page and the curtain (agent T, ADR 0035).** Try `?teach`, `?teach=section`,
`?teach&print`, `?curtain`.

10. **A plan and a one-page worksheet per lesson**, a course view with two cuts (one
    50-minute class: lessons 1 and 6; three classes: 1+2, 3+4, 5+6), and notes for a music
    class and for a mathematics/physics class. Pictures are computed from the engine,
    black on white. **Read the plans as a teacher would:** the wording, the questions and
    the "usual wrong idea" of each moment are the agent's judgement.
11. **The curtain is a view, not an edit**: it is not saved or undone, and it stays down
    when another preset is loaded. Covers are lettered by a hash of the box ids, all one
    size. Lesson 6 now drops it before the guess and lifts it for the reveal.
12. **The first load grew by 1.6 kB** (206.4 → 208.0 kB), more than the "few hundred
    bytes" I asked for; the budget is 300.
13. The agent removed three history claims from the plans that the corrected system pages
    do not support (Lorenz drawing the return map in 1963; Pecora and Carroll "opening the
    field"; Merilees and the butterfly title).

**An ear by numbers (agent A, ADR 0036).** Report: `docs/studies/preset-audit.md`. Run
`npm run audit` to regenerate it (3.5 minutes).

14. **The loudness window for presets is −16 LUFS ± 2.5** (BS.1770; checked against a
    reference sine). Four presets were moved into it with the Output volume alone. A test
    now fails when a preset is silent, clips or leaves the window, and its message says
    how far to turn the volume.
15. **Five presets stay below the window on purpose** because they have no gain left and
    making them louder would change their sound: `play_me` (the first featured preset,
    −24.7), `clock_and_trigger` (−33.9), `dynamo_drummer` (−28.7), `melody_and_weather`
    (−26.1), `pendulum_swing` (−19.1). **Your call, by ear.**
16. **The guessing lesson was nearly silent**: its envelope knobs had been written as if
    they were seconds, so each note was a 6 ms tick (−54 LUFS). I fixed it after the merge
    (decay and release 0.2 s). Nobody had caught it in two batches: this is the kind of
    fault the audit exists for.
17. **Still open from the audit:** the demos are about 6 LU louder than the presets and
    the gallery shows both; demo 19 touches the soft-clip knee; demos 11 and 14 are
    one-shots that fall silent in the gallery; demos 15 and 16 are very quiet; demo 22 and
    15 have envelope times that look like the same seconds mistake. The demos are golden
    fixtures, so I fix them once the engine agents of phase 2 are merged.
18. **Two findings about the engine, neither a bug:** a square modulator on a voice's
    parameter leaves a small corner in the waveform at each edge (10 measured clicks in
    demo 4; curing it needs a second-order slew); low steady drones through the Reverb
    come out 4–5 dB louder on one side (room resonances; broadband sound is balanced).
19. **The lesson `in_tune` reads 11 cents sharp and the Lorenz demo 10 cents sharp.**
    Under the flag level, but it is the tuning lesson. *Worth a look at Lorenz's table.*
20. **The listening booth** is at `http://localhost:5174/?booth` under `npm run web`
    (development only; nothing of it is in the production build). Space plays, N goes to
    the next, 1/2/3 mark fine/fix/drop, E writes a note, X exports your notes as Markdown
    for a later agent to act on.

**Sources for the history (agent S, ADR 0037).** Log: `docs/systems/sources-check.md`.

21. **334 statements checked**: 244 confirmed, 58 corrected, 24 softened, 3 removed, 4
    added, 1 not settled (Rössler's stated motive in his 1976 letter, which could not be
    reached; the page now makes no claim). The checking was done by helper agents; the log
    says for every claim what was read (full text, abstract, excerpt or catalogue record).
22. **"Aizawa" is Langford's system (1984).** The equations are not in Aizawa and Uezu
    (1982); who first used the name could not be found, and the page says so. **The box is
    still called Aizawa. Rename it, show "Langford (Aizawa)", or keep it: your call.**
23. Three points rest on secondary sources and are marked so: Chua's birth and Li and
    Yorke (Wikipedia), Merilees choosing the 1972 title (a web page quoting Lorenz's book).
24. I corrected five preset descriptions and two lesson sentences that repeated the old
    errors (Lorenz's model is of convection, not weather; "published", not "found", in
    1963; Duffing's is a double-well spring; Moore–Spiegel's a fluid parcel on a spring).
25. From now on a page carries no open marks: a statement is sourced, marked as the
    project's own, or left out. A test enforces it, and that the two languages cite the
    same works.

**A bursting neuron (agent H, ADR 0038).** Study: `docs/studies/bursting.md`.

26. **Hindmarsh–Rose joins as a rhythm source for the Chaos box, not as a voice.** Tuned
    on its spikes it is barely pitched (each burst is a falling chirp of about two
    octaves). Tuned on the time between bursts, its gate fires once per burst with
    intervals that vary by 29–58 %: a chaotic beat. The integration is in phase 2.
27. It needs one new rule in the spec: a catalog field saying which boxes may use a
    system.

#### Phase 2 results

**The face of the route (agent F, ADR 0040).** Try `?lesson=road-to-chaos`, or pick
Rössler, Chua or Sprott's jerk on a voice and press Route.

28. **A live bifurcation diagram on the voice**, under the Param knob: a cursor at the
    knob, the landmarks named, the present stretch in words ("Two loops: an octave below
    joins"), and a small ladder of the tones under the note (¼, ⅓, ½ of f₀) that light
    up. The diagram is itself a slider: drag it, or PageUp/PageDown to jump between
    landmarks. I tried it in the browser: the orbit showed two loops at c = 3.455 and
    three in the period-3 window at c = 5.345.
29. **Lesson 7, "The road to chaos"**, with its plan and worksheet in both languages. It
    ends on the period-3 window: after chaos, order returns. **Wording to check by ear:**
    four loops are "you may see it better than hear it" (two octaves below sits 35–48 dB
    under the note); Rössler's chaos just past the onset is "a breath of noise", not
    "rough" (88 % of the power is still on the lines). The third-of-the-note tone in the
    window (18–24 dB under) should be clearly audible.
30. **Feigenbaum is not named in the lesson**: no page in `docs/` has a source for what
    could be said about him (ADR 0037). *A sourced paragraph would let the lesson name
    the number 4.669.*
31. **Changing the range resets the knob** to that range's default (0 on the route: one
    loop). Changing to a system without a route keeps `route` in the patch and shows the
    ordinary knob.
32. **The switch appears only once the system's tables have loaded** (the small index
    does not say which systems have a route).
33. **Three presets**: Doubling Staircase, Chord on the Route, Road on the Keys, all at
    −16 LUFS. The teacher's course now has a four-class cut.
34. **System files are slimmer for every system** (about 21 → 17 kB; the routed three
    42 → 34 kB): the app no longer downloads catalog fields it never reads. First load
    210.0 kB (budget 300).
35. I gave the two tests that render every preset a 30 s timeout: they had crept to 4–5 s
    against a 5 s limit and failed whenever the machine was busy.

**The neuron, integrated (agent H, ADR 0038).** Try the preset "Neuron Drummer", or pick
"Hindmarsh–Rose" in a Chaos box.

36. **The Hindmarsh–Rose neuron is the tenth system, for the Chaos box only.** A voice's
    system menu does not list it, and both engines refuse a patch that puts it in a voice
    (a new catalog field, `boxes`; the nine older entries are byte-identical).
37. **Its period is the time from one burst to the next** (a new `burst` method in the
    catalog builder). Knob: the current I from 3.0375 to 3.1833, narrower than the
    study's range because the builder's longer records found period jumps at both ends;
    all 130 table points are chaotic per burst.
38. **The standard textbook form with r = 0.006**, not dysts' scaling.
39. **The voice question is closed with a measurement**: in a voice, the tonality knob
    makes it pitched only once the bursts are gone (at A3, harmonicity 0.34 raw, 0.98 at
    tonality 1, where the level no longer pulses).
40. **Learn more for a system that is not a voice**: its sound panel is titled "Its
    rhythm" and says why it is not a voice; "Add to patch" adds a Chaos box with section
    z at 30 %, which fires once per burst. The Atlas intro now says "the voices, and one
    neuron that only keeps time".
41. **The history on its page is thin on purpose**: most sources could be reached only as
    catalogue records or abstracts, so the page leaves out Rose's role, the lineage from
    FitzHugh, and whether r = 0.006 is the original value. *A library visit would fill
    it.* "Sound notes" are still "to be filled in".
42. **Preset "Neuron Drummer"**: bursts play a low Duffing kick, spikes a high Lorenz
    tick (−16.6 LUFS).
43. The agent had marked ADR 0038 "Accepted"; I set it back to Proposed, since accepting
    is yours.
44. **Not built yet:** a face that draws the spike train, and a lesson ("A neuron that
    keeps time"). Both are sketched in the study.

**Mutual coupling and the phase probe (agent U, ADR 0039).** Study:
`docs/studies/mutual-coupling.md`. Demos: `25_huygens_clocks`, `26_who_gives_way`.

45. **Two voices can now pull on each other** (each one's Sync into the other's Drive),
    and rings of three or more work too. The members of a loop are integrated together as
    one system, with no delay. The agent tried the cheaper schemes and measured why not:
    a one-sample delay moves the lock threshold and the common pitch by 4–40 cents, and a
    chunk of delay locks the voices half a period out of phase.
46. **Huygens' effect is there**: two Rössler loops (route range) 15 cents apart fall into
    step from a coupling of about 0.05 and settle on one common pitch. With unequal knobs
    the voice pulled less keeps its pitch (the meeting point follows
    c_A²/(c_A² + c_B²), measured to about 0.1).
47. **Where it locks depends on the system.** The route loops of Rössler and Chua give a
    real tongue (wider detuning needs more coupling: 0.025 at 5 cents, 0.15 at 100).
    Lorenz, Rucklidge and Moore–Spiegel lock only from 0.2–0.3 almost whatever the
    detuning. Aizawa locks only in unison. **Avoid in loops:** Sprott's jerk (reset up to
    770 times in 3 s) and Rikitake (it falls silent).
48. **Amplitude death is allowed**: 400 cents or more apart with coupling above 0.2–0.3,
    both voices fall silent. It is real physics. *The faces of phase 3 should say so.*
49. **Simple ratios lock only narrowly**: an octave or a fifth snaps in near coupling
    0.125–0.15 and only when the upper voice is a few cents sharp (1208 cents → 1200.0).
50. **A phase probe** on every driven voice: the frequency ratio to its leader, a
    coherence in [0, 1], and the phase. It tells three states apart: free, in step
    (coherence ≥ 0.9 and the ratio within 3 cents of a simple fraction), and copying (in
    step and the old lock error ≤ 0.03). It exists in the TypeScript probes only, not in
    the spec or the Python engine, because probes are not part of the spec.
51. **A loop costs 1.6–2.4 times two free voices** (140–220 µs per quantum for a pair).
    Hand-written loop kernels per system would bring it down.
52. Existing patches are bit-identical: no old golden file changed.

#### Your answers during batch 4 (2026-12-18)

- **Aizawa keeps its name** (point 22). The page already says the equations are
  Langford's.
- **Sprott's jerk stays** (batch 3, G4), with its warnings.
- **The quiet presets are to be reworked** (point 15), and **the first preset a visitor
  hears should be engaging**: not very complex, so the visitor can relate to what is
  going on, but with elements that make the sound engaging and show what the instrument
  can do. Done in batch 4 (ADR 0043).
- **Order from here:** phase 3 lands, you listen (the booth), I act on your notes, then we
  merge.

#### Phase 3 results

**The demos' levels (ADR 0036, "Addendum: the demos").**

53. **Every demo the gallery shows now sits in the presets' loudness window** (median
    −10.0 → −15.9 LUFS), fixed at the source (`lab/scripts/render_demos.py`), with the
    golden files of the 27 changed demos regenerated. No fixture changed. The level guard
    test now covers the demos too.
54. **The nine single-voice demos share one Output volume (0.63)** rather than being evened
    out one by one, so the systems keep their real level differences (−17.0 to −15.3).
55. **Two demos had envelope times written as seconds**, and now sound different.
    *Listen to both.* `16_endless_melody` (a featured card): notes swell in 150 ms and
    last 0.5 s, where they were 4 ms plucks; it went from −25.3 to −15.7 LUFS.
    `22_noise_or_chaos`: the chaotic melody was 25 ms ticks under a full-level bass; it is
    audible now, but still about 17 dB under the drone.
56. **The one-shots repeat slowly**: `11_amp_envelope` fades every 6 s, `14_chord_reverb`
    is 8 s of chord and 8 s of tail (its text already said "held for eight seconds").
57. **`15_lorenz_drummer` is excused by name** in the guard (−28.6 LUFS): percussive, at
    full level already. A candidate for the same rework as the quiet presets.
58. **Lorenz's +10 cents is the Tonality mix, not the tuning.** Raw (Tonality 0) and clean
    (1) read +0.7 and +0.8 cents; the default 0.3 reads +8.8 and 0.5 reads +9.5 (A3, six
    seeds). ADR 0015 had recorded it. The lesson "Why is it in tune?" starts at 0.5, so
    its first sound is about 10 cents sharp: I left it (a lesson change for your ear).
59. **The Reverb's lopsided drones are a property of its design**
    (`docs/studies/reverb-balance.md`): a steady tone through a static network lands
    left or right by chance, with a spread of about 7 dB per frequency; broadband sound
    is balanced. No change of constants evens it out; modulated line lengths would, and
    would change every golden file with a Reverb. Not done; a candidate for batch 5.
60. **Lesson 6's patch was still quiet after my first fix** (−27.8 LUFS, half silent).
    Now: Output 1, decay and release 0.4 s, sustain 0.3 → −18.8 LUFS, no silence. The
    notes are less plucked than before.

**The neuron's face and lesson (ADR 0042).**

61. **A Chaos box that runs the neuron shows a scrolling spike train** instead of an
    orbit: the voltage x above, the slow current z beneath with the threshold as a dashed
    line, a tick at each gate, the spike count over each burst and a running list of the
    last eight. A Spikes/Orbit switch keeps the orbit reachable; the choice is not saved
    in the patch. The face loads only when a box runs a burster (+0.7 kB on first load).
62. **The engine keeps a denser probe trail for a burster** (256 points per period, four
    periods): at the usual 32 points a burst of five spikes is six points. Audio is
    bit-identical with probes on or off.
63. **Lesson 8, "A neuron that keeps time"** (id `neuron`), with a widget of two
    histograms (time between bursts, spikes per burst), a teacher's plan and worksheet,
    and a fifth class in the course.
64. **The knob does not lengthen the bursts.** Measured: 4.5 to 5.2 spikes per burst on
    average across the knob, the time between beats within 5 % of the Period, varying by
    28–38 %. The system page, its Spanish twin and the Drummer's "try this" said
    otherwise; I corrected the three. The lesson says the spread of the rhythm stays.
65. **Still pictures of the neuron use 1024 points per period**: at 256 the offline run
    falls into a regular orbit at the bottom of the knob that the playing box never has.
66. **Learn more**: the neuron's "Its rhythm" panel shows the two histograms instead of a
    spectrum; long titles no longer run into the badge (`.lx-title`).
67. Left: the neuron box is about 40 px taller than the size the layout assumes; at
    375 px the wrapped "Más allá de la perilla" label sits over the dots; the teacher's
    plans said "ordenador": **you chose "computadora"** (done; the glossary says so).
68. I gave the slow allocation test of the engine a 30 s timeout: it takes about 5 s
    alone and failed by timeout, not by allocation, on a loaded machine.

**The faces of mutual coupling (ADR 0041).**

69. **A driven voice now says which of four states it is in**: free, in step, copying or
    silent. The lamp is a ring when in step and full when copying. This closes the known
    limit of batch 3 (a phase lock left the lamp dark), for one-way coupling too.
70. **The word on the lamp changed: LOCKED became COPYING** (Spanish COPIA), because "in
    step" is also a lock. ADR 0031's hints now say "copies from about 30 %". *Your call
    on the words.*
71. **Two pendulums show the relative phase** (not clock hands): they drift at the beat
    rate while free and settle on the measured phase once in step. Fixed under reduced
    motion. A sentence beside them reads as a musician would say it: "beating: 15 ¢ below
    right", "1:1 with right · both on A3 +7 ¢".
72. **The levels**: in step at coherence ≥ 0.9 within 3 cents of a fraction p/q with
    p, q ≤ 4, free again below 0.8, a 300 ms hold before saying "in step" (coherence reads
    0.99 for the first 0.1 s after a start), silent after 400 ms without loops.
73. **A new probe, `loop_hz`**: the pitch a voice really plays, so the face can name the
    common pitch. Probes only; no golden file changed.
74. **Hints from the tongue table** ("more coupling: in step from about 8 %", "too far
    apart"), only for pairs of the same system, at the mean of the two knobs.
75. **Lesson 8, "Huygens' clocks"** (id `huygens-clocks`), seven steps, with a picture of
    the locking region on every step and a dot where the learner is. One-way pull first,
    so "who moves" is clear; then both pull; then unequal pulls. Measured: free, the mix
    swells by ±82 % at 1.9 Hz; both at 15 % meet near +7 cents; left at 2 % and right at
    15 %: both on left's note within a cent.
76. **The history is sourced** (`docs/math/synchronization.md` §6). Our voices lock nearly
    in phase; Huygens's clocks swung opposite ways. The lesson says so and does not claim
    they are the same.
77. **The lesson order is mine**: The road to chaos (7), Huygens' clocks (8), A neuron
    that keeps time (9). The two agents had each made theirs "lesson 8"; the clocks use
    the route's loops, so they follow it. The course is now **six classes**.
78. **Presets Ring of Three and Tug of War** (both −16.1 LUFS), and gallery words for the
    demos Huygens' clocks and Who gives way.
79. **The Stage draws a pair that pulls both ways as one link.** With three voices in a
    row the outer link overlaps the other two (left).
80. **The chaos/route switch appears at once**: the small index now says which systems
    have a route.
81. Things that may confuse, left for you: one-way coupling needs about twice the knob
    mutual coupling does (11 % against 5 % each), and the older per-variable hint
    ("copies from about 22 %") sits next to the new one ("in step from about 8 %"); a
    copied pair turned back to Coupling 0 sometimes stays copied for many seconds.

**The first preset and the quiet presets (ADR 0043), at your request.**

82. **Welcome card 1 is now "Butterfly Sings"** (Spanish "La mariposa canta"). A slow
    Lorenz orbit in a Chaos box plays one Lorenz voice through a scale (A minor
    pentatonic); each loop of the orbit is a breath; an echo and a room give it space. It
    sounds at one press, needs one system (one 17 kB download), and answers the computer
    keys: a key moves the running tune to that note, H brings it home. Nine boxes.
83. **How it was chosen**: four designs from four angles (one voice made alive, chaos
    writes the tune, two voices in a relation, plays itself and answers you), each
    measured offline; three judges (a newcomer, a musician, an engineer) re-measured and
    scored them. All three picked the first; the build grafted the keys from the fourth
    and a room from the second. Three reviewers then looked for faults, and a second pass
    fixed what held. *Nobody listened: the numbers cannot say whether the runs inside a
    breath sound sung or like a scale exercise. Listen to it beside Endless Melody.*
84. **The featured order**: Butterfly Sings, Strange Attractor Choir, Butterfly Twins,
    Play Me. **Endless Melody leaves the welcome** (card 1 now carries its idea) and
    stays in the gallery. Two cards are now called "Butterfly …" (your call).
85. **No preset is excused from the loudness window any more** (one demo is:
    `15_lorenz_drummer`). What changed, for your ear:
    - **Play Me** (−24.7 → −16.6 LUFS): a linear amp curve, more sustain, less resonance.
    - **Clock and Trigger** (−33.9 → −17.5): the kick an octave up (A2) with a 437 ms
      decay, the hat at A6. *Is the kick still a kick?*
    - **Dynamo Drummer** (−28.7 → −17.8): the drum moved from D2 to C4, a tom. Its "try
      this" now also sets the decay to 100 ms.
    - **Melody and Weather** (−26.1 → −16.4): the pluck now also opens the filter, and
      the loudness range fell from 6.5 to 1.6 LU. *Is the weather still audible?*
    - **Pendulum Swing** (−19.1 → −16.7): one knob, the filter's resonance.
    A first pass had made the two drum presets loud by making the hits long; two reviewers
    measured that the pauses were gone, and the second pass got the level from pitch,
    Tonality and the hat instead.
86. **Limits of Butterfly Sings, kept and documented**: keys above F5 pin the tune at the
    top of the voice's range (C7); once a key has moved the tune, the Quantizer's face
    shows the note before the move.
87. "All five systems sing" on Strange Attractor Choir became "Five systems" (there are
    nine voices now).
88. **The final audit flagged two lesson patches as nearly inaudible**, and I fixed both.
    The neuron lesson played 63 ms hits at A1 (55 Hz): −40.6 LUFS. Its drum now plays A3
    with Tonality 0.6 and a 1 s decay (−20.9); the last step still loads the Neuron
    Drummer as it is. "A section you can hear" (−29.5, half silent) got a longer decay and
    more sustain (−21.2). Both stay under the presets' window: lessons are sparse by
    design and are not held to it.

#### Verification of the whole batch (2026-12-18, on the merged branch)

- `npm run check`: clean (one lint info in an older test).
- Engine tests: 1222 passed, 1 skipped. Web tests: 757 passed.
- Python: 875 passed; ruff and mypy clean.
- End-to-end: 66 passed (an earlier run, made while a dev server and agents shared the
  machine, had one failure in the route's Range-switch test; alone it passes 3 of 3).
- First load: 214.5 kB JS gzip (budget 300; 206.4 at the start of the batch), 14.4 kB CSS
  (budget 16).
- Audit: 69 patches, each rendered for 30 s. Every preset and every gallery demo sits in
  the loudness window except the demo `15_lorenz_drummer` (excused by name).
- Seen by me in the browser, muted: the route's face and lesson 7, the curtain, the
  teacher's page, the booth, the neuron's exhibit, face and lesson 9, the faces of mutual
  coupling going from "beating" to "in step" in lesson 8, Butterfly Sings playing and
  answering the keys.
- **Not verified**: nothing was listened to, by anyone. No real phone, MIDI keyboard,
  screen reader or printer. A ring of three voices drawn by hand, cable by cable.

#### What waits for you after batch 4

1. **Listen** (`npm run web`, then `http://localhost:5174/?booth`): the booth lists the
   69 patches, the most suspect first, with what to listen for; X exports your notes.
   Most in need of an ear: Butterfly Sings, Clock and Trigger, Dynamo Drummer, Melody and
   Weather, Play Me, the demos Endless Melody and Noise or Chaos, lessons 6, 7 and 9.
2. **Words**: LOCKED became COPYING; two welcome cards are called "Butterfly …"; the
   Spanish of the new lessons and plans.
3. **Decisions** in this section marked *your call*, and the ADRs 0033 to 0043 (all
   Proposed).
4. **Then**: I act on your notes, and we merge batches 1 to 4 into `main`; the deploy is
   your step. Batch 5 is proposed in `docs/roadmap.md`.

#### The first listening pass (2026-12-18)

Your notes: 17 patches to fix, 51 fine, 1 not heard (the lesson "A section you can hear").
Five agents worked on them at once; nobody could hear, so every change was decided by
measurement and every "it sounds better" below is a guess backed by numbers (ADR 0044:
Proposed). Each patch changed here is marked **listen again** in the booth.

89. **Eight of your notes were about the wrong sound.** The booth loaded a patch before its
    system had downloaded, and the engine kept playing the patch before it. The eight:
    the lesson "A neuron that keeps time", Pulsating Star, Spindle Clock, Rocking Rolls,
    Neuron Drummer, and the demos Moore–Spiegel, Rucklidge and Aizawa voice. Fixed in the
    booth (`apps/web/src/booth/sequence.ts`): it downloads all ten systems on opening, and
    plays a patch only once its systems are there and the store took it, never the one
    before. *Check by ear: each of the eight now sounds like its own description.*
90. **The booth says what is sounding** ("sounding: <title>", "loading…", "silent"), shows
    "What this is" for every patch (the gallery text, or a lesson's promise and first
    steps), and remembers when and on which version of a patch you gave a verdict (a
    fingerprint of its JSON). A changed patch asks you to listen again. For your old
    verdicts (no fingerprint), a hand-written list does it: `apps/web/src/booth/relisten.ts`
    (16 patches). The first time the booth opens, every old verdict NOT on that list is
    stamped with the patch's current fingerprint (`stampOldVerdicts`), so later changes to
    those patches are caught too. *Check: that the list matches what you want to hear again.*
91. **The booth downloads every system on opening** (ten downloads; a development page, so
    visitors pay nothing). A failed download names the system and tells you to start
    `npm run web`.
92. **A measuring tool, `npm run tune -- <patch.json>`** (`apps/web/scripts/audit/tune.ts`):
    level, harshness, change over time, tone against chaos, and the melody of a voice.
    Three of your complaints show up in its numbers: "scale exercise" (pitch changes inside
    a held note), "nothing happens" (`periodicity10` ≥ 0.95 with a spectral step under
    1 dB) and "the first part is too long" (seconds to the first clear change). **The
    harshness numbers could not be matched to "distorted"**: the brightest patch is Clock
    and Trigger, which you liked. The thresholds come from twelve patches: a guess. It
    copies the audit's render loop; a test checks the two stay identical.
93. **Butterfly Sings holds one note per swing** (ADR 0043 addendum): a Sample & hold
    (`height`) keeps the butterfly's height each time it swings out to the right wing; the
    note lasts while it stays out; the voice rests on the left wing. Tonality 0.45 → 0.8 (less
    chaotic smear around each note: periodicity 0.50 → 0.90, flatness 10 dB lower; measured
    NOT darker: above 2 kHz unchanged, centroid 416 → 497 Hz), Quantizer high 0.51 (C4 … C5), threshold 0.55, period 0.42 s, a new five-column
    layout. *Listen: a song (held notes of three lengths, rests, leaps) or still scales? Is
    it less distorted? If not, the next lever is register or brightness, not Tonality.*
94. **Butterfly Sings keeps Param 0.8**, against one judge: with the default the first note
    came after 0.34–0.52 s, and the seed cannot move it.
95. **Doubling Staircase: six 5 s stairs** (a ramp through a whole-tone Quantizer over
    C♯3–F4): one loop 0–5 s, two loops 5–15 s, four 15–20 s, eight 20–25 s, chaos
    25–30 s, again. The pure tone lasts 5 s instead of 24. The period-3 window is gone (no
    layout fitted it). This replaces item 33's description of the old staircase. *Listen:
    the octave below at 5 s; is the faint 8-loop stair (−34 dB) audible at all?*
96. **Road on the Keys: the keys are the road.** The keyboard's pitch also drives Param,
    over B♭2–B♭4 for keyboard and voice: low keys one loop, F3 two, B3 four, D4 eight, F4
    chaos, G4 the window of three (a twelfth below), A4 full chaos. *Listen: do the
    phrase's notes now sound different? Your call: on a MIDI keyboard or the on-screen
    piano, keys outside B♭2–B♭4 play its lowest or highest note.*
97. **The lesson "Chaos or noise?": headroom and a cleaner voice.** With both melodies
    (steps 4–6) it touched the Output's soft clip (12 samples in 60 s). Now the mix's gain
    is 0.75, the sustain 0.6 (the level is the same, −18.7 LUFS), and Tonality 0.85 on both
    voices (less chaotic smear around each note). *Listen: clean now, also where both
    melodies play? If it still sounds distorted, it is the voice's timbre.*
98. **Demo `01_voice_sprottjerk` walks its road**: a 24 s sine on Param, route range,
    Tonality 0: one loop, two, four, chaos and back. Sprott's voice is nearly periodic at
    every knob value of its chaotic range, so no single value could fix "too harmonic". It
    is no longer "one voice at its default knob", and it now resembles `24_route_to_chaos`.
    Only partly answered, measured: chaos fills about 7 s of each 24 s, and there are about
    8 s of plain tone in a row at each cycle's turn (the demo opens with 3 s of it).
    *Listen: interesting now, or still too tonal?*
99. **Demo `26_who_gives_way` comes and goes**: a 12 s sine moves both couplings through
    two Control sums (5 % and 20 %, the old 1 : 4 ratio but lower). About 4 s of beating
    (5 per second), 1 s changing on each side, about 6 s locked near the stubborn voice,
    again. Only partly answered: about half the time it is still one harmonic tone; the
    change is the beating. *Listen for that cycle.*
100. **Demo `15_lorenz_drummer` reworked like the drum presets**: A2, Tonality 0.6, decay
     0.74, a 60 ms loop (about 4 hits a second, the tails overlap), and no z → Param cable
     (it carried 29 dB more power above 2 kHz: my guess at the "crispiness").
     −28.6 → −17.6 LUFS. **No gallery patch is excused from the loudness window any
     more**; item 57 is obsolete. *Listen: is the crispiness gone, and is it still a drum
     with an irregular rhythm, not a roll?*
101. **Kept as they are: the lessons "The road to chaos" and "Why is it in tune?"** You
     asked whether nothing should happen. Yes: the booth plays a lesson's starting patch,
     plain on purpose; the learner then turns Param through the doublings (lesson 7) or
     changes notes, Param and Tonality (lesson 2). The booth's "What this is" and the
     audit notes now say so. *Your call: should a lesson's starting sound be more
     interesting on its own?*
102. **What you liked, kept untouched**: Clock and Trigger ("a lot"), Strange Attractor
     Choir, Weather Pad, Dynamo Reversals. They are the tool's reference readings. **Open
     idea, not done**: Clock and Trigger on the welcome. The welcome order stays as in
     item 84 until you decide.
103. **Words**: new gallery texts (English and Spanish) for Butterfly Sings, Doubling
     Staircase, Road on the Keys and the three demos; the two demos get the tag
     "movement". Short notes added to `docs/studies/mutual-coupling.md`,
     `docs/studies/chaos-box.md` and ADR 0039 about the reworked demos.
104. **Verification of the pass (2026-12-18, by the lead, on the final tree)**: `npm run
     check` clean (1 lint info); engine 1222 passed, 1 skipped; web 790 passed; Python 875
     passed, ruff and mypy clean; `npm run build:web` inside the budget (214.5 kB JS, 14.4 kB
     CSS, gzip; nothing of the booth in `dist/`); e2e 66 passed. `npm run audit` rerun: 69
     patches, 5 flagged, all five by design and all five marked Fine by you (Chua Switching,
     Tidal Drone, Simplest Choir, Weather Pad, Chord in a Hall); the seven changed patches
     sit between −18.7 LUFS (the lesson) and −16.0, no clicks. Seen in the browser, muted:
     the booth with old-style verdicts ("3 to hear again", the old note kept, the variants
     under their parents, a variant playing as "sounding: …"), and the new Butterfly Sings
     layout on a desktop and at 375 × 812 (every cable visible, no box overlapped). **Not
     verified: nothing was heard.** Not checked by eye: the Quantizer driving Param in
     Doubling Staircase, the keyboard face over B♭2–B♭4.
105. **Compare by ear in the booth: earlier versions and variants** (ADR 0044, "Comparing by
     ear"). Under each of the seven changed patches the booth lists the version you heard
     ("before"), and under Butterfly Sings two more designs with the same wiring: B
     (flowing, no rests, A3–E5) and C (busier, 0.87 notes a second); the preset is A. The
     three judges split 2 to 1 on Butterfly Sings: the newcomer and the engineer chose C,
     the musician B, and no judge put A first (both of the majority put it second). The
     summed scores were C 21.5, A 21, B 20 out of 30, a near tie, and A became the preset
     by an accident of my script (it fell back to the first candidate), not by a judgment
     (ADR 0043). The Lorenz Drummer changed its rhythm too, which you did not ask for; it
     has a second variant, B: the new drum with the old rhythm (loop 0.1 s, −19.2 LUFS). *What to do: in the booth, play each patch and its versions ("Compare with"
     jumps between them), give each a verdict (fine = keep this one), then export (X): the
     group "Comparisons" shows your choice. Then I put the chosen design into the real
     patch and empty `apps/web/src/booth/variants/` (the index stays with an empty list).*
106. **Your second pass (2026-12-19) is in** (ADR 0044, "The owner's second pass"):
     Butterfly Sings is now variant B and the Lorenz Drummer is variant B (the old rhythm,
     about −19.2 LUFS, excused from the loudness window because you preferred it by ear).
     The other five changes you marked fine stay. *Still open: the lessons "The road to
     chaos" and "Why is it in tune?" keep their plain starting sound (your notes: "nothing
     happening", "a bit boring"); the lesson "Section" is not heard; and you have not
     heard the final Butterfly Sings on its real layout with the keys (the variant you
     heard had the same boxes and knobs).*
107. **A new improvement plan is proposed** (2026-12-22, `docs/improvement-plan-2.md`): what
     exists first (batches 5 and 6), then additions (batches 7 to 9). *You started batch 5 on
     2026-12-22 (items 109 to 117). Later: hear the prototypes in `lab/outputs/prototypes/` and
     pick two for batch 9; try the site on your phone before batch 7; say whether the label
     "Draft, under review" may leave the system pages.*
108. **The browser tests pass on GitHub** (2026-12-22). One failure was real: without a
     graphics card the poster was never finished, because the 3D picture took all the time;
     it now rests while a poster is drawn. The other two were the tests' own: a frame-rate
     floor on a machine without a graphics card, and a finger that flicked a knob and tapped
     faster than a hand (Chrome drops that tap).
109. **Batch 5, "It answers you", is built** (2026-12-23, branch `improve/batch-5`, ADRs 0045
     to 0051). Items 110 to 116 are the choices I made for you; each can be changed.
110. **Sound** (ADR 0046): audio cables fade in and out over 10 ms, a load crosses silence,
     and Stop rings out for 600 ms (a recording keeps that tail; ending it with R does not).
     The Sum box has a switch "Adds up / Stays even"; a new Sum starts on even, old patches
     do not change. A new Filter starts at 451 Hz. **Not shipped**: a smoother Param. It
     removed 3.4 dB of ticks at A3, under the 4 dB I had asked for, but 7 to 9 dB an octave
     lower. *Worth a second look if low, swept voices tick for you.*
111. **Motion** (ADR 0045): a muted voice is dim although its equations keep running; a
     stopped patch looks quieter than before; the cables carry the sound's hits as pulses.
112. **The Stage** (ADRs 0047, 0048): at most three flashes a second **for the whole
     picture**, not per voice; a hit over the limit still swells and draws its ring. Drawing
     steps down on a slow computer by itself ("Auto") and does not step up in that visit.
113. **Your work is never lost** (ADR 0049): loading is an undo step; a notice with Undo
     appears only if you had changed the patch; "Bring back" after lessons returns your own
     last patch, not a preset you only listened to. *Known limit: a lesson patch you worked
     on after leaving the lesson lives in the undo history when you open another lesson, so
     closing the page during that second lesson loses it.*
114. **The now-playing card** (ADR 0050): every preset has a "Try this" of at most 14 words,
     previous/next walk the whole gallery ( [ and ] ), and theme, language and About moved
     into one Settings button (one more click). On a phone on its side the card is a short
     title and long names are cut.
115. **Texts corrected by measuring**: all 60 "Try this" texts were followed on the page in
     both languages and their claims measured. Six promised something that did not happen
     (Noise or Chaos, Captured Choir, Dynamo Reversals, Leader and Choir, Ring of Three, Tug
     of War), and Chord on the Route pointed at a value where the sound is periodic; all now
     name something that does. In Leader and Choir only the Rössler voice measurably follows
     the leader. *Words such as "stormy", "cloud" or "raw chaos" only an ear can judge.*
116. **Robustness** (ADR 0051): a WAV export of a patch with keys plays your last notes; a
     fault stays in its part of the page; one shared picture for every link; the site is
     tested in Chrome and in Safari's engine before it is published.
117. **Merged into `main` and published on 2026-12-23, at your request.** The new publishing
     steps ran on GitHub and passed; the live page was then opened, muted, at desktop and
     phone sizes in Chrome and in Safari's engine. *Not known to be tried yet: listening to
     batch 5, a real phone, and real Safari.*
118. **The start page and the phone, after your notes** (2026-12-31, ADR 0052, branch
     `improve/start-page`). You asked for the whole patch as the first view on a phone, a
     centred Play picture, the welcome at every start and every preset on it. My own choices:
     a reload of the same tab does not open the welcome again; "Continue with your patch"
     stands first; six big cards instead of four (Melody and Weather and Weather Pad are new);
     the logo leads to the welcome; in a phone's small view one tap opens a box and its
     controls stay still. *You heard most presets on 2026-12-31 and they sound right. Merged and
     published on 2027-01-01, at your request.*
119. **The Play view** (2027-01-01, ADR 0053, branch `improve/play-view`). You
     asked to start it. One finger on the whole screen plays the patch; one or two big
     switches; the live orbits behind. Every one of the 60 presets has a pad written for it
     and measured (`docs/studies/pad-audit.md`). My own choices: playing never changes the
     patch (only "Keep" does); lifting the finger keeps the sound; the words at the edges
     ("calm" to "wild") instead of parameter names; a preset still opens on its whole patch on
     a phone, as you asked for, and the card there points to the Pad button. *For your ear:*
     whether the pads are nice to play, and first of all Butterfly Sings, Tug of War, Strange
     Attractor Choir, Play Me and Road on the Keys. *Merged and published on 2027-01-02, at
     your request; the live page was then opened, muted, at desktop and phone sizes in Chrome
     and in Safari's engine. Not known to be tried yet: a real phone, and the pads by ear.*
