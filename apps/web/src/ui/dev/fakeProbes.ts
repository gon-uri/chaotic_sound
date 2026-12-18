/**
 * DEVELOPMENT ONLY: a fake probe publisher, so the displays can be built, screenshotted and
 * tested without the engine's probes. Enabled by `?fakeprobes` in the page address
 * (App.tsx loads this file only then). Combine with `?mute` to keep the speakers silent.
 *
 *   ?fakeprobes          publish while the patch plays (press Play)
 *   ?fakeprobes=always   publish even when stopped
 *   ?fakeprobes=slow     move the trails slowly, to look at them closely
 *
 * It imitates the contract of audio/probes.ts at 30 frames a second: modulators and
 * control sums publish `out`; dynamical boxes integrate their system with the engine's
 * `attractorPoints` and publish a trail of about 8 oscillations (32 points each), plus
 * `param`, `amp`, `tonality`, `hz` and `level`; sums and the output publish levels. A Chaos
 * box that runs a bursting neuron publishes its dense trail (256 points per period, ADR 0042)
 * and its outputs and gate; other Chaos boxes publish nothing.
 * The levels are rough guesses, not the engine's arithmetic.
 */

import {
  type AttractorPoints,
  attractorPoints,
  BURST_TRAIL_CAPACITY,
  BURST_TRAIL_PER_PERIOD,
  defaultParam,
  midiToHz,
  noteToHz,
  noteToMidi,
  shapeValue,
  splitRef,
} from "@chaotic-sound/engine";
import { useAudioStore } from "../../audio/engineBridge.ts";
import { type BlockProbe, clearProbes, publishProbes } from "../../audio/probes.ts";
import { isBurster } from "../../learn/bursters.ts";
import { catalog, isLoaded } from "../../store/catalog.ts";
import { usePatchStore } from "../../store/patchStore.ts";

const FRAME_MS = 33;
const PER_OSC = 32;
const TRAIL_OSC = 8;
const RUN = 12_000;

interface Voice {
  system: string;
  u: number;
  run: AttractorPoints;
  index: number;
}

let started = false;

