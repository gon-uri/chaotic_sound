/**
 * The Share button (improvement 3.5). A slot: Toolbar.tsx renders `<ShareTools />` among the
 * app tools. A press builds a link that carries the current patch (link.ts), copies it to the
 * clipboard and shows it in a small panel with its length and a Copy button. The panel is the
 * fallback when the browser refuses the clipboard (it may, outside a secure page).
 */

import "./share.css";
import { type ReactNode, useRef, useState } from "react";
import { usePatchStore } from "../store/patchStore.ts";
import { useUiStore } from "../store/uiStore.ts";
import { Popover } from "../ui/Popover.tsx";
import { ss } from "./strings.ts";

/** Copy text to the clipboard; false when the browser says no. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function ShareTools(): ReactNode {
  const anchor = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState<string | null>(null);
  const notify = useUiStore((s) => s.notify);

  const share = async (): Promise<void> => {
    if (link !== null) {
      setLink(null); // a second press closes the panel
      return;
    }
    // The link code is loaded the first time Share is pressed (a dynamic import).
    const { linkFor } = await import("./link.ts");
    const url = await linkFor(usePatchStore.getState().doc);
    setLink(url);
    notify((await copyText(url)) ? ss.copied : ss.copyBlocked);
    // Select the link in the panel, so Ctrl+C copies it if the clipboard was refused.
    requestAnimationFrame(() => field.current?.select());
  };

  const copyAgain = async (): Promise<void> => {
    if (link === null) return;
    field.current?.select();
    notify((await copyText(link)) ? ss.copied : ss.copyBlocked);
  };

  return (
    <>
      <button
        ref={anchor}
        type="button"
        className={`tool sh-button${link !== null ? " open" : ""}`}
        title={ss.shareTitle}
        aria-label={ss.share}
        aria-haspopup="dialog"
        aria-expanded={link !== null}
        onClick={() => void share()}
      >
        <span aria-hidden="true">⇪</span>
        <span className="sh-label">{ss.share}</span>
      </button>
      <Popover
        anchor={anchor}
        open={link !== null}
        onClose={() => setLink(null)}
        align="end"
        className="sh-panel"
        label={ss.linkLabel}
      >
        <label className="sh-field-label" htmlFor="sh-link">
          {ss.linkLabel}
        </label>
        <div className="sh-row">
          <input
            ref={field}
            id="sh-link"
            className="sh-link"
            type="text"
            readOnly
            value={link ?? ""}
            onFocus={(e) => e.currentTarget.select()}
          />
          <button type="button" className="sh-copy" onClick={() => void copyAgain()}>
            {ss.copy}
          </button>
        </div>
        <p className="sh-help">
          <span className="sh-length">{ss.linkLength(link?.length ?? 0)}</span> · {ss.linkHelp}
        </p>
      </Popover>
    </>
  );
}
