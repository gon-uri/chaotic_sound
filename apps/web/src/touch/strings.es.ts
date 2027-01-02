/** Spanish for touch/strings.ts (ADR 0030). Types only: part of the Spanish pack. */

import type { Shape } from "../i18n/shape.ts";
import type { TouchStrings } from "./strings.ts";

/** The Modulator's shapes (its `shape` values) as adjectives of "la onda". */
const WAVES: Readonly<Record<string, string>> = {
  sine: "senoidal",
  triangle: "triangular",
  square: "cuadrada",
  ramp_up: "en rampa ascendente",
  ramp_down: "en rampa descendente",
};

export const touch: Shape<TouchStrings> = {
  moreTools: "Herramientas",
  moreToolsTitle: "Mostrar u ocultar las herramientas (Archivo, Compartir, Atlas, tema, ayuda…)",
  dock: "Controles rápidos",
  addBox: "Añadir un módulo",
  deleteSelection: "Borrar lo elegido",
  deleteShort: "Borrar",
  cancelCable: "Cancelar el cable",
  cancelShort: "Cancelar",
  tapHint: "→ toca un conector encendido",
  fit: "Ver todo el patch",
  chips: "Módulos, en el orden de la señal",
  allBoxes: "Todos",
  allBoxesLabel: "Todos los módulos a la vista",
  settings: "Ajustes",
  settingsTitle: "Tema, idioma y Acerca de",
  // English says "Lorenz input pitch"; Spanish puts the side first: "entrada Altura de Lorenz".
  portLabel: (side: "input" | "output", port: string, box: string, signal: string, n: number) =>
    `${side === "input" ? "entrada" : "salida"} ${port} de ${box}, ${signal}${n > 0 ? `, ${n === 1 ? "1 cable" : `${n} cables`}` : ""}`,
  portHint: "Intro: conectar con…",
  connectTo: (port: string) => `Conectar ${port} con…`,
  connectNone: "Aquí no se puede conectar nada",
  disconnect: (other: string) => `Desconectar de ${other}`,
  connect: (other: string) => `Conectar con ${other}`,
  tapStarted: (port: string, n: number) =>
    n === 0
      ? `${port}: aquí no se puede conectar nada`
      : `${port}: toca un conector encendido para conectar (${n} ${n === 1 ? "opción" : "opciones"}), o toca el lienzo para cancelar`,
  tapDone: (from: string, to: string) => `${from} conectado con ${to}`,
  disconnected: (from: string, to: string) => `${from} desconectado de ${to}`,
  tapCancelled: "Cable cancelado",
  knobTypeValue: "Escribe un valor",
  touchHelpItems: [
    "Toca un conector y luego uno de los que se encienden para tender un cable. Toca el lienzo para cancelar.",
    "Toca un cable para elegirlo; Borrar, en la barra de abajo, lo quita.",
    "Perillas: arrastra arriba o abajo con un dedo. Doble toque: valor inicial; toca el valor para escribir uno.",
    "Con dos dedos, pellizca para acercar y arrastra para moverte. Toca un módulo pequeño, o su botón de arriba, para ampliarlo; Todos (o un doble toque en el lienzo) muestra el patch entero.",
    "Abajo a la derecha: Pad abre la vista para tocar, donde un dedo toca todo el patch; + añade un módulo; el botón grande toca y para.",
  ],
  keyboardHelpItems: [
    "Teclado: Tab llega a cada módulo, perilla y conector. Intro sobre un conector abre Conectar con… (conectar o desconectar un cable).",
  ],
  playing: "Sonando",
  stopped: "Parado",
  meterScreen: "Medidor de nivel",
  valueScreen: "Medidor del valor de control",
  scopeScreen: "Osciloscopio: la forma de onda del sonido",
  waveScreen: (shape: string, periodS: number, once: boolean) =>
    `La onda ${WAVES[shape] ?? shape.replace(/_/g, " ")}, ${once ? "una sola vez en" : "un ciclo cada"} ${periodS} s; una pluma marca el valor en vivo`,
  orbitScreen: (system: string, axes: string) =>
    `La órbita de ${system}, dibujada en el plano ${axes}; se mueve mientras el patch suena`,
};
