/**
 * The lesson format (ADR 0027, docs/design/lessons.md). A lesson is data: a starting patch
 * and a list of steps. A step has a text, may change the patch when it begins, may point at
 * one thing on the screen, may wait for the learner to do something, and may show a live
 * picture. Nothing in a lesson file is code, so lessons can be checked by a test and,
 * later, translated.
 *
 * TypeScript note: a type like `A | B` is a "union": a value is one of the shapes. The
 * field `do`, `when` or `kind` tells them apart (like a tag in a Python dataclass union).
 */

import type { ParamValue, PatchDocument } from "@chaotic-sound/engine";

/**
 * What a step points at. A box (`data-id` on the canvas), a control row inside it
 * (`data-row`, the input port's name or the row's `name`), or an element inside the box by
 * a CSS selector (a last resort, for rows that have no `data-row` yet). `ui` names an
 * element of the toolbar, transport or status bar marked `data-lesson="<name>"`.
 */
export type Target = { box: string; row?: string; css?: string } | { ui: UiTarget };

/** The `data-lesson` names that exist in the app (Toolbar.tsx). */
export const UI_TARGETS = ["play"] as const;
export type UiTarget = (typeof UI_TARGETS)[number];

/**
 * What a step does when it begins (or when its button is pressed). Each one is a normal
 * edit or a normal button press: undo works, and nothing a lesson does is special.
 */
export type Action =
  /** Load the lesson's own patch (a copy). */
  | { do: "load" }
  /** Set one parameter of a box (`null` puts it back to its default). */
  | { do: "set"; box: string; name: string; value: ParamValue | null }
  | { do: "play" }
  | { do: "stop" }
  /** The box's mute switch (saved with the patch, not an undo step). */
  | { do: "mute"; box: string; muted: boolean }
  /** Open or close the Stage. */
  | { do: "stage"; open: boolean }
  /** Open the box's Learn-more exhibit. */
  | { do: "exhibit"; box: string }
  /**
   * Drop or lift the curtain (teach/curtain.ts, ADR 0035): boxes become lettered covers and
   * cables disappear, the patch still plays. `labels` fixes some letters ({ voice_a: "A" }),
   * so the step texts can name the covers; the other boxes get the letters left, mixed.
   * Back, a jump and a resumed lesson put the curtain as the step expects it; leaving the
   * lesson lifts it.
   */
  | { do: "curtain"; down: boolean; labels?: Readonly<Record<string, string>> };

/** Actions that change the patch (replayed when a lesson resumes or jumps to a step). */
export function changesPatch(a: Action): boolean {
  return a.do === "load" || a.do === "set" || a.do === "mute";
}

/**
 * What completes a step. Each is checked about ten times a second against the patch, the
 * transport and the live probes (conditions.ts). A step without one has a Next button.
 */
export type Condition =
  /** The sound is playing. */
  | { when: "playing" }
  /** The sound was started (again) since the step began: after a Stop, or from silence. */
  | { when: "restarted" }
  /** This many seconds of sound since the step began. */
  | { when: "played"; seconds: number }
  /**
   * A parameter of a box: above a value, below a value, between two (both), equal to a
   * value (`is`), or simply different from what it was when the step began (`changed`,
   * optionally by at least `by` for a number).
   */
  | {
      when: "param";
      box: string;
      name: string;
      above?: number;
      below?: number;
      is?: ParamValue;
      changed?: boolean;
      by?: number;
    }
  /** A cable from an output ("box.port") to an input ("box.port") exists. */
  | { when: "cable"; from: string; to: string }
  /** A key was played on a Keyboard box (computer keys, the screen or MIDI), `count` times. */
  | { when: "key"; count?: number }
  /**
   * A live probe value (audio/probes.ts). Three forms:
   * - `above` alone: the value rose past `above`, `times` times (default 1);
   * - `below` alone: the value is at or below `below` now;
   * - with `for`: the value has stayed at or above `above` and/or at or below `below` for
   *   `for` seconds of sound in a row (a lock that holds, not a lucky moment).
   */
  | {
      when: "probe";
      box: string;
      name: string;
      above?: number;
      below?: number;
      times?: number;
      for?: number;
    }
  /** The box's mute switch is on. */
  | { when: "muted"; box: string }
  /**
   * The distance between two boxes' live probe values (`names`, default x, y and z: the
   * outputs of Chaos boxes, in [0, 1]) is above or below a level. Twins parting, or two
   * coupled systems falling into step.
   */
  | {
      when: "distance";
      a: string;
      b: string;
      names?: string[];
      above?: number;
      below?: number;
      /** Seconds of sound the distance must stay in range (as for `probe`). */
      for?: number;
    };

