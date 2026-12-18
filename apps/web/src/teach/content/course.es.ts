/** Spanish for the course view (course.ts). Types only from the app. */

import type { CourseWords } from "./course.ts";

export const course: CourseWords = {
  title: "El recorrido",
  intro:
    "Ocho lecciones cortas, cada una una idea que el grupo oye antes de ponerle nombre. Se apoyan unas en otras en este orden, pero cada plan dice qué necesita, así que también se puede elegir una sola.",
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
      title: "Seis clases",
      note: "Todo el camino, dos lecciones por clase y las dos últimas con tiempo para tocar, y tiempo para conversar.",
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
        {
          title: "Clase 4: la ruta al caos",
          parts: [
            {},
            {
              what: "En parejas: poner una voz en la ruta de otro sistema y encontrar los mismos hitos de oído y con la vista.",
            },
            {
              what: "Tocar el preset Escalera de duplicaciones; conversación: ¿qué se le escapó al oído que el diagrama mostró?",
            },
          ],
        },
        {
          title: "Clase 5: relojes que se ponen de acuerdo",
          parts: [
            {},
            {
              what: "En parejas: el preset Tira y afloja. Girar a mano el Acoplamiento de low y dibujar la altura común frente a él.",
            },
            {
              what: "Conversación: ¿dónde más se acompasan las cosas? (Luciérnagas, aplausos, metrónomos sobre una tabla compartida.)",
            },
          ],
        },
        {
          title: "Clase 6: una neurona que lleva el tiempo",
          parts: [
            {},
            {
              what: "En parejas: construir un ritmo con dos neuronas a corrientes o períodos distintos, y tocarlo para la clase.",
            },
            {
              what: "Conversación: una célula nerviosa real no es un metrónomo. ¿Su ritmo irregular es un defecto, o información?",
            },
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
        "Una nota fija con tonos que aparecen una octava, dos octavas, y una octava y una quinta por debajo (lección 7).",
        "El batido como señal de dos alturas cercanas, y cómo se detiene cuando dos intérpretes se escuchan (lección 8).",
        "Un ritmo con gramática: un pulso por ráfaga, y dentro un redoble de longitud cambiante (lección 9).",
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
        "Diagramas de bifurcación y la ruta de duplicaciones de período hacia el caos, con el orden que vuelve en ventanas (lección 7).",
        "La sincronización mutua: lenguas de Arnold, una frecuencia común ponderada por los tirones, y la muerte de amplitud (lección 8).",
        "Dos escalas de tiempo: disparos rápidos y una variable lenta que los enciende y apaga; una sección que cuenta ráfagas (lección 9).",
      ],
    },
  ],
};
