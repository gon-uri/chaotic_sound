/**
 * Faults on purpose, to check the guards (ADR 0051): `?crash=<name>` in the address, several
 * separated by commas. Only in development or with `?mute` (tests), never for a visitor.
 *
 * Names: a box type (`filter`, `keyboard`…), `generic` (the plain face that replaces a broken
 * one), a slot of App.tsx (`stage`, `lesson`, `welcome`…), or `page` (the whole page, once the
 * patch plays).
 */

const flags = new URLSearchParams(globalThis.location?.search ?? "");
const allowed = import.meta.env.DEV || flags.has("mute");
const armed = new Set(allowed ? (flags.get("crash") ?? "").split(",") : []);

/** Throw if a fault named `name` was asked for. Called while a component renders. */
export function crashNow(name: string): void {
  if (armed.has(name)) throw new Error(`a fault on purpose (?crash=${name})`);
}

/** The guard has caught it: the next try works, as with a real passing fault. */
export function disarmCrash(name: string): void {
  armed.delete(name);
}
