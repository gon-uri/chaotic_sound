import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { serviceWorker } from "./src/pwa/vitePlugin.ts";

export default defineConfig({
  // serviceWorker(): writes dist/sw.js after the build, listing every file for offline use.
  plugins: [react(), serviceWorker()],
  // Relative asset paths, so the build can be hosted under any sub-path (GitHub Pages…).
  base: "./",
  server: { fs: { allow: ["../.."] }, port: 5174, open: false },
  test: { environment: "node", include: ["test/**/*.test.ts"] },
});
