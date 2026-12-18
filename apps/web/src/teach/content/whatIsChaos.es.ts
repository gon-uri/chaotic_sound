/** Spanish for the plan of lesson 1 (whatIsChaos.ts). Types only from the app. */

import type { Words } from "../format.ts";
import type { plan as en } from "./whatIsChaos.ts";

export const plan: Words<typeof en> = {
  goal: "Una regla sin dados puede ser impredecible: una diferencia diminuta en el punto de partida crece exponencialmente hasta ser tan grande como el propio movimiento.",
  audience:
    "Cualquier grupo desde unos 14 años: música, física, matemáticas o un club de ciencias. Sirve como primer encuentro con el caos.",
  prior:
    "Nada sobre el caos. Leer una gráfica frente al tiempo; para la escala logarítmica, saber que 10⁻³ es una milésima.",
  room: {
    projector:
      "Una computadora, altavoces y un proyector: el grupo escucha a la vez y ve crecer la línea en la pantalla.",
    pairs:
      "Un dispositivo por pareja con auriculares: cada pareja reinicia a los gemelos y prueba el nuevo comienzo de B a su ritmo.",
  },
  timeline: [
    { what: "Predecir en la ficha: dos máquinas idénticas, a una millonésima." },
    { what: "Tocar y escuchar hasta que las dos voces se separan." },
    { what: "Leer la línea en escala logarítmica y nombrar el crecimiento exponencial." },
    { what: "Reiniciar y dar a B un nuevo comienzo: la misma historia, y luego otra." },
    { what: "La historia de Lorenz y las preguntas de comprobación." },
  ],
  moments: [
    {
      do: "Abre la lección y lee en voz alta el primer paso. Pulsa Tocar solo cuando el grupo haya escrito su predicción.",
      ask: "Dos máquinas siguen exactamente la misma regla y empiezan a una millonésima. ¿Llegaremos a oír la diferencia? ¿Cuándo?",
      expect:
        "La mayoría dice que nunca, o que la diferencia se queda en una millonésima. Algunos suponen que crece. Al principio se oye una sola melodía.",
      wrong:
        "Una causa diminuta tiene un efecto diminuto, así que una millonésima sigue siendo una millonésima (cierto para un péndulo o un reloj).",
      meet: "No discutas todavía. Pide que sigan escuchando y que levanten la mano en el momento en que oigan dos melodías.",
    },
    {
      do: "Deja que suene. Las manos se levantan a los ocho segundos más o menos, cuando las voces se separan. Señala entonces la línea bajo el texto.",
      ask: "En esta escala cada línea hacia arriba es diez veces más. ¿Qué significa una subida recta?",
      expect:
        "La distancia se multiplica por el mismo factor cada segundo: se duplica, y se vuelve a duplicar. Es crecimiento exponencial.",
      wrong: "Las máquinas se estropearon, o se coló un número al azar.",
      meet: "En el patch no hay nada al azar: el momento siguiente lo muestra. Una recta en escala logarítmica es multiplicar a ritmo constante, no un accidente.",
    },
    {
      do: "Para y vuelve a tocar; luego pulsa el botón del paso que da a B otro comienzo, también a una millonésima.",
      ask: "Si empezamos otra vez desde los mismos dos puntos, ¿se separarán en el mismo momento? ¿Y desde otra millonésima?",
      expect:
        "En el mismo momento y de la misma forma: la línea nueva cae sobre la vieja. Con el nuevo comienzo se separan en otro momento, aquí más tarde.",
      wrong: "Caos quiere decir azar, así que cada vez debería salir distinto.",
      meet: "La ejecución se repite exactamente porque la regla es exacta. Lo que no podemos es conocer el comienzo con suficiente precisión: esa es la impredecibilidad.",
    },
    {
      do: "Lee el último paso y cuenta la historia de Lorenz en dos minutos.",
      ask: "¿Por qué esto hace imposible el pronóstico del tiempo para el mes que viene, aun con ecuaciones perfectas?",
      expect:
        "Nunca conocemos el tiempo de hoy hasta la última millonésima, y cualquier error crece exponencialmente hasta que el pronóstico falla.",
      wrong: "Algún día computadoras mejores pronosticarán el tiempo con un año de antelación.",
      meet: "Una computadora mejor ayuda poco: cada vez que el comienzo se conoce diez veces mejor, el pronóstico gana el mismo tramo corto.",
    },
  ],
  extension:
    "Cambia el Período de los dos módulos Caos de 0.5 s a 0.25 s (la misma regla, el doble de rápida). Predecid y comprobad: ¿se separan ahora los gemelos en la mitad de tiempo?",
  checks: [
    {
      q: "¿Es aleatorio el patch? ¿Cómo lo sabes?",
      a: "No. Si se empieza otra vez desde los mismos dos puntos, los gemelos se separan en el mismo momento y de la misma forma cada vez.",
    },
    {
      q: "¿Qué te dice una subida recta de la línea en escala logarítmica?",
      a: "Que la distancia se multiplica por el mismo factor en cada tramo igual de tiempo: crecimiento exponencial. Su ritmo medio es el exponente de Lyapunov.",
    },
    {
      q: "¿Por qué los gemelos se separaron en otro momento tras el nuevo comienzo de B?",
      a: "Otra diferencia diminuta se estira por otro camino, así que llega a un tamaño audible en otro momento. Solo cambió el comienzo, no la regla.",
    },
  ],
  picture: {
    caption:
      "La distancia entre las salidas de los gemelos, calculada con el patch de la lección: diminuta durante segundos, luego una subida recta en escala logarítmica, luego tan grande como el movimiento.",
    x: "tiempo desde Tocar (s)",
    y: "distancia entre los gemelos",
    labels: [],
  },
  worksheet: {
    intro:
      "Dos módulos Caos siguen la misma regla, las ecuaciones de convección de Lorenz. Sus puntos de partida difieren en una millonésima. Cada uno guía una voz.",
    predict: [
      "¿Llegarás a oír dos melodías distintas? Si es así, ¿tras cuántos segundos?",
      "Dibuja a lápiz sobre los ejes cómo crees que cambia la distancia entre los gemelos.",
    ],
    draw: "Después de escuchar, dibuja con bolígrafo la línea que viste en la lección.",
    questions: [
      "¿Cuándo se separaron las voces? ¿A qué distancia quedó tu predicción?",
      "En esta escala cada línea hacia arriba es diez veces más. ¿Qué significa una subida recta?",
      "Reiniciamos y salió la misma historia. ¿Es aleatorio el patch?",
      "¿Por qué es imposible pronosticar el tiempo del mes que viene, aun con ecuaciones perfectas?",
    ],
  },
};
