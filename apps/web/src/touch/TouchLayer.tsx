/**
 * Everything ADR 0028 adds on top of the editor, rendered once by App.tsx: the dock (phones
 * and tablets), the strip of box chips, the ports' "Connect to…" menu, and the live region for screen readers.
 */

import { lazy, type ReactNode, Suspense, useEffect } from "react";
import { useEditorStore } from "../editor/editorStore.ts";
import { useLessonStore } from "../lessons/lessonStore.ts";
import { useCurtainStore } from "../teach/curtain.ts";
import { Announcer } from "./announce.tsx";
import { useCompact } from "./layout.ts";
import { cancelTap } from "./portActions.ts";
import { TouchDock } from "./TouchDock.tsx";

// The Connect-to menu loads the first time a port is activated from the keyboard.
const PortMenu = lazy(() => import("./PortMenu.tsx").then((m) => ({ default: m.PortMenu })));

// The strip of box chips loads on compact screens only.
const BoxChips = lazy(() => import("./BoxChips.tsx").then((m) => ({ default: m.BoxChips })));

export function TouchLayer(): ReactNode {
  const compact = useCompact();
  // A lesson's rail takes the top of the screen; under the curtain, names would tell.
  const lesson = useLessonStore((s) => s.active !== null);
  const curtain = useCurtainStore((s) => s.phase !== "up");
  const portMenu = useEditorStore((s) => s.portMenu !== null);
  // Esc gives up a cable started by a tap (before the editor's own Esc, which deselects).
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== "Escape" || useEditorStore.getState().pending === null) return;
      e.stopPropagation();
      cancelTap();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
  return (
    <>
      {compact && !lesson && !curtain && (
        <Suspense fallback={null}>
          <BoxChips />
        </Suspense>
      )}
      <TouchDock />
      {portMenu && (
        <Suspense fallback={null}>
          <PortMenu />
        </Suspense>
      )}
      <Announcer />
    </>
  );
}
