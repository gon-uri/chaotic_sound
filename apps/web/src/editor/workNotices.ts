/**
 * Says what happened to the visitor's work (ADR 0049): a load replaced a patch they had
 * changed, a saved patch could not be read, or a save failed. The stores only report it
 * (store/savedPatch.ts); the words and the buttons are here.
 */

import { withoutDefaults } from "@chaotic-sound/engine";
import { downloadBlob } from "../audio/wavChunks.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { onWorkNews, type RefusedCopy, type WorkNews } from "../store/savedPatch.ts";
import { useUiStore } from "../store/uiStore.ts";
import { eds } from "./strings.ts";

function downloadText(name: string, text: string): void {
  downloadBlob(new Blob([text], { type: "application/json" }), name);
}

/** The untouched text of a patch the app could not read, as a file. */
export function downloadRefused(copy: RefusedCopy): void {
  downloadText(`unreadable-patch-${copy.at.slice(0, 10)}.json`, copy.text);
}

function say(news: WorkNews): void {
  const { notify } = useUiStore.getState();
  if (news.kind === "replaced") {
    notify(eds.replaced, { label: eds.undo, run: () => usePatchStore.getState().undoLoad() });
  } else if (news.kind === "refused") {
    notify(eds.refused, { label: eds.refusedDownload, run: () => downloadRefused(news.copy) });
  } else {
    const save = (): void =>
      downloadText(
        "patch.json",
        JSON.stringify(withoutDefaults(usePatchStore.getState().doc), null, 2),
      );
    notify(eds.saveFailed, { label: eds.saveFile, run: save });
  }
}

/**
 * Start listening (App.tsx, once the page has its language). There is one notice at a time,
 * and whoever loads a patch often says something right after ("Loaded: …"). `setTimeout(…, 0)`
 * runs our message after the code that is running now, so the Undo button is the one that stays.
 */
export function startWorkNotices(): () => void {
  return onWorkNews((news) => setTimeout(() => say(news), 0));
}
