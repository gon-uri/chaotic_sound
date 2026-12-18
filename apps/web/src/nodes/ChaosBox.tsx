/**
 * The Chaos box (spec §4.12): a chaotic system run slowly, one loop every `period_s` seconds,
 * whose x, y and z come out as control signals and whose gate fires when the orbit crosses
 * a plane (a Poincaré section). Chaos as a composer.
 *
 * The face: the attractor in the control colour with the section plane drawn in it
 * (ChaosScreen), the four outputs with live meters, the system as the title, and controls
 * for the parameter (with its classic value), the period, the section and the threshold.
 * Under the section, one line says what that section does for this system, from the study
 * `docs/studies/chaos-box.md`: a clock, or an irregular trigger, and how often it fires.
 */

import { defaultParam, getSystem, SYSTEMS, servesBox } from "@chaotic-sound/engine";
import type { NodeProps } from "@xyflow/react";
import { lazy, type ReactNode, Suspense, useState } from "react";
import { useAudioStore } from "../audio/engineBridge.ts";
import { shortSystemName, systemName } from "../i18n/strings.ts";
import { isBurster } from "../learn/bursters.ts";
import { ls } from "../learn/strings.ts";
import { paramValue, systemFacts } from "../store/catalog.ts";
import { boxSize, usePatchStore } from "../store/patchStore.ts";
import { useUiStore } from "../store/uiStore.ts";
import { boxName, labelOf, t } from "../strings.ts";
import { Segmented, SelectField } from "../ui/controls.tsx";
import { formatPercent, formatShortTime, parsePercent } from "../ui/format.ts";
import { Knob, type KnobTick } from "../ui/Knob.tsx";
import { linearScale, logScale, roundSig } from "../ui/knobMath.ts";
import { PortColumn } from "../ui/Lamp.tsx";
import {
  formatPeriod,
  loopsText,
  parsePeriod,
  SECTION_NOTES,
  sectionFacts,
} from "../ui/playing.ts";
import { chaosView } from "../ui/projection.ts";
import { ChaosScreen } from "../ui/screens/ChaosScreen.tsx";
import { axesLabel } from "../ui/screens/PhaseScreen.tsx";
import { type BoxData, BoxFrame, driven, paramOf, Row } from "./BoxFrame.tsx";
import { PARAM_SYMBOLS } from "./DynamicalBox.tsx";
import "./neuron.css";

type BoxProps = NodeProps & { data: BoxData };

/**
 * A bursting neuron's face (ADR 0042): its spike train, in its own chunk, loaded the first
 * time a Chaos box runs a burster. `lazy` renders a component whose code arrives later;
 * `Suspense` shows its fallback (here an empty screen of the same size) meanwhile.
 */
const NeuronScreen = lazy(() =>
  import("./neuronFace.tsx").then((m) => ({ default: m.NeuronScreen })),
);
type NeuronView = "spikes" | "orbit";

const UNIT = linearScale(0, 1);
/** 10 ms (a buzz of gates) to 10 minutes (a slow drift), logarithmically. */
const PERIOD = logScale(0.01, 600);
const PORT_COLUMN = 44;
const SCREEN_HEIGHT = 136;
const SECTIONS = ["x", "y", "z"] as const;
type Section = (typeof SECTIONS)[number];

/**
 * The Chaos box offers the systems it may run (spec v0.9 §7 `boxes`: every one, the
 * Hindmarsh–Rose neuron included) whose variables are x, y and z, by the first word of their
 * name ("Duffing (forced)" → "Duffing"): the title strip is short.
 */
const XYZ_SYSTEMS = SYSTEMS.filter((s) => servesBox(s, "chaos") && s.variables.join() === "x,y,z");
const systemOptions = () => XYZ_SYSTEMS.map((s) => ({ value: s.name, label: shortSystemName(s) }));

/** "Lorenz · x: an irregular trigger, about one rise every 4 loops (0.40 s)". */
function sectionHint(system: string, section: Section, periodS: number): string | null {
  const facts = sectionFacts(system, section, periodS);
  if (facts === null) return null;
  const { count, perLoop, several } = loopsText(facts.loops);
  let name = system;
  try {
    name = systemName(getSystem(system));
  } catch {
    // keep the id
  }
  const every = formatShortTime(facts.seconds);
  const rate = several ? t.sectionRises(count, every) : t.sectionRate(count, perLoop, every);
  const note = SECTION_NOTES[system]?.[section];
  const extra = note === undefined ? "" : `; ${t.sectionNotes[note]}`;
  return `${name} · ${section}: ${t.sectionKinds[facts.kind]}, ${rate}${extra}`;
}

