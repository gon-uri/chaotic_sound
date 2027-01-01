/** The Pad's sign on every button that opens it: a glass with a light where two lines cross. */

import type { ReactNode } from "react";

export function PadIcon({ size = 16 }: { size?: number }): ReactNode {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="2.5" y="2.5" width="19" height="19" rx="3.5" />
        <path d="M15 3v18M3 9h18" strokeWidth="1" opacity="0.7" />
      </g>
      <circle cx="15" cy="9" r="3.4" fill="currentColor" />
    </svg>
  );
}
