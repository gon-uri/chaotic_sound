/** Spanish for audio/strings.ts (ADR 0030). Types only: part of the Spanish pack. */

import type { Shape } from "../i18n/shape.ts";
import type { ExportStrings } from "./strings.ts";

export const exporting: Shape<ExportStrings> = {
  withYourNotes: "Toca las últimas notas que tocaste.",
  withPhrase: "Aún no habías tocado, así que toca una frase corta incluida.",
  silent:
    "No se guardó nada: la exportación está en silencio. ¿Hay un módulo silenciado, falta un cable o el volumen está en cero?",
  saveAnyway: "Guardar igualmente",
};
