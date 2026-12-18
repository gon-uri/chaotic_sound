/** Spanish for the plan of the lesson "Huygens' clocks" (huygensClocks.ts). Types only from the app. */

import type { Words } from "../format.ts";
import type { plan as en } from "./huygensClocks.ts";

export const plan: Words<typeof en> = {
  goal: "Dos osciladores que solo se empujan un poco pueden ponerse de acuerdo en un ritmo: cuanto más cerca sus notas, menos tirón hace falta, y el que recibe menos tirón conserva su propio tiempo.",
  audience:
    "Clases de física e ingeniería desde unos 15 años, y clases de música: afinar dos instrumentos de oído es el mismo batido.",
  prior:
    "Ninguno para la idea. La lección 5 (Dos se vuelven una) ayuda: allí una voz sigue a otra; aquí tiran las dos.",
  room: {
    projector:
      "Una computadora, altavoces y un proyector: el batido es fuerte y lento, y toda la sala oye cuándo se detiene.",
    pairs:
      "Un dispositivo por pareja con auriculares: cada pareja busca dónde se detiene el batido y luego la clase compara.",
  },
  timeline: [
    { what: "Tocar los dos relojes; oír y contar el batido." },
    { what: "Un tirón: buscar dónde se detiene el batido. ¿Quién se movió?" },
    { what: "Tiran las dos; luego, un tira y afloja." },
    { what: "La lengua, y los relojes de Huygens." },
    { what: "Preguntas de comprobación." },
  ],
  moments: [
    {
      do: "Toca las dos voces, a 15 cents una de otra. Pide a la clase que aplauda en cada crecida del sonido durante diez segundos.",
      ask: "Dos tonos estables, un poco separados: ¿por qué la suma crece y se apaga?",
      expect:
        "Unas dos crecidas por segundo: las dos vueltas se adelantan una a otra, se suman cuando van juntas y se anulan cuando van opuestas.",
      wrong: "Las propias voces suben y bajan de volumen.",
      meet: "Silencia una voz: la crecida desaparece. Está en la suma, no en ninguna de las dos voces.",
    },
    {
      do: "Sube despacio el Acoplamiento de left; la clase dice basta cuando el batido se detiene. Luego somete a votación la pregunta de la lección.",
      ask: "¿Un tirón pequeño frenará un poco el batido, o se detendrá de golpe pasado cierto punto? ¿Y qué voz se moverá?",
      expect:
        "Se detiene pasado un 11 %, y los péndulos de la cara mantienen un ángulo fijo. Left subió los 15 cents hasta la altura de right; right, sin tirón, conservó la suya.",
      wrong: "Se encuentran a mitad de camino.",
      meet: "Lee la altura en las dos caras: solo se movió la voz de la que se tira. Quién cede depende de a quién se tira.",
    },
    {
      do: "Sube también el Acoplamiento de right al 15 %; luego baja el de left por debajo del 3 %.",
      ask: "Ahora tiran las dos por igual: ¿dónde se encontrarán? ¿Y cuando solo right tira fuerte?",
      expect:
        "Con tirones iguales se encuentran cerca del medio, unos 7 cents arriba. Con left casi libre, cede right: las dos tocan la nota de left, a menos de un cent.",
      wrong: "Siempre gana la voz más aguda, o la primera que tira.",
      meet: "Intercambia las perillas y mira cómo la altura común pasa a la otra nota: lo que cuenta es cuánto se tira de cada una.",
    },
    {
      do: "Muestra la lengua en la imagen de la lección; luego cuenta la historia de los dos relojes de Huygens.",
      ask: "Si las notas estuvieran más separadas, ¿bastaría el mismo tirón?",
      expect:
        "No: cuanto más separadas, más fuerte el tirón necesario, así que la región donde llevan el compás se ensancha hacia arriba como una lengua.",
      wrong: "Un tirón que engancha una vez engancha a cualquier distancia.",
      meet: "Abre Más en right y sube sus Cents a 50: el batido vuelve con el mismo tirón, y uno más fuerte lo detiene otra vez.",
    },
  ],
  extension:
    "Carga el preset Anillo de tres: tres voces, cada una tira de la siguiente. Pregunta a los grupos si en un anillo deben tirar todas las voces para que el acorde se acompase, y deja que lo prueben desconectando un cable.",
  checks: [
    {
      q: "¿Por qué la suma de dos tonos cercanos crece y se apaga?",
      a: "Sus vueltas se adelantan a la diferencia de sus ritmos: juntas se suman, opuestas se anulan. 15 cents a 220 Hz dan unas 1.9 crecidas por segundo.",
    },
    {
      q: "Dos relojes llevan el compás. ¿Cuál cambió su altura?",
      a: "Sobre todo aquel del que se tira más fuerte: el que recibe menos tirón conserva su tiempo. Con tirones iguales se encuentran cerca del medio.",
    },
    {
      q: "¿Por qué una distancia mayor necesita un tirón más fuerte?",
      a: "En cada vuelta el reloj más rápido le gana un poco al más lento; el tirón debe recuperar eso en cada vuelta, y con más distancia se gana más.",
    },
  ],
  picture: {
    caption:
      "Las alturas de los dos relojes en el patch de la lección, calculadas con el motor: separadas al principio; left con un tirón del 15 % va hacia right; tirando las dos se encuentran en medio; con left casi libre, right va hacia left.",
    x: "tiempo (s)",
    y: "cents sobre A3",
    labels: ["voz left", "voz right", "tira left", "tiran las dos", "tira right"],
  },
  worksheet: {
    intro:
      "Dos voces tocan como relojes, a 15 cents una de otra. Los cables dejan que cada una tire de la otra; el Acoplamiento fija cuánto se tira de cada una.",
    predict: [
      "Al subir el Acoplamiento de left, ¿el batido se frenará poco a poco o se detendrá de golpe?",
      "Cuando el batido se detenga, ¿qué voz habrá cambiado su altura?",
      "Si las dos notas estuvieran más separadas, ¿el mismo tirón detendría el batido?",
    ],
    draw: "Dibuja las dos alturas frente al tiempo: libres, tirando de left, tirando de las dos, tirando de right.",
    questions: [
      "¿Cuántas crecidas por segundo contaste antes de tirar? ¿Cómo las contaste?",
      "¿Con qué Acoplamiento, más o menos, se detuvo el batido? Compara con los demás.",
      "¿Quién cedió cada vez, y por qué?",
    ],
  },
};
