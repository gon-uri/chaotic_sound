/**
 * The welcome (a lazy chunk), the page every visit starts on (ADR 0052): a large attractor
 * drawing itself behind the title, one sentence on what this is, a way back to the visitor's
 * own patch, the featured presets as big cards that play at a press, plain ways out, how it
 * works in three steps, and then every preset. No sound until the visitor presses something.
 */

import "../presets/presets.css";
import "./welcome.css";
import { normalizePatch } from "@chaotic-sound/engine";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { LanguageSwitch } from "../i18n/LanguageSwitch.tsx";
import { useReducedMotion, useTokens } from "../learn/look.ts";
import { LessonEntry } from "../lessons/LessonSlot.tsx";
import { leaveLesson, loadPreset } from "../presets/actions.ts";
import { featured, PRESETS, type Preset } from "../presets/catalog.ts";
import { Miniature } from "../presets/Miniature.tsx";
import { useModal } from "../presets/modal.ts";
import { PresetList } from "../presets/PresetList.tsx";
import { samePatch } from "../store/history.ts";
import { defaultPatch, usePatchStore } from "../store/patchStore.ts";
import { useUiStore } from "../store/uiStore.ts";
import { useCoarse } from "../touch/layout.ts";
import { Backdrop } from "./Backdrop.tsx";
import { Steps } from "./Steps.tsx";
import { ws } from "./strings.ts";
import { useWelcomeStore } from "./welcomeStore.ts";

const FEATURED = featured();

/** Is there a patch to go back to: anything but the one voice a first visit starts with? */
function hasOwnPatch(): boolean {
  return !samePatch(usePatchStore.getState().doc, normalizePatch(defaultPatch()));
}

export function WelcomeScreen(): ReactNode {
  const tokens = useTokens();
  const reduced = useReducedMotion();
  const close = useWelcomeStore((s) => s.close);
  const notNow = useCallback(() => close(), [close]);
  const [own] = useState(hasOwnPatch);
  const all = useRef<HTMLHeadingElement>(null);
  const root = useRef<HTMLDivElement>(null);
  // Esc and ✕ give the focus back to where it was (the logo, the File menu). After a choice it
  // must not go there: Space would then press the logo again instead of stopping the sound.
  const giveBack = useRef(true);
  const onKeyDown = useModal("welcome", root, notNow, giveBack);
  // A phone has no computer keys: there a card that waits for keys just says Play (its
  // Keyboard box has an on-screen piano).
  const coarse = useCoarse();

  // The first card has the focus: Enter plays it, Tab goes on to the others.
  useEffect(() => {
    root.current?.querySelector<HTMLElement>(".wl-card")?.focus({ preventScroll: true });
  }, []);

  /** Something was chosen: on to the canvas, and the focus with it (`giveBack`). */
  const go = (): void => {
    giveBack.current = false;
    close();
  };
  const choose = (p: Preset): void => {
    if (loadPreset(p, true)) go();
  };
  const start = (): void => {
    // As File > New: with a source, so that it is an undo step over any patch, changed or not.
    leaveLesson();
    usePatchStore.getState().load(defaultPatch(), { kind: "new" });
    go();
  };
  const atlas = (): void => {
    close();
    useUiStore.getState().setAtlas(true);
  };
  const browse = (): void => {
    all.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
    all.current?.focus({ preventScroll: true }); // Tab goes on from there
  };

  return (
    <div
      ref={root}
      data-testid="welcome"
      className="wl-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wl-title"
      aria-describedby="wl-lead"
      onKeyDown={onKeyDown}
    >
      <Backdrop tokens={tokens} reduced={reduced} />
      <div className="wl-page">
        <button
          type="button"
          data-testid="welcome-close"
          className="wl-close"
          onClick={notNow}
          aria-label={ws.close}
          title={ws.close}
        >
          ✕
        </button>

        <header className="wl-hero">
          <h1 id="wl-title" className="wl-title">
            {ws.title}
          </h1>
          <p id="wl-lead" className="wl-lead">
            {ws.lead}
          </p>
          <p className="wl-sub">{ws.sub}</p>
          <div className="wl-first">
            {own && (
              <button type="button" className="wl-button wl-own" onClick={go}>
                {ws.own} <span aria-hidden="true">→</span>
              </button>
            )}
            <button type="button" className="wl-button wl-all" onClick={browse}>
              {ws.browse(PRESETS.length)} <span aria-hidden="true">↓</span>
            </button>
          </div>
        </header>

        <section aria-labelledby="wl-featured">
          <h2 id="wl-featured" className="wl-label">
            {ws.featuredLabel}
          </h2>
          <ul className="wl-cards">
            {FEATURED.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="wl-card"
                  // No aria-label: the card's name is its visible text (title, line, action),
                  // so what a voice-control user reads is what they can say (WCAG 2.5.3).
                  onClick={() => choose(p)}
                >
                  <Miniature
                    className="pg-screen wl-card-screen"
                    system={p.system}
                    u={p.u}
                    range={p.range}
                    tokens={tokens}
                    width={1}
                  />
                  <span className="wl-card-title">{p.title}</span>
                  <span className="wl-card-desc">{p.description}</span>
                  <span className="wl-card-play">
                    <span aria-hidden="true">{p.needsKeys && !coarse ? "⌨ " : "▶ "}</span>
                    {p.needsKeys && !coarse ? ws.playKeys : ws.play}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <nav className="wl-actions" aria-label={ws.waysOut}>
          <button type="button" className="wl-button" onClick={start} title={ws.startTitle}>
            {ws.start}
          </button>
          <button type="button" className="wl-button" onClick={atlas}>
            {ws.atlas}
          </button>
          <LessonEntry leave={() => close()} />
          <span className="wl-spacer" />
          <LanguageSwitch className="wl-lang" />
          <button type="button" className="wl-button quiet" onClick={() => close(true)}>
            {ws.never}
          </button>
        </nav>

        <section className="wl-how-box" aria-labelledby="wl-how">
          <h2 id="wl-how" className="wl-label">
            {ws.how}
          </h2>
          <Steps />
        </section>

        <section aria-labelledby="wl-all">
          <h2 id="wl-all" ref={all} className="wl-label" tabIndex={-1}>
            {ws.allLabel}
          </h2>
          <PresetList onChoose={choose} alwaysPlays />
        </section>
      </div>
    </div>
  );
}
