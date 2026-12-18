/** Spanish for route/strings.ts (ADR 0030, ADR 0040). Types only: part of the Spanish pack. */

import type { Shape } from "../i18n/shape.ts";
import type { RouteStrings } from "./strings.ts";

export const route: Shape<RouteStrings> = {
  title: "Ruta al caos",
  label: "Ruta al caos: la perilla abajo, los picos de la vuelta al costado",
  hint: "Arrastra o haz clic para mover Param por la ruta",
  drivenHint: "Un cable mueve Param: el cursor lo sigue",
  computing: "Dibujando la ruta…",
  short: { one: "1", two: "2", four: "4", cascade: "8…", chaos: "∞", window: "3" },
  long: {
    one: "1 vuelta",
    two: "2 vueltas",
    four: "4",
    cascade: "8…",
    chaos: "caos",
    window: "3",
  },
  regime: {
    one: "Una vuelta: un tono limpio",
    two: "Dos vueltas: se suma una octava abajo",
    four: "Cuatro vueltas: dos octavas abajo, débil",
    cascade: "8, 16… vueltas: las duplicaciones se amontonan",
    chaos: "Caos: nunca se repite",
    window: "Orden otra vez: tres vueltas",
  },
  valueText: (u: string, words: string) => `Param ${u}: ${words}`,
  ladderTitle: "Bajo la nota",
  ladderLabel: (lines: string) => `Tonos bajo la nota: ${lines}`,
  ladderLines: {
    half: "una octava abajo",
    third: "una octava y una quinta abajo",
    quarter: "dos octavas abajo",
  },
  ladderLevel: { on: "se oye", faint: "débil", off: "en silencio" },
  ladderSmear: "un manchón de tonos graves",
  ladderHint:
    "La nota (f₀) se mantiene. Sus líneas debajo: f₀/2, f₀/3, f₀/4. Encendida: a menos de 25 dB de la nota; tenue: 25–50 dB por debajo (medido)",
  lyapunov: "caos (λ > 0)",
  exhibitTitle: "La ruta al caos",
  exhibitIntro:
    "Tocado en su ruta, la perilla lleva este sistema de una vuelta, por duplicaciones de período, hasta el caos, con la nota fija.",
  exhibitTry: "Tocar esta voz en la ruta",
  exhibitShow: "Ver la ruta",
  exhibitBack: "Volver a su recorrido caótico",
  exhibitUnbound:
    "Arrastra por el diagrama para ver los tramos. Añade el sistema al patch para oírlos.",
  exhibitStrip: "Abajo: dónde la órbita es caótica (λ > 0)",
};
