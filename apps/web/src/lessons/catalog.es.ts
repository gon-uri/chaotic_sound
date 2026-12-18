/** Spanish for the lesson menu (catalog.ts), by lesson id. Types only: part of the Spanish pack. */

import type { LessonListText } from "../i18n/pack.ts";

export const lessonList: Readonly<Record<string, LessonListText>> = {
  "what-is-chaos": {
    title: "¿Qué es el caos?",
    promise: "Dos máquinas iguales, a una millonésima una de otra. Óyelas separarse.",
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
    promise: "Gira una perilla despacio: hay una ventana donde el caos se detiene.",
  },
  "two-become-one": {
    title: "Dos se vuelven una",
    promise: "Arrastra una voz caótica a la órbita de otra, y luego suéltala.",
  },
  "chaos-or-noise": {
    title: "¿Caos o ruido?",
    promise: "Dos melodías: una de unos dados, otra de una órbita. ¿Cuál es cuál?",
  },
  "road-to-chaos": {
    title: "La ruta al caos",
    promise: "Gira una perilla de un tono estable al caos, una duplicación a la vez.",
  },
  // ADR 0041: mutual coupling.
  "huygens-clocks": {
    title: "Los relojes de Huygens",
    promise: "Dos relojes que tiran uno del otro dejan de batir y acuerdan una nota.",
  },
  // ADR 0042: la neurona.
  neuron: {
    title: "Una neurona que lleva el tiempo",
    promise: "Una célula nerviosa modelo dispara en ráfagas. Hazlas pulso.",
  },
};
