/** Every string of the touch, narrow-screen and accessibility work (ADR 0028). */

import { localized } from "../i18n/index.ts";

const en = {
  moreTools: "Tools",
  moreToolsTitle: "Show or hide the tools (File, Share, Atlas, theme, help…)",
  dock: "Quick controls",
  addBox: "Add a box",
  deleteSelection: "Delete the selection",
  deleteShort: "Delete",
  cancelCable: "Cancel the cable",
  cancelShort: "Cancel",
  tapHint: "→ tap a lit port",
  fit: "Fit the patch in view",
  // The strip of box chips on a phone (BoxChips.tsx)
  chips: "Boxes, in signal order",
  allBoxes: "All",
  allBoxesLabel: "All boxes in view",
  // The toolbar's menu of settings
  settings: "Settings",
  settingsTitle: "Theme, language and About",
  // Ports
  portLabel: (side: "input" | "output", port: string, box: string, signal: string, n: number) =>
    `${box} ${side} ${port}, ${signal}${n > 0 ? `, ${n === 1 ? "1 cable" : `${n} cables`}` : ""}`,
  portHint: "Enter: connect to…",
  connectTo: (port: string) => `Connect ${port} to…`,
  connectNone: "Nothing can connect here",
  disconnect: (other: string) => `Disconnect from ${other}`,
  connect: (other: string) => `Connect to ${other}`,
  // Tap to connect, announced and shown
  tapStarted: (port: string, n: number) =>
    n === 0
      ? `${port}: nothing can connect here`
      : `${port}: tap a lit port to connect (${n} ${n === 1 ? "choice" : "choices"}), or tap the canvas to cancel`,
  tapDone: (from: string, to: string) => `Connected ${from} to ${to}`,
  disconnected: (from: string, to: string) => `Disconnected ${from} from ${to}`,
  tapCancelled: "Cable cancelled",
  // Knobs
  knobTypeValue: "Type a value",
  // Help, on touch screens
  touchHelpItems: [
    "Tap a port, then tap one of the ports that light up to connect a cable. Tap the canvas to cancel.",
    "Tap a cable to select it, then Delete in the bottom bar removes it.",
    "Knobs: drag up or down with one finger. Double-tap resets; tap the value to type one.",
    "Two fingers pinch to zoom and drag to move around. Tap a small box, or its chip at the top, to open it; All (or a double tap on the canvas) shows the whole patch.",
    "At the bottom right: Pad opens the Play view, where one finger plays the whole patch; + adds a box; the large button plays and stops.",
  ],
  keyboardHelpItems: [
    "Keyboard: Tab reaches every box, knob and port. Enter on a port opens Connect to… (connect or disconnect a cable).",
  ],
  // Live announcements
  playing: "Playing",
  stopped: "Stopped",
  // Screen descriptions: what each picture shows, never its live value
  meterScreen: "Level meter",
  valueScreen: "Meter of the control value",
  scopeScreen: "Oscilloscope: the waveform of the sound",
  waveScreen: (shape: string, periodS: number, once: boolean) =>
    `The ${shape.replace(/_/g, " ")} wave, ${once ? "once over" : "one cycle every"} ${periodS} s; a pen marks the live value`,
  orbitScreen: (system: string, axes: string) =>
    `${system}'s orbit, drawn in the ${axes} plane; it moves while the patch plays`,
} as const;

/** The type of the English table: its translations (strings.*.ts beside it) must match it. */
export type TouchStrings = typeof en;
/** The table in the reader's language (i18n/index.ts). */
export const tt = localized(en, "touch");
