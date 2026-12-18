# 0034. Systems handed to a running engine, and Learn more one exhibit at a time

- Status: Proposed
- Date: 2026-12-18

## Context

ADR 0032 took the catalog off the first load: the web app downloads a system's tables when
a patch names it. It left two rough edges (`docs/REVIEW.md`, "Catalog off the first load"):

1. The engine took a catalog only with `load`. When a visitor switched a playing voice to a
   system the audio worklet had never been given, the bridge sent a full `load` of the
   patch with the bigger catalog instead of the edit: **every voice restarted once** (and
   the transport clock with them), once per new system per session.
2. **Learn more waited for all nine systems** (about 160 kB gzip the first time) before it
   showed anything, though it shows one exhibit at a time; the Atlas drew nine miniatures
   from the tables.

The catalog is the same document for both engines (ADR 0016) and the Python reference loads
it whole; live edits follow ADR 0014 (only the blocks an edit touches are rebuilt).

## Decision

### `EnginePort.addSystems(part)`

```ts
addSystems(part: CatalogDocument): void;
```

`part` is an ordinary catalog document (same `format` and `catalog_version`) that holds only
the new systems. The engine:

- parses `part` with the engine's own `Catalog` (format, version, tables);
- checks each **new** entry against its system's kernel (`getSystem(name)` and
  `CatalogEntry.checkAgainst`), the check a block makes when it is built, so a bad entry
  is refused now rather than at the edit that would use it;
- ignores a system it already knows: its first entry stays, so a block rebuilt later uses
  the same tables as the blocks built before (the bridge never sends one twice anyway);
- builds a **new** `Catalog` with the old entries and the new ones, and swaps it in. The
  caller's documents and the old `Catalog` (which a caller may share) are not modified.

Nothing else changes: no block, no graph, no mute, no probe layout. So the sound is
sample-for-sample what it would have been; the edit that uses the system comes after it,
as a normal edit, and rebuilds only the box whose system changed (ADR 0014).

It is **atomic**: everything is checked before the swap. A wrong format or version, a table
that does not fit its system, or a system without a kernel throws (`CatalogError`,
`RangeError`) and changes nothing, not even the good entries of the same part. Without a
loaded patch it throws `PatchError`, like `edit`. The next `load` replaces the catalog,
added systems included (a load always brings its own catalog).

It happens between chunks, like every message. It allocates only while it is handled
(parsing the tables, one new map), like `load`; `process()` is untouched.

The worklet message (`adapters/worklet/protocol.ts`):

```ts
{ type: "addSystems"; part: CatalogDocument }
```

answered only on error (`{ type: "error", message }`), like `edit`.

No spec change of behaviour: the catalog is data, and the sound of a patch does not depend
on when its tables arrived. A sentence for spec §6 is proposed in the report to the lead
(agent R owns the spec in this batch). No Python change: the reference loads the whole
catalog.

### The bridge sends the systems, then the edit

`audio/workletCatalog.ts` (pure, unit-tested) remembers which systems the worklet holds:
the catalog of its last `load`, plus what it was handed since; nothing before its first
load, and nothing after the processor crashed and a new one was made. Before forwarding an
edit, the bridge (`audio/engineBridge.ts`) asks it for an `addSystems` with the systems the
store's patch names that the worklet lacks, and sends that first. The store's queue is
unchanged: a change still waits behind a missing system (ADR 0032), so when its edits are
sent, every system they name is downloaded. The replacing `load` and its "skip the rest of
this change" bookkeeping are gone.

### Learn more: one exhibit at a time

- `App.tsx`'s Learn-more slot no longer gates on every system; it only loads the Learn-more
  chunk. The gate (`SystemsGate`) and its two strings are removed.
- An **exhibit** waits for its own system (`useSystems([system])`). Meanwhile
  `LearnMore.tsx` shows a waiting page with the exhibit's header (previous, next, the
  Atlas, close, so a system that fails never traps the reader) and "Loading Lorenz…", or
  "Could not load Lorenz." and Retry: the words and states of a box's screen
  (`store/strings.ts`, English and Spanish). The focus goes to Close, and again when the
  exhibit arrives. `Exhibit.tsx` itself is unchanged: it renders only once its tables are
  here.
