/**
 * The lesson rail (a lazy chunk): the story at the side of the editor, while the patch stays
 * live and playable. It shows one step at a time with Back, Next and Leave, a progress line,
 * a ring around what the step points at, a live picture when the step has one, and a clear
 * "done" moment when the learner has done what the step asks. The logic is in player.ts and
 * conditions.ts; this file connects it to the stores and draws it.
 *
 * The rail does not take the keyboard (it does not register in store/overlays.ts): the
 * learner keeps using the editor, its shortcuts and its knobs while a lesson runs.
 */

import { getViewportForBounds, useReactFlow, type Viewport } from "@xyflow/react";
import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useAudioStore } from "../audio/engineBridge.ts";
import { getProbe } from "../audio/probes.ts";
import { useReducedMotion } from "../learn/look.ts";
import { usePlayStore } from "../play/performer.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { useCurtainStore } from "../teach/curtain.ts";
import { LESSON_LIST, lessonMeta } from "./catalog.ts";
import { startWatch, tick, type World } from "./conditions.ts";
import { LESSONS } from "./content/index.ts";
import type { Lesson, Step } from "./format.ts";
import { openLesson } from "./LessonSlot.tsx";
import { useLessonStore } from "./lessonStore.ts";
import {
  allDone,
  arriveActions,
  asks,
  back,
  enterActions,
  goTo,
  isClosing,
  markDone,
  next,
  type Place,
  positions,
  setupActions,
} from "./player.ts";
import { runAction, runActions } from "./run.ts";
import { Spotlight } from "./Spotlight.tsx";
import { rs } from "./strings-rail.ts";
import { boxElement, canvasRect, inside, visibleCanvas } from "./view.ts";
import { useRecorders, WidgetView } from "./widgets/index.tsx";
import "./lessons.css";

/** How often a condition is checked (ms). Probe frames arrive about 30 times a second. */
const TICK_MS = 100;
/** The view after a load has this long to arrive (ms); then the visitor has moved it. */
const ARRIVE_MS = 3000;

// Notes played on Keyboard boxes since the page loaded: a running count for the `key`
// condition. A note is "played" when the set of held notes grows.
let keyCount = 0;
let lastHeld = usePlayStore.getState().held.size;
usePlayStore.subscribe((s) => {
  if (s.held.size > lastHeld) keyCount += s.held.size - lastHeld;
  lastHeld = s.held.size;
});

// Times the sound started, counted as it happens (a Zustand `subscribe` calls back on every
// change of the store, with the new and the previous state).
let startCount = 0;
useAudioStore.subscribe((s, prev) => {
  if (s.playing && !prev.playing) startCount++;
});

/** A snapshot of the app for the conditions (conditions.ts `World`). */
function snapshot(): World {
  return {
    doc: usePatchStore.getState().doc,
    playing: useAudioStore.getState().playing,
    probe: (box, name) => getProbe(box)?.values[name],
    keys: keyCount,
    starts: startCount,
    now: performance.now(),
  };
}

/** Save a new place, and whether the whole lesson is now done. */
function save(lesson: Lesson, place: Place): void {
  useLessonStore.getState().setPlace(place, allDone(lesson, place));
}

/**
 * Keep the view on the lesson: fit the boxes (or one box) into the part of the canvas the
 * rail does not cover. Returns the view it moves to (null: there was nothing to fit).
 * `useReactFlow` gives the canvas's helpers (it works here because
 * App.tsx renders the rail inside React Flow's provider).
 */
function useFitter(rail: RefObject<HTMLElement | null>, reduced: boolean) {
  const flow = useReactFlow();
  return useCallback(
    (ids?: string[]): Viewport | null => {
      const area = visibleCanvas(rail.current);
      const canvas = canvasRect();
      if (area === null || canvas === null) return null;
      const nodes = flow.getNodes().filter((n) => ids === undefined || ids.includes(n.id));
      if (nodes.length === 0) return null;
      // The hook's version reads the measured sizes React Flow keeps internally.
      const bounds = flow.getNodesBounds(nodes);
      const w = area.right - area.left;
      const h = area.bottom - area.top;
      const vp = getViewportForBounds(bounds, w, h, 0.2, 1, 0.06);
      // The viewport is relative to the canvas's corner; the free area may start further in.
      const goal: Viewport = {
        x: vp.x + area.left - canvas.left,
        y: vp.y + area.top - canvas.top,
        zoom: vp.zoom,
      };
      void flow.setViewport(goal, { duration: reduced ? 0 : 350 });
      return goal;
    },
    [flow, rail, reduced],
  );
}

