/**
 * The part of the File menu that loads a ready-made patch. A slot: Toolbar.tsx renders
 * `<PresetMenuItems close={close} />` inside the File menu. For now it lists the example
 * patches by file name; batch 2 turns it into a named preset gallery (improvement 1.5).
 */

import type { ReactNode } from "react";
import { EXAMPLES } from "../examples.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { t } from "../strings.ts";
import { MenuItem } from "../ui/Menu.tsx";

export function PresetMenuItems(props: { close: () => void }): ReactNode {
  return (
    <>
      <div className="menu-heading">{t.examples}</div>
      {EXAMPLES.map((ex) => (
        <MenuItem
          key={ex.name}
          className="example-item"
          onSelect={() => {
            usePatchStore.getState().load(structuredClone(ex.patch));
            props.close();
          }}
        >
          {ex.name.replace(/_/g, " ")}
        </MenuItem>
      ))}
    </>
  );
}
