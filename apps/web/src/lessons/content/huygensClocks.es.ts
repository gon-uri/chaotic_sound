/** Spanish for the lesson "Huygens' clocks" (huygensClocks.ts), by step id. Types only. */

import type { LessonText } from "../../i18n/pack.ts";

export const huygensClocks: LessonText = {
  learned:
    "Dos relojes que solo se empujan un poco pueden ponerse de acuerdo en un ritmo: cuanto más cerca están sus notas, menos tirón hace falta, y el reloj al que menos tiran conserva su propio tiempo.",
  steps: {
    play: {
      text: "Dos voces de Rössler hacen tic tac como relojes, a 15 cents una de otra. Pulsa Tocar: juntas crecen y se apagan unas dos veces por segundo, lo que en música se llama batido.",
    },
    pull: {
      text: "Hay cables en los dos sentidos, de Sync a Guía, pero nadie tira todavía. Sube despacio el Acoplamiento de left hasta que el batido se detenga.",
      after:
        "El batido se detuvo: left lleva el compás de right, y sus dos péndulos oscilan ahora con un ángulo fijo.",
    },
    who: {
      text: "Solo tiran de left. ¿Qué voz cambió su altura para llevar el compás?",
      choice: [
        {
          label: "Left",
          reply:
            "Sí: left subió 15 cents hasta la altura de right. Right, al que nadie tira, conservó la suya.",
        },
        {
          label: "Right",
          reply: "Esta vez no: a right no lo tira nadie. Left subió 15 cents para alcanzarla.",
        },
        {
          label: "Las dos, a mitad de camino",
          reply: "Todavía no: solo tiran de left, así que solo left se movió, los 15 cents.",
        },
      ],
    },
    both: {
      text: "Ahora deja que right tire también: sube su Acoplamiento hasta un 15 %. Las dos tiran, así que ninguna manda.",
      after: "Se encuentran entre sus dos notas: ahora ninguna de las dos manda.",
    },
    tug: {
      text: "Baja el Acoplamiento de left casi a nada, por debajo del 3 %, y lee la altura en las caras.",
      after:
        "Ahora es right la que cede hasta la nota de left: el reloj al que menos tiran conserva su propio tiempo.",
    },
    tongue: {
      text: "La imagen lo resume: dentro de la lengua sombreada el par lleva el compás. Cuanto más lejos las notas, más fuerte el tirón que hace falta.",
    },
    name: {
      text: "En 1665 Christiaan Huygens, enfermo y en reposo, vio dos relojes de péndulo sobre un soporte marcar el mismo tiempo, en sentidos opuestos. Los osciladores que se acompasan tirando uno del otro están sincronizados.",
    },
  },
};
