/**
 * Helpers for tests of the catalog's downloads (ADR 0032, ADR 0034): the systems' chunks
 * in the build, held back or counted with `page.route` (Playwright answers the page's
 * requests itself: here it waits before letting one through).
 */

import { readFileSync } from "node:fs";
import type { Page, Route } from "@playwright/test";

/** The systems, read from the catalog itself (never assume how many there are). */
export const SYSTEMS: string[] = Object.keys(
  JSON.parse(readFileSync(new URL("../../../catalog/systems.json", import.meta.url), "utf8"))
    .systems,
);
/** A system's chunk in the build: assets/<name>-<hash>.js. */
export const CHUNK = new RegExp(`/assets/(${SYSTEMS.join("|")})-[\\w-]+\\.js$`);
export const systemOf = (url: string): string => CHUNK.exec(url)?.[1] ?? "?";

/** Hold every system chunk until `release()`; `asked` lists the systems requested. */
export async function holdSystems(page: Page): Promise<{ asked: string[]; release: () => void }> {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  const asked: string[] = [];
  await page.route(CHUNK, async (route: Route) => {
    asked.push(systemOf(route.request().url()));
    await gate;
    await route.continue();
  });
  return { asked, release };
}

/** A share link ("1u:" is the format without compression: base64url of the patch JSON). */
export const shareLink = (patch: object): string =>
  `1u:${Buffer.from(JSON.stringify(patch)).toString("base64url")}`;
