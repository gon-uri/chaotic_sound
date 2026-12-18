/** Spanish for presets/strings.ts (ADR 0030). Types only: part of the Spanish pack. */

import type { Shape } from "../i18n/shape.ts";
import type { PresetStrings } from "./strings.ts";

export const presetUi: Shape<PresetStrings> = {
  presets: "Presets",
  browse: "Presets…",
  browseTitle: "Patches listos para usar, cada uno con una imagen y una sugerencia",
  welcome: "Bienvenida…",
  galleryTitle: "Presets",
  galleryLead:
    "Patches listos para usar. Elige uno para cargarlo, o pulsa Tocar para oírlo enseguida. Cada uno es un punto de partida: cambia lo que quieras.",
  filter: "Mostrar",
  all: "Todos",
  loadVerb: "Cargar",
  play: "Tocar",
  playLabel: (title: string) => `Cargar y tocar ${title}`,
  tryThis: "Prueba esto",
  close: "Cerrar",
  count: (n: number) => (n === 1 ? "1 preset" : `${n} presets`),
  loaded: (title: string, hint: string) =>
    hint ? `Cargado: ${title}. Prueba esto: ${hint}` : `Cargado: ${title}.`,
  voices: (n: number) => (n === 1 ? "1 voz" : `${n} voces`),
  miniature: (system: string) => `El atractor de ${system}`,
};
