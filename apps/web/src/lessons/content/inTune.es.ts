/** Spanish for lesson 2, "Why is it in tune?" (inTune.ts), by step id. Types only. */

import type { LessonText } from "../../i18n/pack.ts";

export const inTune: LessonText = {
  learned:
    "Un sistema caótico no tiene nota propia: el instrumento lo afina haciendo correr su tiempo más rápido o más lento, así que la forma se mantiene y solo cambia la velocidad.",
  steps: {
    play: {
      text: "Este módulo toca el sistema de Lorenz en la nota A3. Pulsa Tocar.",
    },
    note: {
      text: "Elige otra nota, más aguda o más grave, y mira la pantalla del módulo.",
      after: "El dibujo de la pantalla no cambió. Solo cambió su velocidad.",
    },
    clock: {
      text: "El módulo acelera el reloj de Lorenz hasta que una vuelta media dura un período de la nota. Ninguna vuelta es exacta: por eso la voz en bruto suena áspera.",
    },
    octave: {
      text: "Así que la altura es velocidad: el doble de rápido es una octava más arriba. La forma de la vuelta, y con ella el timbre, sigue igual.",
    },
    param: {
      text: "Gira Param. Cambia la forma, y también lo que tarda una vuelta en el tiempo de Lorenz, pero la nota no se mueve.",
      after:
        "Eso hace Nota fija: el módulo sigue la nueva duración de la vuelta, así que la nota se queda en su lugar.",
    },
    raw: {
      text: "Baja la Tonalidad del todo. Oyes la órbita en bruto, un zumbido áspero.",
    },
    tone: {
      text: "Ahora súbela del todo. Los mismos armónicos se vuelven un tono estable.",
      after:
        "La Tonalidad lleva cada banda armónica de la órbita a un parcial limpio, sin cambiar su equilibrio.",
    },
  },
};
