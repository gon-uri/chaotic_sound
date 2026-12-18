/** Spanish for the plan of lesson 7 (roadToChaos.ts). Types only from the app. */

import type { Words } from "../format.ts";
import type { plan as en } from "./roadToChaos.ts";

export const plan: Words<typeof en> = {
  goal: "Girada despacio, una perilla lleva un ciclo estable por duplicaciones de período, cada una con un tono una octava más grave, hasta el caos; y dentro del caos, el orden vuelve.",
  audience:
    "Clases de música (una nota fija y los tonos bajo ella) y de matemáticas o física que vean bifurcaciones, iteración o el mapa logístico.",
  prior:
    "La lección 2 (la altura es velocidad: la nota se mantiene mientras la forma cambia). La lección 4 ayuda con la ventana, pero no hace falta.",
  room: {
    projector:
      "Una computadora, un proyector y buenos altavoces: el tono una octava abajo es suave, así que sube el volumen y pide silencio.",
    pairs:
      "Un dispositivo por pareja con auriculares: girar la perilla por los hitos y anunciar cada cambio es el juego.",
  },
  timeline: [
    { what: "Tocar una vuelta; predecir qué hará girar Param." },
    { what: "Girar hasta un tercio: la octava abajo; nombrar la duplicación de período." },
    { what: "Cuatro vueltas: se ve más de lo que se oye." },
    { what: "Hacia el caos, una apuesta y la ventana de tres." },
    { what: "Preguntas de comprobación." },
  ],
  moments: [
    {
      do: "Toca la voz en bruto al principio de su ruta (una vuelta en la pantalla del módulo) y deja que alguien gire Param despacio más allá de un tercio.",
      ask: "Girar esta perilla cambia la forma de la vuelta. ¿Qué le pasará a la nota?",
      expect:
        "La nota no se mueve; aparece un segundo tono, más suave, una octava abajo (16 a 21 dB bajo la nota), cuando la perilla pasa un cuarto de su recorrido.",
      wrong: "La nota misma baja una octava.",
      meet: "Toca la nota en un instrumento a la vez: sigue coincidiendo. El tono nuevo está debajo, y la vuelta en la pantalla ahora da dos giros antes de cerrarse.",
    },
    {
      do: "Señala la pantalla del módulo y el diagrama: dos ramas donde había una. Llámalo duplicación de período. Luego sigue girando más allá de la mitad.",
      ask: "Si una duplicación sumó un tono una octava abajo, ¿qué sumará la siguiente?",
      expect:
        "Un tono dos octavas abajo, pero unos 40 dB bajo la nota: el diagrama muestra claramente cuatro ramas, mientras que casi nadie oye el tono nuevo.",
      wrong: "Cada duplicación suena tan fuerte como la primera.",
      meet: "Muestra la escalera del módulo: la línea dos octavas abajo está tenue. El oído va por la intensidad, el diagrama por la forma: aquí vemos más de lo que oímos.",
    },
    {
      do: "Gira hasta tres cuartos: las divisiones llegan cada vez más rápido y los puntos se emborronan. Recoge las apuestas del grupo y luego busca más allá del 85 % con las flechas.",
      ask: "Después del caos, ¿hay algo más que caos?",
      expect:
        "Una ventana: el soplo de ruido se calla, la órbita se repite cada tres vueltas y suena un tono grave nuevo una octava y una quinta bajo la nota (un tercio de su frecuencia).",
      wrong: "Una vez alcanzado el caos, el camino termina.",
      meet: "Muestra el hueco en la nube del diagrama: ahí la órbita se repite exactamente. Dentro de la ventana el ciclo vuelve a duplicarse, tres, seis, doce, como en la ruta misma.",
    },
  ],
  extension:
    "Cambia la voz a Chua o al jerk de Sprott (el menú del sistema) y busca los mismos hitos. ¿Por qué las duplicaciones caen en las mismas posiciones de la perilla en los tres? (La perilla se mapea a través de ellas: mira la exhibición.)",
  checks: [
    {
      q: "¿Por qué una duplicación de período suma un tono una octava bajo la nota?",
      a: "La órbita ahora solo se repite cada dos vueltas, así que el sonido se repite la mitad de veces: la mitad de la frecuencia, una octava abajo. La nota se mantiene porque cada vuelta sigue durando un período de la nota.",
    },
    {
      q: "¿Qué muestra una columna del diagrama, y cuántos puntos tiene a lo largo de la ruta?",
      a: "Para una posición de Param, las alturas de los picos de la vuelta: un punto, luego dos, cuatro, ocho, luego una nube en el caos, y tres en la ventana.",
    },
    {
      q: "¿Qué hay más allá del comienzo del caos?",
      a: "Sobre todo caos, pero con ventanas de orden dentro, como la ventana de período 3, donde el ciclo vuelve a duplicarse (tres, seis, doce) antes de que regrese el caos.",
    },
  ],
  picture: {
    caption:
      "El diagrama de la voz de la lección: para cada posición de la perilla, los picos de su vuelta. Discontinuas: la primera y la segunda duplicación y el comienzo del caos; sombreada: la ventana de tres.",
    x: "Param (posición de la perilla)",
    y: "picos de la vuelta",
    labels: ["1.ª duplicación", "2.ª duplicación", "caos", "ventana"],
  },
  worksheet: {
    intro:
      "Una voz de Rössler cuya perilla recorre una ruta de un tono estable al caos. La nota se mantiene todo el camino: escucha por debajo.",
    predict: [
      "Cuando la vuelta dé dos giros antes de cerrarse, ¿qué oirás?",
      "Después del caos, ¿habrá solo caos?",
    ],
    draw: "En el eje, marca dónde llegó el tono bajo la nota, dónde el sonido se volvió ruidoso y dónde volvió a ser estable. Dibuja las ramas.",
    questions: [
      "¿En qué posición de Param llegó la octava de abajo?",
      "¿Por qué se veía la segunda duplicación mejor de lo que se oía?",
      "¿Qué tono nuevo oíste en la ventana, y cuánto más grave que la nota es?",
    ],
  },
};
