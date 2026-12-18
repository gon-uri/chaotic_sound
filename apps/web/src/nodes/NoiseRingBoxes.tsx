/**
 * The faces of the Noise and Ring modulator boxes (spec §4.15, §4.16, ADR 0026, ADR 0031).
 * Rack modules like the effects: a screen that draws what the box does, a level meter, the
 * names of the outputs beside their jacks, and one row per input. They load with the
 * playing faces (playingFaces.tsx), after the first paint.
 *
 * - Noise: its spectrum, which tilts from flat (white) to falling (pink) with Color; the
 *   outputs `out` (the sound) and `rand` (a random control value every sample).
 * - Ring modulator: inputs A and B on their own rows, Mix, and a picture of A and of the
 *   output at the frequencies the two voices are playing.
 */

import { defaultParam, splitRef, stableSeed } from "@chaotic-sound/engine";
import type { NodeProps } from "@xyflow/react";
import type { ReactNode } from "react";
import { boxSize, usePatchStore } from "../store/patchStore.ts";
import { labelOf, t } from "../strings.ts";
import { NumberField } from "../ui/controls.tsx";
import { formatPercent, parsePercent } from "../ui/format.ts";
import { Knob, type KnobLive } from "../ui/Knob.tsx";
import { linearScale } from "../ui/knobMath.ts";
import { OutputNames } from "../ui/OutputNames.tsx";
import { RingScreen, SpectrumScreen } from "../ui/screens/noiseRing.tsx";
import { cs } from "../ui/strings-coupling.ts";
import { type BoxData, BoxFrame, driven, paramOf, Row } from "./BoxFrame.tsx";

type BoxProps = NodeProps & { data: BoxData };

const UNIT = linearScale(0, 1);
const SCREEN_HEIGHT = 64;
const PORTS = 30;
const two = (v: number): string => v.toFixed(2);
const parseColor = (text: string): number | null => {
  const s = text.trim().toLowerCase();
  if (s === cs.white) return 0;
  if (s === cs.pink) return 1;
  return parsePercent(text);
};

function useBox(type: "noise" | "ringmod", id: string, data: BoxData) {
  const set = (name: string, value: number | null): void =>
    usePatchStore.getState().setParam(id, name, value);
  return {
    set,
    num: (name: string): number =>
      paramOf<number>(data.block, name) ?? (defaultParam(type, name) as number),
    live: (name: string): KnobLive | null => {
      const signal = driven(data, name);
      return signal ? { blockId: id, name, signal } : null;
    },
    width: boxSize(type).width,
  };
}

/** A screen with the output names beside it (the screens draw their own level bar). */
function Screens(props: {
  width: number;
  outputs: readonly string[];
  children: ReactNode;
}): ReactNode {
  return (
    <div className="screen-with-ports" style={{ width: props.width }}>
      {props.children}
      <OutputNames names={props.outputs} />
    </div>
  );
}

export function NoiseBox({ id, data, selected }: BoxProps): ReactNode {
  const box = useBox("noise", id, data);
  const color = box.num("color");
  const amp = box.num("amp");
  const seed = paramOf<number>(data.block, "seed") ?? stableSeed(id);
  const inner = box.width - 24;
  return (
    <BoxFrame
      data={data}
      selected={selected}
      width={box.width}
      screen={
        <Screens width={inner} outputs={["out", "rand"]}>
          <SpectrumScreen
            blockId={id}
            color={color}
            width={inner - PORTS}
            height={SCREEN_HEIGHT}
            label={cs.noiseScreen(cs.colorFormat(color))}
          />
        </Screens>
      }
    >
      <Row data={data} port="color">
        <Knob
          label={labelOf("color")}
          value={color}
          scale={UNIT}
          format={cs.colorFormat}
          parse={parseColor}
          live={box.live("color")}
          drivenNote={t.driven}
          onChange={(v) => box.set("color", v)}
          onReset={() => box.set("color", null)}
        />
      </Row>
      <Row data={data} port="amp">
        <Knob
          label={labelOf("amp")}
          value={amp}
          scale={UNIT}
          format={two}
          parse={parsePercent}
          live={box.live("amp")}
          drivenNote={t.driven}
          onChange={(v) => box.set("amp", v)}
          onReset={() => box.set("amp", null)}
        />
      </Row>
      <div className="field-row" title={cs.seedTitle}>
        <span className="label">{labelOf("seed")}</span>
        <NumberField
          label={labelOf("seed")}
          value={seed}
          min={0}
          max={2 ** 31 - 1}
          step={1}
          onChange={(v) => box.set("seed", Math.round(v))}
        />
      </div>
    </BoxFrame>
  );
}

/** The box plugged into one of this box's inputs, or null. */
function useSource(id: string, port: string): string | null {
  return usePatchStore((s) => {
    const cable = s.doc.cables.find((c) => c.to === `${id}.${port}`);
    return cable ? splitRef(cable.from)[0] : null;
  });
}

export function RingModBox({ id, data, selected }: BoxProps): ReactNode {
  const box = useBox("ringmod", id, data);
  const mix = box.num("mix");
  const sourceA = useSource(id, "a");
  const sourceB = useSource(id, "b");
  const inner = box.width - 24;
  return (
    <BoxFrame
      data={data}
      selected={selected}
      width={box.width}
      screen={
        <Screens width={inner} outputs={["out"]}>
          <RingScreen
            blockId={id}
            sourceA={sourceA}
            sourceB={sourceB}
            mix={mix}
            width={inner - PORTS}
            height={SCREEN_HEIGHT}
            label={cs.ringScreen}
          />
        </Screens>
      }
    >
      <Row data={data} port="a" />
      <Row data={data} port="b" />
      <Row data={data} port="mix">
        <Knob
          label={labelOf("mix")}
          value={mix}
          scale={UNIT}
          format={(m) => (m <= 0.005 ? cs.ringA : m >= 0.995 ? cs.ringProduct : formatPercent(m))}
          parse={parsePercent}
          live={box.live("mix")}
          drivenNote={t.driven}
          onChange={(v) => box.set("mix", v)}
          onReset={() => box.set("mix", null)}
        />
      </Row>
    </BoxFrame>
  );
}
