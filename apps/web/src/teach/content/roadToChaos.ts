/**
 * The teacher's plan for lesson 7, "The road to chaos" (lessons/content/roadToChaos.ts).
 *
 * Sources. Mathematics: the period-doubling cascade into chaos and the period-3 window past it
 * (docs/studies/route-to-chaos.md, "Question" and results 1–2; docs/systems/rossler.md); the
 * knob map that puts the doublings at knob 0.25, 0.5 and 0.625, chaos at 0.75 and the window
 * at about 0.85–0.90 is the project's own (ADR 0033, docs/math/tuning.md §9); the note holds
 * because the route is tuned on the loop time (the study, result 3). A period-n orbit adds
 * lines at multiples of f₀/n (docs/systems/rossler.md, "What a window does to the sound").
 * What the class hears and sees: test/lessons.experiments.test.ts, "lesson 7" (the octave
 * below 16–21 dB under the note from knob 0.3; two octaves below 38–42 dB under it at 0.56 and
 * 0.69; the note within 2 cents of 440 Hz; at 0.8 about 9 % of the sound off the lines; in
 * the window f₀/3 about 20 dB under the note and the octave lines gone). The picture:
 * test/teach.test.ts.
 */

import type { TeachPlan } from "../format.ts";

export const plan = {
  lesson: "road-to-chaos",
  goal: "Turned slowly, one knob takes a steady cycle through period doublings, each adding a tone an octave lower, into chaos; and inside the chaos, order returns.",
  audience:
    "Music classes (a held note and the tones under it) and mathematics or physics classes that meet bifurcations, iteration or the logistic map.",
  prior:
    "Lesson 2 (pitch is speed: the note holds while the shape changes). Lesson 4 helps with the window but is not needed.",
  room: {
    projector:
      "One computer, a projector and good speakers: the tone an octave below is quiet, so turn the sound up and keep the room still.",
    pairs:
      "One device per pair with headphones: turning the knob through the landmarks and calling out each change is the game.",
  },
  timeline: [
    { minutes: 3, what: "Play one loop; predict what turning Param will do." },
    { minutes: 5, what: "Turn to a third: the octave below; name period doubling." },
    { minutes: 4, what: "Four loops: seen more than heard." },
    { minutes: 5, what: "Into chaos, a guess, and the window of three." },
    { minutes: 3, what: "Check questions." },
  ],
  moments: [
    {
      covers: ["play", "turn"],
      do: "Play the raw voice at the start of its route (one loop on the box's screen), then let a student turn Param slowly past a third.",
      ask: "Turning this knob changes the shape of the loop. What will happen to the note?",
      expect:
        "The note stays put; a second, quieter tone appears an octave below it (16 to 21 dB under the note) as the knob passes a quarter of its way.",
      wrong: "The note itself drops an octave.",
      meet: "Play the note on an instrument alongside: it still matches. The new tone is underneath, and the loop on the screen now takes two turns to close.",
    },
    {
      covers: ["doubling", "again"],
      do: "Point at the box's screen and at the diagram: two branches where there was one. Name it period doubling. Then turn on past the middle.",
      ask: "If one doubling added a tone an octave below, what will the next one add?",
      expect:
        "A tone two octaves below, but about 40 dB under the note: the diagram shows four branches clearly, while most ears hardly hear the new tone.",
      wrong: "Each doubling sounds as loud as the first.",
      meet: "Show the ladder on the box: the line two octaves down is dim. The ear goes by loudness, the diagram by shape: here we see more than we hear.",
    },
    {
      covers: ["chaos", "guess", "window"],
      do: "Turn on to three quarters: the splits come ever faster and the dots smear. Collect the class's guesses, then hunt past 85 % with the arrow keys.",
      ask: "After chaos, is there anything but more chaos?",
      expect:
        "A window: the breath of noise stops, the orbit repeats every three loops, and a new low tone sounds an octave and a fifth below the note (a third of its frequency).",
      wrong: "Once chaos is reached, it is the end of the road.",
      meet: "Show the gap in the cloud on the diagram: there the orbit repeats exactly. Inside the window the cycle doubles again, three, six, twelve, like the road itself.",
    },
  ],
  extension:
    "Switch the voice to Chua or Sprott's jerk (the system menu) and find the same landmarks. Why do the doublings sit at the same knob positions for all three? (The knob is mapped through them: see the exhibit.)",
  checks: [
    {
      q: "Why does a period doubling add a tone an octave below the note?",
      a: "The orbit now repeats only every two loops, so the sound repeats half as often: half the frequency, an octave down. The note stays because each loop still lasts one period of the note.",
    },
    {
      q: "What does a column of the diagram show, and how many dots does it have along the road?",
      a: "For one position of Param, the heights of the loop's peaks: one dot, then two, four, eight, then a cloud in chaos, and three in the window.",
    },
    {
      q: "What lies past the onset of chaos?",
      a: "Mostly chaos, but with windows of order inside it, like the period-3 window, where the cycle doubles again (three, six, twelve) before the chaos returns.",
    },
  ],
  picture: {
    caption:
      "The diagram of the lesson's voice: for each knob position, the peaks of its loop. Dashed: the first and second doubling and the onset of chaos; shaded: the window of three.",
    x: "Param (knob position)",
    y: "peaks of the loop",
    labels: ["1st doubling", "2nd doubling", "chaos", "window"],
  },
  worksheet: {
    intro:
      "One Rössler voice whose knob walks a road from a steady tone into chaos. The note is held all the way: listen underneath it.",
    predict: [
      "When the loop takes two turns to close, what will you hear?",
      "After chaos, will there be only chaos?",
    ],
    draw: "On the axis, mark where the tone below the note arrived, where the sound turned noisy, and where it turned steady again. Sketch the branches.",
    questions: [
      "At what position of Param did the octave below arrive?",
      "Why could you see the second doubling better than you could hear it?",
      "What new tone did you hear in the window, and how far below the note is it?",
    ],
  },
} as const satisfies TeachPlan;
