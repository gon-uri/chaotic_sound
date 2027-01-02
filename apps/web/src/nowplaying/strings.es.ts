/** Spanish for nowplaying/strings.ts (ADR 0030). Types only: part of the Spanish pack. */

import type { Shape } from "../i18n/shape.ts";
import type { NowPlayingStrings } from "./strings.ts";

export const nowPlaying: Shape<NowPlayingStrings> = {
  card: "Sonando ahora",
  changed: (title: string) => `de ${title}, con cambios`,
  tryThis: "Prueba esto",
  more: "Más",
  less: "Menos",
  meet: (system: string) => `Conoce el sistema ${system}`,
  pad: "Tocarlo en el Pad",
  padPeek: "Pulsa Pad y toca este sonido con un dedo",
  previous: "Sonido anterior",
  next: "Sonido siguiente",
  random: "Un sonido al azar",
  fold: "Plegar la tarjeta a su título",
  unfold: "Mostrar qué probar",
};
