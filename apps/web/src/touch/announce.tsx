/**
 * Spoken announcements for screen readers: one hidden *live region* for the whole app.
 *
 * A live region (`role="status"`, which implies `aria-live="polite"`) is an element whose
 * text a screen reader reads aloud when it changes, after what it is reading now. We use it
 * for things that happen away from the focus: the patch started or stopped, a preset loaded,
 * a cable was made by tap or by the Connect-to menu. Errors already have their own
 * (`role="alert"`, ui/Toasts.tsx). Live values (meters, lamps) are never announced: they
 * change 30 times a second.
 */

import { type ReactNode, useEffect } from "react";
import { create } from "zustand";
import { useAudioStore } from "../audio/engineBridge.ts";
import { tt } from "./strings.ts";

const useAnnounceStore = create<{ text: string; n: number }>(() => ({ text: "", n: 0 }));

/** Say `text` (politely: after what the screen reader is saying now). */
export function announce(text: string): void {
  useAnnounceStore.setState((s) => ({ text, n: s.n + 1 }));
}

export function Announcer(): ReactNode {
  const text = useAnnounceStore((s) => s.text);
  const n = useAnnounceStore((s) => s.n);
  // Play state: announced on change only (not on the first render).
  useEffect(
    () =>
      useAudioStore.subscribe((s, prev) => {
        if (s.playing !== prev.playing) announce(s.playing ? tt.playing : tt.stopped);
      }),
    [],
  );
  return (
    <div className="sr-only" role="status">
      {/* The key makes the same sentence twice in a row a new node, so it is read again. */}
      <span key={n}>{text}</span>
    </div>
  );
}
