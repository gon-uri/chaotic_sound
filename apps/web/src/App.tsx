import { ReactFlowProvider } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { lazy, type ReactNode, Suspense, useEffect } from "react";
import { useAudioStore } from "./audio/engineBridge.ts";
import { Canvas } from "./Canvas.tsx";
import { useEditorStore } from "./editor/editorStore.ts";
import { useEditorKeys } from "./editor/useEditorKeys.ts";
import { LessonSlot } from "./lessons/LessonSlot.tsx";
import { installKeyPlayer } from "./play/keyPlayer.ts";
import { arm, usePlayStore } from "./play/performer.ts";
import { StageSlot } from "./stage/StageSlot.tsx";
import { SYSTEM_NAMES } from "./store/catalog.ts";
import { anyOverlayOpen } from "./store/overlays.ts";
import { usePatchStore } from "./store/patchStore.ts";
import { ks, systemLabel } from "./store/strings.ts";
import { useUiStore } from "./store/uiStore.ts";
import { t } from "./strings.ts";
import { Toolbar } from "./Toolbar.tsx";
import { TeachSlot } from "./teach/TeachSlot.tsx";
import { TouchLayer } from "./touch/TouchLayer.tsx";
import { midiToNote } from "./ui/notes.ts";
import { SystemsGate } from "./ui/SystemPending.tsx";
import { Toasts } from "./ui/Toasts.tsx";
import { WelcomeSlot } from "./welcome/Welcome.tsx";

// Parts that are not needed for the first paint load when first opened (ADR 0028): the
// quick-add palette and the About dialog. `lazy` + a dynamic `import()` put each in a file
// of its own; <Suspense> shows nothing until it arrives (a few milliseconds).
const QuickAdd = lazy(() => import("./editor/QuickAdd.tsx").then((m) => ({ default: m.QuickAdd })));
const About = lazy(() => import("./About.tsx").then((m) => ({ default: m.About })));

function QuickAddSlot(): ReactNode {
  const open = useEditorStore((s) => s.palette !== null);
  return open ? (
    <Suspense fallback={null}>
      <QuickAdd />
    </Suspense>
  ) : null;
}

function AboutSlot(): ReactNode {
  const open = useUiStore((s) => s.aboutOpen);
  return open ? (
    <Suspense fallback={null}>
      <About />
    </Suspense>
  ) : null;
}

// The Learn-more page pulls in Three.js, KaTeX and Markdown: load it only when opened.
// A reader in another language also gets the fact cards' words before the first draw.
const loadLearnMore = () => import("./learn/LearnMore.tsx");
const LearnMore = lazy(() =>
  loadLearnMore().then(async (m) => {
    await m.loadLocalFacts();
    return { default: m.LearnMore };
  }),
);

// Dev only: `?fakeprobes` in the address feeds the displays with simulated probe frames
// (see ui/dev/fakeProbes.ts). The import is dynamic, so normal visits never load it.
if (new URLSearchParams(globalThis.location?.search ?? "").has("fakeprobes")) {
  void import("./ui/dev/fakeProbes.ts").then((m) => m.startFakeProbes());
}

/**
 * While a Keyboard box is armed, the status bar says so: the letters play notes now, not
 * shortcuts. Pressing it (or Esc) disarms.
 */
function ArmedIndicator(): ReactNode {
  const armed = usePlayStore((s) => s.armed);
  const octave = usePlayStore((s) => s.octave);
  if (armed === null) return null;
  return (
    <button
      type="button"
      className="armed-indicator"
      title={t.armedStatusTitle}
      aria-label={`${t.keysArmed}: ${t.armedStatus(armed, midiToNote(12 * (octave + 1)))}`}
      onClick={() => arm(null)}
    >
      <span className="armed-dot" aria-hidden="true" />
      {t.armedStatus(armed, midiToNote(12 * (octave + 1)))}
    </button>
  );
}

/**
 * While a change waits for a system's tables (a preset, a share link, a box switched to
 * another system: ADR 0032), the status bar says so: "Loading Aizawa…".
 */
function WaitingNote(): ReactNode {
  const waiting = usePatchStore((s) => s.waitingFor.join(","));
  if (waiting === "") return null;
  const names = waiting.split(",").map(systemLabel);
  return (
    <span className="status-waiting" role="status">
      {ks.loading(names.join(", "))}
    </span>
  );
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
      <span className={playing ? undefined : "status-hint"}>
        {playing ? `${sampleRate ?? ""} ${t.sampleRate}` : t.audioStartHint}
      </span>
      <span className="status-sep" aria-hidden="true">
        ·
      </span>
      <span className="status-counts">
        {boxes} {t.statusBoxes} · {cables} {t.statusCables}
      </span>
      <ArmedIndicator />
      <WaitingNote />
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
  // It shows any system (the Atlas shows them all): it opens once every system's tables
  // are here (ADR 0032). Its code downloads at the same time (an import runs only once).
  if (!open) return null;
  void loadLearnMore().catch(() => undefined); // a failure shows when <LearnMore> renders
  const close = (): void => {
    useUiStore.getState().closeLearnMore();
    useUiStore.getState().setAtlas(false);
  };
  return (
    <SystemsGate
      names={SYSTEM_NAMES}
      frame={(message) => (
        <div className="modal-backdrop systems-wait">
          {message}
          <button type="button" className="lx-button" onClick={close}>
            {t.close}
          </button>
        </div>
      )}
    >
      <Suspense fallback={<div className="modal-backdrop" />}>
        <LearnMore />
      </Suspense>
    </SystemsGate>
  );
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
  // The armed Keyboard box's keys (play/keyPlayer.ts): before every other key listener.
  useEffect(() => installKeyPlayer(), []);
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
        <TouchLayer />
        <QuickAddSlot />
        <LearnMoreSlot />
        <AboutSlot />
        <StageSlot />
        <LessonSlot />
        <TeachSlot />
        <WelcomeSlot />
      </div>
    </ReactFlowProvider>
  );
}
