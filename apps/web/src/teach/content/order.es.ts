/** Spanish for the plan of lesson 4 (order.ts). Types only from the app. */

import type { Words } from "../format.ts";
import type { plan as en } from "./order.ts";

export const plan: Words<typeof en> = {
  goal: "Dentro del rango caótico de un sistema hay ventanas donde el movimiento se repite exactamente, y cada una se oye como un tono estable.",
  audience:
    "Clases de música (escuchar un cambio de color) y de matemáticas o física que conozcan el mapa logístico o la iteración.",
  prior:
    "La lección 1, o la idea de que el caos nunca se repite. Para la ampliación: la duplicación de período.",
  room: {
    projector:
      "Una computadora, altavoces y un proyector, con el grupo atento al momento en que el zumbido se vuelve tono. Sube el volumen: el cambio está en el color.",
    pairs:
      "Un dispositivo por pareja con auriculares: encontrar la ventana de oído, con las flechas del teclado, es el juego.",
  },
  timeline: [
    { what: "Tocar el zumbido en bruto; leer el diagrama de órbitas." },
    { what: "Buscar la ventana de oído, de 1 % en 1 %." },
    { what: "Seguir girando: tres, seis, doce, caos." },
    { what: "Todo el rango: otras ventanas." },
    { what: "Preguntas de comprobación." },
  ],
  moments: [
    {
      do: "Toca la voz en bruto (Tonalidad en 0) y señala la tira: para cada posición de Param, los picos que visita la órbita.",
      ask: "¿Dónde de la tira esperas que el sonido sea estable, y dónde áspero?",
      expect:
        "Una mancha es caos (áspero); unos pocos puntos son una órbita que se repite (estable).",
      wrong: "Cada punto es una nota de una melodía.",
      meet: "Cada columna es una posición de la perilla, quieta. Los puntos son las alturas de las vueltas que la órbita sigue visitando allí.",
    },
    {
      do: "El grupo sube Param con las flechas, de 1 % en 1 %, y se detiene en cuanto oye un tono estable.",
      ask: "¿Cómo sabréis que estáis en la ventana: qué cambiará en el sonido?",
      expect:
        "El zumbido se vuelve un tono estable tras tres o cuatro pulsaciones. La marca de la tira cae sobre tres puntos: la órbita se repite cada tres vueltas.",
      wrong: "El caos se desvanece poco a poco en orden.",
      meet: "Ve y vuelve sobre el borde: un paso de la perilla pasa del caos a una órbita que se repite.",
    },
    {
      do: "Seguid girando despacio hasta pasar la parte alta de la ventana.",
      ask: "¿Qué predecís después de la ventana: más orden, o caos otra vez?",
      expect:
        "Cerca de la parte alta el ciclo se duplica, tres vueltas, luego seis, luego doce, y después vuelve el caos.",
      wrong: "Una vez encontrado el orden, se queda.",
      meet: "Muestra la tira: las tres ramas se parten en dos, y otra vez, y se emborronan. La misma duplicación ocurre en el mapa logístico.",
    },
    {
      do: "Muestra en la tira todo el rango de la perilla.",
      ask: "¿Hay otras ventanas?",
      expect:
        "Dos más, anchas, cerca de c = 6.7 y c = 8, y otras demasiado finas para encontrarlas a mano.",
      wrong: "La ventana es un truco especial de este patch.",
      meet: "El rango de Rössler tiene once puntos que no son caóticos; la mayoría son demasiado finos para caer en ellos a mano. Para encontrarlos sirve el diagrama de órbitas.",
    },
  ],
  extension:
    "Sube la Tonalidad a 1 y busca de nuevo la ventana. ¿Es más fácil o más difícil de oír, y por qué? Luego buscad la ventana cerca de c = 6.7 (perilla 0.53–0.55).",
  checks: [
    {
      q: "¿Qué muestra una columna del diagrama de órbitas?",
      a: "Para una posición de Param, las alturas de los picos que la órbita sigue visitando: pocos puntos si se repite, una mancha si es caótica.",
    },
    {
      q: "Dentro de la ventana, ¿cada cuánto se repite la órbita?",
      a: "Primero cada tres vueltas; cerca de la parte alta cada seis, luego doce, y después vuelve el caos.",
    },
    {
      q: "¿Por qué el sonido se vuelve estable en la ventana?",
      a: "Un movimiento que se repite exactamente tiene un espectro de líneas nítidas (aquí en múltiplos de un tercio de la frecuencia de la nota), así que la respiración irregular del sonido se detiene.",
    },
  ],
  picture: {
    caption:
      "El diagrama de órbitas de la voz de la lección con la perilla de 12 % a 36 %: el tramo sombreado es la ventana que pide la lección; la línea de trazos, dónde empieza.",
    x: "Param (posición de la perilla)",
    y: "picos de la órbita",
    labels: ["ventana", "inicio"],
  },
  worksheet: {
    intro:
      "Una voz de Rössler, en bruto. Param mueve una constante de las ecuaciones de Rössler. La tira muestra, para cada posición de Param, los picos que visita la órbita.",
    predict: [
      "En la tira, ¿qué partes sonarán ásperas y cuáles estables?",
      "Después de la ventana, ¿durará el orden o volverá el caos?",
    ],
    draw: "Marca en el eje la posición de Param donde oíste empezar el tono y donde terminó. Esboza cómo era la tira allí.",
    questions: [
      "¿Cuántas pulsaciones de 1 % hicieron falta para llegar a la ventana?",
      "¿Qué pasó cerca de la parte alta de la ventana?",
      "¿Por qué un movimiento que se repite suena como un tono estable?",
    ],
  },
};
