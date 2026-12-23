/**
 * Overlays that take the keyboard while they are open (the welcome, a dialog, a palette…).
 * An overlay calls `setOverlayOpen("its-name", true)` when it opens and `false` when it
 * closes; the global shortcuts in App.tsx (Space to play, undo…) stay quiet while any is open.
 * A view that wants the global shortcuts to keep working (the Stage) simply does not register.
 */

const open = new Set<string>();

export function setOverlayOpen(name: string, isOpen: boolean): void {
  if (isOpen) open.add(name);
  else open.delete(name);
}

/** Is this one open? (`name` as it was registered.) */
export function isOverlayOpen(name: string): boolean {
  return open.has(name);
}

/** Is an overlay that takes the keyboard open? */
export function anyOverlayOpen(): boolean {
  return open.size > 0;
}
