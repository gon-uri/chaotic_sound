/**
 * One system's exhibit: the hero attractor, the butterfly-effect twins, the knob as a
 * scrubber over the orbit diagram, what you hear, the fact card and the page as tabs.
 *
 * Bound to a box (opened from it): the knob here is the box's knob, so the sound follows,
 * and the hero shows the box's live trail. Unbound (opened from the Atlas): the knob is local.
 */

import {
  defaultParam,
  getSystem,
  noteToHz,
  type RangeName,
  SYSTEMS,
  servesBox,
} from "@chaotic-sound/engine";
import {
  type ReactNode,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { getProbe, onProbeFrame } from "../audio/probes.ts";
import { RouteDiagram } from "../route/RouteDiagram.tsx";
import { rt } from "../route/strings.ts";
import { PosterButton } from "../share/PosterButton.tsx";
import { catalog } from "../store/catalog.ts";
import { freeSpot, layout, usePatchStore } from "../store/patchStore.ts";
import { useUiStore } from "../store/uiStore.ts";
import { FactCard } from "./FactCard.tsx";
import { type Experiment, experimentChanges, factsFor } from "./facts.ts";
import { Hero, type Stage } from "./Hero.tsx";
import { useLocalPage } from "./localPages.ts";
import type { Tokens } from "./look.ts";
import { heardVariable, heroShape } from "./model.ts";
import { paramLabel, Scrubber } from "./Scrubber.tsx";
import { Sound } from "./Sound.tsx";
import { ls } from "./strings.ts";
import { type TabId, Text } from "./Text.tsx";
import { Twins } from "./Twins.tsx";

// Vite reads the Markdown pages at build time (`?raw` imports the file as a string). A "!"
// pattern leaves a file out: the sources log (ADR 0037) is for maintainers, not the app.
const pages = import.meta.glob<string>(
  ["../../../../docs/systems/*.md", "!../../../../docs/systems/sources-check.md"],
  {
    eager: true,
    query: "?raw",
    import: "default",
  },
);

function pageOf(system: string): string | null {
  const entry = Object.entries(pages).find(([path]) => path.endsWith(`/${system}.md`));
  return entry ? entry[1] : null;
}

/**
 * Add a dynamical box for `system`, wire it to the Output if that is free, and bind to it.
 * A system that is not a voice (spec v0.9 §7 `boxes`) gets a Chaos box instead, its gate
 * watching z at 0.3 (once per burst for the neuron, ADR 0038); it has no audio to wire.
 */
function addToPatch(system: string): void {
  const st = usePatchStore.getState();
  const voice = servesBox(getSystem(system), "dynamical");
  const type = voice ? "dynamical" : "chaos";
  const lowest = Math.max(0, ...[...layout(st.doc).values()].map((p) => p.y));
  const id = st.addBlock(type, freeSpot(st.doc, type, { x: 80, y: lowest }));
  if (!id) return;
  usePatchStore.getState().setParam(id, "system", system);
  if (!voice) {
    usePatchStore.getState().setParam(id, "section", "z");
    usePatchStore.getState().setParam(id, "threshold", 0.3);
    useUiStore.getState().openLearnMore(id);
    return;
  }
  const doc = usePatchStore.getState().doc;
  const out = doc.blocks.find((b) => b.type === "output");
  if (out && !doc.cables.some((c) => c.to === `${out.id}.in`)) {
    usePatchStore.getState().edit({ op: "connect", from: `${id}.out`, to: `${out.id}.in` });
  }
  useUiStore.getState().openLearnMore(id);
}

export function Exhibit({
  system,
  blockId,
  worker,
  tokens,
  reduced,
  onClose,
  closeRef,
}: {
  system: string;
  blockId: string | null;
  worker: Worker | null;
  tokens: Tokens;
  reduced: boolean;
  onClose: () => void;
  closeRef: React.RefObject<HTMLButtonElement | null>;
}): ReactNode {
  const full = catalog.get(system);
  const def = getSystem(system);
  const voice = servesBox(def, "dynamical");
  const block = usePatchStore((s) =>
    blockId ? s.doc.blocks.find((b) => b.id === blockId) : undefined,
  );
  const cableDriven = usePatchStore(
    (s) => !!blockId && s.doc.cables.some((c) => c.to === `${blockId}.param`),
  );
  const atlasOpen = useUiStore((s) => s.atlasOpen);
  const bound = !!block && !!blockId;
  const params = block?.params ?? {};

  // The range (ADR 0033, 0040): a bound exhibit shows the box's; an unbound one has its own
  // switch. Every picture and number below reads `entry`, the view of that range.
  const [localRange, setLocalRange] = useState<RangeName>("chaos");
  const range: RangeName = !full.hasRoute
    ? "chaos"
    : bound
      ? params.range === "route"
        ? "route"
        : "chaos"
      : localRange;
  const entry = full.forRange(range);
  const [localU, setLocalU] = useState(entry.uDefault);
  const u = bound ? ((params.param as number | undefined) ?? entry.uDefault) : localU;
  const observable = heardVariable(entry, params.observable);
  const pitchLock =
    (params.pitch_lock as boolean | undefined) ??
    (defaultParam("dynamical", "pitch_lock") as boolean);
  const tonality =
    (params.tonality as number | undefined) ?? (defaultParam("dynamical", "tonality") as number);
  const note = (params.note as string | undefined) ?? (defaultParam("dynamical", "note") as string);
  const cents = (params.cents as number | undefined) ?? 0;
  const f0 = noteToHz(note, cents);

  // Sweeps (an experiment) move the knob from an animation loop; any other move cancels them.
  const sweep = useRef<{ id: string; frame: number } | null>(null);
  const [sweeping, setSweeping] = useState<string | null>(null);
  const cancelSweep = useCallback(() => {
    if (sweep.current) cancelAnimationFrame(sweep.current.frame);
    sweep.current = null;
    setSweeping(null);
  }, []);
  useEffect(() => cancelSweep, [cancelSweep]);

  const applyU = useCallback(
    (v: number) => {
      if (bound) usePatchStore.getState().setParam(blockId, "param", v);
      else setLocalU(v);
    },
    [bound, blockId],
  );
  const setU = useCallback(
    (v: number) => {
      cancelSweep();
      applyU(v);
    },
    [applyU, cancelSweep],
  );

  const startSweep = (id: string, seconds: number): void => {
    cancelSweep();
    const from = u;
    const t0 = performance.now();
    let last = 0;
    const tick = (now: number): void => {
      const t = (now - t0) / 1000 / seconds;
      if (t >= 1) {
        applyU(from);
        sweep.current = null;
        setSweeping(null);
        return;
      }
      if (now - last > 33) {
        // About 30 updates a second is smooth enough and keeps the patch store calm.
        last = now;
        applyU(t);
      }
      if (sweep.current) sweep.current.frame = requestAnimationFrame(tick);
    };
    sweep.current = { id, frame: requestAnimationFrame(tick) };
    setSweeping(id);
  };

  const onTry = (e: Experiment): void => {
    if (sweeping === e.id) {
      cancelSweep();
      return;
    }
    const changes = experimentChanges(entry, e);
    if (bound) {
      const set = usePatchStore.getState().setParam;
      for (const [name, value] of Object.entries(changes)) {
        if (name === "param") setU(value as number);
        else set(blockId, name, value);
      }
    } else if (typeof changes.param === "number") setU(changes.param);
    if (e.sweep) startSweep(e.id, e.sweep);
  };

  // The hero's orbit follows the knob. `useDeferredValue` lets React keep the slider smooth
  // and recompute the orbit when it has time.
  const shapeU = useDeferredValue(u);
  const shape = useMemo(
    () => heroShape(system, shapeU, 16_000, 48, range),
    [system, shapeU, range],
  );
  // Switching the range resets the knob to that range's default, as on the box.
  const setRange = (v: RangeName): void => {
    cancelSweep();
    if (bound) {
      usePatchStore.getState().edit({
        op: "setParams",
        id: blockId,
        params: { range: v === "chaos" ? null : v, param: null },
      });
    } else {
      setLocalRange(v);
      setLocalU(full.forRange(v).uDefault);
    }
  };
  const stage = useRef<Stage>({
    tracer: 0,
    twins: null,
    twinsStart: 0,
    twinsDuration: 0,
    live: false,
  });

  // "Live" badge: does the box publish a trail right now?
  const [live, setLive] = useState(false);
  // While a poster is drawn, the 3D picture rests (see Hero's `paused`).
  const [posterBusy, setPosterBusy] = useState(false);
  useEffect(() => {
    if (!blockId) return;
    const check = (): void => setLive(!!getProbe(blockId)?.trail);
    check();
    return onProbeFrame(check);
  }, [blockId]);

  // The page in the reader's language (localPages.ts), English when it has none.
  const page = useLocalPage(system, pageOf(system));
  const facts = factsFor(system);
  const [tab, setTab] = useState<TabId>("story");
  const [focusRef, setFocusRef] = useState<number | null>(null);
  const textBox = useRef<HTMLDivElement>(null);
  const onCite = (n: number): void => {
    setTab("references");
    setFocusRef(n);
    textBox.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };

  const index = SYSTEMS.findIndex((s) => s.name === system);
  const go = (step: number): void => {
    const next = SYSTEMS[(index + step + SYSTEMS.length) % SYSTEMS.length]!;
    useUiStore.getState().openLearnMoreSystem(next.name);
  };
  const sym = paramLabel(entry.param);

  return (
    <article className="lx-exhibit" aria-labelledby="lx-title">
      <header className="lx-header">
        <div className="lx-nav">
          <button
            type="button"
            className="lx-icon"
            onClick={() => go(-1)}
            aria-label={ls.previous}
            title={ls.previous}
          >
            ‹
          </button>
          <button
            type="button"
            className="lx-icon"
            onClick={() => go(1)}
            aria-label={ls.next}
            title={ls.next}
          >
            ›
          </button>
        </div>
        <div className="lx-titles">
          <h1 id="lx-title" className="lx-title">
            {page?.title ?? def.displayName}
          </h1>
          {page?.lead && <p className="lx-lead">{page.lead}</p>}
        </div>
        <div className="lx-actions">
          <span className="lx-badge" title={ls.draftTitle}>
            {ls.draft}
          </span>
          {bound ? (
            <span className="lx-bound">{ls.boundTo(blockId)}</span>
          ) : (
            <button type="button" className="lx-button primary" onClick={() => addToPatch(system)}>
              + {voice ? ls.addToPatch : ls.addToPatchChaos}
            </button>
          )}
          <PosterButton system={system} u={u} range={range} onBusy={setPosterBusy} />
          {atlasOpen ? (
            <button
              type="button"
              className="lx-button"
              onClick={() => useUiStore.getState().closeLearnMore()}
            >
              {ls.backToAtlas}
            </button>
          ) : (
            <button
              type="button"
              className="lx-button"
              onClick={() => useUiStore.getState().setAtlas(true)}
            >
              {ls.openAtlas}
            </button>
          )}
          <button
            ref={closeRef}
            type="button"
            className="lx-icon"
            onClick={onClose}
            aria-label={ls.close}
            title={ls.close}
          >
            ✕
          </button>
        </div>
      </header>

      <div className="lx-grid">
        <div className="lx-hero">
          <Hero
            paused={posterBusy}
            shape={shape}
            tokens={tokens}
            stage={stage}
            blockId={bound ? blockId : null}
            reduced={reduced}
            label={ls.heroLabel(def.displayName)}
          />
          <div className="lx-hero-overlay" aria-hidden="true">
            <span className="lx-hero-param">
              {sym} = {Number(entry.paramValue(u).toPrecision(4))}
            </span>
            {live && <span className="lx-live">● {ls.live}</span>}
            <span className="lx-hero-hint">{ls.heroHint}</span>
          </div>
        </div>

        <div className="lx-twins-area">
          <Twins shape={shape} stage={stage} tokens={tokens} reduced={reduced} />
        </div>

        <div className="lx-scrub-area">
          {range === "route" ? (
            // On the route the bifurcation diagram is the scrubber: the same kind of picture,
            // with the stretches named (route/RouteDiagram.tsx).
            <section className="lx-panel lx-route" aria-labelledby="lx-route-title">
              <div className="lx-panel-head">
                <h2 id="lx-route-title" className="lx-label">
                  {rt.exhibitTitle}
                </h2>
                <button type="button" className="lx-button" onClick={() => setRange("chaos")}>
                  {rt.exhibitBack}
                </button>
              </div>
              <RouteDiagram
                system={system}
                u={u}
                blockId={bound ? blockId : null}
                onChange={setU}
                driven={cableDriven}
                height={180}
                wide
                f0={f0}
                ladder
              />
              <p className="lx-small lx-muted">
                {rt.exhibitStrip}. {!bound && rt.exhibitUnbound}
              </p>
            </section>
          ) : (
            <>
              <Scrubber
                system={system}
                entry={entry}
                u={u}
                setU={setU}
                observable={observable}
                blockId={bound ? blockId : null}
                cableDriven={cableDriven}
                worker={worker}
                tokens={tokens}
                referenceLabel={facts?.referenceLabel ?? "reference"}
              />
              {!bound && <p className="lx-small lx-muted">{ls.notBound}</p>}
              {full.hasRoute && (
                <section className="lx-panel lx-route-offer" aria-labelledby="lx-route-title">
                  <h2 id="lx-route-title" className="lx-label">
                    {rt.exhibitTitle}
                  </h2>
                  <p className="lx-small">{rt.exhibitIntro}</p>
                  <button type="button" className="lx-button" onClick={() => setRange("route")}>
                    {bound ? rt.exhibitTry : rt.exhibitShow}
                  </button>
                </section>
              )}
            </>
          )}
        </div>

        <div className="lx-sound-area">
          <Sound
            system={system}
            entry={entry}
            u={u}
            observable={observable}
            worker={worker}
            tokens={tokens}
            f0={f0}
            noteName={cents ? `${note} ${cents > 0 ? "+" : ""}${cents} ¢` : note}
            pitchLock={pitchLock}
            tonality={tonality}
            range={range}
            voice={voice}
          />
        </div>

        <div className="lx-facts-area">
          {facts && (
            <FactCard facts={facts} bound={bound} onCite={onCite} onTry={onTry} active={sweeping} />
          )}
        </div>

        <div className="lx-text-area" ref={textBox}>
          <Text
            system={system}
            page={page}
            param={entry.param}
            tab={tab}
            setTab={setTab}
            focusRef={focusRef}
          />
        </div>
      </div>
    </article>
  );
}
