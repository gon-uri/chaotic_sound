/**
 * The part of the File menu that loads a ready-made patch. A slot: Toolbar.tsx renders
 * `<PresetMenuItems close={close} />` inside the File menu. It offers the gallery, the
 * featured presets directly, and the welcome again.
 */

import type { ReactNode } from "react";
import { MenuItem } from "../ui/Menu.tsx";
import { useWelcomeStore } from "../welcome/welcomeStore.ts";
import { loadPreset } from "./actions.ts";
import { featured } from "./catalog.ts";
import { useGalleryStore } from "./galleryStore.ts";
import { ps } from "./strings.ts";

/**
 * Before an overlay opens from the menu, put the focus on the menu's own button (File): the
 * menu item disappears with the menu, and the overlay gives the focus back to the File button
 * when it closes.
 */
function focusOpener(): void {
  document
    .querySelector<HTMLElement>("button[aria-haspopup='menu'][aria-expanded='true']")
    ?.focus();
}

export function PresetMenuItems(props: { close: () => void }): ReactNode {
  return (
    <>
      <div className="menu-heading">{ps.presets}</div>
      <MenuItem
        title={ps.browseTitle}
        onSelect={() => {
          focusOpener();
          props.close();
          useGalleryStore.getState().setOpen(true);
        }}
      >
        {ps.browse}
      </MenuItem>
      {featured().map((p) => (
        <MenuItem
          key={p.id}
          className="example-item"
          title={p.description}
          onSelect={() => {
            loadPreset(p, false);
            props.close();
          }}
        >
          {p.title}
        </MenuItem>
      ))}
      <MenuItem
        onSelect={() => {
          focusOpener();
          props.close();
          useWelcomeStore.getState().show();
        }}
      >
        {ps.welcome}
      </MenuItem>
    </>
  );
}
