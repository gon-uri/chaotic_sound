/** Spanish for lesson 7, "The road to chaos" (roadToChaos.ts), by step id. Types only. */

import type { LessonText } from "../../i18n/pack.ts";

export const roadToChaos: LessonText = {
  learned:
    "Una sola perilla puede llevar un ciclo estable por duplicaciones, cada una con un tono una octava más grave, hasta el caos; y dentro del caos, el orden vuelve en ventanas.",
  steps: {
    play: {
      text: "Una voz de Rössler en su ruta, oída en bruto: la Tonalidad está en 0. Pulsa Tocar y escucha un tono limpio y estable.",
    },
    turn: {
      text: "Gira Param despacio hacia arriba, más allá de un tercio del recorrido, y escucha por debajo de la nota.",
      after: "Se sumó un segundo tono, una octava abajo, y la nota misma no se movió.",
    },
    doubling: {
      text: "En la pantalla del módulo, la vuelta ahora da dos giros antes de cerrarse, así que el sonido se repite la mitad de veces: una octava abajo. Esto es una duplicación de período.",
    },
    again: {
      text: "Sigue girando, más allá de la mitad, y mira el dibujo: cada rama se parte en dos otra vez.",
      after:
        "Cuatro vueltas: su tono, dos octavas abajo, está unos 40 dB bajo la nota, más fácil de ver que de oír.",
    },
    chaos: {
      text: "Gira hasta tres cuartos. Las divisiones llegan cada vez más rápido, y luego los puntos se vuelven una nube.",
      after:
        "Caos: tras infinitas duplicaciones la vuelta nunca se repite, y el tono se vuelve áspero.",
    },
    guess: {
      text: "Más allá de este punto la perilla sigue dentro del caos. ¿Qué esperas más adelante?",
      choice: [
        { label: "Caos hasta el final", reply: "Mira de cerca la nube: tiene un hueco." },
        {
          label: "Vuelve el orden",
          reply: "Sí: dentro del caos se abren ventanas de orden.",
        },
        {
          label: "El sonido se apaga",
          reply: "No: la órbita sigue en su atractor; solo cambia su forma.",
        },
      ],
    },
    window: {
      text: "Gira despacio más allá del 85 %, una flecha a la vez, hasta que el soplo de ruido se vaya y el tono vuelva a ser estable.",
      after:
        "Orden otra vez: tres vueltas, y un tono grave nuevo una octava y una quinta bajo la nota.",
    },
  },
};
