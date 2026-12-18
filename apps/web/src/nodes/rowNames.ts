/**
 * The named rows of each box face (`<Row name="…">`, ADR 0027): rows without an input port
 * that a lesson can point at (`{ box, row }`). Input ports are rows already (by their name);
 * this list adds the others. The lesson validator reads it (lessons/validate.ts), so a
 * lesson cannot point at a row a face does not have. Keep it in step with the faces.
 */

export const NAMED_ROWS: Readonly<Record<string, readonly string[]>> = {
  chaos: ["period", "section", "threshold"],
  // The open Drive row (nodes/couplingFace.tsx): only while a cable is in `drive`.
  dynamical: ["couple", "lock"],
};
