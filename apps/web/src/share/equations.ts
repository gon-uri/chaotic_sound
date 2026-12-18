/**
 * The equations of each system as plain Unicode text, for the poster (a canvas cannot draw
 * KaTeX's HTML). They follow the engine's right-hand sides (packages/engine/src/core/dsp/
 * systems.ts) term by term; `test/poster.test.ts` checks that every system has its lines.
 */

export interface SystemText {
  /**
   * Lines as printed, dot for the time derivative. A line that starts with "×" continues the
   * one above it and is printed under its right-hand side.
   */
  lines: readonly string[];
  /** Symbols of the parameters, in the engine's order (`paramNames`). */
  symbols: Readonly<Record<string, string>>;
}

export const EQUATIONS: Readonly<Record<string, SystemText>> = {
  lorenz: {
    lines: ["ẋ = σ (y − x)", "ẏ = x (ρ − z) − y", "ż = x y − β z"],
    symbols: { sigma: "σ", rho: "ρ", beta: "β" },
  },
  rossler: {
    lines: ["ẋ = − y − z", "ẏ = x + a y", "ż = b + z (x − c)"],
    symbols: { a: "a", b: "b", c: "c" },
  },
  chua: {
    lines: [
      "ẋ = α (y − x − h(x))",
      "ẏ = x − y + z",
      "ż = − β y",
      "h(x) = m₁ x + ½ (m₀ − m₁)",
      "× (|x + 1| − |x − 1|)",
    ],
    symbols: { alpha: "α", beta: "β", m0: "m₀", m1: "m₁" },
  },
  rikitake: {
    lines: ["ẋ = − μ x + y z", "ẏ = − μ y + x (z − a)", "ż = 1 − x y"],
    symbols: { a: "a", mu: "μ" },
  },
  duffing: {
    lines: ["ẋ = y", "ẏ = − δ y − β x − α x³ + γ cos z", "ż = ω"],
    symbols: { alpha: "α", beta: "β", delta: "δ", gamma: "γ", omega: "ω" },
  },
  moorespiegel: {
    lines: ["ẋ = y", "ẏ = a z", "ż = − z + ε y − y x² − b x"],
    symbols: { a: "a", b: "b", eps: "ε" },
  },
  aizawa: {
    lines: [
      "ẋ = (z − b) x − d y",
      "ẏ = d x + (z − b) y",
      "ż = c + a z − z³/3",
      "× − (x² + y²)(1 + e z) + f z x³",
    ],
    symbols: { a: "a", b: "b", c: "c", d: "d", e: "e", f: "f" },
  },
  rucklidge: {
    lines: ["ẋ = − a x + b y − y z", "ẏ = x", "ż = − z + y²"],
    symbols: { a: "a", b: "b" },
  },
  sprottjerk: {
    lines: ["ẋ = y", "ẏ = z", "ż = − x + y² − μ z"],
    symbols: { mu: "μ" },
  },
  hindmarshrose: {
    lines: ["ẋ = y − a x³ + b x² − z + I", "ẏ = c − d x² − y", "ż = r (s (x − x_R) − z)"],
    symbols: { a: "a", b: "b", c: "c", d: "d", r: "r", s: "s", xR: "x_R", I: "I" },
  },
};

/** A parameter value with at most 4 significant digits ("28", "0.4471", "−1.143"). */
export function formatValue(v: number): string {
  if (!Number.isFinite(v)) return "–";
  const text = Number(v.toPrecision(4)).toString();
  return text.replace("-", "−"); // a true minus sign, as in the equations
}
