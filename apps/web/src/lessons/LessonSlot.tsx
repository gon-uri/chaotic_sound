/**
 * Guided lessons (improvement 3.6, batch 3): short interactive stories that drive the patch.
 * This file is the slot the rest of the app knows about; everything else about lessons lives
 * in this folder.
 *
 * - `<LessonSlot />` is rendered once by App.tsx: the lesson rail, shown while a lesson runs.
 * - `<LessonButton />` is rendered by Toolbar.tsx among the app tools: it opens the list.
 * - `<LessonEntry />` is rendered by the welcome, beside its other ways in.
 *
 * How a lesson points at a control: every box on the canvas is an element with
 * `data-id="<block id>"` (React Flow adds it), and every control row inside a box has
 * `data-row="<name>"` (BoxFrame.tsx `Row`: the input port's name, or the row's `name`).
 */

import type { ReactNode } from "react";

/** The lesson rail and its highlights. Empty until the lessons are built. */
export function LessonSlot(): ReactNode {
  return null;
}

/** The toolbar's Lessons button. */
export function LessonButton(): ReactNode {
  return null;
}

/** The welcome's way into the lessons. `leave` closes the welcome. */
export function LessonEntry(_props: { leave: () => void }): ReactNode {
  return null;
}
