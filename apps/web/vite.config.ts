import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { serviceWorker } from "./src/pwa/vitePlugin.ts";

export default defineConfig({
  // serviceWorker(): writes dist/sw.js after the build, listing every file for offline use.
  plugins: [react(), serviceWorker()],
  // Relative asset paths, so the build can be hosted under any sub-path (GitHub Pages…).
  base: "./",
  server: { fs: { allow: ["../.."] }, port: 5174, open: false },
  // `fsModuleCache: false`: Vitest 5 keeps transformed modules on disk between runs, keyed by
  // each file's content. `import.meta.glob` (examples.ts) expands to a list of files, and a
  // new preset file does not change examples.ts, so the cache served the old list.
  test: { environment: "node", include: ["test/**/*.test.ts"], fsModuleCache: false },
});
