/**
 * For teachers (ADR 0035): the slot the rest of the app knows about. Everything else of the
 * teachers' page lives in this folder and loads lazily, the first time the page opens.
 *
 * - `<TeachSlot />` is rendered once by App.tsx: the teachers' page while it is open, the
 *   curtain's bar while the curtain is down, and a live region that tells a screen reader
 *   when the curtain drops or lifts.
 * - `<TeachMenuItems />` is rendered by the Lessons menu (lessons/LessonSlot.tsx): "For
 *   teachers" and "Hide the wiring".
 *
 * Address flags: `?teach` opens the page on the course, `?teach=<lesson id>` on one plan,
 * `?print` with it shows the print layout on screen, `?curtain` drops the curtain on any
 * patch.
 */

import { lazy, type ReactNode, Suspense, useEffect } from "react";
import { create } from "zustand";
import { lessonMeta } from "../lessons/catalog.ts";
import { ls } from "../lessons/strings.ts";
import { MenuItem, MenuSeparator } from "../ui/Menu.tsx";
import { useCurtainStore } from "./curtain.ts";
import "./curtain.css";

interface TeachState {
  open: boolean;
  /** The lesson whose plan is shown, or null for the course. */
  lesson: string | null;
}

/** Is the teachers' page open, and on which plan? */
export const useTeachStore = create<TeachState>(() => ({ open: false, lesson: null }));

/** Open the teachers' page on a lesson's plan, or on the course (null or an unknown id). */
export function openTeach(lesson: string | null = null): void {
  const known = lesson !== null && lessonMeta(lesson) !== undefined;
  useTeachStore.setState({ open: true, lesson: known ? lesson : null });
}

export function closeTeach(): void {
  useTeachStore.setState({ open: false });
}

// `lazy(() => import(...))`: the page is its own file, fetched when it first opens.
const TeachPage = lazy(() =>
  import("./TeachPage.tsx").then(async (m) => {
    await m.loadTeachWords(); // the Spanish words, for a Spanish reader (a file of their own)
    return { default: m.TeachPage };
  }),
);

export function TeachSlot(): ReactNode {
  const open = useTeachStore((s) => s.open);

  useEffect(() => {
    const flags = new URLSearchParams(globalThis.location?.search ?? "");
    if (flags.has("teach")) openTeach(flags.get("teach") || null);
    if (flags.has("curtain")) useCurtainStore.getState().drop();
  }, []);

  return (
    <>
      <CurtainBar />
      <CurtainAnnouncer />
      {open && (
        <Suspense
          fallback={
            <div className="teach-loading" role="status">
              {ls.loading}
            </div>
          }
        >
          <TeachPage />
        </Suspense>
      )}
    </>
  );
}

/** While the curtain is down: what it means, and the button that lifts it (the reveal). */
function CurtainBar(): ReactNode {
  const phase = useCurtainStore((s) => s.phase);
  if (phase !== "down") return null;
  return (
    <div className="curtain-bar">
      <span className="curtain-bar-mark" aria-hidden="true">
        ▤
      </span>
      <span className="curtain-bar-text">{ls.curtainBar}</span>
      <button
        type="button"
        className="curtain-bar-lift"
        onClick={() => useCurtainStore.getState().lift()}
      >
        {ls.curtainLiftButton}
      </button>
    </div>
  );
}

/**
 * A live region (always on the page, so that a change in it is read): a screen reader says
 * that the curtain dropped, and that it lifted.
 */
function CurtainAnnouncer(): ReactNode {
  const said = useCurtainStore((s) => s.said);
  const text = said === "dropped" ? ls.curtainDropped : said === "lifted" ? ls.curtainLifted : "";
  return (
    <p className="sr-only" role="status" aria-live="polite">
      {text}
    </p>
  );
}

/** The Lessons menu's part for teachers: the page, and the curtain on the current patch. */
export function TeachMenuItems({ close }: { close: () => void }): ReactNode {
  const down = useCurtainStore((s) => s.phase === "down");
  return (
    <>
      <MenuSeparator />
      <MenuItem
        className="teach-item"
        title={ls.teachersTitle}
        onSelect={() => {
          openTeach(null);
          close();
        }}
      >
        <span aria-hidden="true">▦</span> {ls.teachers}
      </MenuItem>
      <MenuItem
        className="teach-item"
        title={ls.curtainTitle}
        onSelect={() => {
          const c = useCurtainStore.getState();
          if (down) c.lift();
          else c.drop();
          close();
        }}
      >
        <span aria-hidden="true">▤</span> {down ? ls.curtainLift : ls.curtainDrop}
      </MenuItem>
    </>
  );
}
