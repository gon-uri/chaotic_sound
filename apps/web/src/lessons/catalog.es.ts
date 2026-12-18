/** Spanish for the lesson menu (catalog.ts), by lesson id. Types only: part of the Spanish pack. */

import type { LessonListText } from "../i18n/pack.ts";

export const lessonList: Readonly<Record<string, LessonListText>> = {
  "what-is-chaos": {
    title: "¿Qué es el caos?",
    promise: "Dos máquinas, una regla, a una millonésima de distancia. Óyelas separarse.",
  },
  "in-tune": {
    title: "¿Por qué está afinado?",
    promise: "Un atractor no tiene altura. Descubre cómo toca una nota.",
  },
  section: {
    title: "Una sección que se oye",
    promise: "Corta una órbita con un plano y conviértela en una melodía.",
  },
  order: {
    title: "Orden dentro del caos",
    promise: "Gira una perilla despacio y encuentra una ventana donde el caos se detiene.",
  },
  "two-become-one": {
    title: "Dos se vuelven una",
    promise: "Arrastra una voz caótica a la órbita de otra, y luego suéltala.",
  },
  "chaos-or-noise": {
    title: "¿Caos o ruido?",
    promise: "Dos melodías: una sale de unos dados; la otra, de una órbita. ¿Cuál es cuál?",
  },
};
