/** The live pictures of the lessons, by kind (format.ts `Widget`), and their recorders. */

import { lazy, type ReactNode, Suspense, useEffect } from "react";
import type { Lesson, Widget } from "../format.ts";
import { LoopClock } from "./LoopClock.tsx";
import { OrbitStrip } from "./OrbitStrip.tsx";
import { ReturnMap, ReturnMaps } from "./ReturnMap.tsx";
import { RouteWidget } from "./RouteWidget.tsx";
import { startHeld, startSync, startTwins } from "./recorders.ts";
import { SyncError } from "./SyncError.tsx";
import { TongueWidget } from "./Tongue.tsx";
import { TwinDistance } from "./TwinDistance.tsx";

/** The neuron's rhythm loads on its own (it runs the neuron offline, with its histograms). */
const BurstRhythm = lazy(() =>
  import("./BurstRhythm.tsx").then((m) => ({ default: m.BurstRhythm })),
);

export function WidgetView({ widget }: { widget: Widget }): ReactNode {
  switch (widget.kind) {
    case "twinDistance":
      return <TwinDistance a={widget.a} b={widget.b} />;
    case "returnMap":
      return <ReturnMap chaos={widget.chaos} hold={widget.hold} />;
    case "returnMaps":
      return <ReturnMaps maps={widget.maps} />;
    case "syncError":
      return <SyncError box={widget.box} />;
    case "loopClock":
      return <LoopClock box={widget.box} />;
    case "orbitStrip":
      return <OrbitStrip box={widget.box} from={widget.from} to={widget.to} />;
    case "routeDiagram":
      return <RouteWidget box={widget.box} />;
    case "tongue":
      return <TongueWidget a={widget.a} b={widget.b} />;
    case "burstRhythm":
      return (
        <Suspense fallback={null}>
          <BurstRhythm box={widget.box} />
        </Suspense>
      );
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
    // Every Sample & hold any picture of the lesson plots.
    const holds = new Set<string>();
    for (const w of widgets) {
      if (w.kind === "returnMap") holds.add(w.hold);
      if (w.kind === "returnMaps") for (const m of w.maps) holds.add(m.hold);
    }
    if (holds.size > 0) stops.push(startHeld([...holds]));
    const sync = widgets.find((w) => w.kind === "syncError");
    if (sync?.kind === "syncError") stops.push(startSync(sync.box));
    return () => {
      for (const stop of stops) stop();
    };
  }, [lesson]);
}
