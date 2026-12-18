import { ReactFlowProvider } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { lazy, type ReactNode, Suspense, useEffect } from "react";
import { About } from "./About.tsx";
import { useAudioStore } from "./audio/engineBridge.ts";
import { Canvas } from "./Canvas.tsx";
import { StageSlot } from "./stage/StageSlot.tsx";
import { anyOverlayOpen } from "./store/overlays.ts";
import { usePatchStore } from "./store/patchStore.ts";
import { useUiStore } from "./store/uiStore.ts";
import { t } from "./strings.ts";
import { Toolbar, togglePlay } from "./Toolbar.tsx";
import { Toasts } from "./ui/Toasts.tsx";
import { WelcomeSlot } from "./welcome/Welcome.tsx";

// The Learn-more page pulls in Three.js, KaTeX and Markdown: load it only when opened.
const LearnMore = lazy(() =>
  import("./learn/LearnMore.tsx").then((m) => ({ default: m.LearnMore })),
);

// Dev only: `?fakeprobes` in the address feeds the displays with simulated probe frames
// (see ui/dev/fakeProbes.ts). The import is dynamic, so normal visits never load it.
if (new URLSearchParams(globalThis.location?.search ?? "").has("fakeprobes")) {
  void import("./ui/dev/fakeProbes.ts").then((m) => m.startFakeProbes());
}

function StatusBar(): ReactNode {
  const playing = useAudioStore((s) => s.playing);
  const sampleRate = useAudioStore((s) => s.sampleRate);
  const boxes = usePatchStore((s) => s.doc.blocks.length);
  const cables = usePatchStore((s) => s.doc.cables.length);
  const setAbout = useUiStore((s) => s.setAbout);
  return (
    <footer className="statusbar">
      <span className={`status-led${playing ? " on" : ""}`} aria-hidden="true" />
      <span>{playing ? `${sampleRate ?? ""} ${t.sampleRate}` : t.audioStartHint}</span>
      <span className="status-sep" aria-hidden="true">
        ·
      </span>
      <span>
        {boxes} {t.statusBoxes} · {cables} {t.statusCables}
      </span>
      <span className="spacer" />
      <button type="button" className="about-link" onClick={() => setAbout(true)}>
        © Gonzalo Uribarri · AGPL-3.0 · {t.about}
      </button>
    </footer>
  );
}

function LearnMoreSlot(): ReactNode {
  // One lazy chunk serves the Learn-more page (from a box or by system) and the Atlas.
  const open = useUiStore(
    (s) => s.learnMoreBlock !== null || s.learnMoreSystem !== null || s.atlasOpen,
  );
  return open ? (
    <Suspense fallback={<div className="modal-backdrop" />}>
      <LearnMore />
    </Suspense>
  ) : null;
}

/** Is the keyboard focus in a place where the space bar types or presses something? */
function spaceIsTaken(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return (
    target.closest("input, textarea, select, button, [role='menuitem'], [role='radio']") !== null
  );
}

export function App(): ReactNode {
  const playing = useAudioStore((s) => s.playing);
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (anyOverlayOpen()) return; // an overlay (the welcome, a dialog…) has the keyboard
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") {
        if (spaceIsTaken(e.target) && (e.target as HTMLElement).tagName === "INPUT") return;
        e.preventDefault();
        if (e.shiftKey) usePatchStore.getState().redo();
        else usePatchStore.getState().undo();
      }
      if (e.key === " " && !mod && !e.repeat && !spaceIsTaken(e.target)) {
        const ui = useUiStore.getState();
        if (ui.aboutOpen || ui.atlasOpen || ui.learnMoreBlock || ui.learnMoreSystem) return;
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <ReactFlowProvider>
      {/* data-playing lets CSS animate the cables only while the patch plays. */}
      <div className="app" data-playing={playing ? "" : undefined}>
        <Toolbar />
        <main className="canvas">
          <Canvas />
        </main>
        <StatusBar />
        <Toasts />
        <LearnMoreSlot />
        <About />
        <StageSlot />
        <WelcomeSlot />
      </div>
    </ReactFlowProvider>
  );
}
