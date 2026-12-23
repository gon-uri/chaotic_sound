/**
 * The guard of a view that opens over the editor (the Stage, a lesson, the gallery…), or of a
 * layer beside it (ADR 0051). After a fault it closes the view, says so in a notice, and lets
 * it be opened again. The engine runs in its own thread, so the sound goes on.
 */

import { type ReactNode, useRef } from "react";
import { useUiStore } from "../store/uiStore.ts";
import { Boundary } from "./Boundary.tsx";
import { crashNow, disarmCrash } from "./crash.ts";
import { type SlotName, tg } from "./strings.ts";

/** Two faults closer than this: trying again does not help. */
const AGAIN_MS = 1000;

/**
 * Was the fault a missing file? The views load when they first open (`lazy`), so they fail
 * without a network, or when a new version of the site replaced the files of the open page.
 * Each browser words it its own way.
 */
export function isMissingFile(error: Error): boolean {
  return /dynamically imported module|importing a module script|preload css/i.test(error.message);
}

const reloadPage = (): void => location.reload();

/** Raises if `?crash=<name>` asked for it and the view is open. */
function Fuse(props: { name: SlotName; open: boolean }): null {
  if (props.open) crashNow(props.name);
  return null;
}

export function SlotGuard(props: {
  name: SlotName;
  /** Is the view open? Only the faults on purpose read it (a layer always is). */
  open?: boolean;
  /** Close the view. Without it the layer goes away until the visitor brings it back. */
  close?: () => void;
  children: ReactNode;
}): ReactNode {
  const { name, close } = props;
  const lastFault = useRef(Number.NEGATIVE_INFINITY);
  const onFault = (error: Error, retry: () => void): void => {
    disarmCrash(name);
    const now = performance.now();
    const again = now - lastFault.current < AGAIN_MS;
    lastFault.current = now;
    close?.();
    const { notify } = useUiStore.getState();
    const title = tg.slots[name];
    if (isMissingFile(error)) {
      // The browser remembers the failed download: only a new page asks for it again. (The
      // patch is saved, so it comes back.)
      notify(tg.missingFile(title), { label: tg.reload, run: reloadPage });
    } else if (again) {
      notify(tg.slotGone(title), { label: tg.reload, run: reloadPage });
      return; // stay away: drawing it again would fail again
    } else if (close === undefined) {
      notify(tg.slotGone(title), { label: tg.bringBack, run: retry });
      return;
    } else {
      notify(tg.slotClosed(title));
    }
    if (close !== undefined) retry(); // it is closed now: this draws nothing, ready to reopen
  };
  return (
    <Boundary onFault={onFault}>
      <Fuse name={name} open={props.open ?? true} />
      {props.children}
    </Boundary>
  );
}
