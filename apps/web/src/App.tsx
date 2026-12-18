import { ReactFlowProvider } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { lazy, type ReactNode, Suspense } from "react";
import { About } from "./About.tsx";
import { useAudioStore } from "./audio/engineBridge.ts";
import { Canvas } from "./Canvas.tsx";
import { QuickAdd } from "./editor/QuickAdd.tsx";
import { useEditorKeys } from "./editor/useEditorKeys.ts";
import { StageSlot } from "./stage/StageSlot.tsx";
import { anyOverlayOpen } from "./store/overlays.ts";
import { usePatchStore } from "./store/patchStore.ts";
import { useUiStore } from "./store/uiStore.ts";
import { t } from "./strings.ts";
import { Toolbar } from "./Toolbar.tsx";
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

/**
 * Does something other than the editor have the keyboard? An overlay that registered with
 * `setOverlayOpen` (the welcome, the palette, a dialog…), or a page of the app.
 */
function keyboardTaken(): boolean {
  if (anyOverlayOpen()) return true;
  const ui = useUiStore.getState();
  return ui.aboutOpen || ui.atlasOpen || ui.learnMoreBlock !== null || ui.learnMoreSystem !== null;
}

/**
 * The editor's keyboard shortcuts and clipboard (editor/useEditorKeys.ts). A component of
 * its own because it needs React Flow's helpers, which work only inside <ReactFlowProvider>.
 */
function EditorKeys(): ReactNode {
  useEditorKeys(keyboardTaken);
  return null;
}

export function App(): ReactNode {
  const playing = useAudioStore((s) => s.playing);
  return (
    <ReactFlowProvider>
      {/* data-playing lets CSS animate the cables only while the patch plays. */}
      <div className="app" data-playing={playing ? "" : undefined}>
        <EditorKeys />
        <Toolbar />
        <main className="canvas">
          <Canvas />
        </main>
        <StatusBar />
        <Toasts />
        <QuickAdd />
        <LearnMoreSlot />
        <About />
        <StageSlot />
        <WelcomeSlot />
      </div>
    </ReactFlowProvider>
  );
}
