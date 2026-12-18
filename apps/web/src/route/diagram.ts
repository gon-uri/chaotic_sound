/**
 * The bifurcation diagram of a system's route to chaos (ADR 0033, ADR 0040): computed once
 * per system and page, in a Web Worker (route.worker.ts), and shared by every picture of it
 * (a voice's face, the lesson's widget, the exhibit). Nothing here blocks: `routeDiagram`
 * returns a promise, and `useRouteDiagram` re-renders its component when the answer comes.
 *
 * Columns: `COLUMNS` knob positions from 0 to 1, computed in that order by continuation (the
 * orbit of one column starts where the previous ended, like a slowly turned knob).
 */

import { bifurcationDiagram, Catalog, type CatalogDocument } from "@chaotic-sound/engine";
import { useEffect, useState } from "react";
import { catalogDocument, isLoaded } from "../store/catalog.ts";

/** Knob columns of every route diagram: one per pixel or two on a voice's face. */
export const COLUMNS = 192;

export interface RouteDiagram {
  readonly system: string;
  /** Knob position of column c: c / (COLUMNS − 1). */
  readonly columns: number;
  /** Normalised section values (0 = the route's lowest mean, 1 = its highest peak). */
  readonly value: Float32Array;
  /** Points of column c: columnStart[c] … columnStart[c + 1] − 1. */
  readonly columnStart: Int32Array;
  /** Safety resets while computing (0 is normal; a column with one is left empty). */
  readonly resets: number;
}

type EntryJson = CatalogDocument["systems"][string];

/** A request to the worker, and its answer. */
export interface RouteRequest {
  id: number;
  system: string;
  entry: EntryJson;
  knobs: number[];
}
export type RouteResult =
  | { id: number; ok: true; value: Float32Array; columnStart: Int32Array; resets: number }
  | { id: number; ok: false; error: string };

const knobs = (): number[] => Array.from({ length: COLUMNS }, (_, i) => i / (COLUMNS - 1));

/** Computed (or computing) diagrams, by system: each is asked for once per page. */
const cache = new Map<string, Promise<RouteDiagram>>();
/** The finished ones, readable at once (a component's first render needs no promise). */
const ready = new Map<string, RouteDiagram>();

let worker: Worker | null = null;
let nextId = 0;
const waiting = new Map<number, (r: RouteResult) => void>();

function askWorker(req: Omit<RouteRequest, "id">): Promise<RouteResult> {
  if (worker === null) {
    // Vite sees `new URL("./route.worker.ts", import.meta.url)` and bundles the worker as a
    // file of its own; `type: "module"` lets it use `import`.
    worker = new Worker(new URL("./route.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<RouteResult>) => {
      const done = waiting.get(e.data.id);
      waiting.delete(e.data.id);
      done?.(e.data);
    };
  }
  const id = ++nextId;
  const w = worker;
  return new Promise((resolve) => {
    waiting.set(id, resolve);
    w.postMessage({ id, ...req });
  });
}

/** Where there is no Worker (the unit tests): the same computation, after a macrotask. */
function computeHere(req: Omit<RouteRequest, "id">): Promise<RouteResult> {
  return new Promise((resolve) => {
    setTimeout(() => {
      const catalog = new Catalog({
        format: "chaotic-sound-catalog",
        catalog_version: 2,
        systems: { [req.system]: req.entry },
      });
      const d = bifurcationDiagram(catalog, req.system, "route", req.knobs);
      resolve({
        id: 0,
        ok: true,
        value: Float32Array.from(d.value),
        columnStart: Int32Array.from(d.columnStart),
        resets: d.resets,
      });
    }, 0);
  });
}

/**
 * The route diagram of `system` (whose tables must be loaded: ADR 0032). Rejects for a
 * system without a route or a failed computation (a later call tries again).
 */
export function routeDiagram(system: string): Promise<RouteDiagram> {
  let p = cache.get(system);
  if (p === undefined) {
    const entry = catalogDocument.systems[system];
    if (entry?.route === undefined) return Promise.reject(new Error(`${system} has no route`));
    const req = { system, entry, knobs: knobs() };
    p = (typeof Worker === "undefined" ? computeHere(req) : askWorker(req)).then((r) => {
      if (!r.ok) throw new Error(r.error);
      const d: RouteDiagram = {
        system,
        columns: COLUMNS,
        value: r.value,
        columnStart: r.columnStart,
        resets: r.resets,
      };
      ready.set(system, d);
      return d;
    });
    p.catch(() => cache.delete(system));
    cache.set(system, p);
  }
  return p;
}

/**
 * The route diagram of `system`, or null while it is computed (or when the system has no
 * route, or its tables are not here yet). The component re-renders when it arrives.
 */
export function useRouteDiagram(system: string): RouteDiagram | null {
  const [, setArrived] = useState(0);
  const loaded = isLoaded(system);
  const d = ready.get(system) ?? null;
  useEffect(() => {
    if (d !== null || !loaded) return;
    let live = true;
    routeDiagram(system)
      .then(() => {
        if (live) setArrived((n) => n + 1);
      })
      .catch(() => undefined); // no route: nothing to draw
    return () => {
      live = false;
    };
  }, [system, loaded, d]);
  return d;
}
