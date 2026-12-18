/**
 * Waiting for systems' tables (ADR 0032): a hook that asks for them and re-renders when
 * they arrive, and a calm placeholder for a screen. (Learn more has its own waiting page:
 * learn/LearnMore.tsx.)
 */

import { type ReactNode, useEffect, useSyncExternalStore } from "react";
import {
  catalogChanges,
  onCatalogChange,
  requestSystems,
  type SystemStatus,
  systemStatus,
} from "../store/catalog.ts";
import { ks, systemLabel } from "../store/strings.ts";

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
  const name = systemLabel(props.system);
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
