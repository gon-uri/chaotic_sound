/**
 * Spanish for the presets (meta.ts), by preset id (the patch file's name), and for the tags.
 * A preset missing here shows in English (test/i18n.test.ts lists the ones missing).
 * Types only: part of the Spanish pack.
 */

import type { PresetText } from "../i18n/pack.ts";
import type { Tag } from "./meta.ts";

export const tags: Readonly<Record<Tag, string>> = {
  "start here": "para empezar",
  playable: "para tocar",
  generative: "generativo",
  voice: "voz",
  chord: "acorde",
  drone: "drone",
  rhythm: "ritmo",
  movement: "movimiento",
  effects: "efectos",
  stereo: "estéreo",
  science: "ciencia",
};

export const presets: Readonly<Record<string, PresetText>> = {
  butterfly_sings: {
    title: "La mariposa canta",
    description:
      "Una mariposa de Lorenz canta: cada vuelta en el ala izquierda es una nota que se mantiene.",
    tryThis: "Pulsa una tecla, de A a J: la melodía se transporta a esa nota.",
    tryTouch: "Toca el piano: la melodía se transporta a la nota que toques.",
    more: "En el módulo Caos (wings), cada punto nuevo sobre el plano es una nota: cuanto más arriba esté el punto, más grave la nota (el módulo Cuantizador está invertido). Las vueltas en el ala izquierda cantan notas cortas que suelen bajar; mientras la mariposa se queda en el ala derecha, sostiene la última. Pulsa una tecla (A S D F G H J, o toca el módulo Teclado): la melodía se transporta a la nota de esa tecla; H la devuelve a casa.",
  },
  play_me: {
    title: "Tócame",
    description:
      "Una voz solista de Lorenz con glide, un filtro que se abre con cada nota, y ecos.",
    tryThis: "Mantén A y pulsa otra tecla: la nota se desliza.",
    tryTouch: "Desliza un dedo por el piano: la nota se desliza.",
    more: "Toca el piano del módulo Teclado, o A S D F G H J K (W E T Y U para los sostenidos); Z y X cambian la octava. Mantén una tecla y pulsa otra para oír el glide.",
  },
  strange_attractor_choir: {
    title: "Coro de atractores extraños",
    description: "Cinco sistemas cantan un acorde de La menor en una sala grande.",
    tryThis: "Baja a 0 la Tonalidad de una voz: vuelve a ser caos en bruto.",
    more: "Baja la Tonalidad de una voz a 0: su tono limpio vuelve a ser caos en bruto.",
  },
  butterfly_wings: {
    title: "Alas de mariposa",
    description:
      "Lorenz en estéreo: x en el oído izquierdo, y en el derecho, y el clima que cambia despacio.",
    tryThis: "Abre Más en Lorenz y pon Se oye · der. en z: la altura.",
    more: "Abre Más en el módulo Lorenz y pon Se oye · der. en z: un oído oye a las alas dar la vuelta; el otro, su altura.",
  },
  double_scroll_echoes: {
    title: "Ecos de la doble espiral",
    description:
      "El circuito de Chua pulsado dos veces por segundo, con sus ecos rebotando de izquierda a derecha.",
    tryThis: "Sube despacio el feedback del Delay: los ecos se apilan en una nube.",
  },
  "07_twins": {
    title: "Gemelos mariposa",
    description:
      "Dos voces idénticas cuyos comienzos difieren en una millonésima. No siguen siendo una.",
    tryThis: "Pulsa Parar y luego Tocar: una voz se vuelve dos en un segundo.",
    more: "Empiezan como una sola voz y se separan en una fracción de segundo: el efecto mariposa. Pulsa Parar y luego Tocar para volver a oír el comienzo.",
  },
  "16_endless_melody": {
    title: "Melodía sin fin",
    description:
      "Una órbita lenta de Rössler escribe una melodía: x, muestreada una vez por vuelta, llevada a una escala.",
    tryThis: "Pon la sección del módulo Caos en x: todas las notas se igualan.",
    more: "Cambia la escala del Cuantizador mientras suena, o pon la sección del módulo Caos en x: todas las notas se vuelven iguales (el plano corta x siempre en el mismo valor).",
  },
  melody_and_weather: {
    title: "Melodía y clima",
    description:
      "Dos órbitas: un Chua rápido escribe las notas; un Lorenz lento, el brillo y el timbre.",
    tryThis: "Pon el Período de weather en 2 s: el clima se vuelve tormenta.",
    more: "Cambia el Período del módulo Caos lento (weather) de 20 s a 2 s: el clima se vuelve tormenta.",
  },
  dynamo_drummer: {
    title: "La dinamo baterista",
    description:
      "La dinamo de Rikitake toca un golpe en cada inversión de su campo: ráfagas y después pausas.",
    tryThis: "Sección en z y Caída de la Envolvente en 100 ms: un redoble regular.",
    more: "Pon la sección del módulo Caos en z y la Caída de la Envolvente en 100 ms: las inversiones dan paso a un redoble regular.",
  },
  clock_and_trigger: {
    title: "Reloj y disparo",
    description:
      "Un reloj de Duffing marca cuatro golpes por segundo contra un bombo de Lorenz que nunca se repite.",
    tryThis: "Sube el umbral de Lorenz al 70 %: el bombo suena más denso e irregular.",
  },
  weather_pad: {
    title: "Colchón de clima",
    description:
      "Un acorde cuyo filtro, tiempo de eco y timbre siguen a x, y y z de una órbita lenta de Chua.",
    tryThis: "Acorta el período del Caos a 1 s: el clima lento se vuelve temblor.",
  },
  "19_two_become_one": {
    title: "Dos se vuelven una",
    description:
      "Un triángulo lento arrastra una voz de Lorenz a la órbita de otra, y luego la suelta.",
    tryThis: "Mira la lámpara Enganche de follower: se enciende a los 3 s del ciclo.",
    more: "Mira la lámpara Enganche de follower: se enciende a los 3 s de cada ciclo de 20 s, cuando el tirón pasa del 30 %, y se apaga poco después de los 17 s, cuando vuelve a bajar.",
  },
  held_unison: {
    title: "Unísono sostenido",
    description:
      "Dos voces de Lorenz en las teclas: mantén una tecla y se vuelven una; suéltala y se separan.",
    tryThis: "Mantén A dos segundos: el batido se detiene. Suéltala: vuelve.",
    tryTouch: "Mantén una tecla del piano dos segundos: el batido se detiene. Suéltala: vuelve.",
    more: "Mantén A dos segundos y suéltala: el batido se detiene al medio segundo y vuelve cuando la nota se apaga.",
  },
  captured_choir: {
    title: "Coro capturado",
    description:
      "Tres seguidores de Lorenz, capturados uno a uno por una marea lenta y soltados por turno.",
    tryThis: "Baja la Ganancia de pull_3 a 0.25: la tercera voz nunca se une.",
  },
  "20_leader_and_choir": {
    title: "Líder y coro",
    description:
      "Un líder de Lorenz tira de un Rössler, un Chua y un Duffing: tres voces, una sola mano inquieta.",
    tryThis: "Desconecta el cable de Guía de la voz Rössler: se aleja del líder.",
    more: "Los sistemas distintos nunca copian al líder (sus lámparas quedan apagadas), pero el líder tira de ellos. La voz Rössler es la que más lo sigue: desconecta su cable de Guía y oye cómo se aleja.",
  },
  "21_captured": {
    title: "Capturada",
    description:
      "Una voz de Rössler en E4 es arrastrada hacia un líder en A3 hasta que abandona su propia nota.",
    tryThis: "Pasados 12 s, cambia la Nota de follower: el líder fija la altura.",
    more: "Cuando termine la rampa de 12 s, cambia la Nota de follower: ya casi no importa; el líder fija la altura.",
  },
  "22_noise_or_chaos": {
    title: "Ruido o caos",
    description:
      "Un bajo hecho con los valores al azar de Ruido contra una voz solista de una órbita caótica, con un solo reloj.",
    tryThis: "Pon la Sección del módulo Caos en x: su melodía queda en una nota.",
    more: "La melodía de la voz solista es caos: el módulo Caos muestrea la x de Lorenz cada vez que la órbita cruza el plano de y. Pon su Sección en x y la voz solista repite una nota: ese plano corta x siempre en el mismo valor.",
  },
  "23_ring_of_two": {
    title: "Anillo de dos",
    description:
      "Un modulador en anillo multiplica un Lorenz y un Rössler a una quinta de distancia: campanas y metal.",
    tryThis: "Desconecta Mezcla del Mod. en anillo y súbela a A × B: solo el producto.",
    more: "Detén el fundido (desconecta Mezcla del Mod. en anillo) y gira Mezcla a mano: abajo del todo (Solo A) suena solo el Lorenz; arriba (A × B), solo el producto.",
  },
  "18_keyboard_voice": {
    title: "Voz de teclado",
    description:
      "El patch tocable más pequeño: teclas, una envolvente, una voz de Duffing, una sala.",
    tryThis: "Sube el glide del Teclado y toca dos teclas ligadas.",
    tryTouch: "Sube el glide del Teclado y desliza un dedo por el piano.",
  },
  "15_lorenz_drummer": {
    title: "Lorenz baterista",
    description:
      "La x de Lorenz cruza su media en cada cambio de ala: un golpe de batería, nunca a tiempo.",
    tryThis: "Pon la sección del módulo Caos en z: aparece un pulso tembloroso.",
    more: "Pon la sección del módulo Caos en z: el baterista encuentra un pulso (tembloroso). Luego conecta su z al Param de la voz drum: cada golpe tiene su propio color.",
  },
  "17_one_orbit_three_hands": {
    title: "Una órbita, tres manos",
    description:
      "Una órbita lenta de Lorenz mueve a la vez un filtro, un eco y el parámetro de una voz.",
    tryThis: "Reduce a la mitad el período del Caos: las tres manos se aceleran.",
  },
  dynamo_reversals: {
    title: "Inversiones de la dinamo",
    description:
      "El modelo de Rikitake del campo magnético de la Tierra, grave y oscuro, en una cueva.",
    tryThis: "Sube la Tonalidad de la voz al 100 %: queda un D grave.",
  },
  windows_of_order: {
    title: "Ventanas de orden",
    description:
      "Un ascenso de un minuto por la perilla de Rössler, oído en bruto (Tonalidad en 0).",
    tryThis: "A los 48 s el zumbido se vuelve tono limpio: una ventana de orden.",
    more: "Presta atención a los momentos en que el zumbido se vuelve un tono limpio, el más claro a los 48 s, durante unos tres segundos: ventanas de orden dentro del caos.",
  },
  tidal_drone: {
    title: "Drone de marea",
    description:
      "Dos voces de Rössler a 12 cents de distancia baten despacio sobre un bajo de Duffing.",
    tryThis: "Abre Más en flat y sharp, pon Cents en 0: el batido cesa.",
  },
  clockwork_polyrhythm: {
    title: "Polirritmo de relojería",
    description: "Tres sistemas con gates de tres contra dos contra uno.",
    tryThis: "Pon el período de un Modulador en 0.5 s: el patrón se desplaza.",
  },
  pendulum_swing: {
    title: "Vaivén del péndulo",
    description:
      "El resorte forzado de doble pozo de Duffing, pulsado, con su forzamiento empujado por dos LFO lentos.",
    tryThis: "Quita el cable de Param de la voz Duffing: queda un solo timbre.",
    more: "Quita el cable de la entrada Param de la voz Duffing: el vaivén se asienta en un solo timbre.",
  },
  "01_voice_lorenz": {
    title: "Voz de Lorenz",
    description: "El modelo de convección de Lorenz, de 1963, tocando una nota.",
    tryThis: "Gira Param despacio y oye cómo se pliega el timbre.",
  },
  "01_voice_rossler": {
    title: "Voz de Rössler",
    description: "El flujo caótico más simple que Rössler pudo encontrar, como una nota.",
    tryThis: "Lleva Tonalidad de 0 a 100 %: del atractor en bruto al tono limpio.",
  },
  "01_voice_chua": {
    title: "Voz de Chua",
    description: "Un circuito electrónico hecho para ser caótico: la doble espiral.",
    tryThis: "Gira Param despacio de un extremo al otro.",
  },
  "01_voice_rikitake": {
    title: "Voz de Rikitake",
    description:
      "Dos dinamos de disco acopladas: un modelo de juguete de las inversiones del campo terrestre.",
    tryThis: "Abre Más y pon Se oye · izq. en x: el tono se vuelve áspero.",
  },
  "01_voice_duffing": {
    title: "Voz de Duffing",
    description: "Un péndulo con un resorte rígido, empujado de un lado a otro.",
    tryThis: "Gira Param (el empuje) despacio y escucha dónde se asienta el tono.",
  },
  "02_owner_example": {
    title: "Dos voces, dos LFO",
    description: "Rössler recorrido por un LFO lento y Lorenz pulsado por otro, mezclados.",
    tryThis: "Acorta el Período de lfo_param: el barrido de Rössler se acelera.",
  },
  "03_lorenz_sweep_locked": {
    title: "Barrido de Lorenz, nota fija",
    description:
      "Una rampa de 20 segundos recorre la perilla de Lorenz; Nota fija mantiene la nota.",
    tryThis: "Carga después Barrido de Lorenz, nota libre: allí la altura se desplaza.",
  },
  "03_lorenz_sweep_free": {
    title: "Barrido de Lorenz, nota libre",
    description:
      "El mismo barrido con Nota fija apagada: la duración de cada vuelta de la órbita, y la altura, se desplazan.",
    tryThis: "Abre Más y enciende Nota fija mientras suena: la altura se mantiene.",
  },
  "04_chua_square": {
    title: "Chua conmutado",
    description: "Una onda cuadrada alterna la perilla de Chua entre dos valores.",
    tryThis: "Cambia el período de la onda cuadrada.",
  },
  "05_duffing_drive": {
    title: "Forzamiento de Duffing",
    description: "Un LFO lento sube y baja el empuje del péndulo.",
    tryThis: "Sube Tonalidad para oír el mismo movimiento como un tono más limpio.",
  },
  "06_chaotic_chord": {
    title: "Acorde caótico",
    description: "Cinco sistemas en un acorde, con Lorenz recorrido despacio.",
    tryThis: "Silencia las voces una a una con sus perillas Amp.",
  },
  "09_pitch_glide": {
    title: "Deslizamiento de la dinamo",
    description: "Un LFO triangular desliza la altura de Rikitake a lo largo de cuatro octavas.",
    tryThis: "Abre Más y estrecha el Registro: el deslizamiento recorre menos notas.",
  },
  "10_control_sum": {
    title: "Dos LFO, una perilla",
    description:
      "Una Suma de control suma un LFO lento y uno rápido para mover la perilla de Chua.",
    tryThis: "Baja la ganancia de la Suma de control.",
  },
  "11_amp_envelope": {
    title: "Lorenz que se apaga",
    description:
      "Una rampa en bucle apaga una nota de Lorenz de forma pareja en seis segundos, una y otra vez.",
    tryThis: "Pon la rampa en Una vez: un solo apagado y luego silencio.",
  },
  "12_filter_sweep": {
    title: "Barrido de filtro",
    description:
      "Un LFO triangular recorre un pasa bajos resonante sobre la doble espiral de Chua.",
    tryThis: "Pon el Modo del Filtro en Banda: el tono aparece y desaparece.",
  },
  "13_ping_pong_echo": {
    title: "Eco ping-pong",
    description: "Pulsos de Lorenz que rebotan entre la izquierda y la derecha.",
    tryThis: "Apaga el ping-pong y compara.",
  },
  "14_chord_reverb": {
    title: "Acorde en una sala",
    description:
      "Cinco sistemas sostenidos durante ocho segundos, luego ocho segundos de cola de reverb, y otra vez.",
    tryThis: "Sube la caída de la Reverb antes de pulsar Tocar.",
  },
  // ADR 0029: one preset per new system, and their voice examples.
  pulsating_star: {
    title: "Estrella pulsante",
    description:
      "La parcela de gas de Moore–Spiegel, que sube y baja: un triángulo lento hace respirar su perilla, su elevación y su sacudida.",
    tryThis: "Abre Más en height y apaga Nota fija: la nota baja y sube.",
    more: "Abre Más en la voz height, apaga Nota fija y oye cómo la nota baja y vuelve a subir.",
  },
  spindle_clock: {
    title: "Reloj de huso",
    description:
      "El giro exacto de Aizawa da un reloj perfecto; su elevación caótica mueve la perilla.",
    tryThis: "Pon la Sección del módulo Caos en z: el reloj se frena y vacila.",
  },
  rocking_rolls: {
    title: "Rollos que se mecen",
    description:
      "La convección de Rucklidge: z late con regularidad mientras las inversiones de y marcan los acentos.",
    tryThis: "Pulsa S en la voz flip: se invierte cada uno o dos vaivenes.",
    more: "Escucha sola la voz flip: se invierte cada uno o dos vaivenes.",
  },
  simplest_choir: {
    title: "El coro más simple",
    description:
      "El jerk de Sprott, quizá el caos más simple: un líder arrastra a un gemelo al unísono.",
    tryThis: "Desconecta el cable de Guía de second: el unísono se separa.",
  },
  "24_route_to_chaos": {
    title: "Ruta al caos",
    description:
      "Una rampa lleva a Rössler de un solo bucle, por la duplicación de período, al caos.",
    tryThis: "Desconecta la rampa y sube Param: se suma la octava baja, luego caos.",
    more: "Desconecta la rampa y gira Param a mano: pasado un cuarto se suma un tono una octava bajo la nota; pasados tres cuartos, el caos.",
  },
  doubling_staircase: {
    title: "Escalera de duplicaciones",
    description:
      "Rössler sube su ruta un escalón cada 5 s: 1, 2, 4, 8 vueltas, luego caos, y otra vez.",
    tryThis: "Mira el cursor en el diagrama de la voz: a los 25 s, caos.",
    more: "Mira el cursor en el diagrama de la voz. A los 5 s escucha la octava de abajo que suma la primera duplicación; el 4 y el 8 suman tonos más suaves dos y tres octavas abajo; a los 25 s el tono se vuelve áspero: caos. El módulo Cuantizador hace los escalones: cada paso de tono entero es un octavo de la ruta.",
  },
  chord_on_the_route: {
    title: "Acorde en la ruta",
    description:
      "Un acorde de A con tres rutas en tres tramos: dos vueltas, una y la ventana de tres.",
    tryThis: "Baja el Param de Rössler a c = 5: el D grave se va.",
    more: "La ventana de la voz de Rössler suma un D grave (un tercio de la frecuencia de A3). Baja su Param a c = 5: el D se va y entra un soplo de caos.",
  },
  road_on_the_keys: {
    title: "La ruta en el teclado",
    description:
      "El jerk de Sprott en el teclado, cada tecla un lugar de su ruta: graves limpias, agudas caos.",
    tryThis: "Toca de las teclas graves a las agudas: el tono limpio se vuelve caos.",
    tryTouch: "Toca el piano de izquierda a derecha: el tono limpio se vuelve caos.",
    more: "Toca de B♭2 a B♭4: hasta E♭3 el tono es limpio; desde F3 se le suma la octava de abajo, desde B3 dos octavas, desde D4 tres; F4 y F♯4 se vuelven ásperas con el caos; G4 y G♯4 caen en la ventana de tres (una duodécima abajo); A4 y B♭4 son caos pleno. Las teclas fuera de ese registro tocan su nota más grave o más aguda. Las teclas de la computadora empiezan en C3–F4: pulsa X para las agudas (desde G4) y Z para B♭2 y B2; los botones de octava del piano hacen lo mismo.",
  },
  "01_voice_moorespiegel": {
    title: "Voz de Moore–Spiegel",
    description:
      "Una parcela de fluido sobre un resorte, que intercambia calor: un modelo de juguete de una estrella pulsante.",
    tryThis: "Abre Más y pon Se oye · izq. en z: el tono suena más brillante.",
  },
  "01_voice_aizawa": {
    title: "Voz de Aizawa",
    description:
      "Un giro constante con una elevación caótica: una altura exacta que crece y mengua.",
    tryThis: "Gira Param de un extremo al otro: la altura no se mueve nunca.",
  },
  "01_voice_rucklidge": {
    title: "Voz de Rucklidge",
    description:
      "Rollos de convección que se mecen y se invierten, frenados por un segundo efecto.",
    tryThis: "Abre Más y pon Se oye · izq. en y para oír las inversiones.",
  },
  "01_voice_sprottjerk": {
    title: "Voz del jerk de Sprott",
    description:
      "Quizá el flujo caótico más simple recorre su ruta al caos, ida y vuelta: 1, 2, 4 vueltas, caos.",
    tryThis: "Desconecta Param y gíralo a mano: tranquilo a la izquierda, áspero a la derecha.",
    more: "Quita el cable de Param y gíralo a mano: el tono está tranquilo en el extremo izquierdo de la perilla y áspero cerca del derecho.",
  },
  neuron_drummer: {
    title: "La neurona baterista",
    description:
      "Una neurona modelo dispara en ráfagas: un golpe de tambor en cada ráfaga y un tic en cada disparo.",
    tryThis: "Sube el Umbral de neuron al 50 %: algunas ráfagas dan dos golpes.",
    more: "Sube el Umbral del módulo neuron del 30 % al 50 %: el tambor cae a veces dos veces en una ráfaga.",
  },
  // ADR 0039, ADR 0041: voces que tiran una de la otra.
  "25_huygens_clocks": {
    title: "Los relojes de Huygens",
    description: "Dos relojes a 15 cents tiran uno del otro: el batido se detiene y luego vuelve.",
    tryThis: "Mira los péndulos: se desfasan con el batido y se aquietan a compás.",
    more: "Mira los péndulos de cada voz: se desfasan mientras las dos baten y se quedan quietos uno frente al otro mientras llevan el compás.",
  },
  "26_who_gives_way": {
    title: "¿Quién cede?",
    description:
      "Dos relojes a 40 cents, a uno le tiran cuatro veces más fuerte: baten, se encuentran, y otra vez.",
    tryThis: "Intercambia las ganancias de las Sumas de control: la altura común cambia de nota.",
    more: "Intercambia las ganancias de los dos módulos Suma de control (0.05 y 0.20): la altura común que muestran las caras pasa a la otra nota.",
  },
  ring_of_three: {
    title: "Anillo de tres",
    description:
      "Tres voces de Rössler en anillo, cada una tira de la siguiente: un coro que se vuelve uno.",
    tryThis: "Mira los péndulos de cada voz mientras crece el tirón: batido, luego a compás.",
    more: "Mira los péndulos de cada voz, y las palabras a su lado, mientras crece el tirón: al principio libres y con batido, luego a compás, a ratos. Cerca del máximo, a unos 15 s, una voz copia a su vecina por un momento.",
  },
  tug_of_war: {
    title: "Tira y afloja",
    description:
      "Dos relojes a medio semitono: cuando uno tira más fuerte, su altura compartida se desliza.",
    tryThis: "Desconecta el cable de Acoplamiento de low y súbelo: low se acerca a high.",
    more: "Desconecta el cable de Acoplamiento de low y gira Acoplamiento a mano: cuanto más tiran de low, más se acerca a la nota de high.",
  },
};