- The **Atlas** cards: the index (`systemFacts`) is not enough to draw a miniature (it
  needs an orbit, so the tables). Each card downloads its system when it comes within half
  a screen of the visible area (an `IntersectionObserver`), shows "Loading Lorenz…" on its
  glass meanwhile (same size, a slow breathing line; still under reduced motion) or
  "Could not load Lorenz." after a failure, and hands its miniature to the Atlas's one
  animation loop when it has it. The card still opens its exhibit, which offers Retry. The
  glass text is `aria-hidden`: the card's name is what a screen reader needs.
- The offline build is unchanged: the service worker precaches every system chunk, so the
  installed app has every exhibit without a network (`e2e/offline.spec.ts`).

### A test hook for the probes

With `?mute` only, the bridge puts `chaoticSoundProbes = { getProbe, onProbeFrame }` on the
page's global object, so an end-to-end test can watch a voice's trail. A trail only grows
until its block is new: a drop in a voice's trail count is a restart. Without `?mute`
nothing is exposed.

## Verification

- `packages/engine/test/add-systems.test.ts`: for a five-voice chord, a coupled leader with
  its choir (the change on a follower), and one voice: (a) an engine loaded with the
  patch's systems only and handed the new one renders, from the edit on, bit-identical
  master and per-box outputs to an engine loaded with the whole catalog and given the same
  edit; (b) every other box is bit-identical to a render in which nothing happened;
  `addSystems` alone changes no sample; atomicity (a broken entry, wrong format, wrong
  version, a system without a kernel); duplicates ignored; the caller's document untouched;
  `load` replaces; mutes and probe layout survive. (d) The worklet protocol: the real
  processor module, run with fake worklet globals, plays bit-identical quanta after
  `addSystems` + `edit` as after a whole-catalog load, posts no `loaded` and no error, and
  answers a bad part with an error.
- (c) `live.test.ts`: the allocation probe after `addSystems` and two edits that use the
  new systems: under the 32-byte budget at every site.
- `apps/web/test/workletCatalog.test.ts`: the bridge's bookkeeping.
- End-to-end (`e2e/catalog.spec.ts`): while playing, one voice switched to a system not yet
  downloaded (held back by the test) does not restart the other voice (its trail count
  never drops; the switched voice's drops once: the positive control). With the old
  bridge restored by hand, this test fails (the steady voice's trail dropped once).
  Learn more on Lorenz downloads Lorenz alone among the systems; another exhibit shows
  "Loading Rössler…" then itself; a failed exhibit (Chua) says so, its neighbours open, and
  Retry works; the Atlas on a phone asks only for the cards near the screen and the last
  card's system when it is scrolled to.
- Measured: opening Learn more on a Lorenz voice downloaded 693.5 kB gzip before (of which
  139.2 kB the seven other systems not yet here) and 555.1 kB now (no system chunk; the
  rest is the Learn-more code, Three.js, KaTeX and fonts). Going from one exhibit to an
  unloaded one downloads one chunk (about 21 kB).

## Consequences

- Picking a new system while playing no longer interrupts the other voices or the clock.
- The first Learn more is about 140 kB lighter; the Atlas downloads its cards as they are
  seen (on a wide screen, near the top, that is still most of them).
- A share link that names another system still downloads the saved patch's system first
  (the saved patch shows, and its screens ask for their system, before the link replaces
  it). About 21 kB once; left as it is.

## Rejected

- **A merge method on `Catalog`** (`catalog.with(part)`). Cleaner, but `catalog.ts` belongs
  to another change in this batch; the engine builds the grown catalog itself, from an
  empty `Catalog` filled with the entries. Worth moving into `Catalog` later.
- **Replacing an entry the engine already knows.** Blocks built from the old entry and
  blocks rebuilt from the new one would then disagree; and nothing needs it.
- **Sending the whole catalog each time** (`addSystems` with every downloaded system). The
  engine would ignore the known ones, but every new system would cost a parse of all the
  others, on the audio thread.
- **Precomputed Atlas miniatures in the index** (a few hundred points per system, at build
  time). The cards could then draw without the tables, but it puts orbit data in the first
  load (or a new chunk) for pictures that arrive a moment later anyway (ADR 0032 rejected
  the period table in the index for the same reason).
- **`?slowcatalog` in the end-to-end tests.** It is a development flag, and the tests run
  against the production build, which drops it; they hold the downloads back with
  `page.route` instead (as ADR 0032's tests do). `?slowcatalog` and `?failcatalog` still
  exercise every state in development, through the same loader.
