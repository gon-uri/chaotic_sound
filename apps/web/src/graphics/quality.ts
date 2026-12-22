/**
 * How richly the page may draw (batch 5, ADR 0048): "full", or "light" for a computer without
 * a good graphics card. Everything that costs drawing time asks `useQuality` (in React) or
 * `lightDrawing()` (inside an animation frame).
 *
 * `choice` is what the visitor wants ("auto" lets the app measure); `level` is what is used.
 */

import { create } from "zustand";

export type QualityLevel = "full" | "light";
export type QualityChoice = "auto" | QualityLevel;

export interface QualityState {
  level: QualityLevel;
  choice: QualityChoice;
}

export const useQuality = create<QualityState>(() => ({ level: "full", choice: "auto" }));

/** True when the page should draw lightly now. */
export const lightDrawing = (): boolean => useQuality.getState().level === "light";
