/**
 * One React Flow node component per box type (spec §4), and a generic face for any type the
 * engine knows but this file does not (new boxes appear without new UI code).
 */

import { BLOCK_SPECS, type BlockType, defaultParam, type ParamSpec } from "@chaotic-sound/engine";
import type { NodeProps, NodeTypes } from "@xyflow/react";
import { lazy, type ReactNode, Suspense } from "react";
import { ExportButton } from "../editor/ExportButton.tsx";
import { guardFace } from "../guard/faceGuard.tsx";
import { catalog, isLoaded, systemFacts } from "../store/catalog.ts";
import { boxSize, usePatchStore } from "../store/patchStore.ts";
import { labelOf, t } from "../strings.ts";
import {
  NumberField,
  Segmented,
  SelectField,
  SHAPES,
  ShapeIcon,
  type ShapeName,
  Switch,
  TextField,
} from "../ui/controls.tsx";
import { formatSeconds } from "../ui/format.ts";
import { Knob } from "../ui/Knob.tsx";
import { linearScale, logScale } from "../ui/knobMath.ts";
import { MeterScreen, readLevels, ScopeScreen } from "../ui/screens/meters.tsx";
import { WaveScreen } from "../ui/screens/WaveScreen.tsx";
import { type BoxData, BoxFrame, driven, paramOf, Row } from "./BoxFrame.tsx";
import { CurtainNode } from "./CurtainNode.tsx";
import { DynamicalBox } from "./DynamicalBox.tsx";
import { DelayBox, FilterBox, ReverbBox } from "./EffectBoxes.tsx";

type BoxProps = NodeProps & { data: BoxData };

const UNIT = linearScale(0, 1);
/** The period knob covers 50 ms (a buzz) to 10 minutes (a slow drift), logarithmically. */
const PERIOD = logScale(0.05, 600);
const two = (v: number): string => v.toFixed(2);
const parseUnit = (text: string): number | null => {
  const v = Number(text.replace(",", "."));
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : null;
};
const setter =
  (id: string) =>
  (name: string, value: number | string | boolean | null): void =>
    usePatchStore.getState().setParam(id, name, value);

/** Inner width of a box's screen: the box width minus the padding on both sides. */
const screenWidth = (type: BlockType): number => boxSize(type).width - 24;

export function ModulatorBox({ id, data, selected }: BoxProps): ReactNode {
  const b = data.block;
  const set = setter(id);
  const shape = (paramOf<string>(b, "shape") ?? "sine") as ShapeName;
  const period = paramOf<number>(b, "period_s") ?? 4;
  const once = paramOf<string>(b, "mode") === "once";
  return (
    <BoxFrame
      data={data}
      selected={selected}
      width={boxSize("modulator").width}
      screen={
        <WaveScreen
          blockId={id}
          shape={shape}
          periodS={period}
          once={once}
          width={screenWidth("modulator")}
          height={64}
        />
      }
    >
      <div className="field-row">
        <Segmented
          label={t.shape}
          className="shapes"
          value={shape}
          options={SHAPES.map((s) => ({
            value: s,
            label: <ShapeIcon shape={s} />,
            title: t.shapes[s],
          }))}
          onChange={(v) => set("shape", v)}
        />
      </div>
      <Row data={data}>
        <Knob
          label={t.period}
          value={period}
          scale={PERIOD}
          format={formatSeconds}
          parse={(s) => {
            const v = Number(s.replace(",", ".").replace(/\s*s$/, ""));
            return Number.isFinite(v) && v >= 0.001 ? v : null;
          }}
          onChange={(v) => set("period_s", v)}
          onReset={() => set("period_s", null)}
        />
        <Segmented
          label={t.mode}
          className="vertical"
          value={once ? "once" : "loop"}
          options={[
            { value: "loop", label: t.loop },
            { value: "once", label: t.once },
          ]}
          onChange={(v) => set("mode", v)}
        />
      </Row>
    </BoxFrame>
  );
}