export function ChaosBox({ id, data, selected }: BoxProps): ReactNode {
  const b = data.block;
  const set = (name: string, value: number | string | boolean | null): void =>
    usePatchStore.getState().setParam(id, name, value);
  const width = boxSize("chaos").width;
  const system = paramOf<string>(b, "system") ?? (defaultParam("chaos", "system") as string);
  // The small facts from the catalog index (always here; the tables arrive later, ADR 0032).
  const entry = systemFacts(system);
  const symbol = PARAM_SYMBOLS[entry.param] ?? entry.param;
  // The knob's default is the catalog's u_default (the system's classic chaotic regime).
  const u = paramOf<number>(b, "param") ?? entry.uDefault;
  const period = paramOf<number>(b, "period_s") ?? (defaultParam("chaos", "period_s") as number);
  const section = (paramOf<string>(b, "section") ??
    (defaultParam("chaos", "section") as string)) as Section;
  const threshold =
    paramOf<number>(b, "threshold") ?? (defaultParam("chaos", "threshold") as number);
  const resets = useAudioStore((s) => s.diagnostics[id]?.safety_resets ?? 0);
  const live = driven(data, "param");
  const displayName = systemName(getSystem(system));

  // Param as the system's own parameter, with its classic value from the literature.
  const pOf = (v: number): string => `${symbol} = ${roundSig(paramValue(entry, v), 4)}`;
  const uOfP = (p: number): number => (p - entry.pMin) / (entry.pMax - entry.pMin);
  const ticks: KnobTick[] = [];
  const uRef = uOfP(entry.pReference);
  if (uRef > 0 && uRef < 1) {
    ticks.push({
      value: Number(uRef.toFixed(4)),
      title: `${t.classic}: ${symbol} = ${entry.pReference}`,
    });
  }
  const parseP = (text: string): number | null => {
    const p = Number(text.replace(",", "."));
    return Number.isFinite(p) ? Math.max(0, Math.min(1, Number(uOfP(p).toFixed(4)))) : null;
  };
  const hint = sectionHint(system, section, period);
  const screenW = width - 24 - PORT_COLUMN;
  // A neuron shows its spike train by default; its orbit stays one click away (not saved).
  const [view, setView] = useState<NeuronView>("spikes");
  const neuron = isBurster(system);
  const orbitScreen = (
    <ChaosScreen
      blockId={id}
      system={system}
      u={u}
      section={section}
      threshold={threshold}
      width={screenW}
      height={SCREEN_HEIGHT}
      label={axesLabel(system, chaosView(system, SECTIONS.indexOf(section)))}
      ariaLabel={t.chaosScreen(displayName, `${section} = ${formatPercent(threshold)}`)}
    />
  );

  return (
    <BoxFrame
      data={data}
      selected={selected}
      width={width}
      title={
        <span className="title-pair">
          <span className="title-kind">{boxName("chaos")}</span>
          <SelectField
            label={t.system}
            className="title-select"
            title={t.chaosSystemTitle}
            value={system}
            options={systemOptions()}
            onChange={(v) => set("system", v)}
          />
        </span>
      }
      screen={
        <div className="screen-with-ports" style={{ width: width - 24 }}>
          {neuron ? (
            <div className="neuron-screen">
              {view === "spikes" ? (
                <Suspense
                  fallback={
                    <div className="screen" style={{ width: screenW, height: SCREEN_HEIGHT }} />
                  }
                >
                  <NeuronScreen
                    blockId={id}
                    system={system}
                    u={u}
                    section={section}
                    threshold={threshold}
                    periodS={period}
                    width={screenW}
                    height={SCREEN_HEIGHT}
                  />
                </Suspense>
              ) : (
                orbitScreen
              )}
              <div className="neuron-bar">
                <Segmented
                  label={ls.neuron.view}
                  className="neuron-view"
                  value={view}
                  options={[
                    { value: "spikes", label: ls.neuron.spikes, title: ls.neuron.spikesTitle },
                    { value: "orbit", label: ls.neuron.orbit, title: ls.neuron.orbitTitle },
                  ]}
                  onChange={setView}
                />
                {view === "spikes" && (
                  // The engine keeps 4 periods of the neuron (BURST_TRAIL_CAPACITY).
                  <span className="neuron-span">{ls.neuron.span(formatShortTime(4 * period))}</span>
                )}
              </div>
            </div>
          ) : (
            orbitScreen
          )}
          <PortColumn
            blockId={id}
            lampTitle={t.gateLampTitle}
            ports={[
              { name: "x", label: "x" },
              { name: "y", label: "y" },
              { name: "z", label: "z" },
              { name: "gate", label: labelOf("gate"), gate: true },
            ]}
          />
        </div>
      }
    >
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
          live={live ? { blockId: id, name: "param", signal: live } : null}
          drivenNote={t.driven}
          onChange={(v) => set("param", v)}
          onReset={() => set("param", null)}
        />
      </Row>
      <Row data={data} name="period" title={t.periodHint}>
        <Knob
          label={labelOf("period_s")}
          value={period}
          scale={PERIOD}
          format={formatPeriod}
          parse={parsePeriod}
          onChange={(v) => set("period_s", v)}
          onReset={() => set("period_s", null)}
        />
      </Row>
      <div className="section-block" data-row="section">
        <div className="field-row">
          <span className="label">{labelOf("section")}</span>
          <Segmented
            label={labelOf("section")}
            className="vars"
            value={section}
            options={SECTIONS.map((v) => ({ value: v, label: v }))}
            onChange={(v) => set("section", v)}
          />
        </div>
        {hint && (
          <p className="section-hint" title={t.sectionHintTitle}>
            {hint}
          </p>
        )}
      </div>
      <Row data={data} name="threshold" title={t.thresholdHint}>
        <Knob
          label={labelOf("threshold")}
          value={threshold}
          scale={UNIT}
          format={formatPercent}
          parse={parsePercent}
          onChange={(v) => set("threshold", v)}
          onReset={() => set("threshold", null)}
        />
      </Row>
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
      </div>
    </BoxFrame>
  );
}
