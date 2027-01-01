/**
 * The Play view (ADR 0053), loaded lazily by PadSlot.tsx: the whole screen is a pad that one
 * finger plays. Behind it the Stage's scene draws the live orbits; above it a bar with the
 * name of the sound and the way out; below it, by the thumbs, the switches, Home, Keep and
 * Play.
 *
 * What the finger does to the sound is in player.ts, which changes the running engine and not
 * the patch. Here is only what is seen and pressed.
 */

import { normalizePatch, type PatchDocument } from "@chaotic-sound/engine";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { togglePlay, useAudioStore } from "../audio/engineBridge.ts";
import { useRecorderStore } from "../audio/recorder.ts";
import { soundText } from "../nowplaying/browse.ts";
import { go } from "../nowplaying/go.ts";
import { ns } from "../nowplaying/strings.ts";
import { arm, usePlayStore } from "../play/performer.ts";
import { StageScene } from "../stage/StageScene.tsx";
import { useStageFeed } from "../stage/useStageFeed.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { t } from "../strings.ts";
import { formatElapsed } from "../ui/format.ts";
import { Glass } from "./Glass.tsx";
import { flip, onPadKey } from "./hands.ts";
import { Press } from "./Press.tsx";
import { closePad } from "./padView.ts";
import type { PadSpec } from "./plan.ts";
import { canKeep, goHome, keep, startPad, usePadStore } from "./player.ts";
import { presetOf } from "./presetOf.ts";
import { pt } from "./strings.ts";
import "../stage/stage.css";
import "./pad.css";

/** How long "Kept", with its way back, stays (ms). */
const KEPT_MS = 8000;

/** The live orbits, as on the Stage but without names: here the words are the pad's. */
function Scene(): ReactNode {
  const { scene } = useStageFeed(-1, false);
  return (
    // For the eye only: the pad above it says what there is to do.
    <div className="pad-scene" aria-hidden="true">
      {scene.voices.length > 0 && <StageScene {...scene} />}
    </div>
  );
}

/** The name of the sound: the preset's, marked once the patch is no longer the preset. */
function Title(): ReactNode {
  const preset = usePatchStore((s) => presetOf(s.doc, s.source));
  const original = useMemo(
    () => (preset === undefined ? "" : soundText(normalizePatch(preset.patch))),
    [preset],
  );
  const changed = usePatchStore((s) => preset !== undefined && soundText(s.doc) !== original);
  if (preset === undefined) return <h1 className="pad-title">{pt.yourPatch}</h1>;
  return (
    <h1 className={`pad-title${changed ? " changed" : ""}`}>
      {changed ? ns.changed(preset.title) : preset.title}
    </h1>
  );
}

/** R records here too (a recording holds what the hands do), so the view says that it runs. */
function RecordingLamp(): ReactNode {
  const on = useRecorderStore((s) => s.status === "recording");
  const seconds = useRecorderStore((s) => Math.floor(s.seconds));
  if (!on) return null;
  return (
    <span className="pad-recording" role="img" aria-label={pt.recording}>
      {formatElapsed(seconds)}
    </span>
  );
}

function TopBar(): ReactNode {
  return (
    <header className="pad-top">
      <button
        type="button"
        className="pad-button-plain"
        aria-label={pt.previous}
        title={pt.previousTitle}
        onClick={() => go("previous")}
      >
        <span aria-hidden="true">‹</span>
      </button>
      <Title />
      <button
        type="button"
        className="pad-button-plain"
        aria-label={pt.next}
        title={pt.nextTitle}
        onClick={() => go("next")}
      >
        <span aria-hidden="true">›</span>
      </button>
      <RecordingLamp />
      <button
        type="button"
        className="pad-button-plain pad-exit"
        aria-label={pt.exit}
        title={pt.exitTitle}
        onClick={closePad}
      >
        <span aria-hidden="true">×</span>
      </button>
    </header>
  );
}

function Switches({ pad }: { pad: PadSpec }): ReactNode {
  const lit = usePadStore((s) => s.lit);
  if (pad.switches.length === 0) return null;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a <fieldset> is for the fields of a form
    <div className="pad-switches" role="group" aria-label={pt.switches}>
      {pad.switches.map((sw, i) => (
        <Press
          key={sw.word}
          className="pad-switch"
          aria-pressed={lit[i] ?? false}
          aria-keyshortcuts={String(i + 1)}
          onPress={() => flip(i)}
        >
          <span className="pad-lamp" aria-hidden="true" />
          <span>{pt.words[sw.word]}</span>
          <span className="pad-key" aria-hidden="true">
            {i + 1}
          </span>
        </Press>
      ))}
    </div>
  );
}

