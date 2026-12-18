/** Spanish for the plan of lesson 8 (neuron.ts). Types only from the app. */

import type { Words } from "../format.ts";
import type { plan as en } from "./neuron.ts";

export const plan: Words<typeof en> = {
  goal: "Una célula nerviosa modelo dispara en ráfagas: una sección baja en su corriente lenta cuenta las ráfagas, una en su voltaje cuenta los disparos, y su ritmo nunca se asienta.",
  audience:
    "Clases de biología, física y matemáticas desde unos 15 años; clases de música que trabajan con ritmo y cajas de ritmos.",
  prior:
    "La lección 3 (la sección) ayuda. Que las células nerviosas envían disparos eléctricos; la idea de umbral.",
  room: {
    projector:
      "Un ordenador, altavoces y un proyector: el tren de disparos del módulo y la lámpara tienen que verse desde el fondo.",
    pairs:
      "Un dispositivo por pareja con auriculares: cada pareja mueve su propio umbral y su corriente, y compara las cuentas bajo la pantalla.",
  },
  timeline: [
    { what: "Tocar, mirar los disparos en grupos, oír el tambor en la compuerta." },
    { what: "Bajar la línea sobre z del 50 % al 30 %: un pulso por ráfaga." },
    { what: "La imagen de muchas ráfagas; girar la corriente: la dispersión se queda." },
    { what: "La sección en x: un redoble en cada disparo; luego ambos, la neurona baterista." },
    { what: "Preguntas de comprobación." },
  ],
  moments: [
    {
      do: "Toca y señala la pantalla: disparos rápidos en grupos, luego silencio. La línea de abajo es la corriente lenta z: sube durante cada grupo y baja en el silencio.",
      ask: "El tambor suena cada vez que se enciende la lámpara de la compuerta. ¿Llevará un pulso regular, como un metrónomo?",
      expect:
        "Más o menos un golpe por grupo de disparos (una ráfaga), pero no a intervalos iguales, y de vez en cuando una ráfaga da dos golpes.",
      wrong: "La neurona es un reloj que dispara a un ritmo fijo.",
      meet: "Que la clase lea en voz alta durante un minuto las cuentas bajo la pantalla: el número de disparos de cada ráfaga no deja de cambiar.",
    },
    {
      do: "Muestra la línea de trazos sobre z: la compuerta sube cuando z la atraviesa al subir. Baja el Umbral hasta el 30 %.",
      ask: "¿Dónde debe estar la línea para que cada ráfaga la cruce una vez, y solo una?",
      expect:
        "Abajo en la rampa de z, en el 30 %: z la cruza una vez al subir en cada ráfaga. En el 50 % las pequeñas ondas que cada disparo deja en z pueden cruzarla dos veces.",
      wrong: "Una línea más alta atrapa más ráfagas.",
      meet: "Señala una ráfaga cuya z ondula cerca del medio: en el 50 % cruza dos veces (dos golpes); en el 30 % las ondas quedan por encima de la línea.",
    },
    {
      do: "Muestra la imagen de muchas ráfagas y luego deja que alguien gire la corriente I de un extremo de la perilla al otro.",
      ask: "Un metrónomo dibujaría una sola barra en el período. ¿Qué dibujará esta neurona? ¿La corriente la volverá regular?",
      expect:
        "Una dispersión de tiempos alrededor del período, de un cuarto a un tercio de ancho; la corriente mueve un poco la dispersión pero nunca la reduce a una barra.",
      wrong: "Más corriente alarga las ráfagas y hace el pulso más lento.",
      meet: "El módulo mantiene una ráfaga por período en promedio, reescalando el tiempo como una voz mantiene su nota (lección 2). Lee la media en la imagen: queda cerca del período.",
    },
    {
      do: "Cambia la sección a x: la línea pasa a los disparos. Luego el último paso añade una segunda copia de la neurona, y tambor y tic suenan juntos.",
      ask: "Si la compuerta mira el voltaje x en lugar de z, ¿cuántos golpes dará una ráfaga?",
      expect:
        "Uno por disparo: un redoble de 3 a 11 golpes, de distinta longitud en cada ráfaga. Con las dos copias: un bombo en cada ráfaga y un redoble de tics dentro.",
      wrong: "Cada ráfaga da el mismo redoble.",
      meet: "Cuenta los tics bajo la pantalla durante tres ráfagas y compáralos con los números sobre las ráfagas: coinciden, y siguen cambiando.",
    },
  ],
  extension:
    "Hindmarsh y Rose escribieron sus ecuaciones en 1984 para explicar ráfagas en células reales. En parejas, inventad un ritmo con dos neuronas a corrientes distintas, y describid qué lo hace sonar vivo o mecánico.",
  checks: [
    {
      q: "¿Por qué una compuerta sobre z en el 30 % da un pulso por ráfaga?",
      a: "z sube una vez durante cada ráfaga y baja en el silencio; una línea baja en su rampa se cruza una vez al subir en cada ráfaga.",
    },
    {
      q: "¿Por qué una compuerta sobre x da un redoble?",
      a: "x es el voltaje: atraviesa la línea en cada disparo, y una ráfaga tiene varios disparos, de 3 a 11.",
    },
    {
      q: "El pulso es irregular. ¿Es aleatorio el ritmo de la neurona?",
      a: "No: las ecuaciones no tienen dados. La órbita es caótica: cada ráfaga se sigue de la anterior, y aun así las longitudes nunca se asientan en un patrón.",
    },
  ],
  picture: {
    caption:
      "Cuatro ráfagas de la neurona de la lección, con su propio patch: el voltaje x arriba, la corriente lenta z abajo con la sección en el 30 %. Cada línea de trazos es una compuerta: una por ráfaga.",
    x: "tiempo (s)",
    y: "x arriba, z abajo",
    labels: ["x, el voltaje", "z, corriente lenta", "sección, 30 %"],
  },
  worksheet: {
    intro:
      "Un módulo Caos hace correr una célula nerviosa modelo, la neurona de Hindmarsh–Rose. Sus disparos llegan en ráfagas; un tambor suena cada vez que sube su compuerta.",
    predict: [
      "¿Llevará el tambor un pulso regular, como un metrónomo?",
      "Si la compuerta mira el voltaje x en lugar de la corriente lenta z, ¿cuántos golpes dará una ráfaga?",
    ],
    draw: "Esboza tres ráfagas: los disparos de x arriba, la rampa de z abajo. Dibuja la línea del 30 % sobre z y marca dónde sube la compuerta.",
    questions: [
      "¿Por qué la línea en el 50 % a veces dio dos golpes en una ráfaga?",
      "¿Qué cambió la corriente en la imagen de muchas ráfagas, y qué no cambió?",
      "Apunta los disparos de cinco ráfagas a partir de las cuentas. ¿Ves un patrón?",
    ],
  },
};
