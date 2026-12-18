/** Spanish for i18n/strings.ts (ADR 0030). Types only: part of the Spanish pack. */

import type { Shape } from "./shape.ts";
import type { MoreStrings } from "./strings.ts";

/** React Flow names the direction of a move in English. */
const DIRECTIONS: Readonly<Record<string, string>> = {
  up: "arriba",
  down: "abajo",
  left: "la izquierda",
  right: "la derecha",
};

export const more: Shape<MoreStrings> = {
  language: "Idioma",
  languageTitle: (name: string) => `${name}: cambiar el idioma (la página se recarga)`,
  aboutLicense1:
    "Este programa es software libre: puedes redistribuirlo y modificarlo según los términos de la",
  aboutLicense2: "versión 3 o posterior, con un término de atribución (ver",
  aboutLicense3: "). Se ofrece",
  aboutNoWarranty: "sin ninguna garantía",
  aboutLicense4: ". El código fuente está en",
  aboutTexts1: "Los textos de las páginas Saber más tienen licencia",
  aboutTexts2:
    ". Los sonidos y la música que hagas con chaotic_sound son tuyos, para cualquier uso.",
  aboutCredits1: "Definiciones y parámetros de los sistemas tomados de",
  aboutCredits2: "Hecho con React, React Flow, Zustand, three.js y KaTeX.",
  aboutLicenseNote:
    "Esta página es una traducción: los textos legales válidos son los originales en inglés (la licencia y NOTICE.md).",
  oneOutput: "Un patch tiene exactamente un módulo Salida.",
  audioStopped: "El motor de audio se detuvo. Pulsa Tocar para volver a arrancarlo.",
  tags: "Etiquetas",
  flow: {
    nodeHelp:
      "Pulsa Intro o Espacio para elegir un módulo. Pulsa Supr para quitarlo y Esc para cancelar.",
    nodeHelpKeys:
      "Pulsa Intro o Espacio para elegir un módulo. Luego muévelo con las flechas. Pulsa Supr para quitarlo y Esc para cancelar.",
    nodeMoved: (direction: string, x: number, y: number) =>
      `Módulo movido hacia ${DIRECTIONS[direction] ?? direction}. Nueva posición: x ${x}, y ${y}`,
    edgeHelp:
      "Pulsa Intro o Espacio para elegir un cable. Luego pulsa Supr para quitarlo o Esc para cancelar.",
    edge: (source: string, target: string) => `Cable de ${source} a ${target}`,
    controls: "Panel de control",
    zoomIn: "Acercar",
    zoomOut: "Alejar",
    fitView: "Ver todo",
    interactive: "Activar o bloquear la edición",
    minimap: "Minimapa",
    handle: "Conector",
  },
  keyNames: { Space: "Espacio", Shift: "Mayús", Delete: "Supr", Esc: "Esc" },
};
