/**
 * "Connect to…": the menu a port opens when it has the keyboard focus and Enter is pressed
 * (ADR 0028). It lists the cables already plugged into the port (choose one to disconnect
 * it) and every port a new cable could go to (choose one to connect). The same rules as a
 * drag and as tap to connect (touch/connect.ts), so all three agree.
 *
 * It is a popover anchored to the port (ui/Popover.tsx): Esc closes it and gives the focus
 * back to the port; ↑ ↓ Home End move between its items.
 */

import { splitRef } from "@chaotic-sound/engine";
import { type KeyboardEvent, type ReactNode, useEffect, useMemo, useRef } from "react";
import { candidatePorts } from "../editor/cableRules.ts";
import { type CableStart, useEditorStore } from "../editor/editorStore.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { boxName } from "../strings.ts";
import { Popover } from "../ui/Popover.tsx";
import { portChoices } from "./connect.ts";
import { portName, toggleCable } from "./portActions.ts";
import { tt } from "./strings.ts";

/** The port's element on the page (React Flow draws each <Handle> as a div with data-*). */
export function portElement(start: CableStart): HTMLElement | null {
  const [node, handle] = splitRef(start.ref);
  return document.querySelector<HTMLElement>(
    `.react-flow__handle.${start.side}[data-nodeid="${CSS.escape(node)}"][data-handleid="${CSS.escape(handle)}"]`,
  );
}

export function PortMenu(): ReactNode {
  const start = useEditorStore((s) => s.portMenu);
  return start ? <PortMenuPanel key={`${start.side}:${start.ref}`} start={start} /> : null;
}

function PortMenuPanel(props: { start: CableStart }): ReactNode {
  const { start } = props;
  const doc = usePatchStore((s) => s.doc);
  const close = (): void => useEditorStore.getState().setPortMenu(null);
  // The anchor: a ref object that points at the port's element.
  const anchor = useRef<HTMLElement | null>(portElement(start));
  const list = useRef<HTMLDivElement>(null);
  const choices = useMemo(() => portChoices(doc, start, candidatePorts(doc, start)), [doc, start]);

  // Focus the first item when the menu opens (keyboard users land inside it).
  useEffect(() => {
    const id = requestAnimationFrame(() =>
      list.current?.querySelector<HTMLElement>("[role='menuitem']")?.focus(),
    );
    return () => cancelAnimationFrame(id);
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>("[role='menuitem']")];
    const i = items.indexOf(document.activeElement as HTMLElement);
    const go = (j: number): void => {
      e.preventDefault();
      items[(j + items.length) % items.length]?.focus();
    };
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(items.length - 1);
    e.stopPropagation(); // the editor's shortcuts stay quiet while the menu has the keys
  };

  const blockOf = (ref: string): string => {
    const [id] = splitRef(ref);
    const b = doc.blocks.find((x) => x.id === id);
    return b ? boxName(b.type) : id;
  };
  const label = tt.connectTo(portName(start.ref));

  return (
    <Popover anchor={anchor} open onClose={close} className="port-menu" label={label}>
      <p className="menu-heading">{label}</p>
      {choices.length === 0 && <p className="port-menu-empty">{tt.connectNone}</p>}
      <div
        ref={list}
        role="menu"
        aria-label={label}
        onKeyDown={onKeyDown}
        hidden={choices.length === 0}
      >
        {choices.map((c) => (
          <button
            key={`${c.connected}:${c.ref}`}
            type="button"
            role="menuitem"
            className={`menu-item${c.connected ? " port-menu-connected" : ""}`}
            onClick={() => {
              toggleCable(c.from, c.to, c.connected);
              close();
              anchor.current?.focus();
            }}
          >
            <span className="port-menu-verb">
              {c.connected ? tt.disconnect(portName(c.ref)) : tt.connect(portName(c.ref))}
            </span>
            <span className="port-menu-box">{blockOf(c.ref)}</span>
          </button>
        ))}
      </div>
    </Popover>
  );
}