/** Sit between the toolbar and the status bar, whatever their heights (they wrap). */
function usePlacement(rail: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const canvas = document.querySelector<HTMLElement>("main.canvas");
    if (canvas === null) return;
    const place = (): void => {
      const r = canvas.getBoundingClientRect();
      const el = rail.current;
      if (el === null) return;
      el.style.top = `${r.top + 8}px`;
      el.style.bottom = `${Math.max(8, window.innerHeight - r.bottom + 8)}px`;
    };
    place();
    // A ResizeObserver calls back when the canvas changes size (a window resize, a wrap).
    const ro = new ResizeObserver(place);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [rail]);
}

export function Rail({ id }: { id: string }): ReactNode {
  const lesson = LESSONS[id];
  const meta = lessonMeta(id);
  const place = useLessonStore((s) => s.place);
  const entry = useLessonStore((s) => s.entry);
  const rail = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const fitBoxes = useFitter(rail, reduced);
  const flow = useReactFlow();
  const [fresh, setFresh] = useState(false); // the "done" moment, for its animation
  const [picked, setPicked] = useState<number | null>(null); // the answer of a choice step
  useRecorders(lesson);
  usePlacement(rail);

  /** After a patch load: fit it beside the rail (Canvas.tsx leaves lessons to us). */
  // That fit, until the view has arrived: when it was asked for, and where it goes (null:
  // it has not started yet).
  const fitting = useRef<{ since: number; goal: Viewport | null } | null>(null);
  /** Is the fit after a load still to come, or still moving the view? */
  const isFitting = useCallback((): boolean => {
    const f = fitting.current;
    if (f === null) return false;
    const v = flow.getViewport();
    const there = f.goal !== null && Math.hypot(v.x - f.goal.x, v.y - f.goal.y) < 1;
    if (there || (f.goal !== null && performance.now() - f.since > ARRIVE_MS)) {
      fitting.current = null;
    }
    return fitting.current !== null;
  }, [flow]);
  const fitSoon = useCallback(
    (ids?: string[]) => {
      fitting.current = { since: performance.now(), goal: null };
      // React Flow measures each box once it is drawn: wait until it has measured the boxes
      // of this patch, and 120 ms more for parts of a face that arrive a little later.
      const t0 = performance.now();
      const attempt = (): void => {
        const { doc } = usePatchStore.getState();
        const width = (id: string) => flow.getInternalNode(id)?.measured?.width ?? 0;
        const measured = doc.blocks.every((b) => width(b.id) > 0);
        const waited = performance.now() - t0;
        // (After 5 s fit whatever there is: no fit comes after this one.)
        if ((measured && waited > 120) || waited > 5000) {
          const goal = fitBoxes(ids);
          fitting.current = goal && { since: performance.now(), goal };
        } else {
          requestAnimationFrame(attempt);
        }
      };
      requestAnimationFrame(attempt);
    },
    [fitBoxes, flow],
  );

  // Start the lesson: the first step (fresh), or rebuild the patch of the saved step.
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, when the rail opens
  useEffect(() => {
    if (lesson === undefined || entry === null) return;
    const st = useLessonStore.getState();
    if (entry === "fresh") {
      // No sound from here: browsers start audio only in answer to a click.
      runActions(
        lesson,
        enterActions(lesson, 0).filter((a) => a.do !== "play"),
      );
    } else {
      runActions(lesson, setupActions(lesson, st.place.index));
    }
    st.started();
  }, []);

  // A patch of the lesson is on the canvas (`loads` counts them): fit it. Not right after the
  // "load" action: a patch whose systems are still being downloaded comes later (ADR 0032).
  const loads = usePatchStore((s) => s.loads);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `loads` is the trigger
  useEffect(() => {
    if (usePatchStore.getState().source?.kind === "lesson") fitSoon();
  }, [loads, fitSoon]);

  // The curtain swaps boxes for covers of another size (teach/curtain.ts): fit again.
  const curtain = useCurtainStore((s) => s.phase === "up");
  // biome-ignore lint/correctness/useExhaustiveDependencies: on a change of the curtain only
  useEffect(() => {
    if (entry === null) fitSoon();
  }, [curtain]);

  // Watch the current step's condition while the learner works.
  const step: Step | undefined = lesson?.steps[place.index];
  useEffect(() => {
    if (lesson === undefined || step?.until === undefined || entry !== null) return;
    const cond = step.until;
    const index = place.index;
    let watch = startWatch(cond, snapshot());
    const timer = setInterval(() => {
      const r = tick(cond, watch, snapshot());
      watch = r.watch;
      if (!r.met) return;
      const now = useLessonStore.getState().place;
      if (now.index !== index || now.done.includes(index)) return;
      save(lesson, markDone(now, index));
      setFresh(true);
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [lesson, step, place.index, entry]);

  // A new step: no "done" animation yet, and bring its target into view.
  useEffect(() => {
    setFresh(false);
    setPicked(null);
    const t = step?.target;
    if (t === undefined || !("box" in t)) return;
    let timer = 0;
    const look = (): void => {
      // While a new patch is being fitted, boxes are not yet where they will be: judged now,
      // the target may seem out of view, and this one box would take the place of the patch.
      if (isFitting()) {
        timer = window.setTimeout(look, 100);
        return;
      }
      const el = boxElement(t.box);
      const area = visibleCanvas(rail.current);
      if (el === null || area === null) return;
      const r = el.getBoundingClientRect();
      const rect = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      if (!inside(rect, area)) fitBoxes([t.box]);
    };
    timer = window.setTimeout(look, 250);
    return () => clearTimeout(timer);
  }, [step, fitBoxes, isFitting]);

  if (lesson === undefined || meta === undefined) return null;

  const total = positions(lesson);
  const closing = isClosing(lesson, place.index);
  const done = place.done.includes(place.index);
  const waiting = step?.until !== undefined && !done;
  // A step that asks for something not yet done: Next reads "Skip".
  const skippable = step !== undefined && asks(step) && !done;

  /** The learner picks an answer of a choice step: the step is done, right or wrong. */
  const choose = (i: number): void => {
    setPicked(i);
    const now = useLessonStore.getState().place;
    if (!now.done.includes(now.index)) {
      save(lesson, markDone(now, now.index));
      setFresh(true);
    }
  };
  const answer = step?.choice !== undefined && picked !== null ? step.choice[picked] : undefined;

  /** Move to another position, running the actions of the step we arrive on. */
  const move = (to: Place): void => {
    if (to.index === place.index) return;
    const actions = arriveActions(lesson, to.index);
    runActions(lesson, actions);
    save(lesson, to);
  };

  const leave = (): void => useLessonStore.getState().leave();
  const number = LESSON_LIST.findIndex((l) => l.id === id) + 1;

  return (
    <>
      {step?.target && !closing && <Spotlight target={step.target} done={done} />}
      <aside ref={rail} className="lesson-rail" aria-label={rs.rail(meta.title)}>
        <header className="lesson-head">
          <div className="lesson-head-text">
            <span className="lesson-kicker">{rs.kicker(number, meta.minutes)}</span>
            <h2 className="lesson-title">{meta.title}</h2>
          </div>
          <button type="button" className="lesson-leave" title={rs.leaveTitle} onClick={leave}>
            {rs.leave} <span aria-hidden="true">✕</span>
          </button>
        </header>

        <Progress lesson={lesson} place={place} onGo={(i) => move(goTo(lesson, place, i))} />

        {closing ? (
          <Closing lesson={lesson} onStay={leave} />
        ) : (
          step && (
            <section className="lesson-step" aria-labelledby="lesson-step-count">
              <p id="lesson-step-count" className="lesson-count">
                {rs.stepOf(place.index + 1, total - 1)}
              </p>
              {/* aria-live: a screen reader reads the new text when the step changes. */}
              <p className="lesson-text" aria-live="polite">
                {step.text}
              </p>
              {step.button && (
                <button
                  type="button"
                  className="lesson-action"
                  onClick={() => runActions(lesson, step.button!.actions)}
                >
                  {step.button.label}
                </button>
              )}
              {step.choice && (
                <fieldset className="lesson-choices">
                  <legend className="sr-only">{rs.choiceGroup}</legend>
                  {step.choice.map((o, i) => (
                    <button
                      // biome-ignore lint/suspicious/noArrayIndexKey: the answers are fixed
                      key={i}
                      type="button"
                      className={`lesson-action${picked === i ? " primary" : ""}`}
                      aria-pressed={picked === i}
                      onClick={() => choose(i)}
                    >
                      {o.label}
                    </button>
                  ))}
                </fieldset>
              )}
              <div className="lesson-status" aria-live="polite">
                {answer && (
                  <p className={`lesson-done${fresh && !reduced ? " fresh" : ""}`}>
                    <span className="lesson-done-mark" aria-hidden="true">
                      {answer.correct ? "✓" : "✗"}
                    </span>{" "}
                    {answer.correct ? rs.choiceRight : rs.choiceWrong} {answer.reply}
                  </p>
                )}
                {waiting && <p className="lesson-waiting">{rs.waiting}</p>}
                {done && step.until !== undefined && (
                  <p className={`lesson-done${fresh && !reduced ? " fresh" : ""}`}>
                    <span className="lesson-done-mark" aria-hidden="true">
                      ✓
                    </span>{" "}
                    {step.after ?? rs.done}
                  </p>
                )}
              </div>
              {step.widget && <WidgetView widget={step.widget} />}
            </section>
          )
        )}

        <footer className="lesson-foot">
          <button
            type="button"
            className="lesson-nav"
            disabled={place.index === 0}
            onClick={() => move(back(lesson, place))}
          >
            <span aria-hidden="true">←</span> {rs.back}
          </button>
          {!closing && (
            <button
              type="button"
              className={`lesson-nav${skippable ? "" : " primary"}`}
              title={skippable ? rs.skipTitle : undefined}
              onClick={() => move(next(lesson, place))}
            >
              {skippable ? rs.skip : place.index === lesson.steps.length - 1 ? rs.finish : rs.next}{" "}
              <span aria-hidden="true">→</span>
            </button>
          )}
        </footer>
      </aside>
    </>
  );
}

/** The progress line: one dot per step and one for the closing card; reached ones are buttons. */
function Progress(props: { lesson: Lesson; place: Place; onGo: (i: number) => void }): ReactNode {
  const { lesson, place } = props;
  const total = positions(lesson);
  return (
    <nav className="lesson-progress" aria-label={rs.progress}>
      <ol>
        {Array.from({ length: total }, (_, i) => {
          const isDone = place.done.includes(i);
          const current = i === place.index;
          const state = [isDone ? rs.dotDone : "", current ? rs.dotCurrent : ""]
            .filter(Boolean)
            .join(", ");
          const label = i === total - 1 ? rs.closingDot : rs.dotLabel(i + 1, total - 1, state);
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: the dots are positions
            <li key={i}>
              <button
                type="button"
                className={`lesson-dot${isDone ? " done" : ""}${current ? " current" : ""}${i === total - 1 ? " last" : ""}`}
                aria-label={label}
                aria-current={current ? "step" : undefined}
                disabled={i > place.reached}
                onClick={() => props.onGo(i)}
              />
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** The closing card: what was learned in one sentence, and three ways on. */
function Closing({ lesson, onStay }: { lesson: Lesson; onStay: () => void }): ReactNode {
  const nextMeta = lesson.next !== undefined ? lessonMeta(lesson.next) : undefined;
  return (
    <section className="lesson-step lesson-closing" aria-labelledby="lesson-learned">
      <h3 id="lesson-learned" className="lesson-count">
        {rs.learnedTitle}
      </h3>
      <p className="lesson-text lesson-learned" aria-live="polite">
        {lesson.learned}
      </p>
      <div className="lesson-ways">
        {nextMeta && (
          <button
            type="button"
            className="lesson-action primary"
            onClick={() => openLesson(nextMeta.id, "start")}
          >
            {rs.nextLesson(nextMeta.title)} <span aria-hidden="true">→</span>
          </button>
        )}
        {lesson.exhibit !== undefined && (
          <button
            type="button"
            className="lesson-action"
            title={rs.exhibitTitle}
            onClick={() => runAction(lesson, { do: "exhibit", box: lesson.exhibit! })}
          >
            {rs.exhibit}
          </button>
        )}
        <button type="button" className="lesson-action" onClick={onStay}>
          {rs.stay}
        </button>
      </div>
    </section>
  );
}
