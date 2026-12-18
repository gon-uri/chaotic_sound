/** Spanish for lesson 3, "A section you can hear" (section.ts), by step id. Types only. */

import type { LessonText } from "../../i18n/pack.ts";

export const section: LessonText = {
  learned:
    "Una sección de Poincaré convierte una órbita que fluye en una lista de instantes, y la regla que lleva de un instante al siguiente dibuja una curva simple.",
  steps: {
    meet: {
      text: "Este módulo Caos recorre el sistema de Rössler despacio: una vuelta por segundo. Sus salidas no son sonido; guían a los otros módulos.",
    },
    lamp: {
      text: "Pulsa Tocar y mira la lámpara. Cada vez que la órbita cruza el plano dibujado en la imagen, la lámpara se enciende y la voz toca.",
      after: "Una vez por vuelta, como un reloj.",
    },
    name: {
      text: "Mirar una órbita solo donde cruza un plano tiene nombre: sección de Poincaré. Convierte un flujo suave en una lista de instantes.",
    },
    threshold: {
      text: "Sube el Umbral hasta el 70 %. El plano se aleja del centro de la órbita.",
      after:
        "El reloj tropieza: algunas vueltas no llegan al plano, y los intervalos entre notas varían.",
    },
    sample: {
      text: "Todas las notas tienen la misma altura. Arrastra un cable desde la salida x del módulo Caos hasta la Entrada del Sample & hold.",
      after:
        "¡Sigue siendo una sola nota! El gate se dispara justo cuando x llega al umbral, así que en ese momento x vale siempre lo mismo.",
    },
    y: {
      text: "Cambia la sección a y; la lección devuelve el plano al centro. Ahora x se captura donde esté cuando y cruza.",
      after: "Una melodía que nunca se repite.",
    },
    map: {
      text: "Cada punto es una nota frente a la siguiente. Caen sobre una curva fina: cada nota decide la siguiente, como en la curva que dibujó Lorenz en 1963.",
    },
    noise: {
      text: "Unas notas al azar llenarían el cuadrado con una nube. El caos dibuja una línea: impredecible a la larga, pero cada paso sigue una regla.",
    },
  },
};
