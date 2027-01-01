/**
 * The Stage view (loaded lazily by StageSlot.tsx): the 3D scene of every voice's orbit, a
 * heads-up display (play/stop, elapsed time, master scope, labels, full screen, exit), and
 * the Stage's keys. See ADR 0024 and stage/strings.ts for the keys.
 *
 * Keys are caught in the "capture" phase on the window, which runs before any other
 * listener: the Stage handles its own keys and stops the rest from reaching the editor
 * behind it (Delete must not delete a box nobody can see). Space is let through, so the
 * app's global Space still plays and stops.
 */

import { type ReactNode, useEffect, useState } from "react";
import { useAudioStore } from "../audio/engineBridge.ts";
import { chooseQuality, type QualityChoice, useQuality } from "../graphics/quality.ts";
import { PadIcon } from "../pad/PadIcon.tsx";
import { openPad, usePadAllowed } from "../pad/padView.ts";
import { pt } from "../pad/strings.ts";
import { togglePlay } from "../Toolbar.tsx";
import { useCoarse } from "../touch/layout.ts";
import { formatElapsed } from "../ui/format.ts";
import { Scope } from "./Scope.tsx";
import { StageScene } from "./StageScene.tsx";
import { typingIn } from "./StageSlot.tsx";
import { useStageStore } from "./stageStore.ts";
import { ts } from "./strings.ts";
import { useStageFeed } from "./useStageFeed.ts";
import "./stage.css";

/** The pointer and the display hide after this long without movement (ms). */
const IDLE_MS = 3000;

/** Is the Stage (and not just the page) in the browser's full screen? */
function useFullscreen(el: HTMLElement | null): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const update = (): void => setOn(el !== null && document.fullscreenElement === el);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, [el]);
  return on;
}

function toggleFullscreen(el: HTMLElement | null): void {
  if (!el) return;
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  else void el.requestFullscreen?.().catch(() => {});
}

/** True after IDLE_MS without pointer or key activity; any movement wakes it. */
function useIdle(el: HTMLElement | null): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!el) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const wake = (): void => {
      setIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), IDLE_MS);
    };
    wake();
    const events = ["pointermove", "pointerdown", "wheel", "keydown"] as const;
    for (const ev of events) window.addEventListener(ev, wake, { passive: true });
    return () => {
      clearTimeout(timer);
      for (const ev of events) window.removeEventListener(ev, wake);
    };
  }, [el]);
  return idle;
}

function close(): void {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  useStageStore.getState().setOpen(false);
  // Give the keyboard back to the button that opened the Stage.
  requestAnimationFrame(() => document.querySelector<HTMLElement>(".stage-button")?.focus());
}

/** From watching to playing: the same scene, with the pad in front of it (ADR 0053). */
function toPad(): void {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  useStageStore.getState().setOpen(false);
  openPad();
}

/** Auto / Full / Light: how richly to draw (graphics/quality.ts, ADR 0048). */
function DrawingChoice(): ReactNode {
  const choice = useQuality((s) => s.choice);
  return (
    <label className="stage-drawing" title={ts.drawingHint}>
      <span className="stage-drawing-word">{ts.drawing}</span>
      <select value={choice} onChange={(e) => chooseQuality(e.target.value as QualityChoice)}>
        <option value="auto">{ts.drawAuto}</option>
        <option value="full">{ts.drawFull}</option>
        <option value="light">{ts.drawLight}</option>
      </select>
    </label>
  );
}

