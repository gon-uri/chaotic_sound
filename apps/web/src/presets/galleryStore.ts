/**
 * Is the preset gallery open? A tiny Zustand store (a shared piece of state that components
 * subscribe to; like a module-level variable that re-renders its readers when it changes).
 */

import { create } from "zustand";

interface GalleryState {
  open: boolean;
  setOpen: (open: boolean) => void;
}

export const useGalleryStore = create<GalleryState>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));
