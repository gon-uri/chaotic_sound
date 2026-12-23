/**
 * In the File menu, only when there are any: the saved patches this version could not read
 * (store/savedPatch.ts), to download. The notice at the start goes away; this stays.
 */

import type { ReactNode } from "react";
import { LANG } from "../i18n/index.ts";
import { refusedCopies } from "../store/savedPatch.ts";
import { MenuItem } from "../ui/Menu.tsx";
import { eds } from "./strings.ts";
import { downloadRefused } from "./workNotices.ts";

export function RefusedMenuItems(props: { close: () => void }): ReactNode {
  return refusedCopies().map((copy) => (
    <MenuItem
      key={copy.at}
      title={copy.why}
      onSelect={() => {
        downloadRefused(copy);
        props.close();
      }}
    >
      {eds.refusedItem(
        new Date(copy.at).toLocaleString(LANG, { dateStyle: "medium", timeStyle: "short" }),
      )}
    </MenuItem>
  ));
}
