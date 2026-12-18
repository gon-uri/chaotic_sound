/**
 * The faces of the effect boxes Filter, Delay and Reverb (spec §4.6–4.9, ADR 0018).
 *
 * Each has a screen that draws what the box does (ui/screens/effects.tsx), a level meter of
 * its output, and one knob per setting. The knobs are in [0, 1] in the patch; their
 * readouts show the real unit (Hz, Q, ms, s), with the engine's own formulas.
 */

import {
  defaultParam,
  delayControl,
  delaySeconds,
  FILTER_MODES,
  type FilterMode,
  filterCutoffControl,
  filterCutoffHz,
  filterQ,
  filterResonanceControl,
  reverbControl,
  reverbSeconds,
} from "@chaotic-sound/engine";
import type { NodeProps } from "@xyflow/react";
import type { ReactNode } from "react";
import { useAudioStore } from "../audio/engineBridge.ts";
import { boxSize, usePatchStore } from "../store/patchStore.ts";
import { labelOf, t } from "../strings.ts";
import { Segmented, Switch } from "../ui/controls.tsx";
import {
  formatCutoff,
  formatPercent,
  formatShortTime,
  parseHz,
  parsePercent,
  parseTime,
} from "../ui/format.ts";
import { Knob, type KnobLive } from "../ui/Knob.tsx";
import { linearScale } from "../ui/knobMath.ts";
import { EchoScreen, ResponseScreen, TailScreen } from "../ui/screens/effects.tsx";
import { MeterScreen, readLevels } from "../ui/screens/meters.tsx";
import { type BoxData, BoxFrame, driven, paramOf, Row } from "./BoxFrame.tsx";

type BoxProps = NodeProps & { data: BoxData };
type EffectType = "filter" | "delay" | "reverb";

const UNIT = linearScale(0, 1);
const clamp01 = (v: number): number => Math.max(0, Math.min(1, Number(v.toFixed(4))));
const SCREEN_HEIGHT = 68;

/** What every effect face needs: its numbers (with defaults), setters and live knobs. */
function useEffectBox(type: EffectType, id: string, data: BoxData) {
  const set = (name: string, value: number | string | boolean | null): void =>
    usePatchStore.getState().setParam(id, name, value);
  return {
    set,
    /** A numeric setting, or its default from the engine's BLOCK_SPECS. */
    num: (name: string): number =>
      paramOf<number>(data.block, name) ?? (defaultParam(type, name) as number),
    reset: (name: string) => (): void => set(name, null),
    /** Set when a cable drives the knob: it then shows the probe's live value. */
    live: (name: string): KnobLive | null => {
      const signal = driven(data, name);
      return signal ? { blockId: id, name, signal } : null;
    },
    width: boxSize(type).width,
    screenWidth: boxSize(type).width - 24,
  };
}

/** The screen of an effect with a thin level meter of its output under it. */
function Screens(props: { id: string; width: number; children: ReactNode }): ReactNode {
  return (
    <div className="output-screens">
      {props.children}
      <MeterScreen
        read={() => readLevels(props.id, "audio")}
        channels={1}
        signal="audio"
        width={props.width}
        height={10}
      />
    </div>
  );
}

function Resets(props: { id: string }): ReactNode {
  const resets = useAudioStore((s) => s.diagnostics[props.id]?.safety_resets ?? 0);
  if (resets === 0) return null;
  return (
    <div className="box-foot">
      <span className="warn-badge">
        {resets} {t.resets}
      </span>
    </div>
  );
}

export function FilterBox({ id, data, selected }: BoxProps): ReactNode {
  const fx = useEffectBox("filter", id, data);
  const mode = (paramOf<string>(data.block, "mode") ??
    (defaultParam("filter", "mode") as string)) as FilterMode;
  const cutoff = fx.num("cutoff");
  const resonance = fx.num("resonance");
  const rate = useAudioStore((s) => s.sampleRate) || 48_000;
  return (
    <BoxFrame
      data={data}
      selected={selected}
      width={fx.width}
      screen={
        <Screens id={id} width={fx.screenWidth}>
          <ResponseScreen
            blockId={id}
            mode={mode}
            cutoff={cutoff}
            resonance={resonance}
            width={fx.screenWidth}
            height={SCREEN_HEIGHT}
            label={t.filterScreen}
          />
        </Screens>
      }
    >
      <Row data={data} port="in" />
      <div className="field-row">
        <span className="label">{labelOf("mode")}</span>
        <Segmented
          label={labelOf("mode")}
          value={mode}
          options={FILTER_MODES.map((m) => ({ value: m, ...t.filterModes[m] }))}
          onChange={(v) => fx.set("mode", v)}
        />
      </div>
      <Row data={data} port="cutoff">
        <Knob
          label={labelOf("cutoff")}
          value={cutoff}
          scale={UNIT}
          format={(u) => formatCutoff(filterCutoffHz(u, rate))}
          parse={(text) => {
            const hz = parseHz(text);
            return hz === null ? null : clamp01(filterCutoffControl(hz));
          }}
          live={fx.live("cutoff")}
          drivenNote={t.driven}
          onChange={(v) => fx.set("cutoff", v)}
          onReset={fx.reset("cutoff")}
        />
      </Row>
      <Row data={data} port="resonance">
        <Knob
          label={labelOf("resonance")}
          value={resonance}
          scale={UNIT}
          format={(r) => `Q ${filterQ(r).toFixed(2)}`}
          parse={(text) => {
            const q = Number(text.replace(/^\s*q\s*/i, "").replace(",", "."));
            return Number.isFinite(q) && q > 0 ? clamp01(filterResonanceControl(q)) : null;
          }}
          live={fx.live("resonance")}
          drivenNote={t.driven}
          onChange={(v) => fx.set("resonance", v)}
          onReset={fx.reset("resonance")}
        />
      </Row>
      <Resets id={id} />
    </BoxFrame>
  );
}

