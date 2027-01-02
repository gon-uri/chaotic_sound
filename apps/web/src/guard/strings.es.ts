/** Spanish for guard/strings.ts (ADR 0030). Types only: part of the Spanish pack. */

import type { Shape } from "../i18n/shape.ts";
import type { GuardStrings } from "./strings.ts";

export const guard: Shape<GuardStrings> = {
  faceFault: "La cara propia de este módulo tuvo un fallo. Sus controles siguen funcionando.",
  reloadBox: "Recargar este módulo",
  slots: {
    quickAdd: "La lista de módulos",
    learn: "Saber más",
    about: "La ventana Acerca de",
    stage: "El escenario",
    pad: "La vista para tocar",
    lesson: "La lección",
    teach: "La página para docentes",
    welcome: "La bienvenida",
    gallery: "La galería de sonidos",
    nowPlaying: "La tarjeta de lo que suena",
    touch: "Los controles táctiles",
    cables: "La luz de los cables",
  },
  slotClosed: (name: string): string =>
    `${name} tuvo un fallo y se cerró. Tu patch y el sonido siguen; puedes volver a intentarlo.`,
  slotGone: (name: string): string =>
    `${name} tuvo un fallo y desapareció. Tu patch y el sonido siguen.`,
  missingFile: (name: string): string =>
    `${name} no se pudo descargar. Revisa la conexión y recarga la página: tu patch está guardado.`,
  bringBack: "Recuperar",
  reload: "Recargar la página",
  pageTitle: "La página tuvo un fallo",
  pageText:
    "Tu patch está a salvo. Recarga la página para seguir; si quieres más seguridad, descárgalo antes.",
  pagePlaying:
    "El sonido sigue y tu patch está a salvo. Para el sonido aquí, o recarga la página para seguir.",
  stop: "Parar el sonido",
  downloadPatch: "Descargar mi patch",
  pageAgain:
    "Ya había pasado antes, así que la causa puede ser el propio patch. Puedes empezar de nuevo con el primer patch. Esto reemplaza el tuyo: descárgalo antes.",
  startOver: "Empezar de nuevo",
};
