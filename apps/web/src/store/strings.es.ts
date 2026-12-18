/** Spanish for store/strings.ts (ADR 0032). Types only: part of the Spanish pack. */

import type { Shape } from "../i18n/shape.ts";
import type { CatalogStrings } from "./strings.ts";

export const catalog: Shape<CatalogStrings> = {
  loading: (name: string) => `Cargando ${name}…`,
  failed: (name: string) => `No se pudo cargar ${name}.`,
  retry: "Reintentar",
  playFailed:
    "No se pudieron cargar los sistemas del patch, así que aún no puede sonar. Revisa la conexión.",
  loadingAll: "Cargando los sistemas…",
  failedAll: "No se pudieron cargar los sistemas. Revisa la conexión.",
  changeFailed: (name: string) =>
    `No se pudo cargar ${name}, así que el cambio no se hizo. Revisa la conexión y vuelve a intentarlo.`,
};