export function startFakeProbes(): void {
  if (started) return; // a hot reload of App.tsx calls this again: keep one publisher
  started = true;
  const mode = new URLSearchParams(location.search).get("fakeprobes") ?? "";
  const voices = new Map<string, Voice>();
  let t0 = performance.now();
  let wasOn = false;

  setInterval(() => {
    const on = useAudioStore.getState().playing || mode.includes("always");
    if (!on) {
      if (wasOn) clearProbes();
      wasOn = false;
      return;
    }
    if (!wasOn) t0 = performance.now();
    wasOn = true;
    const t = (performance.now() - t0) / 1000;
    const doc = usePatchStore.getState().doc;
    const byId = new Map(doc.blocks.map((b) => [b.id, b]));
    const p = (id: string, name: string): unknown => byId.get(id)?.params?.[name] ?? undefined;
    const into = (id: string, port: string): string[] =>
      doc.cables.filter((c) => c.to === `${id}.${port}`).map((c) => splitRef(c.from)[0]);

    const probes = new Map<string, BlockProbe>();
    const control = new Map<string, number>();
    const level = new Map<string, number>();

    // Control sources first: modulators, then control sums (a few passes for chains).
    for (const b of doc.blocks) {
      if (b.type !== "modulator") continue;
      const period = (p(b.id, "period_s") as number | undefined) ?? 4;
      const c = t / period;
      const phase = p(b.id, "mode") === "once" ? Math.min(c, 1) : c - Math.floor(c);
      const shape = ((p(b.id, "shape") as string | undefined) ?? "sine") as Parameters<
        typeof shapeValue
      >[0];
      control.set(b.id, shapeValue(shape, phase));
    }
    for (let pass = 0; pass < 3; pass++) {
      for (const b of doc.blocks) {
        if (b.type !== "control_sum") continue;
        const gain = (p(b.id, "gain") as number | undefined) ?? 1;
        const sum = into(b.id, "in").reduce((s, src) => s + (control.get(src) ?? 0), 0);
        control.set(b.id, Math.max(0, Math.min(1, gain * sum)));
      }
    }
    for (const [id, out] of control) probes.set(id, { values: { out }, trail: null, dim: 0 });
    const cv = (id: string, port: string, manual: number): number => {
      const src = into(id, port)[0];
      return src !== undefined ? (control.get(src) ?? 0) : manual;
    };

    for (const b of doc.blocks) {
      if (b.type !== "dynamical") continue;
      const system = (p(b.id, "system") as string | undefined) ?? "rossler";
      if (!isLoaded(system)) continue; // its tables are still downloading (ADR 0032)
      const entry = catalog.get(system);
      const u = cv(b.id, "param", (p(b.id, "param") as number | undefined) ?? entry.uDefault);
      const amp = cv(b.id, "amp", (p(b.id, "amp") as number | undefined) ?? 1);
      const tonality = cv(
        b.id,
        "tonality",
        (p(b.id, "tonality") as number | undefined) ??
          (defaultParam("dynamical", "tonality") as number),
      );
      const cents = (p(b.id, "cents") as number | undefined) ?? 0;
      const pitchSrc = into(b.id, "pitch")[0];
      let hz: number;
      if (pitchSrc !== undefined) {
        const lo = noteToMidi((p(b.id, "pitch_min") as string | undefined) ?? "A1");
        const hi = noteToMidi((p(b.id, "pitch_max") as string | undefined) ?? "A5");
        hz = midiToHz(lo + (control.get(pitchSrc) ?? 0) * (hi - lo) + cents / 100);
      } else {
        hz = noteToHz((p(b.id, "note") as string | undefined) ?? "A3", cents);
      }
      let v = voices.get(b.id);
      if (!v || v.system !== system || Math.abs(v.u - u) > 0.01) {
        const run = attractorPoints(catalog, system, u, RUN, PER_OSC, 10);
        v = { system, u, run, index: v?.system === system ? v.index % RUN : TRAIL_OSC * PER_OSC };
        voices.set(b.id, v);
      }
      const step = mode.includes("slow") ? 6 : Math.round((hz / 30) * PER_OSC);
      v.index = (v.index + step) % RUN;
      const n = TRAIL_OSC * PER_OSC;
      const dim = v.run.dim;
      const trail = new Float32Array(n * dim);
      for (let i = 0; i < n; i++) {
        const j = (v.index - n + i + RUN) % RUN;
        for (let k = 0; k < dim; k++) trail[i * dim + k] = v.run.points[j * dim + k]!;
      }
      const lvl = 0.35 * amp * (0.85 + 0.15 * Math.random());
      level.set(b.id, lvl);
      probes.set(b.id, { values: { param: u, amp, tonality, hz, level: lvl }, trail, dim });
    }

    // A bursting neuron in a Chaos box (ADR 0042): its trail, outputs and gate.
    for (const b of doc.blocks) {
      if (b.type !== "chaos") continue;
      const system = (p(b.id, "system") as string | undefined) ?? "lorenz";
      if (!isBurster(system) || !isLoaded(system)) continue;
      const entry = catalog.get(system);
      const u = cv(b.id, "param", (p(b.id, "param") as number | undefined) ?? entry.uDefault);
      const per = BURST_TRAIL_PER_PERIOD;
      const runLength = per * 60;
      let v = voices.get(b.id);
      if (!v || v.system !== system || Math.abs(v.u - u) > 0.01) {
        const run = attractorPoints(catalog, system, u, runLength, per, 10);
        v = { system, u, run, index: BURST_TRAIL_CAPACITY };
        voices.set(b.id, v);
      }
      const periodS = (p(b.id, "period_s") as number | undefined) ?? 1;
      const step = mode.includes("slow") ? 4 : Math.max(1, Math.round((per * 0.033) / periodS));
      v.index = (v.index + step) % runLength;
      const n = BURST_TRAIL_CAPACITY;
      const trail = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const j = (v.index - n + i + runLength) % runLength;
        for (let k = 0; k < 3; k++) trail[i * 3 + k] = v.run.points[j * 3 + k]!;
      }
      const vars = ["x", "y", "z"] as const;
      const outs = vars.map((name, k) => {
        const o =
          0.5 + 0.5 * ((trail[(n - 1) * 3 + k]! - entry.mean(name, u)) / entry.peak(name, u));
        return Math.max(0, Math.min(1, o));
      });
      const section = vars.indexOf(((p(b.id, "section") as string | undefined) ?? "x") as "x");
      const threshold = (p(b.id, "threshold") as number | undefined) ?? 0.5;
      const values = { x: outs[0]!, y: outs[1]!, z: outs[2]!, param: u, threshold };
      probes.set(b.id, {
        values: { ...values, gate: outs[section]! >= threshold ? 1 : 0 },
        trail,
        dim: 3,
      });
    }

    for (let pass = 0; pass < 3; pass++) {
      for (const b of doc.blocks) {
        if (b.type !== "sum") continue;
        const gain = (p(b.id, "gain") as number | undefined) ?? 1;
        const sum = into(b.id, "in").reduce((s, src) => s + (level.get(src) ?? 0), 0);
        level.set(b.id, gain * sum);
        probes.set(b.id, { values: { level: gain * sum }, trail: null, dim: 0 });
      }
    }
    for (const b of doc.blocks) {
      if (b.type !== "output") continue;
      const vol = (p(b.id, "volume") as number | undefined) ?? 0.8;
      const src = into(b.id, "in")[0];
      const l = Math.min(1, (src ? (level.get(src) ?? 0) : 0) * vol ** 1.66);
      probes.set(b.id, {
        values: { level_l: l, level_r: l * (0.9 + 0.1 * Math.random()) },
        trail: null,
        dim: 0,
      });
    }
    publishProbes(probes);
  }, FRAME_MS);
}
