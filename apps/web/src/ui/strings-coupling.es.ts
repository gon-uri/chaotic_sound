/** Spanish for strings-coupling.ts (ADR 0030). Types only: part of the Spanish pack. */

import type { Shape } from "../i18n/shape.ts";
import type { CouplingStrings } from "./strings-coupling.ts";

export const coupling: Shape<CouplingStrings> = {
  coupling: "Acoplamiento",
  couplingTitle:
    "Con qué fuerza el líder arrastra a esta voz: κ tirones por vuelta (20 × Acoplamiento²). Casi todos los pares se enganchan desde un 30 %.",
  pulls: (k: string) => `${k}/vuelta`,
  variable: "Variable",
  variableTitle: "La variable de la que tira el líder (el catálogo elige y)",
  lock: "Enganche",
  locked: "ENGANCHE",
  free: "libre",
  lockTitle:
    "Qué tan lejos está esta voz de la órbita del líder, en escala logarítmica: se enciende cuando copia al líder (error por debajo del 3 %)",
  lockLabel: (state: string, error: string) => `Medidor de enganche: ${state}, error ${error}`,
  noSignal: "–",
  announceLocked: (id: string) => `${id} se enganchó a su líder`,
  announceFree: (id: string) => `${id} se soltó de su líder`,
  inStep: "a compás",
  copying: "COPIA",
  silent: "en silencio",
  stepRow: "Compás",
  stepTitle:
    "¿Esta voz lleva el compás de la voz que la guía? Libre: las vueltas se deslizan una sobre otra y se oye el batido. A compás: mantienen un ángulo fijo y el batido se detiene. Copia: la misma órbita, no solo el mismo ritmo. Los péndulos son las dos vueltas, más lentas.",
  stepLabel: (state: string, detail: string) => `Compás: ${state}. ${detail}`,
  announceStep: (id: string, state: string) => `${id}: ${state}`,
  beats: (cents: number, partner: string) =>
    `batido: ${Math.abs(cents)} ¢ ${cents >= 0 ? "por encima de" : "por debajo de"} ${partner}`,
  nearFraction: (fraction: string, cents: number) => `cerca de ${fraction}, a ${Math.abs(cents)} ¢`,
  stepAt: (fraction: string, partner: string) => `${fraction} con ${partner}`,
  bothOn: (partner: string, note: string) => `1:1 con ${partner} · las dos en ${note}`,
  stoppedPair: "las dos voces se detuvieron: el tirón las sujeta (muerte de amplitud)",
  stoppedOne: "detenida: el tirón sujeta a esta voz (muerte de amplitud)",
  waiting: (partner: string) => `con ${partner}: pulsa Tocar para comparar`,
  hintMore: (p: number) => `más acoplamiento: a compás desde un ${p} %`,
  hintTooFar: "demasiado lejos para llevar el compás: acerca las notas",
  hintDeathFirst: (p: number) =>
    `demasiado lejos: desde un ${p} % las dos se detienen antes de llevar el compás`,
  hintLessForSound: (p: number) => `por debajo de un ${p} % vuelven a sonar`,
  stepHintTitle:
    "De la tabla de lenguas: dos voces de este sistema que tiran una de la otra en A3 (docs/studies/mutual-coupling.md)",
  ghostPartner: "┄ pareja",
  hintTitle: "Medido con el Param por defecto, nota A3 (docs/studies/coupling.md)",
  hint: {
    locksFrom: (p: number) => `se engancha desde un ${p} %`,
    band: (lo: number, hi: number) => `puede engancharse entre ${lo} % y ${hi} %, nunca más arriba`,
    late: (p: number) => `desvía la voz por debajo de ${p} %`,
    never: "nunca se engancha",
    mirror: "a veces a su imagen especular (la lámpara queda apagada)",
    tryVar: (v: string) => `prueba con ${v}`,
    aboveDefault: (p: number) => `más que el ${p} % por defecto`,
    fades: (lo: number, hi: number, half: number) =>
      `se engancha entre un ${lo} % y un ${hi} %; desde un ${half} %, solo la mitad de las voces`,
    escapes: "desvía la voz con cualquier tirón",
    locksAtTop: "solo se engancha con la perilla al máximo",
    ownKind:
      "Solo sigue a un líder de su misma clase por Sync: cualquier otra guía lo desvía una y otra vez, con chasquidos",
  },

  noiseScreen: (color: string) =>
    `El espectro del ruido: nivel según la frecuencia, ${color}; la barra es el nivel en vivo`,
  white: "blanco",
  pink: "rosa",
  colorFormat: (c: number) =>
    c <= 0.005 ? "blanco" : c >= 0.995 ? "rosa" : `${Math.round(100 * c)} % rosa`,
  colorTitle:
    "0: blanco (todas las frecuencias igual de fuertes) · 1: rosa (3 dB menos por octava)",
  randTitle: "Un valor al azar nuevo en [0, 1) en cada muestra (una señal de control)",
  seedTitle: "Con la misma semilla, el ruido es el mismo",
  ringScreen: "La entrada A, y A por B: el producto contiene las frecuencias suma y diferencia",
  ringA: "Solo A",
  ringProduct: "A × B",
  mixTitle: "0: solo la entrada A · 1: el producto 4·A·B",
};
