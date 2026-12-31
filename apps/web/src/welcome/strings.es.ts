/** Spanish for welcome/strings.ts (ADR 0030). Types only: part of the Spanish pack. */

import type { Shape } from "../i18n/shape.ts";
import type { WelcomeStrings } from "./strings.ts";

export const welcome: Shape<WelcomeStrings> = {
  title: "Chaotic Sound",
  lead: "Un sintetizador cuyas voces son ecuaciones caóticas de la historia de la ciencia, cada una afinada en una nota musical.",
  sub: "El clima, un circuito, una dinamo, un péndulo: pulsa uno y escucha.",
  featuredLabel: "Pulsa uno para oírlo o para tocarlo",
  play: "Tocar",
  playKeys: "Tócalo con A S D F…",
  how: "Cómo funciona",
  steps: [
    {
      title: "Módulos",
      text: "Un módulo Dinámico resuelve un sistema caótico en tiempo real y lo hace sonar como una nota. Otros módulos mueven, mezclan y dan forma al sonido.",
    },
    {
      title: "Cables",
      text: "Los cables llevan señales de un módulo a otro: cálidos para el audio, fríos y punteados para el control.",
    },
    {
      title: "Perillas",
      text: "Una perilla cambia las ecuaciones. Gira Param y el atractor, y con él su timbre, cambia de forma.",
    },
  ],
  waysOut: "Otras formas de empezar",
  start: "Empezar con una voz",
  startTitle: "Una sola voz de Rössler, lista para tocar",
  browse: (n: number) => `Los ${n} presets`,
  allLabel: "Todos los presets",
  own: "Seguir con tu patch",
  atlas: "Atlas de atractores",
  never: "No volver a mostrar",
  close: "Cerrar la bienvenida",
};