/** Keep, in a place that stays reserved for it: nothing else moves when it comes and goes. */
function Keep({ onKept }: { onKept: () => void }): ReactNode {
  // A change of the patch ends in a new state of the pad too (player.ts), so this is current.
  const movedSome = usePadStore(canKeep);
  // While the next preset is being downloaded this is still the old pad: nothing to keep.
  const loading = usePatchStore((s) => s.waitingFor.length > 0);
  const possible = movedSome && !loading;
  /** The patch that was made by the last "Keep", for a while. */
  const [made, setMade] = useState<PatchDocument | null>(null);
  const doc = usePatchStore((s) => s.doc);
  // Not after an undo or another patch, nor while one is on its way: Undo would wait for it,
  // and then take back that one.
  const kept = made !== null && made === doc && !loading;
  useEffect(() => {
    if (made === null) return;
    const timer = setTimeout(() => setMade(null), KEPT_MS);
    return () => clearTimeout(timer);
  }, [made]);
  return (
    <div className="pad-keep">
      {possible && (
        <button
          type="button"
          className="pad-small"
          title={pt.keepTitle}
          onClick={() => {
            if (!keep()) return;
            setMade(usePatchStore.getState().doc);
            onKept();
          }}
        >
          {pt.keep}
        </button>
      )}
      <span className="pad-kept">
        {kept && !possible && (
          <span className="pad-kept-sign" aria-hidden="true">
            ✓
          </span>
        )}
        <span className="pad-kept-word" role="status">
          {kept && !possible && pt.kept}
        </span>
        {kept && !possible && (
          <button
            type="button"
            className="pad-small"
            onClick={() => {
              usePatchStore.getState().undo();
              onKept();
            }}
          >
            {t.undo}
          </button>
        )}
      </span>
    </div>
  );
}

/** A triangle with its centre of mass in the middle of a 24 × 24 field (as in the dock). */
const PLAY = "M7 3.5 L22 12 L7 20.5 Z";

function PlayButton(): ReactNode {
  const playing = useAudioStore((s) => s.playing);
  return (
    <Press
      className={`pad-play${playing ? " playing" : ""}`}
      aria-label={playing ? t.stop : t.play}
      onPress={togglePlay}
    >
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        {playing ? <rect x="5" y="5" width="14" height="14" rx="1.5" /> : <path d={PLAY} />}
      </svg>
    </Press>
  );
}

/** A patch without a knob that is free: say so, and show the way out. */
function NothingToMove(): ReactNode {
  return (
    <div className="pad-nothing">
      <p className="pad-hint-title">{pt.nothing}</p>
      <p>{pt.nothingMore}</p>
      <button type="button" className="pad-small" onClick={closePad}>
        {pt.back}
      </button>
    </div>
  );
}

/**
 * Esc also reaches the armed Keyboard box first (play/keyPlayer.ts), which takes it as "no
 * more letters". Here Esc means "leave the view", so the box is armed again.
 */
function leaveByKey(wasArmed: string | null): void {
  const { doc } = usePatchStore.getState();
  const there = doc.blocks.some((b) => b.id === wasArmed && b.type === "keyboard");
  if (there && usePlayStore.getState().armed === null) arm(wasArmed);
  closePad();
}

export function PlayView(): ReactNode {
  const root = useRef<HTMLElement>(null);
  const pad = usePadStore((s) => s.pad);
  const ready = usePatchStore((s) => s.ready);
  const playing = useAudioStore((s) => s.playing);

  useEffect(startPad, []);
  useEffect(() => root.current?.focus(), []);

  useEffect(() => {
    // The box that was armed last, before an Esc disarmed it.
    let armed = usePlayStore.getState().armed;
    const offArmed = usePlayStore.subscribe((s) => {
      if (s.armed !== null) armed = s.armed;
    });
    const onKey = (e: KeyboardEvent): void => onPadKey(e, () => leaveByKey(armed));
    // Copy, cut and paste would act on the boxes behind.
    const block = (e: Event): void => e.stopPropagation();
    const clipboard = ["copy", "cut", "paste"] as const;
    window.addEventListener("keydown", onKey, true);
    for (const name of clipboard) window.addEventListener(name, block, true);
    return () => {
      offArmed();
      window.removeEventListener("keydown", onKey, true);
      for (const name of clipboard) window.removeEventListener(name, block, true);
    };
  }, []);

  return (
    // The class "stage" gives the frame that both full-screen views share (stage-slot.css).
    <section
      ref={root}
      className="stage pad"
      aria-label={pt.region}
      tabIndex={-1}
      data-playing={playing ? "" : undefined}
    >
      <Scene />
      <TopBar />
      {pad !== null ? <Glass pad={pad} /> : ready ? <NothingToMove /> : <div />}
      <footer className="pad-bottom">
        {pad !== null && <Switches pad={pad} />}
        <div className="pad-tools">
          {pad !== null && (
            <>
              <Press
                className="pad-small"
                title={pt.homeTitle}
                aria-keyshortcuts="0"
                onPress={goHome}
              >
                <span className="pad-ring" aria-hidden="true" />
                {pt.home}
              </Press>
              <Keep onKept={() => root.current?.focus()} />
            </>
          )}
          <PlayButton />
        </div>
      </footer>
    </section>
  );
}
