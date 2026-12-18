/**
 * The bundled patches:
 * - `EXAMPLES`: the example patches of `examples/patches/` (also cross-engine test fixtures);
 * - `OWN_PRESETS`: the presets of `presets/patches/`, made for the gallery only.
 *
 * `import.meta.glob` is a Vite feature: at build time it finds every file that matches the
 * pattern and bundles it. With `eager: true` the files are imported at once (not lazily), and
 * `import: "default"` gives the parsed JSON itself. The result maps each path to its content.
 * Adding a patch is adding a file: no list to update here.
 */

import type { PatchDocument } from "@chaotic-sound/engine";

export interface NamedPatch {
  /** The file name without ".json" (for example "01_voice_lorenz"). */
  name: string;
  patch: PatchDocument;
}

function named(files: Record<string, PatchDocument>): readonly NamedPatch[] {
  return Object.entries(files)
    .map(([path, patch]) => ({ name: path.split("/").pop()!.replace(".json", ""), patch }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export const EXAMPLES: readonly NamedPatch[] = named(
  import.meta.glob<PatchDocument>("../../../examples/patches/*.json", {
    eager: true,
    import: "default",
  }),
);

export const OWN_PRESETS: readonly NamedPatch[] = named(
  import.meta.glob<PatchDocument>("./presets/patches/*.json", {
    eager: true,
    import: "default",
  }),
);