export function SumBox({ id, data, selected }: BoxProps): ReactNode {
  const b = data.block;
  const type = b.type;
  const control = type === "control_sum";
  return (
    <BoxFrame
      data={data}
      selected={selected}
      width={boxSize(type).width}
      screen={
        <MeterScreen
          read={() => readLevels(id, control ? "control" : "audio")}
          channels={1}
          signal={control ? "control" : "audio"}
          linear={control}
          width={screenWidth(type)}
          height={16}
        />
      }
    >
      <Row data={data} port="in" />
      <Row data={data}>
        <Knob
          label={t.gain}
          value={paramOf<number>(b, "gain") ?? 1}
          scale={UNIT}
          format={two}
          parse={parseUnit}
          onChange={(v) => setter(id)("gain", v)}
          onReset={() => setter(id)("gain", null)}
        />
        {!control && (
          <Segmented
            label={labelOf("law")}
            className="vertical"
            value={paramOf<string>(b, "law") ?? "sum"}
            options={[
              { value: "sum", label: labelOf("sum"), title: t.lawSumTitle },
              { value: "even", label: labelOf("even"), title: t.lawEvenTitle },
            ]}
            onChange={(v) => setter(id)("law", v)}
          />
        )}
      </Row>
    </BoxFrame>
  );
}

export function OutputBox({ id, data, selected }: BoxProps): ReactNode {
  const b = data.block;
  const w = screenWidth("output");
  return (
    <BoxFrame
      data={data}
      selected={selected}
      width={boxSize("output").width}
      screen={
        <div className="output-screens">
          <ScopeScreen width={w} height={60} />
          <MeterScreen
            read={() => readLevels(id, "stereo", true)}
            channels={2}
            signal="audio"
            width={w}
            height={14}
          />
        </div>
      }
    >
      <Row data={data} port="in" />
      <Row data={data}>
        <Knob
          label={t.volume}
          value={paramOf<number>(b, "volume") ?? 0.8}
          scale={UNIT}
          format={two}
          parse={parseUnit}
          onChange={(v) => setter(id)("volume", v)}
          onReset={() => setter(id)("volume", null)}
        />
      </Row>
      <div className="box-foot">
        <ExportButton />
      </div>
    </BoxFrame>
  );
}

/** A voice's Param has no fixed default: it is where its system starts (the catalog says). */
function catalogDefault(b: BoxData["block"], name: string): number | null {
  if (name !== "param" || (b.type !== "dynamical" && b.type !== "chaos")) return null;
  const system = paramOf<string>(b, "system") ?? String(defaultParam(b.type, "system"));
  const onRoute = paramOf<string>(b, "range") === "route" && isLoaded(system);
  return onRoute ? catalog.get(system).forRange("route").uDefault : systemFacts(system).uDefault;
}

/** One control for a parameter of a box type we have no custom face for. */
function GenericControl(props: { data: BoxData; name: string; spec: ParamSpec }): ReactNode {
  const { data, name, spec } = props;
  const b = data.block;
  const set = setter(b.id);
  const label = labelOf(name);
  const value =
    paramOf<number | string | boolean>(b, name) ?? spec.default ?? catalogDefault(b, name);
  switch (spec.kind) {
    case "number":
    case "integer": {
      const n = typeof value === "number" ? value : spec.min;
      if (spec.kind === "number" && spec.min === 0 && spec.max === 1) {
        const live = driven(data, name);
        return (
          <Knob
            label={label}
            value={n}
            scale={UNIT}
            format={two}
            parse={parseUnit}
            live={live ? { blockId: b.id, name, signal: live } : null}
            drivenNote={t.driven}
            onChange={(v) => set(name, v)}
            onReset={() => set(name, null)}
          />
        );
      }
      return (
        <>
          <span className="row-label label">{label}</span>
          <NumberField
            label={label}
            value={n}
            min={spec.min}
            max={spec.max}
            step={spec.kind === "integer" ? 1 : undefined}
            onChange={(v) => set(name, v)}
          />
        </>
      );
    }
    case "enum":
      return (
        <>
          <span className="row-label label">{label}</span>
          <SelectField
            label={label}
            value={typeof value === "string" ? value : (spec.values[0] ?? "")}
            options={spec.values.map((v) => ({ value: v, label: labelOf(v) }))}
            onChange={(v) => set(name, v)}
          />
        </>
      );
    case "boolean":
      return <Switch label={label} value={value === true} onChange={(v) => set(name, v)} />;
    default:
      return (
        <>
          <span className="row-label label">{label}</span>
          <TextField
            label={label}
            value={typeof value === "string" ? value : ""}
            onChange={(v) => set(name, v)}
          />
        </>
      );
  }
}

