/** Spanish for share/strings.ts (ADR 0030). Types only: part of the Spanish pack. */

import type { Shape } from "../i18n/shape.ts";
import type { ShareStrings } from "./strings.ts";

/** 12345 → "12 345": a comma is a decimal mark in Spanish, so thousands take a narrow space. */
const whole = (n: number): string => n.toLocaleString("en").replace(/,/g, " ");

export const share: Shape<ShareStrings> = {
  share: "Compartir",
  shareTitle: "Copiar un enlace que lleva este patch",
  linkLabel: "Enlace a este patch",
  linkLength: (n: number) => `${whole(n)} caracteres`,
  copy: "Copiar",
  copied: "Enlace copiado. Quien lo abra recibe este patch.",
  copyBlocked: "El navegador no permitió copiar. Selecciona el enlace y cópialo tú.",
  linkHelp: "El patch viaja dentro del propio enlace: no se sube nada.",
  linkLoaded: "Patch cargado desde el enlace.",
  linkFailed: (why: string) =>
    `No se pudo cargar el patch de este enlace (${why}). Tu patch guardado no cambió.`,
  linkTooLong: "el enlace es demasiado largo",
  linkTooLarge: "el patch que contiene es demasiado grande",
  linkBadFormat: "no es un enlace de patch",
  linkNewer: "lo hizo una versión más nueva de chaotic_sound",
  linkCorrupt: "el enlace está dañado o incompleto",
  linkNotPatch: "no contiene un patch",
  poster: "Póster",
  posterTitle: "Hacer una imagen grande de este atractor para imprimir",
  posterHeading: "Póster del atractor",
  portrait: "Vertical",
  landscape: "Horizontal",
  posterSize: (w: number, h: number) => `${w} × ${h} px (A4 a 300 ppp)`,
  posterMaking: "Dibujando la órbita…",
  posterSave: "Guardar PNG",
  posterPreview: (name: string) => `Vista previa del póster de ${name}`,
  posterFailed: "No se pudo dibujar el póster.",
  posterNote: "Los colores siguen al tema: cambia a Papel para tinta sobre papel.",
  posterEquations: "Ecuaciones",
  posterParameters: "Parámetros",
  posterOrbitLabel: "Órbita",
  posterKnob: "El valor en color es el que mueve la perilla.",
  posterOrbitNote: (laps: number, points: number) =>
    `Una órbita: ${laps} vueltas, ${whole(points)} puntos, calculada con el mismo código que la hace sonar.`,
  posterCreditRight: "Dibujado por código · AGPL-3.0",
  close: "Cerrar",
};
