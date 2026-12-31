# 0052. Every visit starts at the welcome, and a phone opens the whole patch

- Status: Proposed
- Date: 2026-12-31

## Context

The owner tried the published site on a phone (2026-12-31) and reported:

- A patch opened on one box, zoomed in. It was hard to tell what one was looking at.
- The page did not start at the welcome. It had been used once, and after that it never
  opened by itself again (ADR 0023).
- Good presets, such as Melody and Weather and Weather Pad, were hard to find: the welcome
  showed four, and the rest stood behind a button at its end or in the File menu.
- The picture in the round Play button was not in its middle.

Browsers let a page make sound only after a press, so a visit needs one press anyway. The
welcome is a good place for it.

## Decision

1. **The welcome opens at the start of every visit**, until the visitor presses "Don't show
   again". A visit is a browser tab: a reload does not open it again (`sessionStorage`). It
   stays away when the address asks for something else: a patch link, a lesson, the
   teacher's page. The old mark "used once" is ignored, so everybody sees it again.
2. **The way back comes first.** If the canvas holds anything but the first visit's one
   voice, "Continue with your patch" stands under the title. Loading a preset over a changed
   patch is an undo step, as everywhere (ADR 0049), also after a reload.
3. **Every preset is on the welcome.** Six big cards (Melody and Weather and Weather Pad are
   new among them), then the same list and tags as the gallery (`presets/PresetList.tsx`). A
   button under the title leads down to it. A card's picture is computed, and its system
   downloaded, only when it is scrolled to. On a phone the cards are rows.
4. **The logo leads to the welcome.**
5. **A phone opens on the whole patch** (this replaces "one box" in ADR 0050, point 4). A
   large patch is drawn at 0.16 to 0.4 of life size there, so under a zoom of 0.5 one tap on
   a box opens it, its small controls stay still and boxes cannot be dragged. Ports still
   take a tap. On a phone lying on its side the patch stands above the now-playing line if
   a box would lie under it.
6. **The dock's pictures are drawn** (SVG), not letters: a font decides where ▶ stands.

## Consequences

- A returning visitor needs one press more to reach their patch, or none after "Don't show
  again".
- Text in the boxes cannot be read in a phone's first view of a large patch. The chips and
  the tap make it one step.
- A new address flag that opens something at the start must be added to `ELSEWHERE` in
  `welcome/welcomeStore.ts`.

## Alternatives considered

- **Always open the welcome, also on a reload**: a phone reloads a tab by itself when it
  needs memory, and would throw the visitor out of the editor.
- **All presets as big cards**: about 60 of them. Six chosen ones first keep the choice easy.
- **Open on the whole patch, then zoom in by itself**: movement nobody asked for.

## After an independent review (2026-12-31)

Fifteen faults were found and mended before publishing. The ones that are rules:

- "Start with one voice" is an undo step over any patch, also one that was never changed.
- A tab remembers whether its welcome was open or closed: a reload or the language switch
  finds it as it was. A visit that began with a patch link counts as closed.
- News about the visitor's work (a patch that could not be read) waits until the welcome
  closes, because the welcome covers notices.
- After a choice the focus goes to the page, not back to the logo: Space must play and stop.
  Escape and the close button do give it back.
- A preset or a new patch loaded during a lesson ends the lesson.
- A tap that opens a box does not select it, and for 320 ms after it the canvas hears no
  tap, so a double tap does no harm. The way back lights "All".
- On the welcome a list card plays, like the big cards; in the File menu it only loads.
- During a lesson on a phone, a box opens below the lesson's sheet; covers do not open.
