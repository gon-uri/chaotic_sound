/** Spanish for lessons/strings.ts (ADR 0030). Types only: part of the Spanish pack. */

import type { Shape } from "../i18n/shape.ts";
import type { LessonMenuStrings } from "./strings.ts";

export const lessonMenu: Shape<LessonMenuStrings> = {
  button: "Lecciones",
  buttonTitle: "Lecciones guiadas: historias cortas que tocan el patch contigo",
  menuLabel: "Lecciones",
  minutes: (n: number) => `${n} min`,
  finished: "hecha",
  finishedLabel: "terminada",
  resumeAt: (step: number) => `seguir en el paso ${step}`,
  restore: "Recuperar el patch de antes de la lección",
  replaceNote: "Una lección reemplaza el patch; este menú puede recuperar el tuyo.",

  entry: "¿Primera vez con el caos? Haz el recorrido de tres minutos",
  entryTitle: "Una lección guiada: oye el efecto mariposa con tus propias manos",
  entryKicker: "Empieza aquí",
  loading: "Cargando la lección…",

  teachers: "Para docentes",
  teachersTitle:
    "Planes de clase, fichas para imprimir y un recorrido: da una clase con la aplicación",
  curtainDrop: "Ocultar el cableado",
  curtainLift: "Mostrar el cableado",
  curtainTitle:
    "El telón: los módulos se vuelven tapas con letras y los cables desaparecen, pero el patch sigue sonando. Para jugar a adivinar cuál es cuál.",
  curtainBox: (letter: string) => `Módulo oculto ${letter}`,
  curtainHidden: "oculto",
  curtainMute: (letter: string) => `Silenciar ${letter}`,
  curtainSolo: (letter: string) => `Solo ${letter}`,
  curtainBar: "El cableado está oculto: escucha y adivina cuál es cuál.",
  curtainLiftButton: "Levantar el telón",
  curtainDropped:
    "El telón está bajado: los módulos solo muestran letras y los cables están ocultos.",
  curtainLifted: "El telón se levantó: se ven otra vez todos los módulos y cables.",
};