/** A live picture inside a step (widgets/). */
export type Widget =
  /** The distance between two boxes' states over time, on a log scale (lesson 1). */
  | { kind: "twinDistance"; a: string; b: string }
  /**
   * Successive values of a Sample & hold, x_n against x_{n+1}. With `chaos` (the Chaos box
   * it samples), the faint curve where the values can land is drawn under the dots.
   */
  | { kind: "returnMap"; hold: string; chaos?: string }
  /** Several return maps side by side, each with a title (any sampled signal). */
  | { kind: "returnMaps"; maps: { hold: string; title: string }[] }
  /** A voice's lock error (`sync_error`) over time, on a log scale, with the lamp's level. */
  | { kind: "syncError"; box: string }
  /** One loop of a voice drawn against time, with its period and speed (lesson 2). */
  | { kind: "loopClock"; box: string }
  /** The orbit diagram over a stretch of the knob, with a marker at the box's knob. */
  | { kind: "orbitStrip"; box: string; from: number; to: number }
  /**
   * The bifurcation diagram of a route box (range "route"), with a cursor at its knob, the
   * stretch in words and the tones under the note (lesson 5, ADR 0040). A drag turns Param.
   */
  | { kind: "routeDiagram"; box: string }
  /**
   * Where two voices that pull each other keep step (ADR 0041): detuning against coupling,
   * the locked region of their system from MUTUAL_TONGUES, and a dot at the pair's live
   * detuning and mean coupling, filled while `a` keeps step with `b`.
   */
  | { kind: "tongue"; a: string; b: string }
  /**
   * The rhythm of a bursting neuron in a Chaos box at its current knob (ADR 0042): the
   * histogram of the time between bursts, in seconds, with the box's period marked (a
   * metronome's one bar), and the histogram of the spikes per burst.
   */
  | { kind: "burstRhythm"; box: string };

export interface StepButton {
  label: string;
  actions: Action[];
}

/** One answer of a choice step: its button, and what the rail says when it is picked. */
export interface ChoiceOption {
  label: string;
  reply: string;
  /** The answer the lesson expects (the reply gets a ✓, the others a gentle ✗). */
  correct?: boolean;
}

export interface Step {
  /** Stable within the lesson (progress is saved by index, tests name steps by id). */
  id: string;
  /** One or two short sentences. */
  text: string;
  /** Shown once the condition is met: what just happened, in a sentence. */
  after?: string;
  enter?: Action[];
  target?: Target;
  until?: Condition;
  widget?: Widget;
  /** A button inside the step that does something for the learner. */
  button?: StepButton;
  /**
   * A question with buttons: the step is done when the learner picks one (a step with a
   * choice has no `until`). The reply of the picked answer is shown, right or wrong.
   */
  choice?: ChoiceOption[];
}

export interface Lesson {
  id: string;
  /** The starting patch (validated by the engine in a test). */
  patch: PatchDocument;
  steps: Step[];
  /** The closing sentence: what was learned. */
  learned: string;
  /** The box whose exhibit the closing step offers. */
  exhibit?: string;
  /** The lesson the closing step offers next. */
  next?: string;
}

/** Limits a lesson file must respect (checked in test/lessons.test.ts). */
export const LIMITS = {
  minSteps: 5,
  maxSteps: 8,
  textChars: 220,
  afterChars: 160,
  sentences: 2,
  buttonChars: 28,
  minChoices: 2,
  maxChoices: 4,
  maxPlayedSeconds: 30,
} as const;

/** Sentences in a text: ends of sentences followed by a space or the end. */
export function sentenceCount(text: string): number {
  // "0.55" is not an end: a mark counts only before a space or the end of the text.
  // (So lesson texts avoid abbreviations such as "e.g.".)
  return Math.max(1, (text.match(/[.!?]+(?=\s|$)/g) ?? []).length);
}

/** The box a target points into, or null for a toolbar target. */
export function targetBox(t: Target): string | null {
  return "box" in t ? t.box : null;
}
