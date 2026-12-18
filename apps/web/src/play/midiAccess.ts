/**
 * MIDI keyboards (Web MIDI). Loaded lazily (`import("./midiAccess.ts")`) the first time
 * someone presses a MIDI button, so a visit that never uses MIDI never downloads it, and the
 * browser asks for permission only then.
 *
 * Every connected input device plays the armed Keyboard box: note-ons and note-offs on any
 * channel (midi.ts reads the bytes). Devices plugged in later are picked up as they appear.
 */

import { midiSupported, parseMidi } from "./midi.ts";
import { pressNote, releaseNote, usePlayStore } from "./performer.ts";

let access: MIDIAccess | null = null;

function onMessage(e: MIDIMessageEvent): void {
  const m = parseMidi(e.data);
  if (m === null) return;
  const source = `midi:${m.channel}:${m.note}`;
  if (m.type === "noteOff") {
    releaseNote(source);
    return;
  }
  const armed = usePlayStore.getState().armed;
  if (armed !== null) pressNote(source, armed, m.note);
}

/** Listen to every input device (again: called when devices come and go). */
function attach(a: MIDIAccess): void {
  let count = 0;
  for (const input of a.inputs.values()) {
    input.onmidimessage = onMessage;
    count++;
  }
  usePlayStore.setState({ midiInputs: count });
}

/** Ask the browser for MIDI (once); the store's `midi` field says how it went. */
export async function connectMidi(): Promise<void> {
  if (access !== null) return;
  if (!midiSupported()) {
    usePlayStore.setState({ midi: "denied" });
    return;
  }
  usePlayStore.setState({ midi: "asking" });
  try {
    const a = await navigator.requestMIDIAccess();
    access = a;
    a.onstatechange = () => attach(a);
    attach(a);
    usePlayStore.setState({ midi: "on" });
  } catch {
    usePlayStore.setState({ midi: "denied" });
  }
}
