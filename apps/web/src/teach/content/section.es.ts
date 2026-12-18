/** Spanish for the plan of lesson 3 (section.ts). Types only from the app. */

import type { Words } from "../format.ts";
import type { plan as en } from "./section.ts";

export const plan: Words<typeof en> = {
  goal: "Mirar una órbita solo donde cruza un plano (una sección de Poincaré) convierte un flujo en una lista de momentos, y la regla de un momento al siguiente dibuja una curva sencilla.",
  audience:
    "Clases de matemáticas y física desde unos 16 años; clases de música a las que les gusten las melodías generativas.",
  prior:
    "La lección 1 ayuda. Dibujar puntos (x, y) a mano; la idea de función, una entrada que da una salida.",
  room: {
    projector:
      "Un ordenador, altavoces y un proyector: la lámpara, el cable y el mapa de retorno tienen que verse desde el fondo.",
    pairs:
      "Un dispositivo por pareja con auriculares: cada pareja arrastra su propio cable, que es el corazón de la lección.",
  },
  timeline: [
    { what: "Tocar, mirar la lámpara, nombrar la sección de Poincaré." },
    { what: "Mover el plano: el reloj tropieza." },
    { what: "Muestrear x: una sola nota. ¿Por qué?" },
    { what: "Pasar la sección a y; esbozar el mapa de retorno a mano y comparar." },
    { what: "Preguntas de comprobación." },
  ],
  moments: [
    {
      do: "Toca y señala la lámpara del módulo Caos: se enciende cada vez que la órbita cruza el plano dibujado en su imagen.",
      ask: "¿Cada cuánto crees que la órbita cruzará el plano? ¿Siempre al mismo ritmo?",
      expect:
        "Una vez por vuelta, casi como un reloj. Eso es una sección de Poincaré: la órbita vista solo en los cruces.",
      wrong: "La lámpara es un temporizador que marca cada segundo.",
      meet: "Pide a alguien que mire el punto de la imagen y diga «ahora» cada vez que cruza la línea: la lámpara sigue a la órbita, no a un reloj.",
    },
    {
      do: "Sube el Umbral hasta 70 %.",
      ask: "Si el plano se aleja del centro de la órbita, ¿la lámpara se encenderá más a menudo, menos, o igual?",
      expect:
        "Menos, y de forma irregular: algunas vueltas no llegan al plano, así que los huecos entre notas varían.",
      wrong: "Mover el plano solo desplaza los momentos, no cambia cuántos hay.",
      meet: "Mira la imagen: cerca del borde de la órbita solo las vueltas más grandes alcanzan el plano, y cuáles son más grandes es caótico.",
    },
    {
      do: "Pide a alguien que arrastre el cable desde la salida x del módulo Caos hasta la Entrada del Sample & hold.",
      ask: "Ahora cada nota toma el valor de x en un cruce. ¿Qué melodía esperas?",
      expect: "Se espera una melodía. Se oye la misma nota cada vez.",
      wrong: "Algo está roto.",
      meet: "Pregunta: ¿dónde está x cuando salta la puerta? Justo en el plano, que está puesto sobre x. Cada cruce da la misma x: la sección y la variable muestreada tienen que ser distintas.",
    },
    {
      do: "Antes del cambio, cada cual esboza en la ficha dónde cree que caerán los puntos. Luego pasa la sección a y: aparece el mapa de retorno y se llena mientras suena la melodía.",
      ask: "Si dibujamos cada nota frente a la siguiente, ¿los puntos llenarán el cuadrado o caerán sobre una línea?",
      expect:
        "Una curva fina: cada nota decide la siguiente. La melodía nunca se repite y aun así sigue una regla.",
      wrong: "Una melodía que nunca se repite tiene que ser aleatoria.",
      meet: "Unas notas al azar dejarían una nube. Muestra la curva y cuenta que Lorenz dibujó una parecida en 1963, con los máximos sucesivos de su z.",
    },
  ],
  extension:
    "Gira despacio el Param del módulo Caos mientras miráis el mapa de retorno. Pide al grupo que describa cómo cambia la curva, y si la melodía cambia con ella.",
  checks: [
    {
      q: "¿Qué es una sección de Poincaré?",
      a: "La órbita vista solo en los momentos en que cruza un plano elegido: un flujo suave se convierte en una lista de puntos.",
    },
    {
      q: "¿Por qué muestrear x en la sección de x dio una sola nota?",
      a: "La puerta salta justo cuando x alcanza el umbral, así que x tiene el mismo valor en cada cruce.",
    },
    {
      q: "La melodía nunca se repite. ¿Por qué no es aleatoria?",
      a: "Dibujando cada nota frente a la siguiente, los puntos caen sobre una curva fina: cada nota es función de la anterior.",
    },
  ],
  picture: {
    caption:
      "El mapa de retorno de la melodía de la lección, calculado con el sistema de Rössler: cada punto es una nota (el valor de x donde y cruza su plano) frente a la siguiente. Caen sobre una curva fina.",
    x: "esta nota (x en el cruce)",
    y: "la nota siguiente",
    labels: [],
  },
  worksheet: {
    intro:
      "Un módulo Caos hace correr el sistema de Rössler despacio, una vuelta por segundo. Su lámpara se enciende cada vez que la órbita cruza un plano, y suena una voz.",
    predict: [
      "¿Cada cuánto cruzará la órbita el plano? ¿Siempre al mismo ritmo?",
      "Si cada nota toma el valor de x en un cruce del plano de x, ¿qué melodía oirás?",
    ],
    draw: "Antes de que la sección pase a y, esboza a lápiz dónde crees que caerán los puntos (esta nota en horizontal, la siguiente en vertical). Luego copia el mapa con bolígrafo.",
    questions: [
      "¿Qué le pasó al ritmo cuando el plano se movió a 70 %?",
      "¿Por qué x muestreada en la sección de x dio una sola nota?",
      "¿Tus puntos llenan el cuadrado o caen sobre una línea? ¿Qué te dice eso?",
    ],
  },
};
