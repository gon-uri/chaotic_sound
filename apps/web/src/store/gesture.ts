/**
 * When do two changes belong to the same undo step (ADR 0049)? Turning a knob sends dozens of
 * changes, and one Undo should take them all back; turning it again a moment later is a new
 * step. The rule: changes with the same key (one parameter of one box) merge while the
 * pointer is held down, or while less than `GESTURE_PAUSE_MS` passes between them. A new
 * press, a release (the knob says so itself) or losing the focus ends the gesture.
 */

/** A pause longer than this, in milliseconds, starts a new undo step. */
export const GESTURE_PAUSE_MS = 600;

export class Gesture {
  private key: string | undefined;
  private at = 0;
  private held = false;

  /**
   * Note a change of `key` at time `now` (ms). Returns true when it continues the gesture of
   * the change before it. `undefined` never merges (a cable, a new box).
   */
  continues(key: string | undefined, now: number): boolean {
    const same = key !== undefined && key === this.key;
    const soon = this.held || now - this.at < GESTURE_PAUSE_MS;
    this.key = key;
    this.at = now;
    return same && soon;
  }

  /** The next change starts a new undo step. */
  end(): void {
    this.key = undefined;
  }

  /** The pointer went down: a new gesture, which lasts at least until it goes up. */
  press(): void {
    this.end();
    this.held = true;
  }

  /** The pointer went up. (A last change may still come within a frame: it merges.) */
  release(): void {
    this.held = false;
  }
}

/** The app's one gesture (there is one undo history). */
export const gesture = new Gesture();

/** The next change starts a new undo step: a knob calls it when it is let go. */
export function endGesture(): void {
  gesture.end();
}

// Every control on the page, not only the knobs: listen on the window in the "capture" phase,
// which runs before the control's own handlers. (`window` is absent in the tests.)
if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", () => gesture.press(), true);
  for (const type of ["pointerup", "pointercancel"]) {
    window.addEventListener(type, () => gesture.release(), true);
  }
  // "blur" of the window itself: the visitor went to another program. In the capture phase the
  // window also hears the blur of every element on the page, and pressing one knob takes the
  // focus from another: that must not count as letting go.
  window.addEventListener("blur", (e) => e.target === window && gesture.release(), true);
  window.addEventListener("focusout", () => gesture.end(), true);
}
