/**
 * The route to chaos in a lesson (lesson "The road to chaos"): the box's bifurcation diagram
 * with its cursor, the stretch in words and the tones under the note (route/RouteDiagram.tsx,
 * the same picture as on the voice's face, a little taller). Dragging on it turns the box's
 * Param, like the knob.
 */

import { type ReactNode, useEffect } from "react";
import { RouteDiagram } from "../../route/RouteDiagram.tsx";
import { rt } from "../../route/strings.ts";
import { requestSystems } from "../../store/catalog.ts";
import { usePatchStore } from "../../store/patchStore.ts";
import { matches } from "../../touch/layout.ts";
import { hzOf, safeMidi } from "../../ui/notes.ts";
import { paramValue } from "../conditions.ts";

export function RouteWidget({ box }: { box: string }): ReactNode {
  const system = usePatchStore((s) => String(paramValue(s.doc, box, "system") ?? "rossler"));
  const u = usePatchStore((s) => Number(paramValue(s.doc, box, "param") ?? 0));
  const note = usePatchStore((s) => paramValue(s.doc, box, "note"));
  const cents = usePatchStore((s) => Number(paramValue(s.doc, box, "cents") ?? 0));
  const driven = usePatchStore((s) => s.doc.cables.some((c) => c.to === `${box}.param`));
  useEffect(() => requestSystems([system]), [system]);
  // On a phone the rail is a sheet over the patch: a shorter picture keeps the words and
  // the ladder in view (ADR 0040).
  const height = matches("(max-width: 600px)") ? 76 : 120;
  const f0 = hzOf(safeMidi(typeof note === "string" ? note : undefined, 57), cents);
  return (
    <figure className="lesson-widget">
      <figcaption className="lesson-widget-title">{rt.title}</figcaption>
      <RouteDiagram
        system={system}
        u={u}
        blockId={box}
        driven={driven}
        onChange={(v) => usePatchStore.getState().setParam(box, "param", v)}
        height={height}
        f0={f0}
        ladder
      />
    </figure>
  );
}
