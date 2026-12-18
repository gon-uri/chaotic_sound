/**
 * The dynamical systems (right-hand sides and metadata), mirroring
 * `lab/src/chaotic_sound/systems/`. Parameter values and initial conditions come from the
 * catalog; here we only need the equations and the parameter order.
 *
 * An RHS writes F(x; p) into `out` without allocating: `rhs(x, p, out)`.
 */

export type Rhs = (x: Float64Array, p: Float64Array, out: Float64Array) => void;

/** The box types that run a system (spec v0.9 §7 `boxes`, ADR 0038). */
export type BoxKind = "dynamical" | "chaos";

export interface SystemDef {
  readonly name: string;
  readonly displayName: string;
  readonly variables: readonly string[];
  readonly paramNames: readonly string[];
  readonly defaultParams: readonly number[];
  readonly modulatedParam: string;
  /** Indices of phase variables (wrapped to [0, 2π), never heard). */
  readonly phaseIndices: readonly number[];
  readonly rhs: Rhs;
  /**
   * The boxes that may run the system (spec v0.9 §7 `boxes`, ADR 0038); absent: every box.
   * The catalog entry carries the same list. The `?` marks an optional field.
   */
  readonly boxes?: readonly BoxKind[];
}

const lorenz: SystemDef = {
  name: "lorenz",
  displayName: "Lorenz",
  variables: ["x", "y", "z"],
  paramNames: ["sigma", "rho", "beta"],
  defaultParams: [10, 28, 2.667],
  modulatedParam: "rho",
  phaseIndices: [],
  rhs: (x, p, out) => {
    const sigma = p[0]!;
    const rho = p[1]!;
    const beta = p[2]!;
    out[0] = sigma * (x[1]! - x[0]!);
    out[1] = x[0]! * (rho - x[2]!) - x[1]!;
    out[2] = x[0]! * x[1]! - beta * x[2]!;
  },
};

const rossler: SystemDef = {
  name: "rossler",
  displayName: "Rössler",
  variables: ["x", "y", "z"],
  paramNames: ["a", "b", "c"],
  defaultParams: [0.2, 0.2, 5.7],
  modulatedParam: "c",
  phaseIndices: [],
  rhs: (x, p, out) => {
    const a = p[0]!;
    const b = p[1]!;
    const c = p[2]!;
    out[0] = -x[1]! - x[2]!;
    out[1] = x[0]! + a * x[1]!;
    out[2] = b + x[2]! * (x[0]! - c);
  },
};

const chua: SystemDef = {
  name: "chua",
  displayName: "Chua",
  variables: ["x", "y", "z"],
  paramNames: ["alpha", "beta", "m0", "m1"],
  defaultParams: [15.6, 28, -1.142857, -0.71429],
  modulatedParam: "alpha",
  phaseIndices: [],
  rhs: (x, p, out) => {
    const alpha = p[0]!;
    const beta = p[1]!;
    const m0 = p[2]!;
    const m1 = p[3]!;
    const x0 = x[0]!;
    const h = m1 * x0 + 0.5 * (m0 - m1) * (Math.abs(x0 + 1) - Math.abs(x0 - 1));
    out[0] = alpha * (x[1]! - x0 - h);
    out[1] = x0 - x[1]! + x[2]!;
    out[2] = -beta * x[1]!;
  },
};

const rikitake: SystemDef = {
  name: "rikitake",
  displayName: "Rikitake dynamo",
  variables: ["x", "y", "z"],
  paramNames: ["a", "mu"],
  defaultParams: [1, 1],
  modulatedParam: "mu",
  phaseIndices: [],
  rhs: (x, p, out) => {
    const a = p[0]!;
    const mu = p[1]!;
    out[0] = -mu * x[0]! + x[1]! * x[2]!;
    out[1] = -mu * x[1]! - a * x[0]! + x[0]! * x[2]!;
    out[2] = 1 - x[0]! * x[1]!;
  },
};

const duffing: SystemDef = {
  name: "duffing",
  displayName: "Duffing (forced)",
  variables: ["x", "y", "z"],
  paramNames: ["alpha", "beta", "delta", "gamma", "omega"],
  defaultParams: [1, -1, 0.1, 0.35, 1.4],
  modulatedParam: "gamma",
  phaseIndices: [2],
  rhs: (x, p, out) => {
    const alpha = p[0]!;
    const beta = p[1]!;
    const delta = p[2]!;
    const gamma = p[3]!;
    const omega = p[4]!;
    const x0 = x[0]!;
    out[0] = x[1]!;
    out[1] = -delta * x[1]! - beta * x0 - alpha * (x0 * x0 * x0) + gamma * Math.cos(x[2]!);
    out[2] = omega;
  },
};

// The four systems of ADR 0029. Each RHS keeps the arithmetic order of its Python twin in
// lab/src/chaotic_sound/systems/ (x² is written x * x in both), so results match bit for bit.

