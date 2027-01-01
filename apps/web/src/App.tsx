import { ReactFlowProvider } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { lazy, type ReactNode, Suspense, useEffect } from "react";
import { useAudioStore } from "./audio/engineBridge.ts";
import { Canvas } from "./Canvas.tsx";
import { useEditorStore } from "./editor/editorStore.ts";
import { useEditorKeys } from "./editor/useEditorKeys.ts";
import { startWorkNotices } from "./editor/workNotices.ts";
import { SlotGuard } from "./guard/SlotGuard.tsx";
import { LessonSlot } from "./lessons/LessonSlot.tsx";
import { useLessonStore } from "./lessons/lessonStore.ts";
import { NowPlaying } from "./nowplaying/NowPlaying.tsx";
import { PadSlot } from "./pad/PadSlot.tsx";
import { closePad, usePadView } from "./pad/padView.ts";
import { installKeyPlayer } from "./play/keyPlayer.ts";
import { arm, usePlayStore } from "./play/performer.ts";
import { useGalleryStore } from "./presets/galleryStore.ts";
import { StageSlot } from "./stage/StageSlot.tsx";
import { useStageStore } from "./stage/stageStore.ts";
import { anyOverlayOpen } from "./store/overlays.ts";
import { usePatchStore } from "./store/patchStore.ts";
import { ks, systemLabel } from "./store/strings.ts";
import { useUiStore } from "./store/uiStore.ts";
import { t } from "./strings.ts";
import { Toolbar } from "./Toolbar.tsx";
import { useCurtainStore } from "./teach/curtain.ts";
import { closeTeach, TeachSlot, useTeachStore } from "./teach/TeachSlot.tsx";
import { TouchLayer } from "./touch/TouchLayer.tsx";
import { midiToNote } from "./ui/notes.ts";
import { Toasts } from "./ui/Toasts.tsx";
import { WelcomeSlot } from "./welcome/Welcome.tsx";
import { useWelcomeStore } from "./welcome/welcomeStore.ts";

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

const useLearnOpen = (): boolean =>
  useUiStore((s) => s.learnMoreBlock !== null || s.learnMoreSystem !== null || s.atlasOpen);

function closeLearn(): void {
  useUiStore.getState().closeLearnMore();
  useUiStore.getState().setAtlas(false);
}

function LearnMoreSlot(): ReactNode {
  // One lazy chunk serves the Learn-more page (from a box or by system) and the Atlas. It
  // downloads the tables of the system it shows, and nothing else (ADR 0034).
  const open = useLearnOpen();
  if (!open) return null;
  return (
    <Suspense fallback={<div className="modal-backdrop" />}>
      <LearnMore />
    </Suspense>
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
  // "Your patch is one Undo away", and a saved patch that could not be read (ADR 0049).
  useEffect(() => startWorkNotices(), []);
  return null;
}

/**
 * Everything that opens over the editor, each part in a guard of its own (ADR 0051): a fault
 * in one closes that one, and the editor and the sound go on.
 */
function Overlays(): ReactNode {
  const palette = useEditorStore((s) => s.palette !== null);
  const learn = useLearnOpen();
  const about = useUiStore((s) => s.aboutOpen);
  const stage = useStageStore((s) => s.open);
  const pad = usePadView((s) => s.open);
  const lesson = useLessonStore((s) => s.active !== null);
  const teach = useTeachStore((s) => s.open);
  const welcome = useWelcomeStore((s) => s.open);
  const gallery = useGalleryStore((s) => s.open);
  return (
    <>
      <SlotGuard name="nowPlaying">
        <NowPlaying />
      </SlotGuard>
      <SlotGuard name="touch">
        <TouchLayer />
      </SlotGuard>
      <SlotGuard
        name="quickAdd"
        open={palette}
        close={() => useEditorStore.getState().closePalette()}
      >
        <QuickAddSlot />
      </SlotGuard>
      <SlotGuard name="learn" open={learn} close={closeLearn}>
        <LearnMoreSlot />
      </SlotGuard>
      <SlotGuard name="about" open={about} close={() => useUiStore.getState().setAbout(false)}>
        <AboutSlot />
      </SlotGuard>
      <SlotGuard name="stage" open={stage} close={() => useStageStore.getState().setOpen(false)}>
        <StageSlot />
      </SlotGuard>
      <SlotGuard name="pad" open={pad} close={closePad}>
        <PadSlot />
      </SlotGuard>
      <SlotGuard name="lesson" open={lesson} close={() => useLessonStore.getState().leave()}>
        <LessonSlot />
      </SlotGuard>
      <SlotGuard
        name="teach"
        open={teach}
        close={() => {
          closeTeach();
          useCurtainStore.getState().lift(false); // its bar lives in this slot
        }}
      >
        <TeachSlot />
      </SlotGuard>
      <SlotGuard
        name={gallery ? "gallery" : "welcome"}
        open={welcome || gallery}
        close={() => {
          useWelcomeStore.getState().close();
          useGalleryStore.getState().setOpen(false);
        }}
      >
        <WelcomeSlot />
      </SlotGuard>
    </>
  );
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
        <Overlays />
      </div>
    </ReactFlowProvider>
  );
}
