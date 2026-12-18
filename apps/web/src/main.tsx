import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
// Fonts are bundled (no request to a font service): see docs/design/visual-identity.md.
import "@fontsource/michroma/400.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/400-italic.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "./theme.css";
import "./styles.css";
import { registerPwa } from "./pwa/register.ts";
import { loadPatchFromLink } from "./share/link.ts";
import { applyTheme, savedTheme } from "./theme.ts";

applyTheme(savedTheme()); // before the first paint, so the page never flashes another theme
void loadPatchFromLink(); // a patch in the page address replaces the saved one
registerPwa();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
