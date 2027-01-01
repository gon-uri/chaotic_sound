/**
 * The player: what the AudioWorklet processor does, without the browser (ADR 0046). It
 * applies the page's messages to the engine and renders, and it makes the big changes soft:
 *
 * - **Load while playing**: the old patch fades out over 30 ms, then the new one is loaded,
 *   then it fades in over 30 ms. The page sends mutes, held notes and edits right after a
 *   load, so everything that arrives while a load waits is kept and applied after it.
 * - **Stop**: the engine goes on for 600 ms while its output rings out, then it rests.
 *
 * `processor.ts` is the thin shell around this class: Node tests drive it with a plain engine
 * and a fake `post`. Like the engine, `process` allocates nothing (apart from the reports).
 */

import type { EnginePort } from "../../ports.ts";
import { type PostFn, ProbeSender } from "./probe-sender.ts";
import { LOAD_FADE_S, RING_OUT_S, type ToWorklet } from "./protocol.ts";

type Load = Extract<ToWorklet, { type: "load" }>;

/** Diagnostics are posted this often (seconds). */
const REPORT_S = 0.25;

export class Player {
  private readonly engine: EnginePort;
  private readonly post: PostFn;
  private readonly sampleRate: number;
  /** Live probe frames for the displays (ADR 0017); off until the UI asks. */
  private readonly probes: ProbeSender;
  private loaded = false;
  private playing = true;
  /** After Stop, until the output has reached silence. */
  private ringing = false;
  private frames = 0;
  private nextReport = 0;
  /**
   * Position of the fade, from 0 (silent) to 1 (full). It moves in a straight line; the gain
   * is its square, which falls more evenly for the ear than a line (−12 dB halfway) and
   * touches 0 without a corner. In a typed array, so updating it never allocates.
   */
  private readonly fade = Float64Array.of(1);
  /** The gain at the end of the latest quantum; the probe frames carry it. */
  private readonly gain = Float64Array.of(1);
  /** A load that waits for the old patch to fade out, and the messages that came after it. */
  private pending: Load | null = null;
  private waiting: ToWorklet[] = [];

  constructor(engine: EnginePort, post: PostFn, sampleRate: number) {
    this.engine = engine;
    this.post = post;
    this.sampleRate = sampleRate;
    this.probes = new ProbeSender(engine, post, sampleRate, this.gain);
  }

  /** A message from the page. Called between two quanta. */
  receive(msg: ToWorklet): void {
    // These two are about the page's displays, not about the patch: they never wait.
    if (msg.type === "probe") this.probes.configure(msg.enabled, msg.framesPerSecond);
    else if (msg.type === "probeBuffer") this.probes.recycle(msg.frame);
    else if (msg.type === "load" && this.audible()) this.postpone(msg);
    else if (this.pending !== null) this.waiting.push(msg);
    else this.apply(msg);
  }

  /** Is something sounding now (playing, or still ringing out after Stop)? */
  private audible(): boolean {
    if (!this.loaded || this.fade[0] === 0) return false;
    return this.playing || this.ringing;
  }

  /** Keep `msg` until the sound has faded out. It replaces a load that was waiting. */
  private postpone(msg: Load): void {
    if (this.pending !== null) {
      // What came after the first load was about a patch that will never sound, except
      // Play and Stop, which are about the transport: the last one still counts.
      const last = this.waiting.filter((m) => m.type === "play").at(-1);
      this.waiting = last === undefined ? [] : [last];
    }
    this.pending = msg;
  }

  /** Silence is reached: do the load that waited, then what came after it, in order. */
  private loadPending(): void {
    const load = this.pending!;
    const after = this.waiting;
    this.pending = null;
    this.waiting = [];
    this.apply(load);
    this.fade[0] = 0; // whatever plays now (the old patch, if the load failed) fades in
    for (const msg of after) this.apply(msg);
    if (!this.playing) this.post({ type: "silent" }); // loaded after Stop: nothing plays
  }

