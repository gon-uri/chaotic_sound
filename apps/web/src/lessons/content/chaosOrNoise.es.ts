/** Spanish for lesson 6, "Chaos or noise?" (chaosOrNoise.ts), by step id. Types only. */

import type { LessonText } from "../../i18n/pack.ts";

export const chaosOrNoise: LessonText = {
  learned:
    "El caos puede sonar tan al azar como unos dados, pero cada valor se sigue del anterior: dibuja uno frente al siguiente y los dados dejan una nube donde el caos traza una curva.",
  steps: {
    a: {
      text: "Un reloj toca dos melodías, A y B, por turnos; un telón oculta el cableado. Pulsa Tocar y escucha la melodía A.",
    },
    b: {
      text: "Ahora la melodía B: la lección silencia A y activa B. Mismo reloj, mismas notas, misma voz.",
      after: "Las dos vagan sin una melodía clara, y ninguna se repite.",
    },
    guess: {
      text: "Una melodía tira dados nuevos para cada nota (un módulo Ruido); la otra lee una órbita caótica. ¿Cuál es la órbita?",
      choice: [
        {
          label: "Melodía A",
          reply: "A es la de los dados. De oído es muy difícil distinguirlas.",
        },
        {
          label: "Melodía B",
          reply: "B es la de la órbita. De oído es muy difícil distinguirlas.",
        },
      ],
    },
    maps: {
      text: "Mira en vez de escuchar: el telón se levanta. Cada punto es una nota frente a la siguiente, para A y para B.",
      maps: ["A: dados", "B: órbita"],
      after: "Dos imágenes muy distintas de dos sonidos parecidos.",
    },
    cloud: {
      text: "Los dados llenan su cuadrado con una nube: una nota no dice nada de la siguiente. Las notas de la órbita caen sobre una curva fina: cada nota decide la siguiente.",
      maps: ["A: dados", "B: órbita"],
    },
    shape: {
      text: "Esa es la diferencia entre el ruido y el caos determinista. Los dos sorprenden al oído, pero el caos tiene forma.",
      maps: ["A: dados", "B: órbita"],
    },
  },
};
