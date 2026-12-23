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

import { defaultParam, getSystem } from "@chaotic-sound/engine";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useAudioStore } from "../audio/engineBridge.ts";
import { getProbe, onProbeFrame } from "../audio/probes.ts";
import { chooseQuality, type QualityChoice, useQuality } from "../graphics/quality.ts";
import { useReducedMotion, useTokens } from "../learn/look.ts";
import { isKnownSystem } from "../store/catalog.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { togglePlay } from "../Toolbar.tsx";
import { curtainLetters, useCurtainStore } from "../teach/curtain.ts";
import { useCoarse } from "../touch/layout.ts";
import { formatElapsed } from "../ui/format.ts";
import { gateLinks } from "./gateLinks.ts";
import { type Cell, layoutWithRing, ringOf } from "./layout.ts";
import { syncPairs } from "./links.ts";
import { Scope } from "./Scope.tsx";
import { type BoxPlace, StageScene } from "./StageScene.tsx";
import { typingIn } from "./StageSlot.tsx";
import { useStageStore } from "./stageStore.ts";
import { ts } from "./strings.ts";
import { labelParts, stageVoices } from "./voices.ts";
import "./stage.css";
import { systemName as localSystemName } from "../i18n/strings.ts";

/** The pointer and the display hide after this long without movement (ms). */
const IDLE_MS = 3000;

function systemName(name: string): string {
  try {
    return localSystemName(getSystem(name));
  } catch {
    return name;
  }
}

/**
 * The ids of boxes whose probe has carried a trail since the Stage opened. A new Set is
 * made each time an id joins, so React sees the change and recomputes the voices.
 */
function useTrailIds(): ReadonlySet<string> {
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(
    () =>
      onProbeFrame(() => {
        const blocks = usePatchStore.getState().doc.blocks;
        const fresh = blocks.filter((b) => getProbe(b.id)?.trail).map((b) => b.id);
        setSeen((old) => (fresh.every((id) => old.has(id)) ? old : new Set([...old, ...fresh])));
      }),
    [],
  );
  return seen;
}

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

/** Where every box of the editor is on the screen now, by its id (React Flow's `data-id`). */
function boxPlaces(): Map<string, BoxPlace> {
  const places = new Map<string, BoxPlace>();
  for (const el of document.querySelectorAll<HTMLElement>(".react-flow__node[data-id]")) {
    const r = el.getBoundingClientRect();
    const place = { x: r.left + r.width / 2, y: r.top + r.height / 2, width: r.width };
    if (r.width > 0) places.set(el.dataset.id ?? "", place);
  }
  return places;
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
  const tokens = useTokens();
  const reduced = useReducedMotion();
  const clean = useStageStore((s) => s.clean);
  const focus = useStageStore((s) => s.focus);
  const doc = usePatchStore((s) => s.doc);
  const playing = useAudioStore((s) => s.playing);
  const seconds = useAudioStore((s) => s.seconds);
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const fullscreen = useFullscreen(root);
  const idle = useIdle(root);
  const seen = useTrailIds();
  // Under the curtain (teach/curtain.ts) a voice is named by its cover's letter only.
  const curtain = useCurtainStore((s) => s.phase === "down");
  const pins = useCurtainStore((s) => s.pins);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });

  const voices = useMemo(
    () =>
      stageVoices(
        doc,
        (id) => seen.has(id),
        isKnownSystem,
        (type, name) => defaultParam(type as never, name),
      ),
    [doc, seen],
  );
  const focused = focus >= 0 && focus < voices.length ? focus : -1;
  // Leader → follower pairs, drawn as links that brighten with the lock (StageScene.tsx).
  // Under the curtain no wiring is drawn (ADR 0035): no links, no ring, no arcs.
  const pairs = useMemo(() => (curtain ? [] : syncPairs(doc)), [doc, curtain]);

  // The layout: every voice, or just the one in focus.
  const aspect = size.w / Math.max(1, size.h);
  const ring = useMemo(() => ringOf(pairs), [pairs]);
  const layout = useMemo(
    () =>
      focused >= 0
        ? layoutWithRing(["one"], [], aspect)
        : layoutWithRing(
            voices.map((v) => v.id),
            ring,
            aspect,
          ),
    [focused, voices, ring, aspect],
  );
  // Gate → voice pairs: arcs that throw a spark at each gate (Sparks.tsx).
  const gates = useMemo(() => (curtain ? [] : gateLinks(doc)), [doc, curtain]);
  // Read once, on the first render, while the editor behind still has its boxes in place.
  const [boxes] = useState(boxPlaces);
  const cells: (Cell | null)[] = voices.map((_, i) =>
    focused >= 0 ? (i === focused ? layout.cells[0]! : null) : layout.cells[i]!,
  );
  // Many small orbits: the short system id ("rikitake") keeps the labels apart.
  const nameOf = voices.length > 8 ? (id: string) => id : systemName;
  const letters = curtain
    ? curtainLetters(
        doc.blocks.map((b) => b.id),
        pins,
      )
    : null;
  const labels = voices.map((v) =>
    clean ? null : letters !== null ? (letters.get(v.id) ?? "?") : labelParts(v, nameOf),
  );

  useEffect(() => {
    const onResize = (): void => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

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
      else if (k === "ArrowRight") stage.stepFocus(1, voiceCount);
      else if (k === "ArrowLeft") stage.stepFocus(-1, voiceCount);
      else handled = false;
      if (handled) e.preventDefault();
      // Let Space (play/stop), Tab and Enter (the display's buttons) through; stop the rest.
      if (k !== " " && k !== "Tab" && k !== "Enter") e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [root, voiceCount]);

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
      {voices.length > 0 && (
        <StageScene
          voices={voices}
          cells={cells}
          layout={layout}
          labels={labels}
          pairs={pairs}
          gates={gates}
          boxes={boxes}
          tokens={tokens}
          reduced={reduced}
        />
      )}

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
