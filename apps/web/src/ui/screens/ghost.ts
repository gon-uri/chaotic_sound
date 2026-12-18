/**
 * The ghost (ADR 0031): on a follower's screen, the live orbit of its leader drawn faintly
 * (dashed, in ink) behind its own bright trail. While the follower is free the two are
 * different tangles; once it is locked they fall on one curve and the ghost disappears
 * under the trail. It is an overlay of the voice's PhaseScreen: the leader's trail is
 * projected with the follower's own scale, so it is drawn only for a leader of the same
 * system (ui/coupling.ts `ghostLeader`).
 */

import { getProbe, probeFrame } from "../../audio/probes.ts";
import { usePatchStore } from "../../store/patchStore.ts";
import { t } from "../../strings.ts";
import { cs } from "../strings-coupling.ts";
import type { OverlayContext, PhaseOverlay } from "./PhaseScreen.tsx";

/** A jump wider than this fraction of the screen is a wrap (a phase going 2π → 0). */
const WRAP = 0.5;

/**
 * The overlay that draws `leader`'s live trail on `follower`'s screen. When the two pull each
 * other (a drive loop, ADR 0039) the legend says "partner": neither leads.
 */
export function ghostOverlay(leader: string, follower = ""): PhaseOverlay {
  const mutual = (): boolean =>
    usePatchStore
      .getState()
      .doc.cables.some((c) => c.from === `${follower}.sync` && c.to === `${leader}.drive`);
  let buf = new Float32Array(0);
  return {
    key: () => `${leader}|${probeFrame()}`,
    draw: (o: OverlayContext) => {
      const p = getProbe(leader);
      const trail = p?.trail;
      if (!o.live || trail == null || p === undefined || p.dim === 0) return;
      const n = Math.floor(trail.length / p.dim);
      if (n < 2) return;
      if (buf.length < 2 * n) buf = new Float32Array(2 * n);
      o.toScreen(trail, n, buf);
      const { ctx, w, palette: pal } = o.s;
      ctx.globalCompositeOperation = "source-over";
      ctx.beginPath();
      ctx.moveTo(buf[0]!, buf[1]!);
      for (let i = 1; i < n; i++) {
        const x = buf[2 * i]!;
        const y = buf[2 * i + 1]!;
        if (Math.abs(x - buf[2 * i - 2]!) > WRAP * w) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 1;
      ctx.lineJoin = "round";
      ctx.globalAlpha = 0.5;
      ctx.setLineDash([3, 2]);
      ctx.stroke();
      ctx.setLineDash([]);
      // The leader's head: a small open ring.
      ctx.beginPath();
      ctx.arc(buf[2 * n - 2]!, buf[2 * n - 1]!, 2.6, 0, 2 * Math.PI);
      ctx.stroke();
      // A legend in the top-right corner: what the faint line is.
      ctx.globalAlpha = 0.9;
      ctx.font = `10px ${pal.fontUi}`;
      ctx.fillStyle = pal.muted;
      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.fillText(mutual() ? cs.ghostPartner : t.ghostLegend, w - 6, 4);
      ctx.textAlign = "left";
      ctx.globalAlpha = 1;
    },
  };
}
