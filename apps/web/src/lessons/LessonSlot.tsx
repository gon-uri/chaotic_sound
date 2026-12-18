/**
 * Guided lessons (improvement 3.6, batch 3, ADR 0027): short interactive stories that drive
 * the patch. This file is the slot the rest of the app knows about; everything else about
 * lessons lives in this folder.
 *
 * - `<LessonSlot />` is rendered once by App.tsx: the lesson rail, shown while a lesson runs.
 * - `<LessonButton />` is rendered by Toolbar.tsx among the app tools: it opens the list.
 * - `<LessonEntry />` is rendered by the welcome, beside its other ways in.
 *
 * How a lesson points at a control: every box on the canvas is an element with
 * `data-id="<block id>"` (React Flow adds it), and every control row inside a box has
 * `data-row="<name>"` (BoxFrame.tsx `Row`: the input port's name, or the row's `name`).
 *
 * The rail, the lessons and their pictures are a lazy chunk (`React.lazy`, as the Stage):
 * the browser fetches them the first time a lesson opens, so the editor's first load only
 * carries this file, the list of lessons and the small store.
 */

import { lazy, type ReactNode, Suspense, useEffect } from "react";
import { useStageStore } from "../stage/stageStore.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { useUiStore } from "../store/uiStore.ts";
import { TeachMenuItems } from "../teach/TeachSlot.tsx";
import { MenuButton, MenuItem, MenuSeparator } from "../ui/Menu.tsx";
import { LESSON_LIST } from "./catalog.ts";
import { useLessonStore } from "./lessonStore.ts";
import { inProgress } from "./progress.ts";
import { ls } from "./strings.ts";
import "./lessons-menu.css";

const Rail = lazy(() => import("./Rail.tsx").then((m) => ({ default: m.Rail })));

/** Open a lesson: the views that cover the editor close, so the patch can be seen. */
export function openLesson(id: string, from?: "start" | "saved"): void {
  useStageStore.getState().setOpen(false);
  const ui = useUiStore.getState();
  ui.closeLearnMore();
  ui.setAtlas(false);
  useLessonStore.getState().open(id, from);
}

/** The lesson rail and its highlights. */
export function LessonSlot(): ReactNode {
  const active = useLessonStore((s) => s.active);
  // The rail's pictures read the tables of the patch's systems: wait until the patch is
  // ready (they download on demand, ADR 0032). The same message as while the rail loads.
  const ready = usePatchStore((s) => s.ready);

  // Dev and tests: `?lesson=<id>` in the address opens a lesson directly, from its start.
  useEffect(() => {
    const id = new URLSearchParams(globalThis.location?.search ?? "").get("lesson");
    if (id) openLesson(id, "start");
  }, []);

  if (active === null) return null;
  if (!ready) {
    return (
      <div className="lesson-loading" role="status">
        {ls.loading}
      </div>
    );
  }
  return (
    <Suspense
      fallback={
        <div className="lesson-loading" role="status">
          {ls.loading}
        </div>
      }
    >
      <Rail key={active} id={active} />
    </Suspense>
  );
}

/** The toolbar's Lessons button: the list, each with its promise, length and a mark. */
export function LessonButton(): ReactNode {
  const progress = useLessonStore((s) => s.progress);
  const stashed = useLessonStore((s) => s.stashed);
  const active = useLessonStore((s) => s.active);
  return (
    <MenuButton
      label={
        <>
          <span aria-hidden="true">✎</span>
          <span className="lesson-button-label">{ls.button}</span>
        </>
      }
      ariaLabel={ls.button}
      title={ls.buttonTitle}
      className="tool lesson-button"
      panelClassName="lesson-menu"
      align="end"
    >
      {(close) => (
        <>
          {LESSON_LIST.map((l, i) => {
            const p = progress[l.id];
            const mark = p?.finished
              ? ls.finished
              : inProgress(p)
                ? ls.resumeAt((p?.index ?? 0) + 1)
                : "";
            return (
              <MenuItem
                key={l.id}
                className={`lesson-item${active === l.id ? " current" : ""}`}
                title={ls.replaceNote}
                onSelect={() => {
                  openLesson(l.id);
                  close();
                }}
              >
                <span className="lesson-item-n" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="lesson-item-title">{l.title}</span>
                <span className="lesson-item-meta">
                  {p?.finished && (
                    <span className="lesson-check" role="img" aria-label={ls.finishedLabel}>
                      ✓
                    </span>
                  )}
                  {ls.minutes(l.minutes)}
                </span>
                <span className="lesson-item-promise">
                  {l.promise}
                  {mark && !p?.finished && <span className="lesson-item-mark"> · {mark}</span>}
                </span>
              </MenuItem>
            );
          })}
          {stashed && (
            <>
              <MenuSeparator />
              <MenuItem
                className="lesson-restore"
                onSelect={() => {
                  useLessonStore.getState().restoreStash();
                  close();
                }}
              >
                ↺ {ls.restore}
              </MenuItem>
            </>
          )}
          <TeachMenuItems close={close} />
        </>
      )}
    </MenuButton>
  );
}

/** The welcome's way into the lessons. `leave` closes the welcome. */
export function LessonEntry({ leave }: { leave: () => void }): ReactNode {
  const first = LESSON_LIST[0];
  if (first === undefined) return null;
  return (
    <button
      type="button"
      className="lesson-entry"
      title={ls.entryTitle}
      onClick={() => {
        leave();
        openLesson(first.id, "start");
      }}
    >
      <span className="lesson-entry-kicker">{ls.entryKicker}</span>
      <span className="lesson-entry-text">{ls.entry}</span>
      <span className="lesson-entry-arrow" aria-hidden="true">
        →
      </span>
    </button>
  );
}
