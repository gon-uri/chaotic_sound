/**
 * Spanish for the exhibit's own labels (learn/strings.ts). The exhibit's long texts (the
 * system pages and fact cards) are not translated yet: see ADR 0030, "Long texts".
 * Types only: part of the Spanish pack.
 */

import type { Shape } from "../i18n/shape.ts";
import type { LearnStrings } from "./strings.ts";

/** As English `fmt`, but thousands are grouped with a narrow space (a comma is a decimal mark). */
const fmt = (v: number, digits = 3): string => {
  if (!Number.isFinite(v)) return "–";
  const a = Math.abs(v);
  if (a >= 1000) return Math.round(v).toLocaleString("en").replace(/,/g, " ");
  return Number(v.toPrecision(digits)).toString();
};

export const learn: Shape<LearnStrings> = {
  fmt,
  close: "Cerrar",
  draft: "Borrador, en revisión",
  draftTitle: "Los datos de estas páginas se están revisando antes de publicarlos.",
  atlasTitle: "Atlas de atractores",
  atlasLead:
    "Cada sistema de este sintetizador es caótico y viene de la historia de la ciencia: las voces, y una neurona que solo lleva el tiempo. Elige uno para explorarlo.",
  openAtlas: "Atlas",
  backToAtlas: "Todos los sistemas",
  previous: "Sistema anterior",
  next: "Sistema siguiente",
  addToPatch: "Añadir al patch",
  boundTo: (id: string) => `Suena en el módulo ${id}`,
  notBound: "No está en tu patch: la perilla de aquí es local.",
  live: "En vivo desde el módulo",
  heroLabel: (name: string) =>
    `Una vista en 3D del atractor de ${name}. Arrastra para girarlo y usa la rueda para acercarte. Un trazo brillante recorre la órbita.`,
  heroHint: "Arrastra para girar · rueda para acercar",
  twinsTitle: "El efecto mariposa",
  twinsLead: "Dos trazos parten a una millonésima de distancia. Mira cuánto tiempo siguen juntos.",
  release: "Soltar gemelos",
  replay: "Repetir",
  releasing: "Volando…",
  twinsPlotLabel:
    "La distancia entre los gemelos según el tiempo, en escala logarítmica. Una subida recta es un crecimiento exponencial.",
  twinsResult: (efold: number, loops: number) =>
    `Se separan un factor e cada ${fmt(efold, 2)} unidades de tiempo, unas ${fmt(loops, 2)} vueltas.`,
  twinsCatalog: (lambda: number) =>
    `Esto es un solo par. El promedio a largo plazo del laboratorio aquí es λ ≈ ${fmt(lambda, 2)} por unidad de tiempo.`,
  twinsSeparated: (loops: number) =>
    `De una millonésima al tamaño del atractor en unas ${Math.round(loops)} vueltas.`,
  twinsNotYet: "Todavía no se separaron: aquí el caos es lento. Repite para mirar más tiempo.",
  distance: "distancia",
  time: "tiempo",
  loops: "vueltas",
  scrubTitle: "Qué hace la perilla",
  scrubLead: (param: string) =>
    `Cada columna muestra los picos de la variable que suena para un valor de ${param}. Un punto por columna es una órbita simple que se repite; una nube de puntos es caos.`,
  scrubLabel: (param: string) => `Perilla: ${param}`,
  diagramLabel: (param: string, lo: string, hi: string) =>
    `Diagrama de órbitas: los máximos locales de la variable que suena para ${param} de ${lo} a ${hi}. Las bandas de puntos dispersos son caóticas; las líneas finas, órbitas periódicas.`,
  computing: (pct: number) => `Calculando ${Math.round(pct)}%`,
  knobAt: (u: string) => `perilla ${u}`,
  beyond: "Más allá de la perilla",
  defaultMark: "por defecto",
  jumpTo: (label: string, v: string) => `Ir a ${label} (${v})`,
  referenceOff: (label: string, v: string) =>
    `${label} (${v}) queda fuera del recorrido de la perilla.`,
  chaosStrip: "Caos (λ·P del catálogo)",
  cableDriven:
    "Un cable mueve esta perilla: el módulo sigue al cable y la marca muestra dónde está.",
  soundTitle: "Lo que oyes",
  waveTitle: (v: string) => `Forma de onda de ${v}, 4 períodos`,
  specTitle: "Espectro",
  waveLabel: (v: string) => `La forma de onda de la variable que suena, ${v}, en cuatro períodos.`,
  specLabel:
    "El espectro de potencia de la variable que suena en escala logarítmica, con marcas en los armónicos de 1/P.",
  soundNote: (k: string, f0: string, note: string) =>
    `La nota se fija cambiando la escala del tiempo: el módulo recorre las ecuaciones a k = ${k} unidades de tiempo por segundo, así que el pico en 1/P cae en ${f0} Hz (${note}).`,
  soundNoteUnlocked: (cents: string) =>
    `Nota fija está apagada: la escala de tiempo se queda en el período por defecto y el pico cae a ${cents} cents de la nota.`,
  soundRaw: (tonality: string) =>
    `Esta es la variable en bruto. La perilla Tonalidad (ahora en ${tonality}) mezcla en lo que oyes una versión armónica de ella.`,
  heardVar: "variable que suena",
  rhythmTitle: "Su ritmo",
  shownVar: "variable que se muestra",
  notAVoice:
    "No es una voz: dentro de cada ráfaga sus disparos se frenan una o dos octavas, así que no le cabe ninguna nota. Funciona en el módulo Caos, donde un período P es el tiempo de una ráfaga a la siguiente, y la compuerta en z con el umbral cerca del 30 % sube una vez por ráfaga.",
  addToPatchChaos: "Añadir un módulo Caos",
  who: "Quién",
  year: "Año",
  field: "Campo",
  tryIt: "Pruébalo",
  prediction: "Predicción",
  predictionTitle: "Todavía no se comprobó escuchando: la página la presenta como hipótesis.",
  needsBox: "Añade el sistema a tu patch para oír esto.",
  sweeping: "Recorriendo…",
  undoHint: "Cada cambio queda en el historial de deshacer (Ctrl+Z).",
  source: (s: string) => `sección «${s}»`,
  tabs: {
    story: "Historia",
    equations: "Ecuaciones",
    synth: "En el sintetizador",
    deep: "A fondo",
    sound: "Notas de sonido",
    references: "Referencias",
  },
  noPage: "Este sistema todavía no tiene página.",
  plainWords: "En palabras simples",
  history: "Historia",
  sources: "Fuentes",
  neuron: {
    view: "Vista",
    spikes: "Disparos",
    spikesTitle: "El potencial de membrana x en el tiempo, con la corriente lenta z debajo",
    orbit: "Órbita",
    orbitTitle: "La órbita en el espacio, con el plano de la sección",
    screen: (name: string, section: string, threshold: string) =>
      `${name}: un tren de disparos. Arriba, el potencial de membrana x en el tiempo; abajo, la corriente lenta z, que sube durante cada ráfaga y la termina. Una línea de trazos marca la sección, ${section} en ${threshold}; una marca bajo la imagen señala cada compuerta.`,
    counts: "Disparos por ráfaga",
    countsTitle:
      "El número de disparos de cada una de las últimas ráfagas, la más nueva al final. En la zona caótica nunca se asienta en un patrón.",
    countsNone: "esperando una ráfaga…",
    span: (seconds: string) => `${seconds} a la vista`,
    trainTitle: "Tren de disparos, 4 ráfagas",
    trainLabel:
      "Cuatro ráfagas de la neurona: el potencial de membrana x en el tiempo, con la corriente lenta z debajo.",
    histTitle: "Tiempo entre ráfagas",
    histLabel: (cv: string) =>
      `Un histograma del tiempo de una ráfaga a la siguiente, en unidades del período P. Un metrónomo sería una sola barra; los tiempos de esta neurona varían un ${cv} % (desviación estándar sobre media).`,
    histAxis: "de ráfaga a ráfaga, en P",
    histNote: (bursts: number, cv: string, lo: number, hi: number) =>
      `${bursts} ráfagas con esta corriente: el tiempo entre ellas varía un ${cv} %, y una ráfaga tiene de ${lo} a ${hi} disparos. Un metrónomo dibujaría una sola barra.`,
    spikesAxis: "disparos de la ráfaga",
  },
};
