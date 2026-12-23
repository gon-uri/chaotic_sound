# 0051. A fault in one part, and a page that travels

- Status: Proposed
- Date: 2026-12-22

## Context

An evaluation of the whole project (`docs/improvement-plan-2.md`) found four ways in which the
app could let a visitor down without anybody noticing:

- Play Me, Held Unison and Road on the Keys exported pure silence: an offline render gets no
  key events, and the button said that all went well.
- One error while drawing one box removed the whole page, and left the engine playing in its
  own thread with no Stop button.
- A shared address showed no picture, title or description in a chat.
- The site was published without a browser having opened it, and nothing had ever run in
  Safari's engine.

## Decision

### An export is never silent without saying so

1. **The last take is kept** (`play/take.ts`): the key events of every Keyboard box with their
   times, in memory only. A take begins at the first key after a Stop, or after 15 s with no
   key down, and keeps its last 60 s; another patch clears it. Without that rule an export of
   10 s would begin with whatever was tried a minute before.
2. **An export plays the take**, its first note at 0 s and once: a file longer than the take
   ends in the patch's own tail. A key still down ends at the moment of the export.
3. **If nobody played**, a phrase is used only when the patch needs one: a Keyboard box has its
   *gate* cabled, and the patch is silent for its first 2 s without keys (the audit's rule, ADR
   0036). So Butterfly Sings, whose Keyboard only transposes, and a patch with a voice that
   sounds alone get no invented notes. The phrase (`play/exportPhrase.ts`) is the audit's tune
   counted from the box's own note and moved by octaves into its range. If an envelope it opens
   has an attack slower than 0.3 s, it is three held notes instead (2.5 times the attack each):
   Held Unison needs a second to lock.
4. The keys land on exact frames, as in the engine's `renderOffline`; a test compares both.
5. **The notice says which notes were used.** A render whose peak is under −60 dBFS is not
   saved: the notice says so and offers "Save it anyway".

### One fault, one part

React removes the whole page when a component raises while drawing, unless an *error boundary*
above it catches the error (`guard/Boundary.tsx` explains it: a `try/except` around a part of
the page). There are three kinds:

1. **A box's face**: the box shows the generic face, with every control and port, and a strip
   with "Reload this box". If the generic face fails too, a plain card that can be moved or
   deleted.
2. **A view or layer** (each slot of `App.tsx`, and the light in the cables): the view closes,
   a notice says so, and it can be opened again. A layer with nothing to close goes away and
   the notice offers to bring it back. A view whose file could not be downloaded (no network,
   or a new version of the site under an open page) says that, with "Reload the page".
3. **The page**: Stop, "Download my patch" and Reload. At the second crash in the same tab the
   patch itself may be the cause, and reloading would never end: then it also offers to start
   over with the first patch.

`?crash=<name>`, only in development or with `?mute`, provokes a fault (`guard/crash.ts`).

### A page that travels

`index.html` carries the canonical address and the Open Graph tags with absolute addresses.
`public/share.jpg` (1200 × 630, 117 kB) is drawn by `scripts/make-share-picture.ts` with the
app's own orbit, drawing code, fonts and colours. It is left out of the offline cache: only
other sites' servers fetch it. A share link shows the same picture whatever its patch: the
patch travels after the `#`, which a browser never sends to a server.

### Publishing waits for a browser

`e2e/smoke.spec.ts` is one short visit: load, play, a knob, a preset, a WAV that is not silent,
a share link, Learn more. `pages.yml` runs it on the very files it is about to publish, in
Chrome and in Playwright's WebKit; `ci.yml` runs it in WebKit on every push. WebKit is off by
default (`E2E_WEBKIT=1` turns it on), so `npm run e2e` still downloads nothing. If a machine's
WebKit has no audio clock (no sound card), the test skips Play and prints a warning. The
workflows' actions moved to versions that run on Node 24.

## Consequences

- A fault inside a click handler, a timer or an animation frame does not blank the page and is
  not caught; it only reaches the console, as before.
- A new slot in `App.tsx` needs a `<SlotGuard>` and a name in both languages.
- A cable's own drawing (`nodes/CableEdge.tsx`) and the toolbar have no guard of their own: a
  fault there reaches the page's guard.
- The WebKit that Playwright ships is Safari's engine, not Safari: autoplay rules, the ring
  switch and memory limits of a real iPhone are still untested.
- Publishing takes a few minutes longer, and fails if WebKit cannot be installed.

## Alternatives considered

- **Repeat the visitor's take to fill the file**: rejected; the file should hold what they did.
- **Record the live output instead of rendering**: Record already does that.
- **A picture per share link**: needs a server; the site is static files.
