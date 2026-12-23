/** The dynamical box (spec §4.2): a chaotic system tuned to a note. */

import {
  audioVariables,
  defaultParam,
  getSystem,
  knobOfParam,
  type RangeName,
  SYSTEMS,
  servesBox,
} from "@chaotic-sound/engine";
import { type NodeProps, useReactFlow } from "@xyflow/react";
import { lazy, type ReactNode, Suspense, useEffect, useId, useRef, useState } from "react";
import { useAudioStore } from "../audio/engineBridge.ts";
import { useEditorStore } from "../editor/editorStore.ts";
import { systemName } from "../i18n/strings.ts";
import { catalog, isLoaded, paramValue, systemFacts } from "../store/catalog.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { useUiStore } from "../store/uiStore.ts";
import { labelOf, t } from "../strings.ts";
import { tt } from "../touch/strings.ts";
import { Segmented, SelectField, Switch } from "../ui/controls.tsx";
import { driveSource, ghostLeader } from "../ui/coupling.ts";
import { formatPercent, parsePercent } from "../ui/format.ts";
import { prefersReducedMotion } from "../ui/frameLoop.ts";
import { Knob, type KnobTick } from "../ui/Knob.tsx";
import { linearScale, roundSig } from "../ui/knobMath.ts";
import { LiveText } from "../ui/LiveText.tsx";
import { NotePicker } from "../ui/NotePicker.tsx";
import { formatHz, hzOf, midiToNote, safeMidi } from "../ui/notes.ts";
import { OutputNames } from "../ui/OutputNames.tsx";
import { useSystems } from "../ui/SystemPending.tsx";
import { axesLabel, type PhaseOverlay, PhaseScreen } from "../ui/screens/PhaseScreen.tsx";
import { type BoxData, BoxFrame, driven, paramOf, Row } from "./BoxFrame.tsx";
import { revealShift } from "./revealMore.ts";

export const DYNAMICAL_WIDTH = 272;
/** The column beside the screen that names the two outputs (out, sync). */
const PORT_COLUMN = 30;

/**
 * The open Drive row (couplingFace.tsx) loads with the playing faces' chunk
 * (playingFaces.tsx), on the first patch that couples two voices: most patches never do, and
 * the first load stays within its budget. `lazy` is React's way to render a component whose
 * code arrives later; `Suspense` shows its `fallback` until then (a few milliseconds, once).
 */
const loadCouplingFace = () => import("./playingFaces.tsx");
const CouplingRows = lazy(() => loadCouplingFace().then((m) => ({ default: m.CouplingRows })));
/** The route's diagram (routeFace.tsx): its own chunk, loaded on the first voice put on a route. */
const RouteRow = lazy(() => import("./routeFace.tsx").then((m) => ({ default: m.RouteRow })));

/**
 * The overlay that draws `leader`'s orbit as a ghost (ui/screens/ghost.ts, in the same
 * chunk), or undefined. One overlay per leader: it keeps a buffer between frames.
 */
function useGhost(leader: string | null, follower: string): PhaseOverlay | undefined {
  const [ghost, setGhost] = useState<{ leader: string; overlay: PhaseOverlay } | null>(null);
  useEffect(() => {
    if (leader === null) return;
    let live = true;
    void loadCouplingFace().then((m) => {
      if (live) setGhost({ leader, overlay: m.ghostOverlay(leader, follower) });
    });
    return () => {
      live = false;
    };
  }, [leader, follower]);
  return ghost !== null && ghost.leader === leader ? ghost.overlay : undefined;
}

const UNIT = linearScale(0, 1);
const CENTS = linearScale(-100, 100, 1);

/** Greek letters for the parameter each system's knob moves. */
export const PARAM_SYMBOLS: Readonly<Record<string, string>> = {
  rho: "ρ",
  c: "c",
  alpha: "α",
  mu: "μ",
  gamma: "γ",
};

/**
 * The systems a voice may run (spec v0.9 §7 `boxes`: not the Hindmarsh–Rose neuron, which
 * only the Chaos box runs), named in the reader's language (built at render time, after the
 * pack loaded).
 */
const systemOptions = () =>
  SYSTEMS.filter((s) => servesBox(s, "dynamical")).map((s) => ({
    value: s.name,
    label: systemName(s),
  }));

const two = (v: number): string => v.toFixed(2);

type BoxProps = NodeProps & { data: BoxData };

