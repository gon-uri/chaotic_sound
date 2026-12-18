/** Strings of the catalog's loading (store/catalog.ts, ui/SystemPending.tsx; ADR 0032). */

import { getSystem } from "@chaotic-sound/engine";
import { localized } from "../i18n/index.ts";
import { systemName } from "../i18n/strings.ts";

const en = {
  /** On a box's screen while its system's tables download. */
  loading: (name: string) => `Loading ${name}…`,
  /** On a box's screen when the download failed (offline before the app was saved). */
  failed: (name: string) => `Could not load ${name}.`,
  retry: "Retry",
  /** Play was pressed, but the patch's systems could not be downloaded. */
  playFailed: "Could not load the patch's systems, so it cannot play yet. Check the connection.",
  /** A page that needs every system (Learn more, the Atlas) while they download. */
  loadingAll: "Loading the systems…",
  failedAll: "Could not load the systems. Check the connection.",
  /** The editor's message when a change waits for a system that could not be loaded. */
  changeFailed: (name: string) =>
    `Could not load ${name}, so the change was not made. Check the connection and try again.`,
} as const;

/** The type of the English table: its translations (strings.*.ts beside it) must match it. */
export type CatalogStrings = typeof en;
/** The table in the reader's language (i18n/index.ts). */
export const ks = localized(en, "catalog");

/** A system's name in the reader's language ("Rössler"), or its id if the engine lacks it. */
export function systemLabel(system: string): string {
  try {
    return systemName(getSystem(system));
  } catch {
    return system;
  }
}
