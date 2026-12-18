/**
 * The bursting systems (ADR 0038): a neuron whose catalog period P is a whole burst of
 * several fast spikes. They get their own pictures: the spike train on the Chaos box's face
 * (ADR 0042), axis-by-axis scales and `detail` times more points per P in Learn more.
 *
 * Tiny on purpose: the Chaos box's face reads it to decide whether to load the neuron's
 * face (its own chunk), so nothing else may be imported here.
 */

export const BURSTERS: Readonly<Record<string, { readonly detail: number }>> = {
  hindmarshrose: { detail: 8 },
};

export function isBurster(system: string): boolean {
  return Object.hasOwn(BURSTERS, system);
}
