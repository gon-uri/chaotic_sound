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
  // The owner's second pass (2026-12-19) chose variant B of both. He gave his verdict to
  // the variant, not to the patch, so the patch still carries its first verdict.
  "preset/butterfly_sings":
    "now the variant B you chose (flowing, a higher loop sings a lower note); confirm with Fine",
  "demo/15_lorenz_drummer":
    "now the variant B you chose (the new drum with the old rhythm); confirm with Fine",
};
