/** Spanish for the plan of lesson 2 (inTune.ts). Types only from the app. */

import type { Words } from "../format.ts";
import type { plan as en } from "./inTune.ts";

export const plan: Words<typeof en> = {
  goal: "Un sistema caótico no tiene nota propia: el instrumento lo afina haciendo correr su tiempo más rápido o más lento, así que la forma se mantiene y solo cambia la velocidad.",
  audience:
    "Clases de música, y de física o matemáticas que ya conozcan la frecuencia. Mejor después de la lección 1.",
  prior:
    "Que la altura de una nota es una frecuencia (A3 son 220 Hz, A4 son 440 Hz) y que subir una octava la duplica.",
  room: {
    projector:
      "Una computadora, altavoces y un proyector: la pantalla del módulo y el reloj de la vuelta se leen bien desde el fondo.",
    pairs:
      "Un dispositivo por pareja con auriculares: cada pareja elige sus notas y gira las perillas.",
  },
  timeline: [
    { what: "Predecir: ¿qué tiene que cambiar en un sistema para tocar una nota más aguda?" },
    { what: "Tocar A3, elegir otras notas, mirar la pantalla." },
    { what: "El reloj: una vuelta media en un período de la nota; la altura es velocidad." },
    { what: "Param y Nota fija; Tonalidad, del zumbido al tono." },
    { what: "Preguntas de comprobación." },
  ],
  moments: [
    {
      do: "Pulsa Tocar en A3 y deja que alguien elija una nota más aguda y otra más grave mientras el grupo mira la pantalla del módulo.",
      ask: "Antes del cambio: cuando la nota suba, ¿qué le pasará al dibujo de la pantalla?",
      expect:
        "Muchos esperan una curva más apretada o distinta. El dibujo no cambia; solo cambia lo rápido que se traza.",
      wrong: "Una nota más aguda necesita otro sistema, u otra forma.",
      meet: "Muestra el reloj de la vuelta: la misma vuelta, dibujada más rápido. Pregunta qué hace sonar más aguda una cuerda de guitarra: vibra más rápido, no con otra forma.",
    },
    {
      do: "Lee los dos pasos que explican. En A3 el reloj muestra que una vuelta dura 4.55 ms, un período de 220 Hz.",
      ask: "Si una vuelta media dura un período de la nota, ¿cuánto dura en A4?",
      expect: "La mitad: unos 2.27 ms. El doble de rápido es una octava más arriba.",
      wrong: "El sistema mismo oscila a 220 Hz.",
      meet: "Una vuelta de Lorenz tarda alrededor de media unidad de su propio tiempo. Para tocar A3, el módulo hace correr ese reloj unas 121 veces más rápido que el tiempo real: es la aceleración lo que fija la altura.",
    },
    {
      do: "Deja que alguien gire Param un buen trecho mientras los demás escuchan la altura.",
      ask: "Param cambia la forma de la vuelta y lo que tarda. ¿Se moverá la nota?",
      expect: "Cambia el color del sonido, pero la nota se queda: eso es Nota fija.",
      wrong: "Cambiar el sistema tiene que desafinarlo.",
      meet: "El módulo sabe cuánto tarda una vuelta en cada posición de Param (se midió una vez para el catálogo) y ajusta su reloj para mantener, en promedio, una vuelta por período.",
    },
    {
      do: "Baja la Tonalidad del todo y luego súbela del todo.",
      ask: "¿Qué crees que hace la Tonalidad con los armónicos de la órbita?",
      expect:
        "Abajo: la órbita en bruto, áspera. Arriba: más sonido cae sobre los parciales de la nota, así que suena más estable.",
      wrong: "La Tonalidad es un filtro que quita el caos.",
      meet: "La órbita es la misma en los dos extremos; la Tonalidad solo lleva cada banda de armónicos a un parcial limpio de la nota.",
    },
  ],
  extension:
    "Elige dos notas a una quinta (A3 y E4). ¿Cuánto acelera el módulo su reloj entre una y otra? (En la razón de las frecuencias, cerca de 1.5, sea cual sea el sistema.)",
  checks: [
    {
      q: "¿Qué fija la altura de una voz caótica?",
      a: "Lo rápido que el módulo hace correr el tiempo del sistema: k = P·f, así que una vuelta media del sistema dura un período de la nota (ninguna es exacta: es caos).",
    },
    {
      q: "¿Por qué el timbre no cambia cuando cambia la nota?",
      a: "La trayectoria, y con ella la forma de la onda, es la misma a cualquier velocidad. Solo cambia su duración.",
    },
    {
      q: "Param cambia lo que tarda una vuelta. ¿Por qué no se mueve la nota?",
      a: "Nota fija: el módulo sigue la nueva duración de la vuelta en la tabla del catálogo y cambia su aceleración para compensarla.",
    },
  ],
  picture: {
    caption:
      "El mismo tramo de la órbita tal como lo toca la voz en A3 (arriba) y en A4 (abajo): la misma forma, el doble de rápido. Las líneas de trazos marcan un período de A3.",
    x: "tiempo (ms)",
    y: "la variable que suena",
    labels: ["A3, 220 Hz", "A4, 440 Hz"],
  },
  worksheet: {
    intro:
      "Este módulo toca el sistema de Lorenz en la nota A3, 220 Hz. Su pantalla dibuja la órbita; el reloj de la vuelta muestra una vuelta frente al tiempo.",
    predict: [
      "Cuando elijas una nota más aguda, ¿qué cambiará en la pantalla?",
      "¿Cuánto dura una vuelta media en A3 (220 Hz)? ¿Y en A4 (440 Hz)?",
    ],
    draw: "Dibuja la misma vuelta en A3 en la mitad de arriba y en A4 en la de abajo, sobre el mismo eje de tiempo.",
    questions: [
      "¿Qué hizo la pantalla cuando cambió la nota? ¿Y el reloj de la vuelta?",
      "Param cambió la forma. ¿Qué le pasó a la nota, y por qué?",
      "Con tus palabras: ¿qué es la altura, para un sistema caótico?",
    ],
  },
};
