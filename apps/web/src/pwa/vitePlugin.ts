/// <reference types="node" />
/**
 * BUILD-TIME code (it runs in Node, inside `vite build`; the app never imports it).
 *
 * A tiny Vite plugin that writes the service worker: after the build has written every file
 * to dist/, it lists them, hashes their contents into a version string, and fills the
 * template sw-template.js with both. Any change to any file changes the version, so the
 * browser sees a new sw.js and installs the new build (see sw-template.js).
 */

import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

const TEMPLATE = fileURLToPath(new URL("./sw-template.js", import.meta.url));
export const SW_FILE = "sw.js";

/** Every file under `dir`, as paths relative to it with forward slashes. */
function listFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (d: string): void => {
    for (const name of readdirSync(d)) {
      const full = join(d, name);
      if (statSync(full).isDirectory()) walk(full);
      else out.push(relative(dir, full).split(sep).join("/"));
    }
  };
  walk(dir);
  return out.sort();
}

/**
 * Which built files the offline cache holds: all of them, except source maps, the worker
 * itself, the picture for shared links (share.jpg: only other sites' servers fetch it), and
 * the older font formats (.woff, .ttf). Every browser with service workers
 * reads .woff2, and the CSS lists it first, so the others are never fetched.
 */
export function precached(file: string): boolean {
  if (file === SW_FILE || file === "share.jpg") return false;
  return !/\.(map|woff|ttf)$/.test(file);
}

export function serviceWorker(): Plugin {
  let outDir = "";
  return {
    name: "chaotic-sound-service-worker",
    apply: "build", // never in the dev server
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const files = listFiles(outDir).filter(precached);
      const hash = createHash("sha256");
      for (const f of files) {
        hash.update(f);
        hash.update(readFileSync(join(outDir, f)));
      }
      const template = readFileSync(TEMPLATE, "utf8");
      hash.update(template);
      const version = hash.digest("hex").slice(0, 12);
      const source = template
        .replace('"__VERSION__"', JSON.stringify(version))
        .replace("__FILES__", JSON.stringify(["./", ...files.map((f) => `./${f}`)], null, 2));
      writeFileSync(join(outDir, SW_FILE), source);
    },
  };
}