export function Stage(): ReactNode {
  const coarse = useCoarse(); // a touch screen: the hints speak of fingers, not keys
  const padAllowed = usePadAllowed();
  const clean = useStageStore((s) => s.clean);
  const focus = useStageStore((s) => s.focus);
  const { scene, focused, letters } = useStageFeed(focus, !clean);
  const voices = scene.voices;
  const playing = useAudioStore((s) => s.playing);
  const seconds = useAudioStore((s) => s.seconds);
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const fullscreen = useFullscreen(root);
  const idle = useIdle(root);

  // Take the keyboard focus away from the editor behind.
  useEffect(() => root?.focus(), [root]);

  // The Stage's keys (capture phase: before the editor sees them).
  const voiceCount = voices.length;
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.metaKey || e.ctrlKey || e.altKey) return; // shortcuts such as undo still work
      if (typingIn(e.target)) return;
      const k = e.key;
      const stage = useStageStore.getState();
      let handled = true;
      if (k === "Escape" || k === "s" || k === "S") close();
      else if (k === "h" || k === "H") stage.toggleClean();
      else if (k === "f" || k === "F") toggleFullscreen(root);
      else if ((k === "p" || k === "P") && padAllowed) toPad();
      else if (k === "ArrowRight") stage.stepFocus(1, voiceCount);
      else if (k === "ArrowLeft") stage.stepFocus(-1, voiceCount);
      else handled = false;
      if (handled) e.preventDefault();
      // Let Space (play/stop), Tab and Enter (the display's buttons) through; stop the rest.
      if (k !== " " && k !== "Tab" && k !== "Enter") e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [root, voiceCount, padAllowed]);

  const focusLabel =
    focused >= 0
      ? `${focused + 1} / ${voices.length} · ${letters?.get(voices[focused]!.id) ?? voices[focused]!.id}`
      : ts.focusAll;

  return (
    <section
      ref={setRoot}
      className={`stage${idle ? " stage-idle" : ""}${clean ? " stage-clean" : ""}`}
      aria-label={ts.region}
      tabIndex={-1}
      data-playing={playing ? "" : undefined}
    >
      {voices.length > 0 && <StageScene {...scene} />}

      {voices.length === 0 ? (
        <div className="stage-message">
          <p className="stage-message-title">{ts.empty}</p>
          <p>{ts.emptyMore}</p>
        </div>
      ) : (
        !playing && (
          <div className="stage-hint">
            <p className="stage-hint-title">{coarse ? ts.hintPlayTouch : ts.hintPlay}</p>
            <p>{coarse ? ts.hintTouch : ts.hintKeys}</p>
          </div>
        )
      )}

      <div className="stage-hud" hidden={clean}>
        <button
          type="button"
          className="stage-hud-button stage-play"
          aria-label={playing ? ts.stop : ts.play}
          title={playing ? ts.stop : ts.play}
          onClick={togglePlay}
        >
          {playing ? "■" : "▶"}
        </button>
        <span role="timer" className="stage-elapsed" aria-label={ts.elapsed}>
          {formatElapsed(seconds)}
        </span>
        <Scope label={ts.scope} />
        {voices.length > 1 && (
          <span className="stage-focus" title={ts.focusHint}>
            {focusLabel}
          </span>
        )}
        <span className="stage-hud-spacer" />
        {padAllowed && (
          <button
            type="button"
            className="stage-hud-button"
            aria-label={pt.button}
            title={ts.padTitle}
            onClick={toPad}
          >
            <PadIcon size={18} />
          </button>
        )}
        <DrawingChoice />
        <button
          type="button"
          className="stage-hud-button"
          aria-label={ts.labelsOn}
          title={ts.labelsOn}
          onClick={() => useStageStore.getState().toggleClean()}
        >
          H
        </button>
        <button
          type="button"
          className="stage-hud-button"
          aria-label={fullscreen ? ts.exitFullscreen : ts.fullscreen}
          aria-pressed={fullscreen}
          title={fullscreen ? ts.exitFullscreen : ts.fullscreen}
          onClick={() => toggleFullscreen(root)}
        >
          {fullscreen ? "⤡" : "⤢"}
        </button>
        <button
          type="button"
          className="stage-hud-button"
          aria-label={ts.exit}
          title={ts.exit}
          onClick={close}
        >
          ×
        </button>
      </div>
    </section>
  );
}
