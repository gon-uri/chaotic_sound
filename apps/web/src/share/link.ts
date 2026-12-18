/**
 * A patch in a link (improvement 3.5). main.tsx calls `loadPatchFromLink()` once at startup:
 * if the page address carries a patch, it is loaded into the patch store. Does nothing until
 * batch 2 fills it.
 */

export async function loadPatchFromLink(): Promise<void> {}
