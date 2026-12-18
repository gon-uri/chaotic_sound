/** Spanish for lesson 1, "What is chaos?" (whatIsChaos.ts), by step id. Types only. */

import type { LessonText } from "../../i18n/pack.ts";

export const whatIsChaos: LessonText = {
  learned:
    "Una regla sin azar puede ser impredecible: una diferencia mínima crece exponencialmente hasta ser tan grande como el propio movimiento. Eso es el caos.",
  steps: {
    meet: {
      text: "Estos dos módulos Caos siguen la misma regla, las ecuaciones del clima de Lorenz, despacio. Sus puntos de partida difieren en una millonésima, y cada uno guía la altura de una voz.",
    },
    play: {
      text: "Pulsa Tocar y escucha.",
      after: "Oyes una sola melodía. Son dos voces que cantan las mismas notas.",
    },
    wait: {
      text: "Sigue escuchando; tarda unos diez segundos. La línea de abajo es la distancia entre las dos órbitas.",
      after: "Ahí está: se separaron. Ahora las voces cantan dos melodías distintas.",
    },
    exponential: {
      text: "En esta escala, cada línea hacia arriba es diez veces más lejos: una subida recta es una distancia que se multiplica siempre por lo mismo. Eso es crecimiento exponencial; su tasa media es el exponente de Lyapunov.",
    },
    restart: {
      text: "Ahora pulsa Parar y después Tocar otra vez.",
    },
    same: {
      text: "Escucha y mira: se separan en el mismo momento y de la misma manera, cada vez. Aquí nada es azar; la regla es exacta.",
      after: "La línea nueva cae sobre la anterior, la tenue.",
    },
    another: {
      text: "Dale al gemelo B otro comienzo, también a una millonésima. El botón cambia su semilla y vuelve a arrancar el sonido.",
      button: "Nuevo comienzo para B",
      after: "Otra millonésima, otra historia: mira cuándo se separan esta vez.",
    },
    lorenz: {
      text: "Edward Lorenz lo descubrió en 1963: cambios mínimos en el punto de partida crecen hasta arruinar un pronóstico. Más tarde recibió el nombre de efecto mariposa.",
    },
  },
};
