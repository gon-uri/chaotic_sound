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
export const PARENT_LABEL: Readonly<Record<string, string>> = {};

/**
 * Empty since the owner's second pass (2026-12-19, ADR 0044): he chose variant B of
 * Butterfly Sings and of the Lorenz Drummer, and both are now the real patches. To compare
 * again, add patch files to this folder and their entries here.
 */
export const VARIANTS: readonly VariantEntry[] = [];
