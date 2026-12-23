/**
 * UI-only state: which Learn-more page is open, the Atlas, the About dialog, the theme and
 * transient messages.
 */

import { create } from "zustand";
import { applyTheme, savedTheme, type ThemeName } from "../theme.ts";

export interface ToastAction {
  readonly label: string;
  readonly run: () => void;
}

export interface UiState {
  /** Learn-more opened from a box: the page follows that box's system and knob. */
  learnMoreBlock: string | null;
  /** Learn-more opened without a box (from the Atlas): the system's name. */
  learnMoreSystem: string | null;
  /** The Atlas: the gallery of all systems. */
  atlasOpen: boolean;
  aboutOpen: boolean;
  theme: ThemeName;
  toast: string | null;
  /** A button on the notice, such as "Undo" (batch 5). */
  toastAction: ToastAction | null;
  openLearnMore: (blockId: string) => void;
  openLearnMoreSystem: (system: string) => void;
  /** Closes the Learn-more page (the Atlas, if open, stays). */
  closeLearnMore: () => void;
  setAtlas: (open: boolean) => void;
  setAbout: (open: boolean) => void;
  setTheme: (theme: ThemeName) => void;
  notify: (message: string | null, action?: ToastAction) => void;
}

export const useUiStore = create<UiState>((set) => ({
  learnMoreBlock: null,
  learnMoreSystem: null,
  atlasOpen: false,
  aboutOpen: false,
  theme: savedTheme(),
  toast: null,
  toastAction: null,
  openLearnMore: (blockId) => set({ learnMoreBlock: blockId, learnMoreSystem: null }),
  openLearnMoreSystem: (system) => set({ learnMoreSystem: system, learnMoreBlock: null }),
  closeLearnMore: () => set({ learnMoreBlock: null, learnMoreSystem: null }),
  setAtlas: (open) => set({ atlasOpen: open }),
  setAbout: (open) => set({ aboutOpen: open }),
  setTheme: (theme) => {
    applyTheme(theme);
    set({ theme });
  },
  notify: (message, action) => set({ toast: message, toastAction: action ?? null }),
}));
