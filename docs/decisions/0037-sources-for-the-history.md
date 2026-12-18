# 0037. Sources for the history

- Status: Proposed
- Date: 2026-12-18

## Context

chaotic_sound wants to interest people in dynamical systems and their history, so the
history on the nine system pages (`docs/systems/*.md`, Spanish twins in `docs/systems/es/`)
and the fact cards (`facts.json`) must be right. The four newest pages (ADR 0029) were
written by agents without sources and carried "needs checking" marks; the five older ones
had no marks but had never been checked against the literature. Some pages also carried
"unverified" marks and reference notes such as "(Not checked.)".

## Decision

### Every historical claim was checked against a source that was opened

Every historical or attributional statement a visitor can read (who, when, where, why,
what the system models, names, dates, journals, parameter values attributed to a paper,
"first", "simplest", "named after"), the reference lists' bibliographic data and the fact
cards were checked against the primary paper where it could be reached, otherwise against
a reliable secondary source. A claim that could not be confirmed was softened to what
could be supported or cut. No reference was cited without being opened; when only an
abstract or a catalogue record could be seen, the log says so and no claim rests on that
alone. The log, one row per claim with its verdict and the address read, is
`docs/systems/sources-check.md` (334 rows).

### What a mark means from now on

A published page carries **no open marks**: no "needs checking", "unverified" or "not
checked" (Spanish: "por comprobar", "sin verificar", "no comprobado"). Every statement is
one of:

- **sourced**: it cites a reference, and the history's sources are listed in Sources;
- **ours**: the project's own measurement, sweep or algebra, said as such ("ours", "our
  sweeps", "our algebra"; these are not history and were not part of this check);
- **a hypothesis**: only in "Sound notes", marked `*Hypothesis:*`, until a listening test.

A writer who cannot settle a claim leaves it out (or keeps it in a draft outside
`docs/systems/`), instead of publishing it with a mark. A new system page (the
`add-dynamical-system` skill) must arrive with its Sources section.

### A Sources section closes every page

Each page ends with `## Sources` (Spanish `## Fuentes`): one intro sentence, then one
`- ` line per work the history was checked against: authors, year, title, journal or book,
volume, pages, one stable address (DOI preferred), and a note on what was read: `(full
text)`, `(abstract)`, `(excerpt)` or `(catalogue record)` (Spanish: `(texto completo)`,
`(resumen)`, `(fragmento)`, `(ficha de catálogo)`). The numbered References list stays as
it was (the text and the fact cards cite it by number); Sources is not numbered and holds
no citations. The two overlap on purpose: References is what the page cites, Sources is
what the history was checked against and how much of each work was seen.

### How the app shows it

The References tab shows the numbered list, then a "Sources" / "Fuentes" heading
(`learn/strings*.ts`), the intro, and the list (`sourcesList` in `learn/markdown.ts`).
Links open in a new tab with `rel="noreferrer noopener"`; long DOIs break anywhere
(`overflow-wrap: anywhere` on reference items), so nothing widens a 375 px screen; the
note on what was read is muted. The pieces of text beside a bare URL keep their spaces
(they were lost before, in References too). The log is left out of the app's page glob
(`learn/Exhibit.tsx`), since it is for maintainers.

### The test keeps it true

`apps/web/test/systemPages.test.ts` fails when an English or Spanish page has an open
mark, when a page's last section is not Sources / Fuentes or lists no works, when a work
has no address or no note, or when the English and Spanish lists differ (same works, same
order, byte for byte but for the note; titles are not translated).

## Consequences

- Visitors are told several things that differ from before; the main ones: the "Aizawa"
  equations are Langford's (1984) and not in Aizawa and Uezu (1982) (dysts renamed the
  entry to Langford in November 2026; the app keeps the popular name for now); Moore and
  Spiegel modelled a fluid element on a spring in a convectively unstable layer, not "a
  blob of hot gas in a star"; Rucklidge's system models convection with a vertical
  magnetic field or rotation, and its chaos is not Shilnikov chaos at the origin; Sprott
  did not prove his jerk minimal (Fu and Heidel 1997 proved the five-term minimum), and
  his 2000 circuit is a different equation; Ruelle named the "Japanese attractor" at
  k = 0.1, B = 12, not k = 0.05, B = 7.5; Rössler's birth date and the "read Lorenz"
  scene were wrong or unsourced.
- Some claims rest on secondary sources (Wikipedia for Chua's birth and for Li and Yorke
  as the entry of "chaos"; quoted passages of *The Essence of Chaos* for Merilees choosing
  the 1972 title). They are listed as such in Sources.
- Pages are longer by 8 to 24 lines each. The References tab grows; no new tab.
- Other texts in the app (presets, a lesson) still say things the check found wrong; they
  are reported to the lead, not changed here.

## Rejected

- **Renaming References to Sources and marking each reference.** It would mix what the
  page cites with what the check read, and the fact cards cite references by number.
- **Keeping "needs checking" as an allowed mark.** A visitor cannot act on it, and marks
  outlived the drafts that needed them.
- **Translating the titles in Fuentes.** A reader looking a work up needs its real title;
  keeping the entries identical also lets the test compare them byte for byte.
- **A separate Sources tab.** Six tabs crowd a phone; the sources sit naturally under the
  references.
