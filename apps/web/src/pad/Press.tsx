/**
 * A button that answers when the finger comes down, as a key of an instrument does.
 *
 * A browser makes a "click" only for the first finger on the screen. On the pad that one is
 * busy moving the sound, so a switch pressed by another finger would do nothing with
 * `onClick` alone. This button acts on `pointerdown`, and on a click only when no pointer came
 * before it: that is the keyboard (Enter, Space) or a screen reader.
 */

import { type ComponentProps, type ReactNode, useRef } from "react";

/** The click of a tap comes right after its finger lifts; after this long there is none (ms). */
const CLICK_AFTER_MS = 400;

export function Press(
  props: Omit<ComponentProps<"button">, "onClick" | "onPointerDown"> & { onPress: () => void },
): ReactNode {
  const { onPress, ...rest } = props;
  /** A pointer has pressed already: the click that may follow it is not a second press. */
  const pressed = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const forget = (): void => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      pressed.current = false;
    }, CLICK_AFTER_MS);
  };
  return (
    <button
      type="button"
      {...rest}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        clearTimeout(timer.current);
        pressed.current = true;
        onPress();
      }}
      onPointerUp={forget}
      onPointerCancel={forget}
      onPointerLeave={forget}
      onClick={() => {
        if (pressed.current) pressed.current = false;
        else onPress();
      }}
    />
  );
}
