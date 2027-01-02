/**
 * Is the whole editor hidden behind a full-screen page: the Play view, the Stage, Learn more or
 * the Atlas, the teachers' page, the gallery, the welcome? The editor's screens and cables then stop drawing.
 * The browser does not do this for us: an IntersectionObserver counts a covered canvas as
 * visible. (Dialogs and palettes cover only a part, so they are not in the list.)
 */

import { usePadView } from "../pad/padView.ts";
import { useStageStore } from "../stage/stageStore.ts";
import { isOverlayOpen } from "../store/overlays.ts";
import { useUiStore } from "../store/uiStore.ts";

export function editorCovered(): boolean {
  const ui = useUiStore.getState();
  return (
    usePadView.getState().open ||
    useStageStore.getState().open ||
    ui.atlasOpen ||
    ui.learnMoreBlock !== null ||
    ui.learnMoreSystem !== null ||
    isOverlayOpen("teach") ||
    isOverlayOpen("presets") ||
    isOverlayOpen("welcome")
  );
}
