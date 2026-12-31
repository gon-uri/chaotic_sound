/**
 * Says what happened to the visitor's work (ADR 0049): a load replaced a patch they had
 * changed, a saved patch could not be read, or a save failed. The stores only report it
 * (store/savedPatch.ts); the words and the buttons are here.
 */

import { withoutDefaults } from "@chaotic-sound/engine";
import { downloadBlob } from "../audio/wavChunks.ts";
import type { HistoryEntry } from "../store/history.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { onWorkNews, type RefusedCopy, type WorkNews } from "../store/savedPatch.ts";
import { useUiStore } from "../store/uiStore.ts";
import { useWelcomeStore } from "../welcome/welcomeStore.ts";
import { eds } from "./strings.ts";

function downloadText(name: string, text: string): void {
  downloadBlob(new Blob([text], { type: "application/json" }), name);
}

/** The untouched text of a patch the app could not read, as a file. */
export function downloadRefused(copy: RefusedCopy): void {
  downloadText(`unreadable-patch-${copy.at.slice(0, 10)}.json`, copy.text);
}

/**
 * "Your patch is one Undo away". The button goes back to the patch this notice is about,
 * whatever was loaded or turned since. When that step leaves the history (an ordinary Undo
 * brought the patch back, a lesson took over) the button could only mislead: the notice goes.
 */
function sayReplaced(entry: HistoryEntry): void {
  const there = (): boolean => usePatchStore.getState().past.includes(entry);
  if (!there()) return;
  const action = { label: eds.undo, run: () => usePatchStore.getState().undoTo(entry) };
  useUiStore.getState().notify(eds.replaced, action);
  const stop = usePatchStore.subscribe(() => {
    const shown = useUiStore.getState().toastAction === action;
    if (shown && there()) return;
    stop();
    if (shown) useUiStore.getState().notify(null);
  });
}

function say(news: WorkNews): void {
  const { notify } = useUiStore.getState();
  if (news.kind === "replaced") {
    sayReplaced(news.entry);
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

/** The welcome covers the notices, and a notice goes after some seconds: wait for its end. */
function whenSeen(tell: () => void): void {
  if (!useWelcomeStore.getState().open) {
    tell();
    return;
  }
  const stop = useWelcomeStore.subscribe((s) => {
    if (s.open) return;
    stop();
    tell();
  });
}

/**
 * Start listening (App.tsx, once the page has its language). There is one notice at a time,
 * and whoever loads a patch often says something right after ("Loaded: …"). `setTimeout(…, 0)`
 * runs our message after the code that is running now, so the Undo button is the one that stays.
 */
export function startWorkNotices(): () => void {
  return onWorkNews((news) => setTimeout(() => whenSeen(() => say(news)), 0));
}