const moorespiegel: SystemDef = {
  name: "moorespiegel",
  displayName: "Moore–Spiegel",
  variables: ["x", "y", "z"],
  paramNames: ["a", "b", "eps"],
  defaultParams: [10, 4, 9],
  modulatedParam: "a",
  phaseIndices: [],
  rhs: (x, p, out) => {
    const a = p[0]!;
    const b = p[1]!;
    const eps = p[2]!;
    out[0] = x[1]!;
    out[1] = a * x[2]!;
    out[2] = -x[2]! + eps * x[1]! - x[1]! * (x[0]! * x[0]!) - b * x[0]!;
  },
};

const aizawa: SystemDef = {
  name: "aizawa",
  displayName: "Aizawa",
  variables: ["x", "y", "z"],
  paramNames: ["a", "b", "c", "d", "e", "f"],
  defaultParams: [0.95, 0.7, 0.6, 3.5, 0.25, 0.1],
  modulatedParam: "e",
  phaseIndices: [],
  rhs: (x, p, out) => {
    const a = p[0]!;
    const b = p[1]!;
    const c = p[2]!;
    const d = p[3]!;
    const e = p[4]!;
    const f = p[5]!;
    const xx = x[0]! * x[0]!;
    const yy = x[1]! * x[1]!;
    const z = x[2]!;
    out[0] = x[0]! * z - b * x[0]! - d * x[1]!;
    out[1] = d * x[0]! + x[1]! * z - b * x[1]!;
    out[2] = c + a * z - (z * z * z) / 3 - xx - yy - e * z * xx - e * z * yy + f * z * (xx * x[0]!);
  },
};

const rucklidge: SystemDef = {
  name: "rucklidge",
  displayName: "Rucklidge",
  variables: ["x", "y", "z"],
  paramNames: ["a", "b"],
  defaultParams: [2, 6.7],
  modulatedParam: "b",
  phaseIndices: [],
  rhs: (x, p, out) => {
    const a = p[0]!;
    const b = p[1]!;
    out[0] = -a * x[0]! + b * x[1]! - x[1]! * x[2]!;
    out[1] = x[0]!;
    out[2] = -x[2]! + x[1]! * x[1]!;
  },
};

const sprottjerk: SystemDef = {
  name: "sprottjerk",
  displayName: "Sprott's jerk",
  variables: ["x", "y", "z"],
  paramNames: ["mu"],
  defaultParams: [2.017],
  modulatedParam: "mu",
  phaseIndices: [],
  rhs: (x, p, out) => {
    const mu = p[0]!;
    out[0] = x[1]!;
    out[1] = x[2]!;
    out[2] = -x[0]! + x[1]! * x[1]! - mu * x[2]!;
  },
};

/**
 * Hindmarsh–Rose (1984), a bursting neuron in the standard form (ADR 0038): x the membrane
 * potential, y a fast recovery current, z a slow adaptation current, I the injected current.
 * It runs only in a Chaos box (`boxes`). Written operation for operation like the Python
 * reference: `a * x2 * x0` is `(a·x²)·x`.
 */
const hindmarshrose: SystemDef = {
  name: "hindmarshrose",
  displayName: "Hindmarsh–Rose neuron",
  variables: ["x", "y", "z"],
  paramNames: ["a", "b", "c", "d", "r", "s", "xR", "I"],
  defaultParams: [1, 3, 1, 5, 0.006, 4, -1.6, 3.25],
  modulatedParam: "I",
  phaseIndices: [],
  boxes: ["chaos"],
  rhs: (x, p, out) => {
    const a = p[0]!;
    const b = p[1]!;
    const c = p[2]!;
    const d = p[3]!;
    const r = p[4]!;
    const s = p[5]!;
    const xr = p[6]!;
    const iExt = p[7]!;
    const x0 = x[0]!;
    const x2 = x0 * x0;
    out[0] = x[1]! - a * x2 * x0 + b * x2 - x[2]! + iExt;
    out[1] = c - d * x2 - x[1]!;
    out[2] = r * (s * (x0 - xr) - x[2]!);
  },
};

/** The systems, in display order (same order as the Python registry). */
export const SYSTEMS: readonly SystemDef[] = [
  lorenz,
  rossler,
  chua,
  rikitake,
  duffing,
  moorespiegel,
  aizawa,
  rucklidge,
  sprottjerk,
  hindmarshrose,
];

const BY_NAME = new Map(SYSTEMS.map((s) => [s.name, s]));

/** The system registered under `name`; throws RangeError if unknown. */
export function getSystem(name: string): SystemDef {
  const system = BY_NAME.get(name);
  if (system === undefined) {
    throw new RangeError(
      `unknown system ${JSON.stringify(name)}; available: ${SYSTEMS.map((s) => s.name).join(", ")}`,
    );
  }
  return system;
}

/** Whether a box of kind `box` may run `system` (spec v0.9 §7 `boxes`; absent: every box). */
export function servesBox(system: SystemDef, box: BoxKind): boolean {
  return system.boxes === undefined || system.boxes.includes(box);
}

/** Names of the systems a box of kind `box` may run, in display order. */
export function systemsFor(box: BoxKind): string[] {
  return SYSTEMS.filter((s) => servesBox(s, box)).map((s) => s.name);
}

/** Variables that can be heard (all except phase variables). */
export function audioVariables(system: SystemDef): string[] {
  return system.variables.filter((_, i) => !system.phaseIndices.includes(i));
}
