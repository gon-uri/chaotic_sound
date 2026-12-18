/**
 * Mounts the listening booth (ADR 0036) in place of the editor. Reached only through the
 * guarded dynamic import in main.tsx (`import.meta.env.DEV` and `?booth`), so a production
 * build contains none of it.
 */

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Booth } from "./Booth.tsx";
import "./booth.css";

export function mountBooth(): void {
  document.title = "Listening booth · chaotic_sound";
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Booth />
    </StrictMode>,
  );
}
