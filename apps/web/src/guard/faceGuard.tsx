/**
 * The guard of a box's face (ADR 0051): if it fails, the box shows the generic face (every
 * control still there, without the picture) and a strip that offers to load its own face
 * again. If even that fails, a plain card, so that the box can still be moved or deleted.
 */

import type { ReactNode } from "react";
import { boxName } from "../strings.ts";
import { Boundary } from "./Boundary.tsx";
import { crashNow, disarmCrash } from "./crash.ts";
import { tg } from "./strings.ts";

interface FaceProps {
  id: string;
  data: { block: { type: string } };
}
type Face<P> = (p: P) => ReactNode;

/** Raises if `?crash=<name>` asked for it. Drawn beside a face, inside its guard. */
function Fuse({ name }: { name: string }): null {
  crashNow(name);
  return null;
}

/** `Own`, guarded, with `Generic` to fall back to. Call it once per type, at module load. */
export function guardFace<P extends FaceProps>(Own: Face<P>, Generic: Face<P>): Face<P> {
  return function GuardedFace(p: P): ReactNode {
    const { type } = p.data.block;
    const strip = (retry: () => void): ReactNode => (
      <div className="box-fault nodrag" role="alert">
        <span>{tg.faceFault}</span>
        <button
          type="button"
          className="small-button"
          onClick={() => {
            disarmCrash(type);
            retry();
          }}
        >
          {tg.reloadBox}
        </button>
      </div>
    );
    const plain = (): ReactNode => (
      <div className="box">
        <div className="box-title">
          <span className="box-name">{boxName(type)}</span>
          <span className="box-id">{p.id}</span>
        </div>
      </div>
    );
    return (
      <Boundary
        fallback={(retry) => (
          <>
            <Boundary fallback={plain}>
              <Fuse name="generic" />
              <Generic {...p} />
            </Boundary>
            {strip(retry)}
          </>
        )}
      >
        <Fuse name={type} />
        <Own {...p} />
      </Boundary>
    );
  };
}
