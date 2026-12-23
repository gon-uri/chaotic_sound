/**
 * The now-playing card's slot (ADR 0050). App.tsx renders it once. This file is part of the
 * first load, so it only decides whether there is a card, and listens for the keys [ and ];
 * the card itself (with the list of presets) is a lazy chunk.
 */

import { lazy, type ReactNode, Suspense, useEffect } from "react";
import { isKeyedControl } from "../editor/shortcuts.ts";
import { useLessonStore } from "../lessons/lessonStore.ts";
import { usePlayStore } from "../play/performer.ts";
import { anyOverlayOpen } from "../store/overlays.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { useUiStore } from "../store/uiStore.ts";
import { useCurtainStore } from "../teach/curtain.ts";

const Card = lazy(() => import("./Card.tsx").then((m) => ({ default: m.Card })));

/** Something else has the keyboard: a dialog, a page, a text field, or the piano's keys. */
function keysTaken(e: KeyboardEvent): boolean {
  const ui = useUiStore.getState();
  return (
    e.defaultPrevented ||
    e.repeat ||
    e.metaKey ||
    // Many keyboards type [ with AltGr, which Windows reports as Ctrl + Alt: that is allowed.
    (e.ctrlKey && !e.altKey) ||
    isKeyedControl(e.target) ||
    anyOverlayOpen() ||
    ui.aboutOpen ||
    ui.atlasOpen ||
    ui.learnMoreBlock !== null ||
    ui.learnMoreSystem !== null ||
    usePlayStore.getState().armed !== null ||
    useLessonStore.getState().active !== null
  );
}

export function NowPlaying(): ReactNode {
  const id = usePatchStore((s) => (s.source?.kind === "preset" ? (s.source.id ?? null) : null));
  const lesson = useLessonStore((s) => s.active !== null);
  // Under the curtain (a class guessing by ear) the card would give the answer away.
  const curtain = useCurtainStore((s) => s.phase !== "up");

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.key !== "[" && e.key !== "]") || keysTaken(e)) return;
      e.preventDefault();
      const step = e.key === "[" ? "previous" : "next";
      void import("./go.ts").then((m) => m.go(step));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (id === null || lesson || curtain) return null;
  return (
    <Suspense fallback={null}>
      <Card id={id} />
    </Suspense>
  );
}
