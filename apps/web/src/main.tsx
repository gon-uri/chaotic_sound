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
import { PageGuard } from "./guard/PageGuard.tsx";
import { loadLanguage } from "./i18n/index.ts";
import { registerPwa } from "./pwa/register.ts";
import { startLinkLoading } from "./share/linkStart.ts";
import { applyTheme, savedTheme } from "./theme.ts";

applyTheme(savedTheme()); // before the first paint, so the page never flashes another theme

// The listening booth (ADR 0036, `?booth`): a developer page shown instead of the editor.
// `import.meta.env.DEV` is false in a production build, so the bundler drops the booth.
const booth = import.meta.env.DEV && new URLSearchParams(location.search).has("booth");
if (booth) void import("./booth/mount.tsx").then((b) => b.mountBooth());

// The reader's language pack first (Spanish readers only; English needs nothing), then the
// rest, so that the first text anyone sees is already in their language (ADR 0030).
// (In the booth this promise never settles, so the editor never starts.)
void (booth ? new Promise<void>(() => {}) : loadLanguage()).then(() => {
  startLinkLoading(); // a patch in the page address replaces the saved one
  registerPwa();
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <PageGuard>
        <App />
      </PageGuard>
    </StrictMode>,
  );
});