  private apply(msg: ToWorklet): void {
    const engine = this.engine;
    try {
      switch (msg.type) {
        case "load":
          engine.load(msg.patch, msg.catalog, this.sampleRate);
          // From rest a patch starts as an offline render does, at full gain (its boxes fade
          // in by themselves); loadPending corrects this after a fade-out.
          if (!this.loaded || !this.playing) this.fade[0] = 1;
          this.loaded = true;
          this.ringing = false;
          this.restartClock();
          this.post(msg.id === undefined ? { type: "loaded" } : { type: "loaded", id: msg.id });
          break;
        case "addSystems":
          engine.addSystems(msg.part);
          break;
        case "edit":
          engine.edit(msg.edit);
          break;
        case "setParam":
          engine.setParam(msg.blockId, msg.name, msg.value);
          break;
        case "reset":
          engine.reset();
          this.restartClock();
          break;
        case "play":
          this.setPlaying(msg.playing);
          break;
        case "mute":
          engine.setMuted(msg.blockId, msg.muted);
          break;
        case "noteOn":
          engine.noteOn(msg.blockId, msg.note);
          break;
        case "noteOff":
          engine.noteOff(msg.blockId, msg.note);
          break;
      }
    } catch (error) {
      const { message } = error as Error;
      const load = msg.type === "load" ? msg.id : undefined;
      this.post(load === undefined ? { type: "error", message } : { type: "error", message, load });
    }
  }

  private setPlaying(playing: boolean): void {
    if (this.playing && !playing) {
      this.ringing = this.loaded && this.frames > 0;
      if (!this.ringing) this.post({ type: "silent" }); // nothing to ring out
    }
    if (playing) this.ringing = false;
    this.playing = playing;
  }

  /** Count frames from 0 again and report diagnostics on the next quantum. */
  private restartClock(): void {
    this.frames = 0;
    this.nextReport = 0;
  }

  /** Render the next quantum into `left` and `right`. Never throws. */
  process(left: Float32Array, right: Float32Array): void {
    if (this.pending !== null && !this.audible()) this.loadPending();
    if (!this.loaded || !(this.playing || this.ringing)) {
      left.fill(0);
      right.fill(0);
      return;
    }
    const n = left.length;
    try {
      this.engine.process(n, left, right);
    } catch (error) {
      // Never let an exception kill the node (the browser would stop it for good): go
      // silent, report once, and wait for the next 'load'.
      left.fill(0);
      right.fill(0);
      this.loaded = false;
      this.ringing = false;
      this.post({ type: "error", message: `render failed: ${(error as Error).message}` });
      return;
    }
    this.applyFade(left, right, n);
    this.frames += n;
    this.gain[0] = this.fade[0]! * this.fade[0]!;
    this.probes.tick(n);
    if (this.ringing && this.fade[0] === 0 && this.pending === null) {
      this.ringing = false; // the engine rests until the next Play
      this.post({ type: "silent" });
    }
    if (this.playing && this.frames >= this.nextReport) {
      this.nextReport = this.frames + Math.round(this.sampleRate * REPORT_S);
      this.post({
        type: "diagnostics",
        diagnostics: this.engine.diagnostics(),
        frames: this.frames,
      });
    }
  }

  /** Move the fade toward full gain (playing) or silence, and multiply. */
  private applyFade(left: Float32Array, right: Float32Array, n: number): void {
    const down = !this.playing || this.pending !== null;
    let x = this.fade[0]!;
    if (!down && x === 1) return; // steady: nothing is multiplied
    // A waiting load hurries: it does not wait for the ring-out.
    const seconds = down && this.pending === null ? RING_OUT_S : LOAD_FADE_S;
    const step = 1 / (seconds * this.sampleRate);
    const stereo = right !== left;
    for (let i = 0; i < n; i++) {
      x = down ? Math.max(0, x - step) : Math.min(1, x + step);
      const gain = x * x;
      left[i] = left[i]! * gain;
      if (stereo) right[i] = right[i]! * gain;
    }
    this.fade[0] = x;
  }
}
