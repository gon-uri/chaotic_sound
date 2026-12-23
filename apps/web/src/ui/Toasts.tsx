/**
 * Messages that float over the bottom of the canvas: a rejected edit (for example a second
 * cable into a control input), an audio error, or a notice such as "WAV saved". Errors stay
 * until dismissed; notices fade after a few seconds.
 */

import { type ReactNode, useEffect } from "react";
import { useAudioStore } from "../audio/engineBridge.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { type ToastAction, useUiStore } from "../store/uiStore.ts";
import { t } from "../strings.ts";

const NOTICE_MS = 4000;
/** A notice with a button stays longer: there is something to decide. */
const ACTION_MS = 12000;

function Toast(props: {
  kind: "error" | "notice";
  text: string;
  action?: ToastAction | null;
  onDismiss: () => void;
}): ReactNode {
  return (
    <div className={`toast toast-${props.kind}`} role={props.kind === "error" ? "alert" : "status"}>
      <span className="toast-mark" aria-hidden="true">
        {props.kind === "error" ? "!" : "·"}
      </span>
      <span className="toast-text">{props.text}</span>
      {props.action && (
        <button
          type="button"
          className="toast-action"
          onClick={() => {
            props.action?.run();
            props.onDismiss();
          }}
        >
          {props.action.label}
        </button>
      )}
      <button
        type="button"
        className="toast-close"
        aria-label={t.dismiss}
        onClick={props.onDismiss}
      >
        ×
      </button>
    </div>
  );
}

export function Toasts(): ReactNode {
  const patchError = usePatchStore((s) => s.error);
  const audioError = useAudioStore((s) => s.error);
  const notice = useUiStore((s) => s.toast);
  const action = useUiStore((s) => s.toastAction);
  useEffect(() => {
    if (notice === null || notice === t.rendering) return;
    const id = setTimeout(() => useUiStore.getState().notify(null), action ? ACTION_MS : NOTICE_MS);
    return () => clearTimeout(id);
  }, [notice, action]);
  return (
    <div className="toasts" aria-live="polite">
      {patchError && (
        <Toast
          kind="error"
          text={patchError}
          onDismiss={() => usePatchStore.getState().clearError()}
        />
      )}
      {audioError && (
        <Toast
          kind="error"
          text={audioError}
          // The audio store belongs to the bridge; clearing a shown message is UI-only.
          onDismiss={() => useAudioStore.setState({ error: null })}
        />
      )}
      {notice && (
        <Toast
          kind="notice"
          text={notice}
          action={action}
          onDismiss={() => useUiStore.getState().notify(null)}
        />
      )}
    </div>
  );
}
