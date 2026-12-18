/** Spanish for lesson 8, "A neuron that keeps time" (neuron.ts), by step id. Types only. */

import type { LessonText } from "../../i18n/pack.ts";

export const neuron: LessonText = {
  learned:
    "Una neurona en ráfagas lleva el tiempo con caos: una sección baja en su corriente lenta cuenta sus ráfagas, una en su voltaje cuenta sus disparos, y el ritmo nunca se asienta.",
  steps: {
    meet: {
      text: "Este módulo Caos recorre una célula nerviosa modelo. Pulsa Tocar y mira su pantalla: disparos rápidos en grupos, luego un silencio, una y otra vez.",
      after:
        "Cada grupo es una ráfaga: la corriente lenta z, dibujada debajo, sube hasta que detiene los disparos.",
    },
    beat: {
      text: "Cada vez que se enciende la lámpara de la compuerta, suena el tambor. Escucha unos segundos: ¿lleva un pulso regular?",
      after: "Más o menos un golpe por ráfaga, pero de vez en cuando una ráfaga da dos.",
    },
    threshold: {
      text: "La línea de trazos sobre z es la sección. Baja el Umbral hasta el 30 %, abajo en la rampa de z.",
      after: "Ahora cada ráfaga da un golpe: z cruza la línea una vez al subir.",
    },
    rhythm: {
      text: "Un golpe por ráfaga, pero los intervalos entre golpes difieren. Esta imagen ordena muchos: un metrónomo dibujaría una sola barra, en la línea de trazos.",
    },
    current: {
      text: "Gira la corriente I, el Param del módulo, de un extremo al otro, y mira la imagen.",
      after:
        "El pulso mantiene su paso, una ráfaga por período en promedio, pero su dispersión nunca se reduce a una barra.",
    },
    roll: {
      text: "Cambia la sección a x, el voltaje mismo; la lección pone la línea en el 70 %. Ahora cada disparo la cruza.",
      after: "Un redoble: un golpe por disparo, de 3 a 11 en una ráfaga.",
    },
    drummer: {
      text: "Dos copias de una misma neurona: la compuerta en z toca el tambor en cada ráfaga, la de x un tic en cada disparo. Este es el preset La neurona baterista.",
    },
  },
};
