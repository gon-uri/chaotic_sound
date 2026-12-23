/**
 * What every output with a cable sends, sampled at each probe frame (about 30 a second) and
 * kept for about a second: the light layer draws it further along the cable as it ages.
 *
 * | Output | The light is |
 * |---|---|
 * | audio | the loudness of its box and its hits (`boxSignal`), nothing if the box is muted |
 * | `sync` of a voice | steady: it is the raw variable, before the amp and the mute |
 * | a gate | a faint light while it is high, plus one pulse for each rise |
 * | any other control | its value, followed gently |
 */

import { defaultParam } from "@chaotic-sound/engine";
import { getProbe } from "../../audio/probes.ts";
import { usePatchStore } from "../../store/patchStore.ts";
import { boxSignal } from "../signal.ts";
import { isSilenced } from "../silenced.ts";
import { BLEND_HZ, ease, History, Rises, soundLight } from "./flow.ts";
import type { LiveCable } from "./registry.ts";

/** The light of a `sync` cable, of a gate held high, and of a gate too fast to follow. */
const SYNC_LIGHT = 0.45;
const HELD_LIGHT = 0.2;
const BLENDED_LIGHT = 0.6;

export interface Feed {
  readonly history: History;
  /** Only for a gate. */
  readonly rises: Rises | null;
  /** Rises come too fast: a steady glow instead of pulses. */
  blended: boolean;
  /** The newest value and its time. */
  value: number;
  at: number;
}

const feeds = new Map<string, Feed>();

export function feedOf(cable: LiveCable): Feed | undefined {
  return feeds.get(`${cable.source}.${cable.port}`);
}

/** A Chaos box whose loops are shorter than the blend: 30 looks a second would miss rises. */
function tooFast(id: string): boolean {
  const block = usePatchStore.getState().doc.blocks.find((b) => b.id === id);
  if (block?.type !== "chaos") return false;
  const period = (block.params?.period_s ?? defaultParam("chaos", "period_s")) as number;
  return period * BLEND_HZ < 1;
}

function look(cable: LiveCable, feed: Feed, now: number): void {
  const values = getProbe(cable.source)?.values;
  let light = 0;
  if (values === undefined) {
    // Stopped: the end of the signal walks out of the cable, and nothing follows it.
    feed.rises?.see(now, 0);
    feed.blended = false;
  } else if (cable.signal === "audio") {
    if (cable.port === "sync") light = SYNC_LIGHT;
    else if (!isSilenced(cable.source)) {
      const sound = boxSignal(cable.source, now);
      light = soundLight(sound.light, now - sound.hitAt);
    }
  } else if (feed.rises) {
    const gate = values.gate ?? 0;
    feed.rises.see(now, gate, values.note);
    feed.blended = tooFast(cable.source) || feed.rises.blended;
    const target = feed.blended ? BLENDED_LIGHT : gate >= 0.5 ? HELD_LIGHT : 0;
    light = feed.blended ? ease(feed.value, target, now - feed.at, 200, 200) : target;
  } else {
    const v = values[cable.port] ?? 0;
    const target = Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
    light = ease(feed.value, target, now - feed.at);
  }
  if (light < 0.004) light = 0;
  feed.value = light;
  feed.at = now;
  feed.history.push(now, light);
}

/** Take in one probe frame for every output that has a cable. */
export function sampleFeeds(cables: Iterable<LiveCable>, now: number): void {
  const seen = new Set<string>();
  for (const cable of cables) {
    const ref = `${cable.source}.${cable.port}`;
    if (seen.has(ref)) continue; // two cables from one output share its feed
    seen.add(ref);
    let feed = feeds.get(ref);
    if (feed === undefined) {
      const rises = cable.signal === "control" && cable.port === "gate" ? new Rises() : null;
      feed = { history: new History(), rises, blended: false, value: 0, at: now };
      feeds.set(ref, feed);
    }
    look(cable, feed, now);
  }
  for (const ref of feeds.keys()) if (!seen.has(ref)) feeds.delete(ref);
}
