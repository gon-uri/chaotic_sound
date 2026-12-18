/** Spanish for lesson 4, "Order inside chaos" (order.ts), by step id. Types only. */

import type { LessonText } from "../../i18n/pack.ts";

export const order: LessonText = {
  learned:
    "Dentro del rango caótico hay ventanas donde el movimiento se repite exactamente, y cada una se oye como un tono estable.",
  steps: {
    play: {
      text: "Una voz de Rössler, oída en bruto: la Tonalidad está en 0. Pulsa Tocar y escucha su zumbido áspero, que respira.",
    },
    diagram: {
      text: "La franja es un diagrama de órbitas: para cada posición de Param, los picos que visita la órbita. Una mancha es caos; unos pocos puntos, una órbita que se repite.",
    },
    find: {
      text: "Sube Param despacio, paso a paso, hasta que el zumbido se vuelva un tono estable. Las flechas mueven la perilla en pasos de 1 %.",
      after: "Una ventana de orden: ahora la órbita se repite cada tres vueltas.",
    },
    double: {
      text: "Sigue girando despacio. Cerca del final de la ventana, el ciclo se duplica: tres vueltas, luego seis, luego doce.",
      after: "Y pasado c ≈ 5.5, el caos vuelve.",
    },
    more: {
      text: "Rössler tiene otras dos ventanas anchas, cerca de c = 6.7 y de c = 8. Las demás son demasiado finas para dar con ellas a mano.",
    },
  },
};
