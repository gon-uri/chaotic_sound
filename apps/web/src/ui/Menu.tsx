/** A button that opens a menu (File, Examples, Add): keyboard navigable, closes on choice. */

import {
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Popover } from "./Popover.tsx";

export function MenuButton(props: {
  label: ReactNode;
  /** Accessible name when the label is an icon. */
  ariaLabel?: string;
  title?: string;
  className?: string;
  align?: "start" | "end";
  placement?: "below" | "above";
  panelClassName?: string;
  /** The menu's content; call `close()` after an action. */
  children: (close: () => void) => ReactNode;
  /** Use "dialog" for a panel of free content (help text) rather than a list of actions. */
  kind?: "menu" | "dialog";
  /**
   * Optional: whether it is open, owned by the caller (a "controlled" component in React's
   * words), e.g. so that a key can open the Help panel. Without it the button owns the state.
   */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}): ReactNode {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = props.open ?? ownOpen;
  const { onOpenChange } = props;
  const setOpen = useCallback(
    (next: boolean) => (onOpenChange ? onOpenChange(next) : setOwnOpen(next)),
    [onOpenChange],
  );
  const anchor = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), [setOpen]);
  const kind = props.kind ?? "menu";

  // When a menu opens, focus its first item (keyboard users land inside it). A dialog
  // panel (Help) takes the focus itself.
  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => {
      const target =
        kind === "menu"
          ? document.querySelector<HTMLElement>(".popover [role='menuitem']")
          : document.querySelector<HTMLElement>(".popover[tabindex='0']");
      target?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [open, kind]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (kind !== "menu") return;
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>("[role='menuitem']")];
    const i = items.indexOf(document.activeElement as HTMLElement);
    const go = (j: number): void => {
      e.preventDefault();
      items[(j + items.length) % items.length]?.focus();
    };
    if (e.key === "ArrowDown" || e.key === "ArrowRight") go(i + 1);
    else if (e.key === "ArrowUp" || e.key === "ArrowLeft") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(items.length - 1);
  };

  return (
    <>
      <button
        ref={anchor}
        type="button"
        className={`${props.className ?? ""}${open ? " open" : ""}`}
        aria-haspopup={kind === "menu" ? "menu" : "dialog"}
        aria-expanded={open}
        aria-label={props.ariaLabel}
        title={props.title}
        onClick={() => setOpen(!open)}
      >
        {props.label}
      </button>
      <Popover
        anchor={anchor}
        open={open}
        onClose={close}
        align={props.align}
        placement={props.placement}
        className={props.panelClassName}
        label={props.ariaLabel ?? (typeof props.label === "string" ? props.label : undefined)}
        focusable={kind === "dialog"}
      >
        {/* biome-ignore lint/a11y/noStaticElementInteractions: arrow keys move between items */}
        <div role={kind === "menu" ? "menu" : undefined} onKeyDown={onKeyDown}>
          {props.children(close)}
        </div>
      </Popover>
    </>
  );
}

export function MenuItem(props: {
  onSelect: () => void;
  children: ReactNode;
  disabled?: boolean;
  className?: string;
  title?: string;
}): ReactNode {
  return (
    <button
      type="button"
      role="menuitem"
      className={`menu-item ${props.className ?? ""}`}
      disabled={props.disabled}
      title={props.title}
      onClick={props.onSelect}
    >
      {props.children}
    </button>
  );
}

export function MenuSeparator(): ReactNode {
  return <hr className="menu-sep" />;
}
