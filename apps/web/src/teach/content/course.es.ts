/** Spanish for the course view (course.ts). Types only from the app. */

import type { CourseWords } from "./course.ts";

export const course: CourseWords = {
  title: "El recorrido",
  intro:
    "Seis lecciones cortas, cada una una idea que el grupo oye antes de ponerle nombre. Se apoyan unas en otras en este orden, pero cada plan dice qué necesita, así que también se puede elegir una sola.",
  pathTitle: "El camino",
  cuts: [
    {
      title: "Una clase de 50 minutos",
      note: "Los dos extremos del camino: qué es el caos, y por qué no es ruido.",
      classes: [
        {
          title: "El caos, y por qué no es ruido",
          parts: [
            {},
            {},
            {
              what: "Juntar las dos: si la órbita es impredecible, ¿cómo puede trazar una curva? (Un paso por delante es predecible; a lo lejos, no.)",
            },
          ],
        },
      ],
    },
    {
      title: "Tres clases",
      note: "Todo el camino, dos lecciones por clase, con tiempo para conversar.",
      classes: [
        {
          title: "Clase 1: sensible y afinado",
          parts: [{}, {}, { what: "Conversación: ¿qué es igual en cualquier altura, y qué no?" }],
        },
        {
          title: "Clase 2: secciones y ventanas",
          parts: [
            {},
            {},
            { what: "Conversación: una curva en el mapa de retorno, una ventana en la tira." },
          ],
        },
        {
          title: "Clase 3: juntos, o por azar",
          parts: [
            {},
            {},
            { what: "Un juego de cuál es cuál con el telón, sobre cualquier preset." },
          ],
        },
      ],
    },
  ],
  stress: [
    {
      title: "En una clase de música, subraya",
      points: [
        "La altura es velocidad: la misma forma en cualquier nota, así que el timbre no depende de la altura (lección 2).",
        "La Tonalidad: la misma órbita, del zumbido en bruto a los parciales limpios (lección 2).",
        "Una ventana de orden se oye como un cambio de color, del zumbido que respira al tono estable (lección 4).",
        "Acompasarse: dos intérpretes que se escuchan, y el tirón que hace falta (lección 5).",
        "Los límites del oído: dos melodías que suenan parecidas y están hechas de forma muy distinta (lección 6).",
      ],
    },
    {
      title: "En una clase de matemáticas o física, subraya",
      points: [
        "El crecimiento exponencial de los errores, leído en escala logarítmica, y su ritmo, el exponente de Lyapunov (lección 1).",
        "Reescalar el tiempo: k = P·f, y lo que deja igual (lección 2).",
        "Secciones de Poincaré y mapas de retorno: de un flujo a un mapa (lección 3).",
        "Ventanas y duplicación de período, como en los mapas de una joroba, por ejemplo el mapa logístico (lección 4).",
        "La sincronización: un umbral, y una simetría que la impide (lección 5).",
        "Determinismo frente a azar: predecible un paso por delante, impredecible a lo lejos (lección 6).",
      ],
    },
  ],
};
