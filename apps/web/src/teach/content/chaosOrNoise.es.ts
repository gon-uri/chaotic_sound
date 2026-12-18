/** Spanish for the plan of lesson 6 (chaosOrNoise.ts). Types only from the app. */

import type { Words } from "../format.ts";
import type { plan as en } from "./chaosOrNoise.ts";

export const plan: Words<typeof en> = {
  goal: "El caos puede sonar tan al azar como unos dados, pero cada valor se sigue del anterior: dibujados uno frente al siguiente, los dados dejan una nube y el caos traza una curva.",
  audience:
    "Cualquier grupo que ya conozca el caos (lección 1 o 3); un buen juego de cierre para una clase de música y para una de estadística o física.",
  prior:
    "El mapa de retorno de la lección 3 ayuda, pero no hace falta. Que los dados son independientes: una tirada no dice nada de la siguiente.",
  room: {
    projector:
      "Una computadora, altavoces y un proyector: toda la sala vota A o B a mano alzada antes de la revelación.",
    pairs:
      "Un dispositivo por pareja con auriculares: cada pareja escribe su voto y su motivo antes de que se levante el telón.",
  },
  timeline: [
    { what: "Escuchar A y luego B, con el cableado oculto." },
    { what: "Votar: ¿cuál es la órbita? Escribir un motivo." },
    { what: "Se levanta el telón; los mapas de retorno." },
    { what: "Nube y curva: qué significa la diferencia." },
    { what: "Preguntas de comprobación." },
  ],
  moments: [
    {
      do: "El telón oculta el cableado: los módulos son tapas con letras. Toca la melodía A y luego la B (la lección silencia A y activa B).",
      ask: "Una melodía tira dados para cada nota; la otra lee una órbita caótica. Escuchad cualquier cosa que las distinga.",
      expect:
        "Las dos vagan sin una melodía clara y ninguna se repite; usan las mismas notas al mismo ritmo.",
      wrong: "El caos sonará más musical, o más aleatorio, que los dados.",
      meet: "Apunta las apuestas y sus motivos en la pizarra sin juzgarlas: el oído solo no lo va a decidir.",
    },
    {
      do: "Haz una votación (a mano alzada, o con los dos botones de la lección).",
      ask: "¿Qué melodía es la órbita, y qué te hizo elegirla?",
      expect:
        "Los votos se reparten. Motivos como «tiene más patrones» o «salta más suave» rara vez se sostienen: de oído es muy difícil distinguirlas.",
      wrong: "Si no se oye una diferencia, no la hay.",
      meet: "Promete una prueba que no usa el oído: un dibujo de cada nota frente a la siguiente.",
    },
    {
      do: "Sigue: se levanta el telón y aparecen los módulos (el módulo Ruido alimenta la melodía A). Los mapas de retorno se llenan mientras suenan las melodías.",
      ask: "Antes de que aparezcan los puntos: ¿dónde caerán los de los dados, y los de la órbita?",
      expect: "Dados: en cualquier parte del cuadrado. Órbita: sobre una curva fina.",
      wrong: "Los dos parecerán nubes, ya que los dos suenan al azar.",
      meet: "Deja que los puntos se acumulen diez segundos y compara los dos cuadrados lado a lado.",
    },
    {
      do: "Señala el módulo Ruido (A) y el reloj (B). Lee los dos últimos pasos.",
      ask: "¿Qué te dice la curva que la nube no dice?",
      expect:
        "Sobre la curva cada nota decide la siguiente: la órbita sigue una regla. En la nube una nota no dice nada de la siguiente.",
      wrong: "El caos es una clase de ruido.",
      meet: "Los dos sorprenden al oído, pero solo uno tiene forma: el caos determinista es predecible un paso por delante e impredecible a lo lejos.",
    },
  ],
  extension:
    "Oculta el cableado de cualquier preset con el telón (Lecciones → Ocultar el cableado) y jugad a cuál es cuál: ¿qué tapa es la voz que deriva, cuál tiene el Delay?",
  checks: [
    {
      q: "¿Por qué el oído no pudo distinguir las dos melodías?",
      a: "Las dos usan las mismas notas al mismo ritmo y ninguna se repite; lo que difiere es cómo depende cada nota de la anterior, y eso el oído no lo sigue.",
    },
    {
      q: "¿Qué muestra cada punto de un mapa de retorno?",
      a: "Una nota (en horizontal) frente a la siguiente (en vertical).",
    },
    {
      q: "¿Por qué los puntos de la órbita caen sobre una curva?",
      a: "El valor siguiente es función del actual: la regla de la órbita fija adónde va después de cada cruce.",
    },
  ],
  picture: {
    caption:
      "Los dos mapas de retorno de la lección, calculados: dados nuevos para cada nota (izquierda) dejan una nube; los valores de la órbita en su sección (derecha) caen sobre una curva. Cada punto es una nota frente a la siguiente.",
    x: "esta nota",
    y: "la nota siguiente",
    labels: ["A: dados", "B: órbita"],
  },
  worksheet: {
    intro:
      "Un reloj toca dos melodías, A y B. Una tira dados nuevos para cada nota; la otra lee una órbita caótica. El cableado está oculto.",
    predict: [
      "¿Qué melodía es la órbita, A o B? Escribe tu motivo.",
      "En cada cuadrado, esboza dónde crees que caerán los puntos (esta nota en horizontal, la siguiente en vertical).",
    ],
    draw: "Después de la revelación, copia los dos mapas: A a la izquierda, B a la derecha.",
    questions: [
      "¿Acertaste? ¿Se sostuvo tu motivo?",
      "¿Qué significa una nube, y qué significa una curva?",
      "¿Se puede predecir el caos una nota por delante? ¿Muchas notas por delante?",
    ],
  },
};
