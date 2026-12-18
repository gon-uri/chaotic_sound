/**
 * A popover: a small floating panel anchored to a button (note picker, menus, help).
 *
 * It is rendered with a React *portal* into <body>, outside the editor canvas, so it is
 * never clipped by a box and never hidden behind another box. It closes on Escape, on a
 * click outside, and when the canvas is panned or zoomed (it would drift from its anchor).
 */

import {
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

export function Popover(props: {
  anchor: RefObject<HTMLElement | null>;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Align the panel's left or right edge with the anchor's. */
  align?: "start" | "end";
  /** Open above the anchor instead of below (for the status bar). */
  placement?: "below" | "above";
  className?: string;
  label?: string;
  /**
   * A panel of text that may scroll (Help): it takes the focus itself (`tabIndex={0}`), so
   * a keyboard can scroll it and a screen reader starts reading there.
   */
  focusable?: boolean;
}): ReactNode {
  const panel = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const { open, onClose, anchor, align = "start", placement = "below" } = props;

  // useLayoutEffect runs after the DOM is updated but before the browser paints, so the
  // panel is measured and placed without a visible jump.
  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    const a = anchor.current?.getBoundingClientRect();
    const p = panel.current?.getBoundingClientRect();
    if (!a || !p) return;
    let left = align === "end" ? a.right - p.width : a.left;
    left = Math.max(8, Math.min(left, window.innerWidth - p.width - 8));
    let top = placement === "above" ? a.top - p.height - 6 : a.bottom + 6;
    if (top + p.height > window.innerHeight - 8) top = Math.max(8, a.top - p.height - 6);
    setPos({ left, top });
  }, [open, anchor, align, placement]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        anchor.current?.focus();
      }
    };
    const onDown = (e: PointerEvent): void => {
      const t = e.target as Node;
      if (panel.current?.contains(t) || anchor.current?.contains(t)) return;
      onClose();
    };
    const onWheel = (e: WheelEvent): void => {
      if (!panel.current?.contains(e.target as Node)) onClose();
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("wheel", onWheel, true);
    window.addEventListener("resize", onClose);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("wheel", onWheel, true);
      window.removeEventListener("resize", onClose);
    };
  }, [open, onClose, anchor]);

  if (!open) return null;
  return createPortal(
    <div
      ref={panel}
      className={`popover ${props.className ?? ""}`}
      role="dialog"
      aria-label={props.label}
      tabIndex={props.focusable ? 0 : undefined}
      style={pos ? { left: pos.left, top: pos.top } : { left: -9999, top: -9999 }}
    >
      {props.children}
    </div>,
    document.body,
  );
}
