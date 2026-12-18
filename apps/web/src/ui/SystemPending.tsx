/**
 * Waiting for systems' tables (ADR 0032): a hook that asks for them and re-renders when
 * they arrive, a calm placeholder for a screen, and a gate for whole pages.
 */

import { getSystem } from "@chaotic-sound/engine";
import { type ReactNode, useEffect, useSyncExternalStore } from "react";
import { systemName } from "../i18n/strings.ts";
import {
  catalogChanges,
  onCatalogChange,
  requestSystems,
  type SystemStatus,
  systemStatus,
} from "../store/catalog.ts";
import { ks } from "../store/strings.ts";

/** One status for several systems: failed if one failed, loaded if all are. */
function combined(names: readonly string[]): SystemStatus {
  const all = names.map(systemStatus);
  if (all.includes("failed")) return "failed";
  if (all.every((s) => s === "loaded")) return "loaded";
  return "loading";
}

/**
 * The status of `names`, downloading them if nobody asked yet. The component re-renders
 * when it changes. `useSyncExternalStore` is React's way to read a value that lives outside
 * React (here, the catalog) and re-render when it changes: we give it "subscribe" and "read
 * the current version".
 */
export function useSystems(names: readonly string[]): SystemStatus {
  useSyncExternalStore(onCatalogChange, catalogChanges);
  const key = names.join(",");
  const status = combined(names);
  // An effect runs after the render: start the downloads nobody asked for yet.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for `names`
  useEffect(() => {
    if (names.some((n) => systemStatus(n) === "idle")) requestSystems(names);
  }, [key]);
  return status;
}

/** A system's name in the reader's language (the id if the engine does not know it). */
function nameOf(system: string): string {
  try {
    return systemName(getSystem(system));
  } catch {
    return system;
  }
}

/**
 * Laid over a screen while its system's tables download: "Loading Rössler…", or, if the
 * download failed, a short message and a Retry button. Same size as the screen, so nothing
 * moves when the picture arrives.
 */
export function SystemPending(props: {
  system: string;
  status: SystemStatus;
  width: number;
  height: number;
}): ReactNode {
  if (props.status === "loaded") return null;
  const name = nameOf(props.system);
  return (
    <div className="screen-pending" style={{ width: props.width, height: props.height }}>
      {props.status === "failed" ? (
        <>
          <span role="alert">{ks.failed(name)}</span>
          <button
            type="button"
            className="screen-retry nodrag"
            onClick={() => requestSystems([props.system])}
          >
            {ks.retry}
          </button>
        </>
      ) : (
        <span role="status">{ks.loading(name)}</span>
      )}
    </div>
  );
}

/**
 * Render `children` once every system of `names` is here; until then `waiting` (or a
 * plain message), and after a failure a message with Retry. For pages that show any system
 * (Learn more, the Atlas).
 */
export function SystemsGate(props: {
  names: readonly string[];
  children: ReactNode;
  /** Wraps the message, so it sits where the page would (for example a modal backdrop). */
  frame?: (message: ReactNode) => ReactNode;
}): ReactNode {
  const status = useSystems(props.names);
  if (status === "loaded") return props.children;
  const message =
    status === "failed" ? (
      <div className="systems-gate" role="alert">
        <span>{ks.failedAll}</span>
        <button type="button" className="lx-button" onClick={() => requestSystems(props.names)}>
          {ks.retry}
        </button>
      </div>
    ) : (
      <div className="systems-gate" role="status">
        {ks.loadingAll}
      </div>
    );
  return props.frame ? props.frame(message) : message;
}