export function DynamicalBox({ id, data, selected }: BoxProps): ReactNode {
  const b = data.block;
  const set = (name: string, value: number | string | boolean | null): void =>
    usePatchStore.getState().setParam(id, name, value);
  const reset = (name: string) => (): void => set(name, null);
  // "More" open: the editor store knows, so the canvas draws this box above its neighbours
  // (the open section may reach over the box below; it is never hidden under it).
  const advanced = useEditorStore((s) => s.expanded.has(id));
  const setExpanded = useEditorStore((s) => s.setExpanded);
  useEffect(() => () => setExpanded(id, false), [id, setExpanded]); // forget it on removal
  const advancedId = useId();
  const opener = useRef<HTMLButtonElement>(null);
  const { getViewport, setViewport } = useReactFlow();
  const toggleMore = (): void => {
    setExpanded(id, !advanced);
    if (advanced) return;
    // Next frame the section is on the page: if the now-playing card or the window's edge
    // hides part of it, move the canvas up (revealMore.ts).
    requestAnimationFrame(() => {
      const button = opener.current;
      const box = button?.closest(".react-flow__node")?.getBoundingClientRect();
      const canvas = button?.closest("main.canvas")?.getBoundingClientRect();
      if (!button || !box || !canvas) return;
      const card = document.querySelector(".now-playing")?.getBoundingClientRect() ?? null;
      const shift = revealShift(box, button.getBoundingClientRect().top, canvas, card);
      if (shift === 0) return;
      const v = getViewport();
      void setViewport({ ...v, y: v.y - shift }, { duration: prefersReducedMotion() ? 0 : 200 });
    });
  };

  const system = paramOf<string>(b, "system") ?? "rossler";
  const sys = getSystem(system);
  // The small facts from the catalog index (always here; the tables arrive later, ADR 0032).
  const entry = systemFacts(system);
  const symbol = PARAM_SYMBOLS[entry.param] ?? entry.param;
  // The range (spec v0.9 §4.2, ADR 0033): which tables the knob reads. Whether the system has
  // a route is in the small index, so the switch is there at once (ADR 0041); the tables
  // the route's face draws arrive later (a re-render).
  useSystems([system]);
  const full = isLoaded(system) ? catalog.get(system) : null;
  const hasRoute = entry.hasRoute;
  const rangeSetting = (paramOf<string>(b, "range") ?? "chaos") as RangeName;
  // A system without a route plays "route" as "chaos" (the engine's rule): so does the face.
  const onRoute = hasRoute && rangeSetting === "route";
  const view = full?.forRange(onRoute ? "route" : "chaos") ?? null;
  const u = paramOf<number>(b, "param") ?? view?.uDefault ?? entry.uDefault;
  const amp = paramOf<number>(b, "amp") ?? 1;
  const tonality =
    paramOf<number>(b, "tonality") ?? (defaultParam("dynamical", "tonality") as number);
  const noteMidi = safeMidi(paramOf<string>(b, "note"), 57);
  const cents = paramOf<number>(b, "cents") ?? 0;
  const pMin = safeMidi(paramOf<string>(b, "pitch_min"), 33);
  const pMax = safeMidi(paramOf<string>(b, "pitch_max"), 81);
  const heard = audioVariables(sys);
  const left = paramOf<string>(b, "observable") ?? entry.defaultObservable;
  const right = paramOf<string>(b, "observable_right") ?? "";
  const resets = useAudioStore((s) => s.diagnostics[id]?.safety_resets ?? 0);
  const pitchDriven = driven(data, "pitch");
  // Coupling: who feeds the drive input, and whose orbit the screen draws as a ghost. The
  // selectors return strings, so the box re-renders only when the answer changes.
  const driver = usePatchStore((s) => driveSource(s.doc, id)?.box ?? null);
  const leader = usePatchStore((s) => ghostLeader(s.doc, id));
  const coupling =
    paramOf<number>(b, "coupling") ?? (defaultParam("dynamical", "coupling") as number);
  const couple = paramOf<string>(b, "couple") ?? entry.defaultCoupling;
  // The leader's orbit as a ghost on the screen.
  const ghost = useGhost(leader, id);

  // The parameter's real value (through the route's table on a route: its knob map is not a
  // line), and as ticks the classic value from the literature, or the route's landmarks.
  const pAt = (v: number): number => (view ? view.paramValue(v) : paramValue(entry, v));
  const pOf = (v: number): string => `${symbol} = ${roundSig(pAt(v), 4)}`;
  const uOfP = (p: number): number =>
    view ? knobOfParam(view, p) : (p - entry.pMin) / (entry.pMax - entry.pMin);
  const ticks: KnobTick[] = [];
  const route = onRoute ? (full?.routeJson ?? null) : null;
  if (route !== null) {
    const l = route.landmarks;
    const marks = [l.first_doubling, l.second_doubling, l.third_doubling, l.chaos];
    marks.forEach((m, i) => {
      ticks.push({ value: m.u, title: `${t.routeTicks[i]}: ${symbol} = ${roundSig(m.p, 5)}` });
    });
  } else {
    const uRef = uOfP(entry.pReference);
    if (uRef > 0 && uRef < 1) {
      ticks.push({
        value: Number(uRef.toFixed(4)),
        title: `${t.classic}: ${symbol} = ${entry.pReference}`,
      });
    }
  }
  const parseP = (text: string): number | null => {
    const p = Number(text.replace(",", "."));
    return Number.isFinite(p) ? Math.max(0, Math.min(1, Number(uOfP(p).toFixed(4)))) : null;
  };
  // Changing the range puts the knob back to the new range's default (the route starts at
  // one loop): the same number means another place on the other range (ADR 0040).
  const setRange = (v: RangeName): void => {
    usePatchStore
      .getState()
      .edit({ op: "setParams", id, params: { range: v === "chaos" ? null : v, param: null } });
  };

  const knob = (name: "param" | "amp" | "tonality") => {
    const live = driven(data, name);
    return live ? { blockId: id, name, signal: live } : null;
  };

  return (
    <BoxFrame
      data={data}
      selected={selected}
      width={DYNAMICAL_WIDTH}
      title={
        <SelectField
          label={t.system}
          className="title-select"
          title={systemName(sys)}
          value={system}
          options={systemOptions()}
          onChange={(v) => set("system", v)}
        />
      }
      screen={
        <div className="screen-with-ports" style={{ width: DYNAMICAL_WIDTH - 24 }}>
          <PhaseScreen
            blockId={id}
            system={system}
            u={u}
            range={onRoute ? "route" : "chaos"}
            width={DYNAMICAL_WIDTH - 24 - PORT_COLUMN}
            height={148}
            label={axesLabel(system)}
            ariaLabel={
              leader === null
                ? tt.orbitScreen(systemName(sys), axesLabel(system))
                : t.ghostScreen(systemName(sys), axesLabel(system), leader)
            }
            overlay={ghost}
          />
          <OutputNames names={["out", "sync"]} />
        </div>
      }
    >
      <Row data={data} port="pitch" className="note-row">
        <span className="row-label label">{t.note}</span>
        {pitchDriven ? (
          <span className="note-driven">
            <LiveText
              blockId={id}
              name="hz"
              format={formatHz}
              fallback={t.pitchFromCable}
              className="note-hz-live"
            />
            <span className="note-range" title={t.pitchRangeHint}>
              {midiToNote(pMin)}–{midiToNote(pMax)}
            </span>
          </span>
        ) : (
          <NotePicker
            label={t.note}
            midi={noteMidi}
            cents={cents}
            showHz
            onChange={(m) => set("note", midiToNote(m))}
          />
        )}
      </Row>
      <Row data={data} port="param">
        <Knob
          label={
            <>
              {t.parameter} <span className="symbol">{symbol}</span>
            </>
          }
          value={u}
          scale={UNIT}
          format={pOf}
          parse={parseP}
          ticks={ticks}
          live={knob("param")}
          drivenNote={t.driven}
          onChange={(v) => set("param", v)}
          onReset={reset("param")}
        />
        {hasRoute && (
          // The range switch sits in the Param row: it says what the knob walks through.
          <span className="range-switch-wrap" data-row="range" title={t.rangeTitle}>
            <Segmented
              label={t.range}
              className="range-switch vertical"
              value={onRoute ? "route" : "chaos"}
              options={[
                { value: "chaos", label: t.rangeChaos },
                { value: "route", label: t.rangeRoute },
              ]}
              onChange={setRange}
            />
          </span>
        )}
      </Row>
      {onRoute && (
        <Suspense fallback={<div className="route-row-pending" />}>
          <RouteRow
            id={id}
            system={system}
            u={u}
            driven={driven(data, "param") !== null}
            f0={pitchDriven ? null : hzOf(noteMidi, cents)}
          />
        </Suspense>
      )}
      <Row data={data} port="amp">
        <Knob
          label={t.amp}
          value={amp}
          scale={UNIT}
          format={two}
          parse={parsePercent}
          live={knob("amp")}
          drivenNote={t.driven}
          onChange={(v) => set("amp", v)}
          onReset={reset("amp")}
        />
      </Row>
      <Row data={data} port="tonality">
        <Knob
          label={t.tonality}
          value={tonality}
          scale={UNIT}
          format={formatPercent}
          parse={parsePercent}
          live={knob("tonality")}
          drivenNote={t.driven}
          onChange={(v) => set("tonality", v)}
          onReset={reset("tonality")}
        />
      </Row>
      <Row data={data} port="drive" className="drive-row">
        <span className="row-label label">{labelOf("drive")}</span>
        {driver === null ? (
          <span className="drive-status muted" title={t.driveNoneTitle}>
            {t.driveNone}
          </span>
        ) : (
          <span className="drive-status">{t.driveFrom(driver)}</span>
        )}
      </Row>
      {driver !== null && (
        <Suspense fallback={<p className="drive-opening">{t.driveOpening}</p>}>
          <CouplingRows
            id={id}
            data={data}
            system={system}
            variables={heard}
            coupling={coupling}
            couple={couple}
            recommended={entry.defaultCoupling}
          />
        </Suspense>
      )}

      <button
        ref={opener}
        type="button"
        className="disclosure nodrag"
        aria-expanded={advanced}
        aria-controls={advancedId}
        onClick={toggleMore}
      >
        <span className="chev" aria-hidden="true">
          ▸
        </span>
        {t.advanced}
      </button>
      {advanced && (
        <div className="advanced" id={advancedId}>
          <div className="row">
            <Knob
              label={t.cents}
              value={cents}
              scale={CENTS}
              bipolar
              size={36}
              format={(v) => `${v > 0 ? "+" : ""}${Math.round(v)} ¢`}
              parse={(s) => {
                const v = Math.round(Number(s.replace("¢", "")));
                return Number.isFinite(v) ? Math.max(-100, Math.min(100, v)) : null;
              }}
              onChange={(v) => set("cents", v)}
              onReset={reset("cents")}
            />
          </div>
          <div className="field-row" title={t.heardHint}>
            <span className="label">{t.heardLeft}</span>
            <Segmented
              className="vars"
              label={t.heardLeft}
              value={left}
              options={heard.map((v) => ({ value: v, label: v }))}
              onChange={(v) => set("observable", v)}
            />
          </div>
          <div className="field-row" title={t.heardHint}>
            <span className="label">{t.heardRight}</span>
            <Segmented
              className="vars"
              label={t.heardRight}
              value={right}
              options={[
                { value: "", label: t.same },
                ...heard.map((v) => ({ value: v, label: v })),
              ]}
              // "Same" removes the param: the box is mono (spec §4.2).
              onChange={(v) => set("observable_right", v === "" ? null : v)}
            />
          </div>
          <div className="field-row">
            <Switch
              label={t.pitchLock}
              value={paramOf<boolean>(b, "pitch_lock") ?? true}
              onChange={(v) => set("pitch_lock", v)}
            />
          </div>
          <div className="field-row">
            <span className="label">{t.ampCurve}</span>
            <Segmented
              label={t.ampCurve}
              value={paramOf<string>(b, "amp_curve") ?? "perceptual"}
              options={[
                { value: "perceptual", label: t.perceptual },
                { value: "linear", label: t.linear },
              ]}
              onChange={(v) => set("amp_curve", v)}
            />
          </div>
          <div className="field-row" title={t.pitchRangeHint}>
            <span className="label">{t.pitchRange}</span>
            <span className="range-pickers">
              <NotePicker
                label={`${t.pitchRange} min`}
                midi={pMin}
                compact
                max={pMax - 1}
                onChange={(m) => set("pitch_min", midiToNote(m))}
              />
              <span aria-hidden="true">–</span>
              <NotePicker
                label={`${t.pitchRange} max`}
                midi={pMax}
                compact
                min={pMin + 1}
                onChange={(m) => set("pitch_max", midiToNote(m))}
              />
            </span>
          </div>
        </div>
      )}
      <div className="box-foot">
        <button
          type="button"
          className="learn-link nodrag"
          onClick={() => useUiStore.getState().openLearnMore(id)}
        >
          {t.learnMore} <span aria-hidden="true">→</span>
        </button>
        {resets > 0 && (
          <span className="warn-badge">
            {resets} {t.resets}
          </span>
        )}
        {/* The id lives here: the title strip needs its width for long system names. */}
        <span className="box-id" title={id}>
          {id}
        </span>
      </div>
    </BoxFrame>
  );
}
