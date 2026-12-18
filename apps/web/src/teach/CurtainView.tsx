/**
 * The curtain's drawing (teach/curtain.ts, ADR 0035), a lazy chunk fetched when the curtain
 * first drops: the covers and the bar that lifts it.
 *
 * A box under the curtain is a neutral cover of one size for every
 * box, with a letter and, on a voice, its mute and solo switches. Nothing of the box itself
 * is drawn while the curtain is down (no name, no face, no ports), so neither the eye nor a
 * screen reader can read it.
 *
 * While the curtain lifts, the real box is drawn and the cover sits on top of it, rolling up
 * (CSS `curtain-roll` in teach/curtain.css), one cover after another in the order of their
 * letters. Then the canvas goes back to the real boxes (Canvas.tsx).
 */

import type { NodeProps } from "@xyflow/react";
import type { CSSProperties, ReactNode } from "react";
import { useEditorStore } from "../editor/editorStore.ts";
import { canSolo } from "../editor/mutes.ts";
import { ls } from "../lessons/strings.ts";
import type { BoxData } from "../nodes/BoxFrame.tsx";
import { usePatchStore } from "../store/patchStore.ts";
import { useCurtainStore } from "./curtain.ts";
import "./curtain.css";

/** What a covered box receives from the canvas: the box's own data and its cover's. */
export interface CoverData extends BoxData {
  letter: string;
  /** The covers' order (by letter): the lift rolls them up one after another. */
  order: number;
  /** Is the curtain lifting (draw the real box under the cover)? */
  lifting: boolean;
}

function Cover(props: { data: CoverData; floating: boolean }): ReactNode {
  const { block, letter, muted, order } = props.data;
  const soloed = useEditorStore((s) => s.solo.has(block.id));
  const voice = canSolo(block);
  return (
    <div
      className={`curtain-cover${props.floating ? " rolling" : ""}${muted ? " silent" : ""}`}
      style={{ "--order": order } as CSSProperties}
      aria-hidden={props.floating ? true : undefined}
    >
      <span className="curtain-letter" aria-hidden="true">
        {letter}
      </span>
      <span className="curtain-hint" aria-hidden="true">
        {ls.curtainHidden}
      </span>
      {voice && !props.floating && (
        <span className="curtain-switches nodrag">
          <button
            type="button"
            className={`ms-button${muted ? " on" : ""}`}
            aria-pressed={muted}
            aria-label={ls.curtainMute(letter)}
            title={ls.curtainMute(letter)}
            onClick={() => usePatchStore.getState().setBlockUi(block.id, { muted: !muted })}
          >
            M
          </button>
          <button
            type="button"
            className={`ms-button${soloed ? " on" : ""}`}
            aria-pressed={soloed}
            aria-label={ls.curtainSolo(letter)}
            title={ls.curtainSolo(letter)}
            onClick={() => useEditorStore.getState().toggleSolo(block.id)}
          >
            S
          </button>
        </span>
      )}
    </div>
  );
}

/**
 * A cover; while lifting, the real face (`Face`, handed over by nodes/CurtainNode.tsx so
 * that this chunk does not import the canvas's map of faces) with the cover rolling up.
 */
export function CurtainNode(
  props: NodeProps & { data: CoverData; Face: (p: NodeProps) => ReactNode },
): ReactNode {
  const { data, Face, ...node } = props;
  if (!data.lifting) return <Cover data={data} floating={false} />;
  return (
    <div className="curtain-lifting">
      <Face {...node} data={data} />
      <Cover data={data} floating />
    </div>
  );
}

/** While the curtain is down: what it means, and the button that lifts it (the reveal). */
export function CurtainBar(): ReactNode {
  return (
    <div className="curtain-bar">
      <span className="curtain-bar-mark" aria-hidden="true">
        ▤
      </span>
      <span className="curtain-bar-text">{ls.curtainBar}</span>
      <button
        type="button"
        className="curtain-bar-lift"
        onClick={() => useCurtainStore.getState().lift()}
      >
        {ls.curtainLiftButton}
      </button>
    </div>
  );
}
