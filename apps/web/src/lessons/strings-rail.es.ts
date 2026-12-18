/** Spanish for lessons/strings-rail.ts (ADR 0030). Types only: part of the Spanish pack. */

import type { Shape } from "../i18n/shape.ts";
import type { RailStrings } from "./strings-rail.ts";

export const rail: Shape<RailStrings> = {
  rail: (title: string) => `Lección: ${title}`,
  kicker: (n: number, minutes: number) => `Lección ${n} · ${minutes} min`,
  leave: "Salir",
  leaveTitle: "Salir de la lección (se guarda dónde estabas)",
  back: "Atrás",
  next: "Siguiente",
  skip: "Saltar",
  skipTitle: "Seguir sin hacer este paso",
  finish: "Terminar",
  progress: "Progreso",
  stepOf: (i: number, n: number) => `Paso ${i} de ${n}`,
  dotLabel: (i: number, n: number, state: string) =>
    `Paso ${i} de ${n}${state ? `, ${state}` : ""}`,
  dotDone: "hecho",
  dotCurrent: "actual",
  closingDot: "Lo que aprendiste",
  waiting: "Hazlo en el patch: el paso se completa solo.",
  done: "Hecho.",
  learnedTitle: "Lo que aprendiste",
  nextLesson: (title: string) => `Siguiente lección: ${title}`,
  exhibit: "Ver la página del sistema",
  exhibitTitle: "La página del sistema: sus ecuaciones, su historia y sus imágenes",
  stay: "Seguir tocando",
  allLessons: "Todas las lecciones",

  twinTitle: "Distancia entre los gemelos",
  twinLabel: "La distancia entre las dos órbitas a lo largo del tiempo, en escala logarítmica",
  twinWaiting: "Pulsa Tocar: la línea empieza con el sonido.",
  twinNow: (d: string) => `Ahora separados por ${d}.`,
  twinRate: (seconds: string) => `Creció ×10 cada ${seconds} s.`,
  twinLyapunov: (measured: string, lab: string) =>
    `Eso es λ ≈ ${measured} por unidad de tiempo de Lorenz (el valor del laboratorio aquí: ${lab}).`,
  twinPrevious: "tenue: la vez anterior",
  seconds: "s",
  mapTitle: "Mapa de retorno: cada nota frente a la siguiente",
  mapLabel: "Valores muestreados sucesivos, cada uno frente al siguiente",
  mapCount: (n: number) => (n === 1 ? "1 nota hasta ahora" : `${n} notas hasta ahora`),
  mapCurve: "tenue: dónde pueden caer las notas",
  mapAxisX: "esta nota",
  mapAxisY: "la siguiente",
  mapNoCable: "Conecta x al Sample & hold para empezar.",
  mapsLabel: (title: string, n: number) =>
    `${title}: ${n} valores muestreados, cada uno frente al siguiente`,
  syncTitle: "Qué tan lejos está el seguidor de su líder",
  syncLabel:
    "El error de enganche del seguidor en el último medio minuto, en escala logarítmica de 0.1 % a 100 %",
  syncLocked: "enganchado por debajo de esta línea",
  syncWaiting: "Pulsa Tocar: la línea empieza con el sonido.",
  syncNoCable: "Todavía no hay cable de guía: el seguidor no oye al líder.",
  syncNow: (error: string, locked: boolean) =>
    locked ? `Ahora a ${error}: enganchado.` : `Ahora a ${error}.`,
  choiceRight: "Correcto.",
  choiceWrong: "No exactamente.",
  choiceGroup: "Tu respuesta",
  clockTitle: "Una vuelta en el tiempo",
  clockLabel: "La variable que suena durante 20 milisegundos, en la nota del módulo y en A3",
  clockLoop: (ms: string, hz: string, note: string) => `Una vuelta = ${ms} ms = ${hz} Hz (${note})`,
  clockSystem: (system: string, p: string, k: string) =>
    `Tiempo propio de ${system} por vuelta: ${p}. Su reloj corre a ×${k}.`,
  clockReference: "punteado: A3",
  ms: "ms",
  stripTitle: "Diagrama de órbitas",
  stripLabel: (symbol: string, value: string) =>
    `Picos de la órbita para cada posición de Param; la perilla está en ${symbol} = ${value}`,
  stripComputing: "Calculando…",
  tongueTitle: "Dónde dos relojes llevan el compás",
  tongueLabel: (system: string) =>
    `${system}: qué tan lejos están dos voces frente a cuánto tiran una de la otra; la lengua sombreada es donde llevan el compás`,
  tongueAxisX: "cents de distancia",
  tongueAxisY: "acoplamiento",
  tongueInside: "a compás",
  tongueSilent: "las dos se detienen",
  tongueNow: (cents: number, percent: number, state: string) =>
    `Ahora a ${cents} ¢, con un tirón del ${percent} %: ${state}.`,
  tongueWaiting: "Pulsa Tocar: el punto muestra tu pareja.",
  tongueNone: "Todavía no hay tabla para este sistema.",
};
