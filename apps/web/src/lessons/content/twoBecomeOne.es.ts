/** Spanish for lesson 5, "Two become one" (twoBecomeOne.ts), by step id. Types only. */

import type { LessonText } from "../../i18n/pack.ts";

export const twoBecomeOne: LessonText = {
  learned:
    "Un sistema caótico puede seguir exactamente a otro: con un tirón lo bastante fuerte por la variable adecuada, sus errores se encogen en vez de crecer, y dos órbitas se vuelven una.",
  steps: {
    play: {
      text: "Dos voces de Lorenz tocan la misma nota, A3. Pulsa Tocar: cada órbita va por su lado, y juntas suenan ásperas, con batidos.",
    },
    cable: {
      text: "Arrastra un cable desde la salida Sync del líder hasta la entrada Guía del seguidor. Su Acoplamiento está en cero, así que todavía no cambia nada.",
      after:
        "Ahora el seguidor oye al líder. La línea punteada de su pantalla es la órbita del líder.",
    },
    weak: {
      text: "Sube un poco el Acoplamiento del seguidor, hasta un 20 %. Mira la línea en la imagen de abajo.",
      after: "Siguen siendo dos voces: un tirón débil no puede sujetar una órbita caótica.",
    },
    lock: {
      text: "Sigue girando, despacio. Pasado un tercio del recorrido, la órbita punteada y la brillante se funden en una sola curva.",
      after:
        "ENGANCHE: el error se dividió por cien y el batido paró. Dos voces caóticas, una sola órbita.",
    },
    part: {
      text: "Ahora baja el Acoplamiento, por debajo del 20 %.",
      after: "Se separan otra vez: en cuanto el tirón es demasiado débil, gana el efecto mariposa.",
    },
    z: {
      text: "La lección pone el Acoplamiento en 80 %. Ahora cambia la Variable del seguidor de y a z, y mira la lámpara.",
      after:
        "Con este tirón no hay enganche: z es igual en las dos alas de la mariposa, así que no le dice al seguidor en qué ala está el líder.",
    },
    name: {
      text: "Que un sistema caótico caiga en la órbita de otro se llama sincronización del caos. Louis Pecora y Thomas Carroll lo descubrieron en 1990.",
    },
  },
};
