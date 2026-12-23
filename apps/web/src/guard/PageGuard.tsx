/**
 * The last guard, around the whole app (ADR 0051): what a visitor sees instead of a blank
 * page. The engine may still be playing in its own thread with no Stop button on the page, so
 * the first button is Stop; then a way to keep the patch, and a way back.
 *
 * It uses as little of the app as it can: its styles are written here (with a colour for each
 * token, in case the stylesheet is what failed).
 */

import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { stop, useAudioStore } from "../audio/engineBridge.ts";
import { defaultPatch, usePatchStore } from "../store/patchStore.ts";
import { Boundary } from "./Boundary.tsx";
import { crashNow } from "./crash.ts";
import { tg } from "./strings.ts";

/** Set by a crash, for this tab: a second one means that a reload did not help. */
const CRASHED_KEY = "chaotic-sound:crashed";

/** Was there a crash before this one in this tab? Null until this one is noted. */
let crashedBefore: boolean | null = null;

/** Note this crash (once: React may call this again for the same one). */
function noteCrash(): boolean {
  if (crashedBefore !== null) return crashedBefore;
  try {
    crashedBefore = sessionStorage.getItem(CRASHED_KEY) !== null;
    sessionStorage.setItem(CRASHED_KEY, "1");
  } catch {
    crashedBefore = false; // no storage in this browser: we cannot tell
  }
  return crashedBefore;
}

function downloadPatch(): void {
  const text = JSON.stringify(usePatchStore.getState().doc, null, 2);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  a.download = "patch.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Replace the saved patch by the first one, then open the page without its address flags. */
function startOver(): void {
  const { loads, load } = usePatchStore.getState();
  usePatchStore.subscribe((s) => {
    // The store saves the patch right after it announces it: leave one step later.
    if (s.loads !== loads) setTimeout(() => location.assign(location.pathname), 0);
  });
  load(defaultPatch());
}

const page: CSSProperties = {
  minHeight: "100dvh",
  display: "grid",
  placeItems: "center",
  padding: 24,
  background: "var(--bg, #090c0b)",
  color: "var(--ink, #dfe9e4)",
  font: "16px/1.5 var(--font-text, system-ui, sans-serif)",
};
const card: CSSProperties = {
  maxWidth: 520,
  padding: 32,
  border: "1px solid var(--line-strong, #5c6c67)",
  borderRadius: "var(--radius-lg, 12px)",
  background: "var(--panel, #111615)",
};
const title: CSSProperties = {
  margin: "0 0 12px",
  font: "400 20px/1.4 var(--font-display, sans-serif)",
};
const row: CSSProperties = { display: "flex", flexWrap: "wrap", gap: 12, marginTop: 24 };
const button: CSSProperties = {
  minHeight: 44,
  padding: "0 16px",
  border: "1px solid var(--line-strong, #5c6c67)",
  borderRadius: "var(--radius-md, 6px)",
  background: "var(--panel-raised, #18201e)",
  color: "inherit",
  font: "13px var(--font-ui, monospace)",
  cursor: "pointer",
};
const main: CSSProperties = {
  ...button,
  borderColor: "var(--accent, #ffb238)",
  background: "var(--accent, #ffb238)",
  color: "var(--accent-ink, #1a1203)",
};

function CrashPage(): ReactNode {
  const playing = useAudioStore((s) => s.playing);
  const [again, setAgain] = useState(false);
  const first = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setAgain(noteCrash());
    // The old focus is gone: give it to the first button. A screen reader reads the button
    // and the text that describes it.
    first.current?.querySelector("button")?.focus();
  }, []);
  return (
    <main style={page}>
      <div style={card}>
        <h1 style={title}>{tg.pageTitle}</h1>
        <p id="crash-text" style={{ margin: 0 }}>
          {playing ? tg.pagePlaying : tg.pageText}
        </p>
        <div ref={first} style={row}>
          {playing && (
            <button type="button" style={main} aria-describedby="crash-text" onClick={stop}>
              {tg.stop}
            </button>
          )}
          <button type="button" style={button} onClick={downloadPatch}>
            {tg.downloadPatch}
          </button>
          <button type="button" style={playing ? button : main} onClick={() => location.reload()}>
            {tg.reload}
          </button>
        </div>
        {again && (
          <>
            <p style={{ margin: "24px 0 0" }}>{tg.pageAgain}</p>
            <div style={{ ...row, marginTop: 12 }}>
              <button type="button" style={button} onClick={startOver}>
                {tg.startOver}
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

/** `?crash=page` waits for the sound, so that a test can check that Stop still stops it. */
function Fuse(): null {
  if (useAudioStore((s) => s.playing)) crashNow("page");
  return null;
}

export function PageGuard({ children }: { children: ReactNode }): ReactNode {
  return (
    <Boundary fallback={() => <CrashPage />}>
      <Fuse />
      {children}
    </Boundary>
  );
}
