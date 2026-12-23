import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { serviceWorker } from "./src/pwa/vitePlugin.ts";
import { catalogModules } from "./src/store/catalogPlugin.ts";

export default defineConfig({
  // catalogModules(): the catalog's small index and one chunk per system (ADR 0032).
  // serviceWorker(): writes dist/sw.js after the build, listing every file for offline use.
  plugins: [react(), catalogModules(), serviceWorker()],
  // Relative asset paths, so the build can be hosted under any sub-path (GitHub Pages…).
  base: "./",
  server: { fs: { allow: ["../.."] }, port: 5174, open: false },
  // `fsModuleCache: false`: Vitest 5 keeps transformed modules on disk between runs, keyed by
  // each file's content. `import.meta.glob` (examples.ts) expands to a list of files, and a
  // new preset file does not change examples.ts, so the cache served the old list.
  // `setupFiles`: test/setup.ts downloads every system's tables before each test file.
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    setupFiles: ["test/setup.ts"],
    fsModuleCache: false,
    // Many tests render sound; on a computer busy with other work 5 s (the default) is too
    // short, and a time-out says nothing about the code.
    testTimeout: 60_000,
  },
});