/**
 * The face of any box type without a custom one: a meter of its output, then one row per
 * input port that has no parameter of the same name, then one row per parameter (an input
 * port named like a parameter sits on that parameter's row).
 */
export function GenericBox({ id, data, selected }: BoxProps): ReactNode {
  const type = data.block.type;
  const spec = BLOCK_SPECS[type];
  const params = Object.entries(spec?.params ?? {});
  const paramNames = new Set(params.map(([n]) => n));
  const loneInputs = (spec?.inputs ?? []).filter((p) => !paramNames.has(p.name));
  const out = spec?.outputs[0];
  return (
    <BoxFrame
      data={data}
      selected={selected}
      width={boxSize(type).width}
      screen={
        out && (
          <MeterScreen
            read={() => readLevels(id, out.type)}
            channels={1}
            signal={out.type}
            linear={out.type === "control"}
            width={screenWidth(type)}
            height={16}
          />
        )
      }
    >
      {loneInputs.map((p) => (
        <Row key={p.name} data={data} port={p.name} />
      ))}
      {params.map(([name, ps]) => (
        <Row key={name} data={data} port={name} className="generic">
          <GenericControl data={data} name={name} spec={ps} />
        </Row>
      ))}
    </BoxFrame>
  );
}

/** Dev only: `?genericfaces` in the address shows every box with the generic face. */
const GENERIC_ONLY = new URLSearchParams(globalThis.location?.search ?? "").has("genericfaces");

/**
 * The playing boxes' faces load in their own chunk (nodes/playingFaces.tsx). `lazy` is
 * React's way to render a component whose code arrives later; until it does, `Suspense`
 * shows the generic face in its place (a few milliseconds, once). The chunk is fetched as
 * soon as the browser is idle, so it is usually there before anyone adds such a box.
 */
const loadPlayingFaces = () => import("./playingFaces.tsx");
// The chunk also holds helpers that are not box faces (the voice's open Drive row, its ghost
// and the words of a refused cable): `Exclude` leaves them out of the faces' names.
type PlayingFace = Exclude<
  keyof Awaited<ReturnType<typeof loadPlayingFaces>>,
  "CouplingRows" | "ghostOverlay" | "refusal"
>;

// Called once per box type when this module loads (never during a render), so each face
// keeps one identity and React never remounts it: the lint rule's worry does not apply.
function lazyFace(name: PlayingFace): (p: BoxProps) => ReactNode {
  const Face = lazy(() => loadPlayingFaces().then((m) => ({ default: m[name] })));
  // biome-ignore lint/correctness/noComponentHookFactories: called only at module load
  return function LazyFace(p: BoxProps): ReactNode {
    return (
      <Suspense fallback={<GenericBox {...p} />}>
        <Face {...p} />
      </Suspense>
    );
  };
}

if (typeof window !== "undefined") {
  const idle = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 200));
  idle(() => void loadPlayingFaces());
}

const CUSTOM_FACES: Readonly<Record<string, (p: BoxProps) => ReactNode>> = {
  dynamical: DynamicalBox,
  modulator: ModulatorBox,
  sum: SumBox,
  control_sum: SumBox,
  output: OutputBox,
  filter: FilterBox,
  delay: DelayBox,
  reverb: ReverbBox,
  keyboard: lazyFace("KeyboardBox"),
  envelope: lazyFace("EnvelopeBox"),
  chaos: lazyFace("ChaosBox"),
  sample_hold: lazyFace("SampleHoldBox"),
  quantizer: lazyFace("QuantizerBox"),
  noise: lazyFace("NoiseBox"),
  ringmod: lazyFace("RingModBox"),
};

/**
 * React Flow node types, built from the engine's list of block types. Names are prefixed
 * ("box_output") because React Flow has built-in types called "input" and "output".
 */
export const nodeTypes: NodeTypes = {
  ...Object.fromEntries(
    Object.keys(BLOCK_SPECS).map((type) => [
      `box_${type}`,
      // A fault in a face stays in its box (guard/faceGuard.tsx, ADR 0051).
      guardFace((GENERIC_ONLY ? undefined : CUSTOM_FACES[type]) ?? GenericBox, GenericBox),
    ]),
  ),
  // Any box while the curtain is down (teach/curtain.ts, ADR 0035).
  curtain: CurtainNode,
} as NodeTypes;
