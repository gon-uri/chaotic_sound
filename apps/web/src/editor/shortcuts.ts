/**
 * The keyboard shortcuts (one table: the handler in useEditorKeys.ts and the cheat sheet in
 * the Help panel both read it), and small helpers for platform names and focus.
 */

import { xt } from "../i18n/strings.ts";
import type { t } from "../strings.ts";

export type ShortcutId = keyof typeof t.shortcutNames;

export interface Shortcut {
  id: ShortcutId;
  /** Keys as shown, with "Mod" for ⌘ (macOS) or Ctrl (elsewhere). */
  keys: readonly string[];
}

export type ShortcutGroup = "play" | "keys" | "edit" | "view";

/**
 * The cheat sheet, in reading order (groups are separated by the `group` field). The "keys"
 * group is the armed Keyboard box (play/keymap.ts and play/keyPlayer.ts handle those keys).
 */
export const SHORTCUTS: readonly (Shortcut & { group: ShortcutGroup })[] = [
  { group: "play", id: "play", keys: ["Space"] },
  { group: "play", id: "record", keys: ["R"] },
  { group: "play", id: "browse", keys: ["[", "]"] },
  { group: "play", id: "pad", keys: ["P"] },
  { group: "play", id: "mute", keys: ["M"] },
  { group: "play", id: "solo", keys: ["Shift", "M"] },
  { group: "keys", id: "whiteKeys", keys: ["A", "S", "D", "F", "G", "H", "J", "K", "L", ";", "'"] },
  { group: "keys", id: "blackKeys", keys: ["W", "E", "T", "Y", "U", "O", "P"] },
  { group: "keys", id: "octaveKeys", keys: ["Z", "X"] },
  { group: "keys", id: "disarm", keys: ["Esc"] },
  { group: "edit", id: "add", keys: ["A"] },
  { group: "edit", id: "addDouble", keys: [] },
  { group: "edit", id: "undo", keys: ["Mod", "Z"] },
  { group: "edit", id: "redo", keys: ["Shift", "Mod", "Z"] },
  { group: "edit", id: "copy", keys: ["Mod", "C"] },
  { group: "edit", id: "cut", keys: ["Mod", "X"] },
  { group: "edit", id: "paste", keys: ["Mod", "V"] },
  { group: "edit", id: "duplicate", keys: ["Mod", "D"] },
  { group: "edit", id: "selectAll", keys: ["Mod", "A"] },
  { group: "edit", id: "delete", keys: ["Delete"] },
  { group: "edit", id: "nudge", keys: ["←", "↑", "→", "↓"] },
  { group: "edit", id: "deselect", keys: ["Esc"] },
  { group: "view", id: "fit", keys: ["F"] },
  { group: "view", id: "minimap", keys: ["N"] },
  { group: "view", id: "help", keys: ["?"] },
];

/** Is this a Mac (⌘ rather than Ctrl)? */
export function isMac(platform: string = navigatorPlatform()): boolean {
  return /mac|iphone|ipad|ipod/i.test(platform);
}

function navigatorPlatform(): string {
  const nav = globalThis.navigator as
    | (Navigator & { userAgentData?: { platform?: string } })
    | undefined;
  return nav?.userAgentData?.platform ?? nav?.platform ?? "";
}

/** One key as shown on this platform. */
export function keyLabel(key: string, mac: boolean = isMac()): string {
  if (key === "Mod") return mac ? "⌘" : "Ctrl";
  if (key === "Shift") return mac ? "⇧" : (xt.keyNames.Shift ?? key);
  if (key === "Delete") return mac ? "⌫" : (xt.keyNames.Delete ?? key);
  return xt.keyNames[key] ?? key;
}

/** A whole shortcut as text, e.g. "⇧⌘Z" on a Mac and "Shift+Ctrl+Z" elsewhere. */
export function shortcutLabel(keys: readonly string[], mac: boolean = isMac()): string {
  const labels = keys.map((k) => keyLabel(k, mac));
  const isChord = keys.includes("Mod") || keys.includes("Shift");
  if (!isChord) return labels.join(" ");
  return mac ? labels.join("") : labels.join("+");
}

/** The label of a shortcut by id (for tooltips: "Mute (M)"). */
export function shortcutOf(id: ShortcutId, mac: boolean = isMac()): string {
  const s = SHORTCUTS.find((x) => x.id === id);
  return s ? shortcutLabel(s.keys, mac) : "";
}

/** "Name (keys)", for a button's tooltip. */
export function withShortcut(text: string, id: ShortcutId): string {
  const keys = shortcutOf(id);
  return keys ? `${text} (${keys})` : text;
}

/**
 * Does the focus sit in a place that types text? Then the editor's shortcuts leave every
 * key alone (copy and paste work on the text, letters are typed).
 */
export function isTextField(target: EventTarget | null): boolean {
  if (typeof HTMLElement === "undefined" || !(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  // A <select> is not a text field: ⌘C, ⌘D… mean nothing to it (letters do: isKeyedControl).
  if (target.tagName === "TEXTAREA") return true;
  if (target.tagName !== "INPUT") return false;
  const type = (target as HTMLInputElement).type;
  return !["button", "checkbox", "radio", "range", "submit", "reset", "file"].includes(type);
}

/**
 * Does the focus sit on a control that uses the arrow keys or letters itself (a knob, a
 * slider, a menu, a radio group)? Then plain keys belong to it.
 */
export function isKeyedControl(target: EventTarget | null): boolean {
  if (typeof HTMLElement === "undefined" || !(target instanceof HTMLElement)) return false;
  return (
    isTextField(target) ||
    target.closest(
      "[role='slider'], [role='menuitem'], [role='radio'], [role='listbox'], [role='option'], select",
    ) !== null
  );
}