export function DelayBox({ id, data, selected }: BoxProps): ReactNode {
  const fx = useEffectBox("delay", id, data);
  const time = fx.num("time");
  const feedback = fx.num("feedback");
  const mix = fx.num("mix");
  const pingPong =
    paramOf<boolean>(data.block, "ping_pong") ?? (defaultParam("delay", "ping_pong") as boolean);
  return (
    <BoxFrame
      data={data}
      selected={selected}
      width={fx.width}
      screen={
        <Screens id={id} width={fx.screenWidth}>
          <EchoScreen
            blockId={id}
            time={time}
            feedback={feedback}
            mix={mix}
            pingPong={pingPong}
            width={fx.screenWidth}
            height={SCREEN_HEIGHT}
            label={t.echoScreen}
          />
        </Screens>
      }
    >
      <Row data={data} port="in" />
      <Row data={data} port="time">
        <Knob
          label={labelOf("time")}
          value={time}
          scale={UNIT}
          format={(u) => formatShortTime(delaySeconds(u))}
          parse={(text) => {
            const seconds = parseTime(text, 3.0001); // a bare "230" means milliseconds
            return seconds === null ? null : clamp01(delayControl(seconds));
          }}
          live={fx.live("time")}
          drivenNote={t.driven}
          onChange={(v) => fx.set("time", v)}
          onReset={fx.reset("time")}
        />
      </Row>
      <div className="row" title={t.feedbackHint}>
        <Knob
          label={labelOf("feedback")}
          value={feedback}
          scale={UNIT}
          format={formatPercent}
          parse={parsePercent}
          onChange={(v) => fx.set("feedback", v)}
          onReset={fx.reset("feedback")}
        />
      </div>
      <Row data={data} port="mix">
        <Knob
          label={labelOf("mix")}
          value={mix}
          scale={UNIT}
          format={formatPercent}
          parse={parsePercent}
          live={fx.live("mix")}
          drivenNote={t.driven}
          onChange={(v) => fx.set("mix", v)}
          onReset={fx.reset("mix")}
        />
      </Row>
      <div className="field-row" title={t.pingPongHint}>
        <Switch
          label={labelOf("ping_pong")}
          value={pingPong}
          onChange={(v) => fx.set("ping_pong", v)}
        />
      </div>
      <Resets id={id} />
    </BoxFrame>
  );
}

export function ReverbBox({ id, data, selected }: BoxProps): ReactNode {
  const fx = useEffectBox("reverb", id, data);
  const size = fx.num("size");
  const decay = fx.num("decay");
  const damping = fx.num("damping");
  const mix = fx.num("mix");
  /** A knob without an input port, in percent. */
  const plain = (name: string, value: number): ReactNode => (
    <Knob
      label={labelOf(name)}
      value={value}
      scale={UNIT}
      format={formatPercent}
      parse={parsePercent}
      onChange={(v) => fx.set(name, v)}
      onReset={fx.reset(name)}
    />
  );
  return (
    <BoxFrame
      data={data}
      selected={selected}
      width={fx.width}
      screen={
        <Screens id={id} width={fx.screenWidth}>
          <TailScreen
            blockId={id}
            size={size}
            decay={decay}
            damping={damping}
            mix={mix}
            width={fx.screenWidth}
            height={SCREEN_HEIGHT}
            label={t.tailScreen}
          />
        </Screens>
      }
    >
      <Row data={data} port="in" />
      <div className="row">
        <Knob
          label={labelOf("decay")}
          value={decay}
          scale={UNIT}
          format={(u) => formatShortTime(reverbSeconds(u))}
          parse={(text) => {
            const seconds = parseTime(text);
            return seconds === null ? null : clamp01(reverbControl(seconds));
          }}
          onChange={(v) => fx.set("decay", v)}
          onReset={fx.reset("decay")}
        />
      </div>
      <div className="row" title={t.sizeHint}>
        {plain("size", size)}
      </div>
      <div className="row" title={t.dampingHint}>
        {plain("damping", damping)}
      </div>
      <Row data={data} port="mix">
        <Knob
          label={labelOf("mix")}
          value={mix}
          scale={UNIT}
          format={formatPercent}
          parse={parsePercent}
          live={fx.live("mix")}
          drivenNote={t.driven}
          onChange={(v) => fx.set("mix", v)}
          onReset={fx.reset("mix")}
        />
      </Row>
      <Resets id={id} />
    </BoxFrame>
  );
}
