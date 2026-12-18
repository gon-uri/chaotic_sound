/**
 * The first-run overlays (improvement 1.5). A slot: App.tsx renders `<WelcomeSlot />` once,
 * above everything else. It holds the two overlays of the first run:
 * - the welcome a visitor sees on arrival (welcomeStore.ts says when);
 * - the preset gallery (opened from the welcome or the File menu).
 *
 * Both are lazy chunks: their code downloads only when they open, so the editor itself
 * starts as fast as before. `lazy(() => import(...))` is React's way to load a component on
 * first use; `<Suspense>` shows its fallback (nothing here) while the chunk downloads.
 */

import { lazy, type ReactNode, Suspense } from "react";
import { useGalleryStore } from "../presets/galleryStore.ts";
import { useWelcomeStore } from "./welcomeStore.ts";

const WelcomeScreen = lazy(() =>
  import("./WelcomeScreen.tsx").then((m) => ({ default: m.WelcomeScreen })),
);
const Gallery = lazy(() => import("../presets/Gallery.tsx").then((m) => ({ default: m.Gallery })));

export function WelcomeSlot(): ReactNode {
  const welcome = useWelcomeStore((s) => s.open);
  const gallery = useGalleryStore((s) => s.open);
  return (
    <Suspense fallback={null}>
      {welcome && <WelcomeScreen />}
      {gallery && <Gallery />}
    </Suspense>
  );
}
