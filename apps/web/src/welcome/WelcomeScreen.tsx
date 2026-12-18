/**
 * The welcome (a lazy chunk): a large attractor drawing itself behind the title, one sentence
 * on what this is, the featured presets as big cards that play at a press, how it works in
 * three steps, and plain ways out. No sound until the visitor presses something.
 */

import "../presets/presets.css";
import "./welcome.css";
import { type ReactNode, useCallback, useEffect, useRef } from "react";
import { LanguageSwitch } from "../i18n/LanguageSwitch.tsx";
import { useReducedMotion, useTokens } from "../learn/look.ts";
import { LessonEntry } from "../lessons/LessonSlot.tsx";
import { loadPreset } from "../presets/actions.ts";
import { featured, type Preset } from "../presets/catalog.ts";
import { useGalleryStore } from "../presets/galleryStore.ts";
import { Miniature } from "../presets/Miniature.tsx";
import { useModal } from "../presets/modal.ts";
import { defaultPatch, usePatchStore } from "../store/patchStore.ts";
import { useUiStore } from "../store/uiStore.ts";
import { useCoarse } from "../touch/layout.ts";
import { Backdrop } from "./Backdrop.tsx";
import { Steps } from "./Steps.tsx";
import { ws } from "./strings.ts";
import { useWelcomeStore } from "./welcomeStore.ts";

const FEATURED = featured();

export function WelcomeScreen(): ReactNode {
  const tokens = useTokens();
  const reduced = useReducedMotion();
  const close = useWelcomeStore((s) => s.close);
  const notNow = useCallback(() => close(false), [close]);
  const root = useRef<HTMLDivElement>(null);
  const onKeyDown = useModal("welcome", root, notNow);
  // A phone has no computer keys: there a card that waits for keys just says Play (its
  // Keyboard box has an on-screen piano).
  const coarse = useCoarse();

  // The first card has the focus: Enter plays it, Tab goes on to the others.
  useEffect(() => {
    root.current?.querySelector<HTMLElement>(".wl-card")?.focus({ preventScroll: true });
  }, []);

  const playPreset = (p: Preset): void => {
    if (loadPreset(p, true)) close(true);
  };
  const start = (): void => {
    usePatchStore.getState().load(defaultPatch());
    close(true);
  };
  const atlas = (): void => {
    close(true);
    useUiStore.getState().setAtlas(true);
  };
  const browse = (): void => {
    close(true);
    useGalleryStore.getState().setOpen(true);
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
                  onClick={() => playPreset(p)}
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

        <section className="wl-how-box" aria-labelledby="wl-how">
          <h2 id="wl-how" className="wl-label">
            {ws.how}
          </h2>
          <Steps />
        </section>

        <nav className="wl-actions" aria-label={ws.waysOut}>
          <button type="button" className="wl-button" onClick={start} title={ws.startTitle}>
            {ws.start}
          </button>
          <button type="button" className="wl-button" onClick={browse}>
            {ws.browse}
          </button>
          <button type="button" className="wl-button" onClick={atlas}>
            {ws.atlas}
          </button>
          <LessonEntry leave={() => close(true)} />
          <span className="wl-spacer" />
          <LanguageSwitch className="wl-lang" />
          <button type="button" className="wl-button quiet" onClick={() => close(true)}>
            {ws.never}
          </button>
        </nav>
      </div>
    </div>
  );
}
