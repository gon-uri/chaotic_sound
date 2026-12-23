/// <reference types="node" />
/**
 * Draws the picture that a shared link shows (Open Graph, index.html): the Lorenz butterfly
 * with the app's own drawing code (presets/orbit.ts, presets/draw.ts), fonts and Phosphor
 * colours, and the project's name. Writes public/share.jpg, 1200 × 630.
 *
 * Run from apps/web after changing the look:  node scripts/make-share-picture.ts
 * It starts Vite's development server on a free port, opens a blank page of it in the
 * installed Chrome (Playwright), and lets that page import the app's modules and draw.
 */

import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = fileURLToPath(new URL("../public/share.jpg", import.meta.url));
const [W, H] = [1200, 630];

const server = await createServer({ root: ROOT, server: { port: 0 }, logLevel: "error" });
await server.listen();
const base = server.resolvedUrls?.local[0] ?? "";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  // A page of our own on the server's address, so that it can import the app's modules.
  await page.route("**/share-picture", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html data-theme="phosphor"><body style="margin:0"></body></html>`,
    }),
  );
  await page.goto(`${base}share-picture`);
  // This text runs inside the page. (A string, so that Node does not try to resolve it.)
  await page.addScriptTag({
    type: "module",
    content: `
      import "/src/theme.css";
      import "/@id/@fontsource/michroma/400.css";
      import "/@id/@fontsource/ibm-plex-mono/400.css";
      import "/@id/@fontsource/ibm-plex-sans/400.css";
      import { catalog, loadSystems } from "/src/store/catalog.ts";
      import { flatOrbit } from "/src/presets/orbit.ts";
      import { drawHead, strokeOrbit } from "/src/presets/draw.ts";

      await loadSystems(["lorenz"]);
      const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      const canvas = document.createElement("canvas");
      canvas.width = ${W};
      canvas.height = ${H};
      canvas.style.display = "block";
      document.body.append(canvas);
      const g = canvas.getContext("2d");
      const display = "58px " + css("--font-display");
      const text = "30px " + css("--font-text");
      const mono = "20px " + css("--font-ui");
      await Promise.all([display, text, mono].map((f) => document.fonts.load(f)));

      g.fillStyle = css("--bg");
      g.fillRect(0, 0, ${W}, ${H});
      g.strokeStyle = css("--bg-grid");
      for (let x = 0; x <= ${W}; x += 60) { g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, ${H}); g.stroke(); }
      for (let y = 15; y <= ${H}; y += 60) { g.beginPath(); g.moveTo(0, y + .5); g.lineTo(${W}, y + .5); g.stroke(); }

      // The butterfly: a long exposure, as on the poster, and one brighter lap with its head,
      // as on a box's screen.
      const orbit = flatOrbit(catalog, "lorenz", 0.35, { count: 16000, samplesPerPeriod: 160, transientPeriods: 60 });
      const rect = { x: 560, y: 45, w: 600, h: 540 };
      const ink = { color: css("--audio"), glow: true };
      for (const [width, alpha] of [[16, 0.012], [6, 0.035], [1.5, 0.3]]) {
        strokeOrbit(g, orbit, rect, ink, { width, alpha, chunk: 24 });
      }
      const head = 15000;
      strokeOrbit(g, orbit, rect, ink, { width: 2.4, alpha: 0.9, from: head - 420, to: head });
      drawHead(g, orbit, rect, { color: "#ffe9c2", glow: true }, head - 1, 6);

      g.textBaseline = "alphabetic";
      g.fillStyle = css("--ink");
      g.font = display;
      g.fillText("CHAOTIC", 72, 248);
      g.fillText("SOUND", 72, 322);
      g.font = text;
      g.fillText("Make music with", 72, 392);
      g.fillText("strange attractors", 72, 430);
      g.fillStyle = css("--control");
      g.font = mono;
      g.fillText("a synthesizer in your browser", 72, 484);
      document.title = "drawn";
    `,
  });
  await page.waitForFunction(() => document.title === "drawn");
  await page.screenshot({ path: OUT, type: "jpeg", quality: 88 });
} finally {
  await browser.close();
  await server.close();
}
console.log("picture written to apps/web/public/share.jpg");
