/**
 * Runs before every test file (vite.config.ts, `setupFiles`). The app downloads each
 * system's tables on demand (ADR 0032); most tests check other things and expect every
 * system to be there, as the old static catalog was. `await` at the top of a module is
 * allowed in ES modules: the tests start once the catalog is complete.
 *
 * test/catalogLoading.test.ts checks the on-demand loading itself, on fresh modules.
 */

import { loadAllSystems } from "../src/store/catalog.ts";

await loadAllSystems();
