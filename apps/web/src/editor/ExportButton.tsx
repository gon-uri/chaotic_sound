/**
 * The Output box's export: choose a length (5, 10, 30, 60 s or another value up to
 * `t.exportMax`), then render offline and download a WAV. Muted boxes stay silent in the
 * file, as they are heard. While it renders, the button shows the progress.
 */

import { type ReactNode, useState } from "react";
import { usePatchStore } from "../store/patchStore.ts";
import { useUiStore } from "../store/uiStore.ts";
import { t } from "../strings.ts";
import { MenuButton } from "../ui/Menu.tsx";
import { useEditorStore } from "./editorStore.ts";
import { effectiveMutes, exportCopy, parseLength } from "./mutes.ts";

const LENGTHS = [5, 10, 30, 60] as const;

function startExport(seconds: number): void {
  const editor = useEditorStore.getState();
  if (editor.exportProgress !== null) return; // one render at a time
  const doc = usePatchStore.getState().doc;
  const patch = exportCopy(doc, effectiveMutes(doc, editor.solo));
  const notify = useUiStore.getState().notify;
  editor.setExportProgress(0);
  // The export code (and its worker) is loaded the first time it is used: a dynamic import.
  import("../audio/exportWav.ts")
    .then(({ exportWav }) =>
      exportWav(patch, seconds, `chaotic_sound-${seconds}s.wav`, (p) =>
        editor.setExportProgress(p),
      ),
    )
    .then((renderS) => notify(t.exportDone(seconds, renderS)))
    .catch((e: unknown) => notify(`${t.error}: ${String(e)}`))
    .finally(() => editor.setExportProgress(null));
}

export function ExportButton(): ReactNode {
  const progress = useEditorStore((s) => s.exportProgress);
  const [seconds, setSeconds] = useState(10);
  const [other, setOther] = useState("");
  if (progress !== null) {
    return (
      // A progress bar, not a live region: its percent is read when asked, not at every step.
      <div
        className="small-button export-busy"
        role="progressbar"
        aria-label={t.exportWav}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
      >
        <span className="export-bar" style={{ width: `${Math.round(progress * 100)}%` }} />
        <span className="export-text">{t.exportProgress(progress)}</span>
      </div>
    );
  }
  return (
    <MenuButton
      label={
        <>
          ⤓ {t.exportWav} · {seconds} {t.seconds} ▾
        </>
      }
      kind="dialog"
      className="small-button nodrag"
      title={t.exportWavTitle}
      // The name holds the visible words (axe's label-content-name-mismatch rule): a speech
      // user can say what they see. The arrows are decoration.
      ariaLabel={`${t.exportWav} · ${seconds} ${t.seconds}`}
      panelClassName="export-panel"
      placement="above"
    >
      {(close) => (
        <form
          onSubmit={(e) => {
            e.preventDefault(); // a form would reload the page otherwise
            const typed = other.trim() === "" ? seconds : parseLength(other, t.exportMax);
            if (typed === null) return;
            setSeconds(typed);
            close();
            startExport(typed);
          }}
        >
          <fieldset className="export-lengths">
            <legend className="label">{t.exportLength}</legend>
            {LENGTHS.map((s) => (
              // biome-ignore lint/a11y/useSemanticElements: a styled radio button
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={other === "" && seconds === s}
                className={other === "" && seconds === s ? "on" : ""}
                onClick={() => {
                  setSeconds(s);
                  setOther("");
                }}
              >
                {s} {t.seconds}
              </button>
            ))}
            <label className="export-other">
              <span className="label">{t.exportOther}</span>
              <input
                type="number"
                min={1}
                max={t.exportMax}
                step={1}
                inputMode="numeric"
                value={other}
                placeholder={`≤ ${t.exportMax}`}
                aria-label={`${t.exportOther} (${t.seconds}, ≤ ${t.exportMax})`}
                onChange={(e) => setOther(e.target.value)}
              />
              <span className="label">{t.seconds}</span>
            </label>
          </fieldset>
          <button type="submit" className="primary export-go">
            ⤓ {t.exportGo}
          </button>
        </form>
      )}
    </MenuButton>
  );
}
