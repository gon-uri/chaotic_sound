/**
 * The type that makes a translation complete (ADR 0030), and the merge that puts a translated
 * table over the English one.
 *
 * TypeScript notes for a Python programmer:
 * - `typeof en` (in a type position) is the type TypeScript infers for the value `en`: with
 *   `as const`, every string is its own literal type ("Play"), every array a fixed tuple.
 * - `Shape<T>` is a "mapped" and "conditional" type: a function from types to types that
 *   runs at compile time only. It walks the English table and says what the translation must
 *   look like: the same keys, a string where English has a string (any string, not the
 *   English one), a function with the same parameters where English has a function, a tuple
 *   of the same length where English has a fixed list. Numbers must stay equal.
 * - So `const es: Shape<typeof en> = { … }` fails to compile when a key is missing or
 *   misspelled (TypeScript rejects unknown keys in an object literal), the way a dataclass
 *   constructor fails on a missing or unknown field.
 */

export type Shape<T> = T extends string
  ? string
  : T extends number | boolean | null | undefined
    ? T
    : T extends (...args: infer A) => infer R
      ? (...args: A) => Shape<R>
      : // Arrays and tuples keep their length (a tuple maps to a tuple of the same size).
        T extends readonly unknown[]
        ? { readonly [K in keyof T]: Shape<T[K]> }
        : T extends object
          ? { readonly [K in keyof T]: Shape<T[K]> }
          : T;

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/**
 * The English table with every translated value put over it. Objects merge key by key, so a
 * key the translation lacks keeps its English text (a box type added later, a new system's
 * name in a `Record<string, string>` table); strings, lists and functions are replaced whole.
 * The result has the English table's type: components use it exactly as before.
 */
export function overlay<T>(en: T, tr: unknown): T {
  if (tr === undefined || tr === null) return en;
  if (isPlainObject(en) && isPlainObject(tr)) {
    const out: Record<string, unknown> = { ...en };
    for (const [k, v] of Object.entries(tr)) out[k] = k in en ? overlay(en[k], v) : v;
    return out as T;
  }
  if (typeof en === "string" && (typeof tr !== "string" || tr === "")) return en;
  return tr as T;
}
