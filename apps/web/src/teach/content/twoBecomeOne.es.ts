/** Spanish for the plan of lesson 5 (twoBecomeOne.ts). Types only from the app. */

import type { Words } from "../format.ts";
import type { plan as en } from "./twoBecomeOne.ts";

export const plan: Words<typeof en> = {
  goal: "Un sistema caótico puede seguir exactamente a otro: con un tirón suficiente a través de la variable adecuada, sus errores se encogen en vez de crecer, y dos órbitas se vuelven una.",
  audience:
    "Clases de física e ingeniería desde unos 16 años, y clases de música con curiosidad por cómo dos intérpretes se acompasan.",
  prior:
    "La lección 1 (dos órbitas cercanas se separan). Para la física: una fuerza que tira hacia un objetivo, como un muelle.",
  room: {
    projector:
      "Una computadora, altavoces y un proyector: el batido se detiene en el enganche, y lo oye toda la sala.",
    pairs:
      "Un dispositivo por pareja con auriculares: cada pareja encuentra su umbral y luego lo compara con el de las demás.",
  },
  timeline: [
    { what: "Tocar las dos voces libres; predecir qué hará un tirón." },
    { what: "Conectar el cable; un tirón débil." },
    { what: "Encontrar el enganche; soltarlo." },
    { what: "Por z: no hay enganche. ¿Por qué?" },
    { what: "Pecora y Carroll, y las preguntas de comprobación." },
  ],
  moments: [
    {
      do: "Toca las dos voces en la misma nota; luego deja que alguien arrastre el cable desde el Sync del líder hasta la Guía del seguidor.",
      ask: "Las dos voces tocan A3 y aun así baten. ¿Por qué? ¿Y cambiará algo un cable con el Acoplamiento en cero?",
      expect:
        "Sus órbitas difieren (otra vez el efecto mariposa), así que las ondas difieren. Con el Acoplamiento en cero no cambia nada.",
      wrong: "Misma nota quiere decir mismo sonido.",
      meet: "Misma nota quiere decir la misma velocidad del reloj, no la misma órbita: señala las dos pantallas.",
    },
    {
      do: "Sube despacio el Acoplamiento del seguidor. Pide al grupo que diga «ya» cuando el batido se detenga.",
      ask: "¿Un tirón pequeño hará que el seguidor siga un poco, o nada?",
      expect:
        "Nada: hasta un quinto, más o menos, no hay enganche. Pasado un tercio, el error cae cien veces en un segundo o dos y la lámpara se enciende.",
      wrong: "El seguidor sigue cada vez más a medida que crece el tirón, de forma suave.",
      meet: "Muestra el error en su escala logarítmica: se queda alto y de pronto cae. Por debajo de un umbral gana el caos; por encima, todo error se encoge.",
    },
    {
      do: "Baja otra vez el Acoplamiento por debajo de 20 %.",
      ask: "Una vez enganchadas, ¿seguirán juntas si debilitamos el tirón?",
      expect: "No: se separan en unos dos segundos y vuelve el batido.",
      wrong: "Una vez acompasadas, siguen acompasadas.",
      meet: "El enganche no es memoria: siempre hay errores diminutos, y sin un tirón fuerte crecen como en la lección 1.",
    },
    {
      do: "La lección pone el Acoplamiento en 80 %; deja que alguien cambie la Variable de y a z.",
      ask: "Un tirón a través de z, aunque sea fuerte: ¿se engancharán?",
      expect:
        "No hay enganche con este tirón: z es igual en las dos alas de la mariposa, así que no puede decirle al seguidor en qué ala está el líder.",
      wrong: "Un tirón bastante fuerte a través de cualquier variable tiene que enganchar.",
      meet: "Dibuja la mariposa: un punto del ala izquierda y su reflejo en la derecha tienen la misma z. El cable no puede llevar lo que z no sabe.",
    },
  ],
  extension:
    "Dale al seguidor otro sistema (Rössler en vez de Lorenz) e intentad engancharlo. Pregunta al grupo qué observa, y por qué dos sistemas distintos podrían no caer sobre una misma órbita.",
  checks: [
    {
      q: "¿Qué pasa por debajo del umbral, y qué por encima?",
      a: "Por debajo, el tirón es demasiado débil y el efecto mariposa mantiene separadas las órbitas. Por encima, todo error pequeño se encoge y el seguidor cae sobre la órbita del líder.",
    },
    {
      q: "¿Por qué la pareja se separó al bajar el Acoplamiento?",
      a: "Siempre hay errores pequeños; en cuanto el tirón es demasiado débil, el caos los hace crecer otra vez exponencialmente.",
    },
    {
      q: "¿Por qué z no pudo enganchar a la pareja?",
      a: "z toma el mismo valor en las dos alas del atractor de Lorenz, así que no puede decirle al seguidor en qué ala está el líder.",
    },
  ],
  picture: {
    caption:
      "El error de enganche del seguidor en el patch de la lección, calculado con el motor: libre con Acoplamiento 0, enganchado en un segundo con Acoplamiento 50 %, separado otra vez con 15 %. La línea de trazos es el nivel de la lámpara.",
    x: "tiempo (s)",
    y: "error de enganche",
    labels: ["Acoplamiento 50 %", "15 %", "lámpara"],
  },
  worksheet: {
    intro:
      "Dos voces de Lorenz tocan la misma nota, A3. Un cable deja que el líder tire del seguidor; el Acoplamiento fija con cuánta fuerza.",
    predict: [
      "A medida que crece el Acoplamiento, ¿el seguidor seguirá un poco más cada vez, o todo de golpe?",
      "Una vez enganchadas, ¿seguirán enganchadas si bajas el Acoplamiento?",
    ],
    draw: "Esboza el error de enganche frente al tiempo: antes del tirón, tras un tirón fuerte, tras bajarlo. Usa la escala logarítmica.",
    questions: [
      "¿Con qué Acoplamiento, más o menos, se detuvo el batido? Compáralo con el de los demás.",
      "¿Qué pasó cuando lo bajaste? ¿Por qué?",
      "¿Por qué falló el tirón a través de z?",
    ],
  },
};
