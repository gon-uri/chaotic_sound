/**
 * UI text added with the second language (ADR 0030): the language switch, and text that
 * used to be written inside components (About, two error messages, key names, system
 * names). It is a file of its own so that the other strings files only changed in their
 * declaration. Its Spanish is in strings.es.ts beside it.
 */

import { localized, PACK } from "./index.ts";

const en = {
  /** The language switch (toolbar tools and welcome). */
  language: "Language",
  languageTitle: (name: string) => `${name}: switch the language (the page reloads)`,
  // About: the license paragraphs, cut where a link goes. The attribution line
  // (About.tsx ATTRIBUTION) is never translated: NOTICE.md requires it as it is.
  aboutLicense1:
    "This program is free software: you can redistribute it and/or modify it under the terms of the",
  aboutLicense2: "version 3 or later, with an attribution term (see",
  aboutLicense3: "). It comes with",
  aboutNoWarranty: "no warranty",
  aboutLicense4: ". The source code is at",
  aboutTexts1: "The texts of the Learn-more pages are licensed under",
  aboutTexts2: ". The sounds and music you make with chaotic_sound are yours, for any use.",
  aboutCredits1: "System definitions and parameters from",
  aboutCredits2: "Built with React, React Flow, Zustand, three.js and KaTeX.",
  /** Said only in a translation: the license's legal text is the English one. */
  aboutLicenseNote: "",
  // Messages that were literals in the stores.
  oneOutput: "A patch has exactly one Output box.",
  audioStopped: "The audio engine stopped. Press Play to restart it.",
  tags: "Tags",
  /**
   * React Flow's own words for screen readers (the canvas, its zoom buttons, cables). The
   * English is React Flow's default, so English readers hear what they heard before.
   */
  flow: {
    nodeHelp:
      "Press enter or space to select a node. Press delete to remove it and escape to cancel.",
    nodeHelpKeys:
      "Press enter or space to select a node. You can then use the arrow keys to move the node around. Press delete to remove it and escape to cancel.",
    nodeMoved: (direction: string, x: number, y: number) =>
      `Moved selected node ${direction}. New position, x: ${x}, y: ${y}`,
    edgeHelp:
      "Press enter or space to select an edge. You can then press delete to remove it or escape to cancel.",
    edge: (source: string, target: string) => `Edge from ${source} to ${target}`,
    controls: "Control Panel",
    zoomIn: "Zoom In",
    zoomOut: "Zoom Out",
    fitView: "Fit View",
    interactive: "Toggle Interactivity",
    minimap: "Mini Map",
    handle: "Handle",
  },
  /** Key names on a keyboard that is not a Mac's (the Mac shows symbols). */
  keyNames: { Space: "Space", Shift: "Shift", Delete: "Delete", Esc: "Esc" } as Readonly<
    Record<string, string>
  >,
};

/** The type of the English table: its translations (strings.*.ts beside it) must match it. */
export type MoreStrings = typeof en;
/** The table in the reader's language (i18n/index.ts). */
export const xt = localized(en, "more");

/**
 * A system's name in the reader's language: the pack's name for it, else the catalog's own
 * (`displayName`, English). Proper names stay ("Lorenz"); descriptions translate
 * ("Rikitake dynamo" → "Dinamo de Rikitake"). A system added later shows its catalog name.
 */
export function systemName(def: { name: string; displayName: string }): string {
  return PACK?.systems[def.name] ?? def.displayName;
}

/** The short name for narrow places: the first word ("Duffing (forced)" → "Duffing"). */
export function shortSystemName(def: { name: string; displayName: string }): string {
  return PACK?.systemsShort[def.name] ?? def.displayName.split(/[ (]/)[0] ?? def.displayName;
}
