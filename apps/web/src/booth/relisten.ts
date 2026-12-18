/**
 * Patches to listen to again, for verdicts given before the booth remembered a patch's
 * fingerprint (see verdicts.ts, `hearing`). A verdict that has a fingerprint needs no entry
 * here: the booth sees by itself that the patch changed. This list is for the old verdicts
 * only: a listed patch whose verdict is older than `RELISTEN_SINCE` (or has no time) shows
 * "listen again: <reason>", sorts to the top and counts as unheard.
 *
 * The first time the new booth opens, every old verdict NOT on this list is stamped with the
 * patch's fingerprint of that moment (verdicts.ts, `stampOldVerdicts`): from then on its
 * changes are caught by themselves. So this list must already name every patch changed
 * since the owner's old verdicts; an entry added after that first opening only reaches a
 * patch whose verdict is still unstamped. For later changes, nothing needs adding here.
 *
 * To add one: `"preset/name": "what changed, what to listen for"`. Keys are the booth's
 * keys (group/file name: preset/…, lesson/…, demo/…).
 */

/** Verdicts given before this moment (ISO date) count as given before the fixes below. */
export const RELISTEN_SINCE = "2026-12-18";

export const RELISTEN: Readonly<Record<string, string>> = {
  // The booth played the previous patch while a system was still downloading, or after its
  // download failed (fixed in the booth's player: sequence.ts).
  "lesson/neuron": "the booth played the previous sound; now fixed",
  "preset/pulsating_star": "the booth played the previous sound; now fixed",
  "preset/spindle_clock": "the booth played the previous sound; now fixed",
  "demo/01_voice_moorespiegel": "the booth played the previous sound; now fixed",
  "demo/01_voice_rucklidge": "the booth played the previous sound; now fixed",
  "preset/rocking_rolls": "the booth played the previous sound; now fixed",
  "demo/01_voice_aizawa": "the booth played the previous sound; now fixed",
  "preset/neuron_drummer": "the booth played the previous sound; now fixed",
  "lesson/section": "never heard",
  // Patches changed after the first listening pass (ADR 0044).
  "preset/butterfly_sings":
    "rewired: a Sample & hold keeps one note per swing to the right wing, Tonality 0.8; listen: a song (held notes, rests, leaps) or still scales? less rasp?",
  "preset/doubling_staircase":
    "six 5 s stairs (a Quantizer); listen: pure tone only 5 s, octave below at 5 s, lower tones at 15 and 20 s, chaos at 25 s, restart at 30 s",
  "preset/road_on_the_keys":
    "the keys now walk the road (pitch also drives Param, B♭2–B♭4); listen: do the phrase's notes differ (two loops on A3, deeper on C4 and D4, a twelfth below on G4, rough on F4)?",
  "lesson/chaos_or_noise":
    "more headroom (mix 0.75), Tonality 0.85, same loudness; listen: clean now, also where both melodies play (steps 4–6)?",
  "demo/01_voice_sprottjerk":
    "walks Sprott's route to chaos and back every 24 s (about 7 s rough, about 8 s of plain tone at each cycle's turn); listen: do the octave-below tones and the rough stretch make it interesting, or is it still too tonal?",
  "demo/26_who_gives_way":
    "the couplings rise and fall every 12 s; listen: about 4 s of beating (5 per second), about 6 s of one steady tone (still half the time), beating again",
  "demo/15_lorenz_drummer":
    "louder (−28.6 → −17.6 LUFS), drum A2 at Tonality 0.6, faster butterfly, no z cable; listen: crispiness gone? still a drum?",
};
