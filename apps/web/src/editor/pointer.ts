/**
 * Where the pointer was last seen over the canvas (screen pixels), or null when it is
 * elsewhere. Paste and the A key put boxes there. A plain variable, not React state: it
 * changes on every mouse move and nothing needs to re-render for it.
 */

export interface ScreenPoint {
  x: number;
  y: number;
}

let pointer: ScreenPoint | null = null;

export function setPointer(p: ScreenPoint | null): void {
  pointer = p;
}

export function getPointer(): ScreenPoint | null {
  return pointer;
}
