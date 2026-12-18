/**
 * Types of the modules that store/catalogPlugin.ts generates at build time (they have no
 * file, so TypeScript learns their shape here). Only store/catalog.ts imports them.
 */

declare module "virtual:catalog-index" {
  import type { CatalogDocument } from "@chaotic-sound/engine";
  import type { SystemFacts } from "./catalog.ts";

  export const FORMAT: string;
  export const VERSION: number;
  /** The small facts of every system, by catalog name. */
  export const FACTS: Readonly<Record<string, SystemFacts>>;
  /** The toolbar mark's SVG path (ui/markPath.ts), computed at build time. */
  export const LORENZ_MARK: string;
  /** One loader per system: calling it downloads that system's chunk. */
  export const LOADERS: Readonly<
    Record<string, () => Promise<{ default: CatalogDocument["systems"][string] }>>
  >;
}
