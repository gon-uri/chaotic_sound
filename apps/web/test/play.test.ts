/**
 * Playing the Keyboard box (play/): the computer keys as a piano, who is armed, who holds
 * which note, and MIDI bytes. Pure functions, no browser.
 */

import type { PatchDocument } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { armedAfterEdit, armedAfterLoad, keyboardIds } from "../src/play/armed.ts";
import { notesOf, press, release, releaseWhere, resend } from "../src/play/held.ts";
import {
  DEFAULT_OCTAVE,
  isPlayingKey,
  KEY_SEMITONES,
  MAX_OCTAVE,
  MIN_OCTAVE,
  noteForKey,
  shiftOctave,
} from "../src/play/keymap.ts";
import { parseMidi } from "../src/play/midi.ts";

describe("the computer keys as a piano", () => {
  test("the middle row is the white keys, the row above the black keys", () => {
    const at = (code: string) => noteForKey(code, DEFAULT_OCTAVE);
    // A S D F G H J K = C D E F G A B C (C3 = 48 in the default octave)
    expect(["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK"].map(at)).toEqual([
      48, 50, 52, 53, 55, 57, 59, 60,
    ]);
    // W E T Y U O P = C# D# F# G# A# C# D#
    expect(["KeyW", "KeyE", "KeyT", "KeyY", "KeyU", "KeyO", "KeyP"].map(at)).toEqual([
      49, 51, 54, 56, 58, 61, 63,
    ]);
    expect(at("KeyL")).toBe(62);
    expect(at("Semicolon")).toBe(64);
    expect(at("Quote")).toBe(65);
  });

  test("every semitone from C to F an octave up has exactly one key", () => {
    const notes = Object.values(KEY_SEMITONES).sort((a, b) => a - b);
    expect(notes).toEqual([...Array(18).keys()]);
  });

  test("other keys play nothing; the octave moves the whole keyboard", () => {
    expect(noteForKey("KeyQ", 3)).toBeNull();
    expect(noteForKey("KeyZ", 3)).toBeNull();
    expect(noteForKey("Space", 3)).toBeNull();
    expect(noteForKey("KeyA", 4)).toBe(60);
    expect(noteForKey("KeyA", 0)).toBe(12);
    expect(noteForKey("Quote", 9)).toBeNull(); // 137 is not a MIDI note
  });

  test("Z and X shift the octave, within range", () => {
    expect(shiftOctave("KeyZ", 3)).toBe(2);
    expect(shiftOctave("KeyX", 3)).toBe(4);
    expect(shiftOctave("KeyA", 3)).toBe(3);
    expect(shiftOctave("KeyZ", MIN_OCTAVE)).toBe(MIN_OCTAVE);
    expect(shiftOctave("KeyX", MAX_OCTAVE)).toBe(MAX_OCTAVE);
  });

  test("every letter belongs to the armed keyboard (no one-letter shortcut fires)", () => {
    for (const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") expect(isPlayingKey(`Key${c}`)).toBe(true);
    expect(isPlayingKey("Semicolon")).toBe(true);
    expect(isPlayingKey("Space")).toBe(false);
    expect(isPlayingKey("Escape")).toBe(false);
    expect(isPlayingKey("Digit1")).toBe(false);
    expect(isPlayingKey("Slash")).toBe(false); // "?" opens the help
  });
});

const doc = (...blocks: [string, string][]): PatchDocument => ({
  format: "chaotic-sound-patch",
  version: 0,
  blocks: blocks.map(([id, type]) => ({ id, type }) as PatchDocument["blocks"][number]),
  cables: [],
});

describe("arming", () => {
  const out: [string, string] = ["out", "output"];

  test("a load arms the only Keyboard box, and none when there are several or none", () => {
    expect(armedAfterLoad(doc(["k", "keyboard"], out))).toBe("k");
    expect(armedAfterLoad(doc(["k1", "keyboard"], ["k2", "keyboard"], out))).toBeNull();
    expect(armedAfterLoad(doc(out))).toBeNull();
    expect(keyboardIds(doc(["a", "keyboard"], ["b", "chaos"], ["c", "keyboard"]))).toEqual([
      "a",
      "c",
    ]);
  });

  test("a new Keyboard box is armed (one at a time: it takes over)", () => {
    const before = doc(["k1", "keyboard"], out);
    const after = doc(["k1", "keyboard"], ["k2", "keyboard"], out);
    expect(armedAfterEdit(before, after, "k1")).toBe("k2");
    expect(armedAfterEdit(before, after, null)).toBe("k2");
  });

  test("a paste of several arms the last one", () => {
    const before = doc(out);
    const after = doc(out, ["k1", "keyboard"], ["k2", "keyboard"]);
    expect(armedAfterEdit(before, after, null)).toBe("k2");
  });

  test("removing the armed box disarms; other edits change nothing", () => {
    const before = doc(["k1", "keyboard"], ["k2", "keyboard"], out);
    expect(armedAfterEdit(before, doc(["k2", "keyboard"], out), "k1")).toBeNull();
    expect(armedAfterEdit(before, doc(["k1", "keyboard"], out), "k1")).toBe("k1");
    expect(armedAfterEdit(before, before, null)).toBeNull();
    expect(armedAfterEdit(before, doc(["k1", "keyboard"], ["k2", "keyboard"], out), "k2")).toBe(
      "k2",
    );
  });
});

describe("who holds which note", () => {
  const k = (note: number) => ({ blockId: "keys", note });

  test("press and release send one note-on and one note-off", () => {
    const a = press(new Map(), "key:KeyA", k(48));
    expect(a.messages).toEqual([{ type: "noteOn", blockId: "keys", note: 48 }]);
    const b = release(a.state, "key:KeyA");
    expect(b.messages).toEqual([{ type: "noteOff", blockId: "keys", note: 48 }]);
    expect(b.state.size).toBe(0);
    expect(release(b.state, "key:KeyA").messages).toEqual([]); // nothing held: nothing sent
  });

  test("a note held twice is released only when both let go", () => {
    let s = press(new Map(), "key:KeyA", k(48)).state;
    const both = press(s, "pointer:keys:1", k(48));
    expect(both.messages).toEqual([{ type: "noteOn", blockId: "keys", note: 48 }]);
    s = both.state;
    const first = release(s, "key:KeyA");
    expect(first.messages).toEqual([]);
    expect(release(first.state, "pointer:keys:1").messages).toEqual([
      { type: "noteOff", blockId: "keys", note: 48 },
    ]);
  });

  test("a finger sliding to the next key: the new note goes on before the old goes off", () => {
    const s = press(new Map(), "pointer:keys:1", k(48)).state;
    const slide = press(s, "pointer:keys:1", k(50));
    expect(slide.messages.map((m) => `${m.type} ${m.note}`)).toEqual(["noteOn 50", "noteOff 48"]);
    expect(press(slide.state, "pointer:keys:1", k(50)).messages).toEqual([]); // same key: no-op
  });

  test("release everything (Stop, blur), or only some", () => {
    let s = press(new Map(), "key:KeyA", k(48)).state;
    s = press(s, "key:KeyS", k(50)).state;
    s = press(s, "pointer:other:1", { blockId: "other", note: 60 }).state;
    expect(notesOf(s, "keys")).toEqual([48, 50]);
    const some = releaseWhere(s, (src) => src.startsWith("key:"));
    expect(some.messages.map((m) => m.note)).toEqual([48, 50]);
    expect(notesOf(some.state, "other")).toEqual([60]);
    const all = releaseWhere(s);
    expect(all.messages).toHaveLength(3);
    expect(all.state.size).toBe(0);
  });

  test("resend: one note-on per distinct held note", () => {
    let s = press(new Map(), "key:KeyA", k(48)).state;
    s = press(s, "midi:0:48", k(48)).state;
    s = press(s, "key:KeyS", k(50)).state;
    expect(resend(s).map((m) => m.note)).toEqual([48, 50]);
  });
});

describe("MIDI bytes", () => {
  test("note on and note off, any channel", () => {
    expect(parseMidi([0x90, 60, 100])).toEqual({ type: "noteOn", note: 60, channel: 0 });
    expect(parseMidi([0x9f, 61, 1])).toEqual({ type: "noteOn", note: 61, channel: 15 });
    expect(parseMidi([0x80, 60, 64])).toEqual({ type: "noteOff", note: 60, channel: 0 });
    expect(parseMidi(Uint8Array.of(0x83, 0, 0))).toEqual({ type: "noteOff", note: 0, channel: 3 });
  });

  test("a note on with velocity 0 is a note off", () => {
    expect(parseMidi([0x90, 60, 0])).toEqual({ type: "noteOff", note: 60, channel: 0 });
  });

  test("everything else is ignored", () => {
    expect(parseMidi([0xb0, 64, 127])).toBeNull(); // sustain pedal
    expect(parseMidi([0xe0, 0, 64])).toBeNull(); // pitch bend
    expect(parseMidi([0xf8])).toBeNull(); // clock
    expect(parseMidi([0x90, 60])).toBeNull(); // too short
    expect(parseMidi([0x90, 200, 1])).toBeNull(); // not a data byte
    expect(parseMidi(null)).toBeNull();
  });
});
