/** Spanish for stage/strings.ts (ADR 0030). Types only: part of the Spanish pack. */

import type { Shape } from "../i18n/shape.ts";
import type { StageStrings } from "./strings.ts";

export const stage: Shape<StageStrings> = {
  button: "Escenario",
  buttonTitle: "Escenario: la órbita de cada voz en 3D, a pantalla completa (S)",
  region: "Escenario: las órbitas en vivo del patch",
  play: "Tocar",
  stop: "Parar",
  elapsed: "Tiempo transcurrido",
  scope: "Salida general",
  labelsOn: "Ocultar etiquetas y controles (H)",
  fullscreen: "Pantalla completa (F)",
  exitFullscreen: "Salir de pantalla completa (F)",
  exit: "Salir del Escenario (S o Esc)",
  padTitle: "Tocar esto con un dedo: el Pad (P)",
  focusAll: "Todas las voces",
  focusHint: "← → una voz por vez",
  hintPlay: "Pulsa Espacio para tocar",
  hintPlayTouch: "Toca ▶ para que suene",
  hintTouch: "Un dedo gira la vista · pellizca con dos dedos para acercar · × sale",
  hintKeys:
    "S o Esc: salir · H: ocultar etiquetas · F: pantalla completa · ← →: una voz por vez · P: tocar",
  empty: "Todavía no hay órbitas para mostrar.",
  emptyMore: "Añade un módulo Dinámico al patch y su atractor aparecerá aquí.",
  loading: "Preparando el escenario…",
  drawing: "Dibujo",
  drawingHint: "Dibujo: Ligero es más rápido en una computadora sin buena tarjeta gráfica",
  drawAuto: "Automático",
  drawFull: "Completo",
  drawLight: "Ligero",
  lost: "La imagen 3D se detuvo: este navegador no puede dibujarla ahora. El sonido sigue igual.",
  again: "Dibujarla de nuevo",
};
