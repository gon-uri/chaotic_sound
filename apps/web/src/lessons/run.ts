/**
 * Carrying out a lesson's actions. Every action goes through the same store actions as the
 * editor's buttons and knobs (store/patchStore.ts validates each one with the engine), so a
 * lesson never reaches into the engine and undo works as usual.
 */

import { play, stop } from "../audio/engineBridge.ts";
import { useStageStore } from "../stage/stageStore.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { useUiStore } from "../store/uiStore.ts";
import { useCurtainStore } from "../teach/curtain.ts";
import type { Action, Lesson } from "./format.ts";

export function runAction(lesson: Lesson, a: Action): void {
  const patch = usePatchStore.getState();
  switch (a.do) {
    case "load":
      // structuredClone: a deep copy (like Python's copy.deepcopy); the bundled patch stays
      // as it is, whatever the learner does.
      patch.load(structuredClone(lesson.patch), { kind: "lesson", id: lesson.id });
      return;
    case "set":
      patch.setParam(a.box, a.name, a.value);
      return;
    case "mute":
      patch.setBlockUi(a.box, { muted: a.muted });
      return;
    case "play":
      // Browsers start audio only in answer to a click or a key: actions run from a button
      // of the rail, so this is one.
      void play();
      return;
    case "stop":
      stop();
      return;
    case "stage":
      useStageStore.getState().setOpen(a.open);
      return;
    case "exhibit":
      useUiStore.getState().openLearnMore(a.box);
      return;
    case "curtain":
      if (a.down) useCurtainStore.getState().drop(a.labels);
      else useCurtainStore.getState().lift();
      return;
  }
}

export function runActions(lesson: Lesson, actions: readonly Action[]): void {
  for (const a of actions) runAction(lesson, a);
}
