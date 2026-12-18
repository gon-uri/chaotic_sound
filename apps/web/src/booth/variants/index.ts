/**
 * Variants and earlier versions, for comparing by ear in the listening booth (ADR 0044,
 * "Comparing by ear"). Developer-only, like the rest of the booth: nothing here enters the
 * production build (the booth is reached only through the `import.meta.env.DEV` import in
 * main.tsx).
 *
 * Each entry is a patch file in this folder, shown in the booth directly under its parent
 * (the real patch it is compared with):
 *  - "before": the version the owner heard in the first listening pass (written with
 *    `git show HEAD:<path>` before the changes of ADR 0044 were committed). The booth hides
 *    it by itself when it is identical to the parent (a change reverted later).
 *  - "variant": another design of the same patch that a judge preferred.
 *
 * The owner's verdicts on these show up in the export under "Comparisons". Once he has
 * chosen, empty this folder (keep this file with an empty list): the chosen design goes
 * into the real patch file.
 */

export type VariantKind = "before" | "variant";

export interface VariantEntry {
  /** The patch file in this folder. The booth's key is "variant/<file without .json>". */
  file: string;
  /** The booth key of the real patch it is compared with ("preset/butterfly_sings"). */
  parent: string;
  kind: VariantKind;
  /** Shown in the list and the top bar. */
  title: string;
  /** Short name on the "Compare with" buttons and in the export ("before", "B"). */
  label: string;
  /** Two or three plain sentences: what differs, what to compare by ear. */
  about: string;
}

/**
 * The short name of the parent itself on the "Compare with" buttons and in the export,
 * when it is not simply "now".
 */
export const PARENT_LABEL: Readonly<Record<string, string>> = {
  "preset/butterfly_sings": "A",
  "demo/15_lorenz_drummer": "A",
};

export const VARIANTS: readonly VariantEntry[] = [
  {
    file: "butterfly_sings.before.json",
    parent: "preset/butterfly_sings",
    kind: "before",
    title: "Butterfly Sings (before)",
    label: "before",
    about:
      "The version you heard and called a scale exercise: the butterfly's x went straight " +
      "into the Quantizer, so the pitch kept stepping inside a note (runs of up to seven " +
      "steps), at Tonality 0.45. The real preset (A) holds one note per swing instead. " +
      "Compare: scales against held notes and rests; is A's voice cleaner?",
  },
  {
    file: "butterfly_sings.variant_b.json",
    parent: "preset/butterfly_sings",
    kind: "variant",
    title: "Butterfly Sings: variant B (flowing)",
    label: "B",
    about:
      "The same wiring as the real preset (A), other knobs, the musician judge's choice " +
      "(1 of 3 judges): " +
      "flowing with no rests, nine pitches from A3 to E5, a leap up then steps down, long " +
      "low notes like cadences (section on y at 30 %, a 0.7 s loop, the Quantizer upside " +
      "down). A is calmer: rests of about 1 s between phrases, one octave, long high notes. " +
      "Compare: which one sounds like a song you would keep listening to?",
  },
  {
    file: "butterfly_sings.variant_c.json",
    parent: "preset/butterfly_sings",
    kind: "variant",
    title: "Butterfly Sings: variant C (busier)",
    label: "C",
    about:
      "The same wiring as the real preset (A), other knobs, the newcomer's and the " +
      "engineer's choice (2 of 3 judges; both put A second, and no judge put A first): a " +
      "0.3 s loop, about 0.87 notes a second against A's 0.63, still with rests, a little " +
      "brighter. Compare: is the faster pace livelier, or restless next to A and B?",
  },
  {
    file: "doubling_staircase.before.json",
    parent: "preset/doubling_staircase",
    kind: "before",
    title: "Doubling Staircase (before)",
    label: "before",
    about:
      "The version you heard: a 72 s ramp sampled every 8 s, so the first stair (one plain " +
      "tone) lasted about 24 s. Now six stairs of 5 s each: one loop, two, four, eight, " +
      "chaos, then again every 30 s. Compare: does the new one get going soon enough, and " +
      "can you hear each stair?",
  },
  {
    file: "road_on_the_keys.before.json",
    parent: "preset/road_on_the_keys",
    kind: "before",
    title: "Road on the Keys (before)",
    label: "before",
    about:
      "The version you heard: every note of the key phrase sat on the same stair of the road " +
      "(two loops), so the keys changed only the pitch. Now each key is a place on the road: " +
      "low keys one loop, higher keys more loops, F4 and F♯4 rough, G4 and G♯4 a clean tone " +
      "with one a twelfth below (the window of three), A4 and up rough again. Both play the " +
      "same key phrase. Compare: do the notes now differ in colour, not only in pitch?",
  },
  {
    file: "chaos_or_noise.before.json",
    parent: "lesson/chaos_or_noise",
    kind: "before",
    title: "Chaos or noise (before)",
    label: "before",
    about:
      "The version you heard and called distorted: Tonality 0.6, and a mix with no headroom " +
      "that touched the Output's soft clip when both melodies played (steps 4–6). Now " +
      "Tonality 0.85 (less chaotic smear around each note), more headroom, the same " +
      "loudness. The booth plays melody A alone, the lesson's start. Compare: is the rasp " +
      "gone, and is the melody still clearly chaotic?",
  },
  {
    file: "01_voice_sprottjerk.before.json",
    parent: "demo/01_voice_sprottjerk",
    kind: "before",
    title: "Sprott's Jerk Voice (before)",
    label: "before",
    about:
      "The version you heard and called too harmonic: one voice at its default knob, a " +
      "nearly steady tone. Now a slow sine walks its route to chaos and back every 24 s " +
      "(octaves below, about 7 s rough, about 8 s plain at each turn). Compare: is the new " +
      "one more interesting, or still too tonal?",
  },
  {
    file: "26_who_gives_way.before.json",
    parent: "demo/26_who_gives_way",
    kind: "before",
    title: "Who Gives Way (before)",
    label: "before",
    about:
      "The version you heard and called almost harmonic: the two voices locked within a " +
      "second and held one tone. Now the couplings rise and fall every 12 s: about 4 s of " +
      "beating (5 a second), then about 6 s locked. Compare: do you hear the pair come " +
      "apart and pull together?",
  },
  {
    file: "15_lorenz_drummer.before.json",
    parent: "demo/15_lorenz_drummer",
    kind: "before",
    title: "Lorenz Drummer (before)",
    label: "before",
    about:
      "You called this one relatively fine and asked only about its crispiness. The new one " +
      "changed more than that: the rhythm too (a faster loop, about 4 hits a second, the " +
      "tails overlapping), the drum (A2 at Tonality 0.6), and the cable from z to the drum's " +
      "Param is gone; it is also 11 dB louder. The question: is the new one better, or should " +
      "the old one come back, only louder? Compare also with variant B, which is nearly as " +
      "loud as the new one.",
  },
  {
    file: "15_lorenz_drummer.variant_b.json",
    parent: "demo/15_lorenz_drummer",
    kind: "variant",
    title: "Lorenz Drummer: variant B (the old rhythm)",
    label: "B",
    about:
      "The new drum (A2 at Tonality 0.6, no cable from z to Param) with the OLD rhythm: the " +
      "butterfly's loop is 0.1 s again instead of 0.06 s, so the hits are sparser and the " +
      "pauses return. It measures −19.2 LUFS, 1.6 dB quieter than the new one, so this is a " +
      "fair comparison of the two rhythms. If you prefer this rhythm, mark it fine.",
  },
];
