/** Spanish for editor/strings.ts (ADR 0049). Types only: part of the Spanish pack. */

import type { Shape } from "../i18n/shape.ts";
import type { EditingStrings } from "./strings.ts";

export const editing: Shape<EditingStrings> = {
  replaced: "Tu patch no se perdió: puedes recuperarlo con Deshacer",
  undo: "Deshacer",
  refused:
    "No se pudo leer tu patch guardado (quizá es de una versión más nueva). Se conserva una copia.",
  refusedDownload: "Descargarlo",
  refusedItem: (date: string) => `Patch ilegible, ${date}`,
  saveFailed:
    "Este navegador no puede guardar tu patch (su almacenamiento está lleno o bloqueado). Guárdalo en un archivo.",
  saveFile: "Guardar en un archivo",
  choosePort: (n: number) => `Elige: ${n} conectores`,
  noInputs: (box: string) => `${box} no tiene entradas`,
  noOutputs: (box: string) => `${box} no tiene salidas`,
  noAudio: (box: string) => `${box} no tiene conector para un cable de sonido`,
  noControl: (box: string) => `${box} no tiene conector para un cable de control`,
  startTaken: (port: string) => `${port} ya tiene un cable. Quítalo primero.`,
  taken: (box: string) => `Las entradas de ${box} que sirven ya tienen un cable`,
  already: (box: string) => `Este cable a ${box} ya existe`,
  intoCable: (from: string, to: string) => `Pon un módulo entre ${from} y ${to}`,
  noneFitsCable: "Ningún módulo cabe en este cable",
  through: (input: string, output: string) => `Entra: ${input} · Sale: ${output}`,
};
