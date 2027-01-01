# 0053. The Play view: a pad for every preset

- Status: Proposed
- Date: 2027-01-01

## Context

On a phone a patch opens whole (ADR 0052), which shows what it is but is too small to touch;
opening one box at a time feels like editing, not playing. The improvement plan
(`docs/improvement-plan-2.md`, batch 7) asks for a pad and big switches, "already mapped", for
every preset, before any new box. The owner asked to start it on 2027-01-01.

## Decision

### What the pad does

1. **One finger, two directions, every patch.** The pad has an axis from left to right and one
   from bottom to top, and one or two big switches. Each preset has a pad written for it
   (`apps/web/src/pad/specs/`); any other patch gets an automatic one (`autoPad`).
2. **Home is the patch.** Each axis has a home position where every knob it moves has the
   patch's own value. A finger on the home dot hears the preset as it was made.
3. **Playing changes nothing.** The pad moves the running engine, not the patch: performance
   state, like keys and mutes (spec §6). No undo steps, nothing saved, and leaving the view
   gives every knob back its value. **Keep** writes the sound of the moment into the patch, as
   one undo step.
4. **It stays where you leave it.** Lifting the finger keeps the sound, so a hand is free for
   the switches; **Home** brings the preset back. Keys are the exception: a note ends with the
   touch.
5. **Three kinds of movement**: knobs, steps of notes (all voices together, in a scale), and the
   keys of a Keyboard box. Only settings that change inside the running box without a click
   (spec §6), and only where no cable already moves them. Knobs follow the finger with a glide
   of 45 ms, so that the finger's reports are not heard as steps.
6. **Words, not parameter names**, at the ends of the axes ("calm" to "wild"), from one small
   vocabulary translated once (`pad/words.ts`).

### How it looks

7. The whole screen is the pad. Behind it the Stage's scene draws the live orbits
   (`stage/StageScene.tsx`); the finger is a light on the glass with thin lines to the edges,
   and it breathes with the sound (`ui/signal.ts`). The home position is a small ring.
8. Top: the preset's name with previous and next, and the way out. Bottom, by the thumbs: the
   switches, Home, Keep (only when something was moved), Play and Stop. Targets are at least
   44 px, the switches larger.
9. It opens from the phone's dock, the toolbar, the now-playing card and the Stage, with `P`,
   and with `?pad` in the address. Not during a lesson or under the curtain.
10. Without a finger: arrow keys move the light, `1` and `2` are the switches, `0` goes home,
    `[` and `]` change the preset, Esc leaves, Space plays and stops. A screen reader gets two
    sliders with the words of the axes.

### What is measured

11. `npm run pad` renders each preset at home, at the corners and edges of the pad, and with
    each switch, and says how loud each place is and how different it sounds. Rules: no place
    clips, goes silent or jumps out of the loudness window by more than a few LU, and each axis
    and each switch makes a difference that can be heard. What only an ear can judge (is it
    nice?) is the owner's.

## Consequences

- No engine or format change: `setParam` and the Keyboard's notes exist already.
- A pad cannot move a knob that a cable moves. In such presets it moves something beside it.
- A WAV export renders the patch, so it does not hold what the hands did; a recording (R) does.
  Recording gestures themselves ("Take") comes later and will use the same settings.
- A new preset should get a pad in `specs/`; without one the automatic pad is used.
