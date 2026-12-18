/** The live pictures of the lessons, by kind (format.ts `Widget`), and their recorders. */

import { type ReactNode, useEffect } from "react";
import type { Lesson, Widget } from "../format.ts";
import { LoopClock } from "./LoopClock.tsx";
import { OrbitStrip } from "./OrbitStrip.tsx";
import { ReturnMap } from "./ReturnMap.tsx";
import { startHeld, startTwins } from "./recorders.ts";
import { TwinDistance } from "./TwinDistance.tsx";

export function WidgetView({ widget }: { widget: Widget }): ReactNode {
  switch (widget.kind) {
    case "twinDistance":
      return <TwinDistance a={widget.a} b={widget.b} />;
    case "returnMap":
      return <ReturnMap chaos={widget.chaos} hold={widget.hold} />;
    case "loopClock":
      return <LoopClock box={widget.box} />;
    case "orbitStrip":
      return <OrbitStrip box={widget.box} from={widget.from} to={widget.to} />;
  }
}

/** Start the recorders a lesson's pictures need, for as long as the lesson is open. */
export function useRecorders(lesson: Lesson | undefined): void {
  useEffect(() => {
    if (lesson === undefined) return;
    const stops: (() => void)[] = [];
    const widgets = lesson.steps.flatMap((s) => (s.widget ? [s.widget] : []));
    const twin = widgets.find((w) => w.kind === "twinDistance");
    if (twin?.kind === "twinDistance") stops.push(startTwins(twin.a, twin.b));
    const map = widgets.find((w) => w.kind === "returnMap");
    if (map?.kind === "returnMap") stops.push(startHeld(map.hold));
    return () => {
      for (const stop of stops) stop();
    };
  }, [lesson]);
}
