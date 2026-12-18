/**
 * What happens when a port is tapped, clicked or activated from the keyboard. The rules are
 * in connect.ts (pure and tested); this file applies them to the stores.
 */

import { splitRef } from "@chaotic-sound/engine";
import { cableTo, candidatePorts } from "../editor/cableRules.ts";
import { type CableStart, useEditorStore } from "../editor/editorStore.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { useUiStore } from "../store/uiStore.ts";
import { labelOf } from "../strings.ts";
import { announce } from "./announce.tsx";
import { tapPort } from "./connect.ts";
import { tt } from "./strings.ts";

/** "osc1 Param": a port as people read it. */
export function portName(ref: string): string {
  const [block, port] = splitRef(ref);
  return `${block} ${labelOf(port)}`;
}

/** A port was tapped (or clicked): start a cable, finish it, or give up. */
export function onPortTap(tapped: CableStart): void {
  const editor = useEditorStore.getState();
  const doc = usePatchStore.getState().doc;
  const pending = editor.pending;
  // Computed again here: a drag that began on this tap may have changed `candidates`.
  const candidates = pending ? candidatePorts(doc, pending) : new Set<string>();
  const outcome = tapPort(pending, tapped, candidates);
  if (outcome.kind === "cancel") {
    cancelTap();
    return;
  }
  if (outcome.kind === "connect") {
    editor.setPending(null);
    const ok = usePatchStore.getState().edit({ op: "connect", from: outcome.from, to: outcome.to });
    if (ok) announce(tt.tapDone(portName(outcome.from), portName(outcome.to)));
    return;
  }
  // A tap on a port that would close a coupling loop: say why, then start over from it.
  // (The words load with the playing faces' chunk: refusal.ts.)
  if (pending !== null && pending.side !== tapped.side) {
    const cable = cableTo(pending, tapped.ref);
    void import("../nodes/playingFaces.tsx").then(({ refusal }) => {
      const why = refusal(doc, cable.from, cable.to);
      if (why !== null) useUiStore.getState().notify(why);
    });
  }
  const next = candidatePorts(doc, outcome.start);
  editor.setPending(outcome.start, next);
  announce(tt.tapStarted(portName(outcome.start.ref), next.size));
}

/** Give up a cable started by a tap (a tap on the canvas, Esc, the Cancel button). */
export function cancelTap(): void {
  const editor = useEditorStore.getState();
  if (editor.pending === null) return;
  editor.setPending(null);
  announce(tt.tapCancelled);
}

/** Make or remove a cable from the "Connect to…" menu. */
export function toggleCable(from: string, to: string, connected: boolean): void {
  const store = usePatchStore.getState();
  const ok = store.edit(connected ? { op: "disconnect", from, to } : { op: "connect", from, to });
  if (!ok) return;
  announce(
    connected
      ? tt.disconnected(portName(from), portName(to))
      : tt.tapDone(portName(from), portName(to)),
  );
}
