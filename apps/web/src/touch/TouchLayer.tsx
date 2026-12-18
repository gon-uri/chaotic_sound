/**
 * Everything ADR 0028 adds on top of the editor, rendered once by App.tsx: the dock (phones
 * and tablets), the ports' "Connect to…" menu, and the live region for screen readers.
 */

import { type ReactNode, useEffect } from "react";
import { useEditorStore } from "../editor/editorStore.ts";
import { Announcer } from "./announce.tsx";
import { PortMenu } from "./PortMenu.tsx";
import { cancelTap } from "./portActions.ts";
import { TouchDock } from "./TouchDock.tsx";

export function TouchLayer(): ReactNode {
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
      <TouchDock />
      <PortMenu />
      <Announcer />
    </>
  );
}
