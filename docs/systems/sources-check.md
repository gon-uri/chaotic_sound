# Sources check of the system pages

The log of the check of December 2026 (ADR 0037): every historical or attributional
statement of the nine system pages (`docs/systems/*.md`), their fact cards
(`facts.json`) and their reference lists, checked against a source that was actually
opened. Each page now ends with a **Sources** section listing the works used; the Spanish
pages (`es/`) say the same.

Verdicts:

- **confirmed**: the source says it; the page is unchanged or only gained a citation.
- **corrected**: the source says something else; the page now follows the source.
- **softened**: the claim could be supported only in part; the page now says only that part.
- **removed**: no source could be found or the source contradicts it; the claim is gone.
- **added**: a new reference or statement that the check brought in.
- **not settled**: the source could not be reached; the page makes no claim that rests on it.

The source column gives the address read and how much of it: full text, abstract, excerpt
(some pages or a quoted passage), or catalogue record (bibliographic data only, from the
DOI landing page or Crossref). The project's own measurements and algebra ("ours") were not
part of this check.

Totals: 244 confirmed, 58 corrected, 24 softened, 3 removed, 4 added, 1 not settled
(334 rows).


## Lorenz

| Page | Claim as it stood | Verdict | Source (address, what was read) | The page now says |
|---|---|---|---|---|
| lorenz | Summary: system most often linked to the "butterfly effect" | confirmed | Palmer 2024 physicstoday.aip.org/features/the-real-butterfly-effect-and-maggoty-apples (full text); Ghys 2012 perso.ens-lyon.fr/ghys/articles/butterflyeffect.pdf (full text) | unchanged |
| lorenz | In plain words: in 1963 meteorologist Lorenz reduced convection to three variables (roll speed, rising/sinking temperature difference, departure from linear profile) | confirmed | Lorenz 1963 DNF, scan at wind.mit.edu/~emanuel/Lorenz/EdLorenz/Deterministic_63.pdf p.135 (full text) | unchanged |
| lorenz | Variable meanings x, y, z; sigma = Prandtl number; r = Rayleigh over critical; b geometric factor | confirmed | Lorenz 1963 DNF p.135 (full text) | unchanged |
| lorenz | dysts form is exactly Lorenz (1963) with X,Y,Z and sigma,r,b; Lorenz used sigma=10, b=8/3, r=28 | confirmed | Lorenz 1963 DNF pp.135–136 (full text) | unchanged |
| lorenz | Three Fourier modes not a faithful picture of convection far above onset (unverified) | corrected | Lorenz 1963 DNF p.135: solutions "cannot be expected to resemble" the full equations when strong convection occurs (full text); Ghys 2012 (full text) | Lorenz himself warned the truncated solutions cannot be expected to resemble strong real convection [1]; mark removed |
| lorenz | Landmarks 13.93, 24.06, 24.74 (subcritical Hopf) [3,7,13] | confirmed | Hao et al. 1998 arXiv:chao-dyn/9710014 (full text) lists 13.926, 24.06, 24.74; Lorenz 1963 gives r = 470/19 = 24.74 | unchanged |
| lorenz | Windows 69.72–69.84 (period 8), 71.41–71.52 (period 4), 58.700–58.715, 64.895–64.898, ~99.5, ~146–166 [13] | confirmed | Hao et al. 1998 arXiv full text, tables (RRRDLLLC 69.724–69.839; RRLC 71.41–71.52; 58.700–58.715; 64.895–64.898; 99.57; 145.94–146, 162.1–166.07) | unchanged |
| lorenz | Above ≈229 a stable periodic orbit throughout up to rho = 10 000 [13] | confirmed | Hao et al. 1998 arXiv full text: period-2 LN 229.42–314 and DC 315–10000; r-range "up to 10000" | unchanged |
| lorenz | Smale's 14th problem asked whether the equations behave like the geometric Lorenz attractor | confirmed | Tucker 2002 FoCM, www2.math.uu.se/~watuc425/main/rodes/JFoCM.pdf (excerpt: abstract, intro, main theorem); Ghys 2012 (full text) | unchanged |
| lorenz | Tucker's 2002 computer-assisted proof (for the classical beta = 8/3) answered yes; attractor robust | corrected | Tucker 2002 (excerpt): Main Theorem "for the classical parameter values" (sigma=10, beta=8/3, rho=28), robust, unique SRB measure | now "published in full in 2002 for the classical parameters (sigma=10, beta=8/3, rho=28)"; the 1999 CRAS note "The Lorenz attractor exists" (catalogue record via Crossref) not added |
| lorenz | Pikovsky and co-workers contrasted Lorenz with Rössler and defined a phase from (sqrt(x^2+y^2), z) [12] | confirmed | secondary only: search results attributing phase arctan((sqrt(x^2+y^2)-u0)/(z-z0)) to Pikovsky et al. 1997 (paper itself not opened) | unchanged (technical, not history) |
| lorenz | Lorenz bounded ellipsoid [1] | confirmed | Lorenz 1963 DNF p.135 (full text): solutions remain bounded within a region R | unchanged |
| lorenz | Edward Norton Lorenz (1917–2008), meteorologist at MIT | confirmed | Dizikes 2011 technologyreview.com (full text); Lewis & Lakshmivarahan 2024 BAMS, NOAA repository copy repository.library.noaa.gov/view/noaa/69262 (full text) | unchanged, now cited [23] |
| lorenz | "Around 1960–61" he ran a 12-variable model on a Royal McBee LGP-30, desk-sized vacuum-tube computer | corrected | Quanta (full text): LGP-30 vacuum-tube "desk" computer, 12 equations; BAMS 2024 (full text): 12-variable model, run in 1959 | "In the late 1950s ... [6, 22]" |
| lorenz | Restart from a printout with three decimals vs six; 0.506 vs 0.506127 "in Gleick's telling" [19] | softened | Quanta (full text): six decimals rounded to three; Dizikes 2011 (full text): .506127 to .506; Gleick not opened (only reader highlights seen) | "(0.506 instead of 0.506127, in the usual telling [23])"; ref 19 left in list, no longer cited |
| lorenz | After about two simulated months the runs looked nothing alike [6] | confirmed | Quanta (full text); BAMS 2024 quoting Lorenz oral history 1986 (full text); Ghys quoting Lorenz 1991 (full text) | cited [6, 22] |
| lorenz | Usually dated 1961, though Lorenz mentioned it in Tokyo in November 1960 [6] | corrected | Quanta (full text): Tokyo Nov 1960, many accounts say 1961; BAMS 2024 (full text): run in 1959, presented at 1960 Tokyo NWP symposium in reply to Bolin | adds "a 2024 history places the run in 1959 [22]"; "conference" -> "symposium" |
| lorenz | Lorenz turned to a seven-mode convection model by colleague Barry Saltzman [2] | confirmed | BAMS 2024 (full text): Saltzman's seven-mode truncated model (3 streamfunction + 4 temperature modes), 1961 meeting at TRC Hartford | adds the year 1961, cites [2, 22] |
| lorenz | In one non-settling solution only three variables stayed active, Lorenz kept those [1] | confirmed | Lorenz 1963 DNF p.135 (full text): all except three variables tended to zero; BAMS 2024 quoting Essence of Chaos: four of seven became very small | reworded to "four of the seven ... became very small; Lorenz kept the other three [1, 22]" |
| lorenz | DNF showed sensitivity, thin infinitely layered set, 1-D map of successive maxima of z; distant future unpredictable | confirmed | Lorenz 1963 DNF p.141 conclusions (full text); Ghys 2012 quoting the "infinite complex of surfaces" and the return map (full text) | unchanged |
| lorenz | Paper thanks Ellen Fetter for the numerical computations | confirmed | Lorenz 1963 DNF p.141 acknowledgments (full text) | cited [1] |
| lorenz | Margaret Hamilton, later head of Apollo's on-board flight software, programmed the LGP-30 before Fetter [6] | confirmed | Quanta (full text): at MIT from summer 1959 to summer 1961, trained Fetter; later headed the Apollo onboard flight software team | "head of the team that wrote Apollo's on-board flight software" |
| lorenz | Cited only three times outside meteorology in its first decade [14] | confirmed | Dizikes 2011 (full text): "cited exactly three times by researchers outside meteorology in the next decade"; Science News [14] returned 403, seen only as a search excerpt | now cited [23]; ref 14 left in list, no longer cited |
| lorenz | 1963 paper: unnamed meteorologist, one flap of a sea gull's wings could change the weather forever [4] | confirmed | Lorenz 1963 Trans. NY Acad. Sci. 25:431, scan at wind.mit.edu/~emanuel/Lorenz/EdLorenz/Predictability_hydrodynamic_flow_1963.pdf (excerpt, p.431 read) | wording tightened: "would be enough to change the weather forever" |
| lorenz | Butterfly on 29 December 1972, AAAS meeting, Washington, D.C. | confirmed | Ghys 2012 (full text) gives 29 Dec 1972, 139th AAAS meeting; Lorenz 1993 quoted at barrypopik.com (excerpt): "a meeting in Washington in 1972"; MIT publication list says "Sheraton Park Plaza Hotel, Boston", but the Sheraton Park is in Washington and Lorenz says Washington | unchanged |
| lorenz | Convener Philip Merilees titled the talk [5] | confirmed | Lorenz 1993 Essence of Chaos as quoted at barrypopik.com (excerpt): the switch to a butterfly was made by the session convenor, the meteorologist Philip Merilees, who could not check with Lorenz; Dizikes 2011 (full text): Merilees "came up with the title" | cited [5, 23] |
| lorenz | 1972 talk drew on the 1969 Tellus study, not the 3-variable model; popular story skips this [20, 21] | confirmed | Palmer 2024 Physics Today (full text): Lorenz was "informally discussing results" of his 1969 Tellus paper; 1963 model cannot address scale interaction | unchanged |
| lorenz | "Chaos" entered mathematics with Li and Yorke (1975) [15] | softened | Wikipedia "James A. Yorke" (full text, secondary): Li and Yorke coined the mathematical term in 1975; paper itself only catalogue record (Crossref) | "is usually credited with giving the word 'chaos' its mathematical sense [15]" |
| lorenz | Haken 1975: a single-mode laser obeys Lorenz-equivalent equations [16] | softened | Dykstra, Li & Heckenberg 1997 arXiv:chao-dyn/9708012 (excerpt, intro): Haken 1975 showed isomorphism for a homogeneously broadened, resonantly tuned single-mode plane-wave laser; Haken paper catalogue record only | "the equations of an idealized single-mode laser are equivalent to Lorenz's" |
| lorenz | Dabby used pairs of nearby Lorenz trajectories to generate variations of existing pieces [17] | confirmed | Dabby 1996, copy at math.dartmouth.edu/archive/m53f07/public_html/Dabby1996CHAOS_musical_variations.pdf (excerpt: abstract and introduction) | unchanged |
| lorenz | Ref 1 Lorenz 1963 JAS 20(2) 130–141, DOI | confirmed | Crossref record + full text | unchanged |
| lorenz | Ref 2 Saltzman 1962 JAS 19(4) 329–341, DOI | confirmed | Crossref record (catalogue only) | unchanged |
| lorenz | Ref 4 Lorenz 1963 Trans NYAS 25(4) 409–432, DOI | confirmed | Crossref (Series II) + MIT publication list | unchanged |
| lorenz | Ref 5 Essence of Chaos 1993, Appendix 1 reprints the 1972 talk | confirmed | Ghys 2012 reference list: talk "in Essence of Chaos, Appendix 1, 181" | unchanged |
| lorenz | Refs 3, 7, 8, 9, 11, 12, 13, 15, 16, 17 bibliographic data | confirmed | Crossref records for each DOI (all authors, volumes, issues, pages match) | unchanged |
| lorenz | Ref 20 Lorenz 1969 Tellus 21(3) 289–307 | confirmed | Crossref (first page 289) + MIT list (19 pp.) | unchanged |
| lorenz | Ref 21 Palmer 2024 Physics Today 77(5) 30–35 | confirmed | Crossref + article page (full text) | unchanged |
| lorenz | New ref 22 Lewis & Lakshmivarahan 2024 BAMS 105(7) E1388–E1398 | added | Crossref + NOAA repository PDF (full text) | appended |
| lorenz | New ref 23 Dizikes 2011 MIT Technology Review | added | technologyreview.com (full text) | appended |
| lorenz | Fact card: who "Edward N. Lorenz", year 1963, field "Meteorology", summary | confirmed | Lorenz 1963 DNF (full text) | no change needed |

## Rössler

| Page | Claim as it stood | Verdict | Source (address, what was read) | The page now says |
|---|---|---|---|---|
| rossler | Born in Berlin in 1940 (unverified) | removed | Only Wikipedia/chemie.de (German WP mirror) give 20 May 1940, Berlin; Chaos 31(6) 060402 "80th birthday" focus issue (HAL API catalogue record) implies 1940; no reliable primary source opened | Birth year and place cut; history starts with his medical degree |
| rossler | Studied medicine but never practised [3] | confirmed | Letellier et al. 2021 full text (https://www.quantware.ups-tlse.fr/dima/myrefs/myp12l2021.pdf), concluding section: graduated in medicine, never became a physician | "graduated in medicine but never practised it [3]" |
| rossler | Worked at MPI for Behavioural Physiology, Seewiesen; befriended Konrad Lorenz | confirmed | Letellier et al. 2021 full text, Sec. IV (Rössler): first scientific position at Seewiesen, long discussions and friendship with Konrad Lorenz | Same, "first scientific post" |
| rossler | Joined Seelig's group in Tübingen in 1970 | confirmed | Letellier et al. 2021 full text, Sec. IV: "I, therefore, joined Seelig in 1970" | Same; adds the prior year with Robert Rosen (same source) |
| rossler | Dornier DO 240 analog computer let him wire reaction schemes like circuits | corrected (detail) | Letellier et al. 2021 full text, Sec. IV: Seelig bought a Dornier DO 240 for their project on reaction-kinetic analogs of electronic circuits | Seelig bought the DO 240 for that joint project |
| rossler | 1975 chronobiology meeting in Vienna; knot-shaped limit cycle; Winfree said "sounds like chaos" | confirmed | Letellier et al. 2021 full text, Sec. IV (Rössler) and Sec. IX (Olsen: "Rhythmic Functions in Biological Systems", Vienna, 8-12 Sept 1975) | Same; adds that they had known each other since a 1972 Purdue talk |
| rossler | "the biologist Arthur Winfree" | softened | No source opened states his field | Winfree introduced via the 1972 Purdue talk instead |
| rossler | Winfree fresh from Aspen chaos meeting mailed a folder weeks later incl. Lorenz 1963, asked for chemical Lorenz attractor [3,4] | confirmed | Letellier et al. 2021 full text, Sec. IV (four weeks later, big folder, explicit request); Letellier & Messager 2010 abstract via OpenAlex API (Lorenz 1963 among three main influences) | "about four weeks later", otherwise same |
| rossler | Did not find a chemical Lorenz attractor, settled for something simpler [3,5] | confirmed | Letellier et al. 2021 full text ("Of course, I did not succeed"); Scholarpedia 2006 full text (https://www.scholarpedia.org/article/Rossler_attractor, "settle for less") | Same |
| rossler | 1976 paper on chaos in simple reaction models [2] and a two-page PLA letter with the equation [1] | confirmed | Crossref records for both DOIs (catalogue); Letellier & Messager 2010 abstract (a slightly earlier paper precedes the 1976 simple system); Igra arXiv:2312.13840 full text (PLA introduced the system at 0.2, 0.2, 5.7); Crutchfield et al. 1980 full text cites PLA 57A 397 for the system | Adds "slightly later" and the values a=b=0.2, c=5.7, cites [1, 4, 20] |
| rossler | What the PLA letter itself says about why it was written | not settled | PLA full text and abstract not reachable (ScienceDirect 403, Crossref/OpenAlex/Semantic Scholar have no abstract, a university copy is behind a bot wall) | Page makes no claim about the letter's own stated motive |
| rossler | Rope-around-the-nose image [3,5] | confirmed | Letellier et al. 2021 full text, Sec. IV; Scholarpedia 2006 full text (Rössler's reminiscence) | Same, "wrapped several times" |
| rossler | 2021: turning knobs and simplifying; 2006: simplified equations on slow HP 9820A | confirmed | Letellier et al. 2021 full text ("characterless turning of the knobs", simplifying by trial and error); Scholarpedia 2006 full text (stepwise simplification; "dirty" equations ran faster on the slow desktop HP 9820A) | Same, slightly reworded |
| rossler | Taffy-puller slides at a Göttingen seminar, remembered by Parlitz [3] | confirmed | Letellier et al. 2021 full text, Sec. XII (Parlitz) | Same, "later" added (Parlitz's diploma years, after 1976) |
| rossler | Igra traces inspiration to the 1983 paper [6,20], "which we have not checked" | softened | Igra arXiv:2312.13840 full text (intro: inspired by a taffy-pulling machine, see [Rös83]); 1983 paper: Crossref catalogue only (De Gruyter blocked) | Reported as Igra's statement citing 1983; contrasted with Rössler's own rope account; mark removed |
| rossler | Olsen & Degn found chaos in an enzyme reaction; Olsen had visited Tübingen and Rössler told him to read Lorenz [3,8] | corrected | Letellier et al. 2021 full text, Sec. IX (Olsen): met Winfree and Rössler at Vienna 1975, month-long visit, then back in Odense wrote a letter; reply "Read Lorenz!"; Crossref record for Nature 267 | The advice came by letter after the visit, from Odense; Olsen met both at the Vienna meeting |
| rossler | Film "sound of chaos" with Reimara Waible; plays on Simon and Garfunkel; "familiar to the ear" | confirmed | Letellier et al. 2021 full text, Sec. IV (Reimara became his wife; film on the analog computer) | "With his wife, Reimara Waible" |
| rossler | Packard, Shaw, Crutchfield, Farmer coined the name [3] | confirmed | Letellier et al. 2021 full text, Sec. IV (cites Crutchfield et al. 1980); Crutchfield et al. 1980 full text (http://csc.ucdavis.edu/~chaos/papers/Crutchfield2.PLA1980.pdf) uses "Rössler attractor" | Adds "their 1980 paper already uses it [9]" |
| rossler | Hyperchaos 1979, four-variable system, two positive exponents [7] | confirmed (partly) | Scholarpedia 2006 full text ("Hyperchaos became a natural successor in 4D"); Crossref record for PLA 71 155 | Cites [5, 7]; two positive exponents is the definition of hyperchaos |
| rossler | Santa Cruz studied spectra in 1980 [9], named "phase coherence" in a companion paper [10] | confirmed | Crutchfield et al. 1980 full text; Farmer et al. 1980 full text (http://csc.ucdavis.edu/~chaos/papers/Farmer.NYAS1980.pdf): "which we call phase coherence" | Same |
| rossler | Rössler standard model for phase sync; phases lock, amplitudes chaotic [11, 12] | confirmed / citation trimmed | Rosenblum et al. 1996 abstract (APS page); Pikovsky et al. 2001 not opened | Cites [11] only |
| rossler | Funnel: phase ill-defined, peak broadens [12,13]; literature raises a (exact values unverified) | corrected | Farmer et al. 1980 full text: named "the funnel"; Fig. 5 with b = 0.4, c = 8.5, a raised 0.15 to 0.3, funnel topology and broadened peak from a = 0.18; Osipov et al. 2003 abstract (APS page): noncoherence changes the onset of phase sync | Funnel named by the Santa Cruz paper, reached by raising a with b = 0.4, c = 8.5 from a ≈ 0.18 [10]; harder to phase-synchronize [13]; mark removed |
| rossler | Zgliczyński 1997: classical system contains chaotic symbolic dynamics [14] | confirmed | Zgliczyński 1997 abstract (OpenAlex); Wilczak & Zgliczyński arXiv:0712.1123 full text (at b = 0.2, a = 5.7 in their notation, shift on three symbols) | Same |
| rossler | First and second period doublings at c ≈ 2.8324 and 3.8374, proved [15] | confirmed | Wilczak & Zgliczyński arXiv:0712.1123 full text: their a is our c, b = 0.2 (= our a and b); a ≈ 2.832445 and 3.837358, proved in intervals [2.83244, 2.832446] and [3.83735812, 3.837358168411] | Same |
| rossler | Textbook period-doubling route [18] (Strogatz) | softened | Strogatz: Crossref catalogue only; Wilczak & Zgliczyński full text call Rössler one of the textbook examples and validate the cascade | Cited as [15, 18] |
| rossler | Return map: each maximum of x against the next falls on one humped curve [5,20] | corrected | Scholarpedia 2006 full text (first-return map on a Poincaré section is a unimodal parabola, at a = 0.432, b = 2, c = 4); Igra full text (first-return map, horseshoe, quadratic family) | Now "cut with a plane, plot each crossing against the next" |
| rossler | Scholarpedia uses a = 0.432, b = 2, c = 4 [5]; Rössler recalls a = b = 0.2, c = 5.7 [3,5] | confirmed | Scholarpedia 2006 full text (figures; reminiscence gives 0.2y, 0.2 influx, threshold 5.7); Letellier et al. 2021 Fig. 4 caption | Same |
| rossler | dysts cites the 1976 letter with a = b = 0.2, c = 5.7 [1,19] | confirmed | dysts metadata chaotic_attractors.json (installed package in lab/.venv): citation Rössler 1976 PLA, parameters 0.2/0.2/5.7, period 5.9086, KY 2.0146, spectrum starts 0.0763, max exponent 0.1506 | Same |
| rossler | Kuptsov & Kuznetsov give (0.072, ≈0, −5.394) [16] | confirmed | arXiv:1805.06644v2 full text, Sec. 2.2, at a = b = 0.2, c = 5.7 | Same |
| rossler | Some starting points/parameters send orbits to infinity [17] | confirmed | Barrio et al. 2014 abstract (OpenAlex): unbounded dynamics in the Rössler model | Same |
| rossler | Ref 6 note "(Cited by Igra [20]... not checked in the original.)" | corrected | Crossref record: The chaotic hierarchy, ZfN A 38(7), 788-801, 1983 | Note now "(catalogue record only)" |
| rossler | References 1, 2, 4, 7-11, 13-17: authors, years, volumes, pages, DOIs | confirmed | Crossref API records for each DOI | Unchanged |
| rossler | Ref 20 Igra "2023/2024" | confirmed | arXiv API: v1 21 Dec 2023, updated 27 May 2024 | Unchanged |
| rossler | Fact card: who Otto E. Rössler, year 1976, field Chemistry (abstract model) | confirmed | Letellier et al. 2021 full text (chemistry teaching in Tübingen, reaction-kinetic program); Crossref 1976 records | No change needed |
| rossler | Fact card number 2.8324 ref [15]; 0.072 ref [16] | confirmed | arXiv:0712.1123 and arXiv:1805.06644 full texts | No change needed |

## Chua

| Page | Claim as it stood | Verdict | Source (address, what was read) | The page now says |
|---|---|---|---|---|
| chua | Summary/fact card: five parts sketched on napkins one evening in 1983 | confirmed | https://www2.eecs.berkeley.edu/Pubs/TechRpts/1992/ERL-92-1.pdf (full text: napkins and envelope edges, late October 1983); Chua86 intro (four linear elements + nonlinear resistor) | unchanged |
| chua | Summary: helped show chaos is physical, not a computer glitch | confirmed | https://www2.eecs.berkeley.edu/Pubs/TechRpts/1992/ERL-92-1.pdf (full text: before 1983 chaos seemed to exist only in abstractions and simulations) | unchanged |
| chua | Chua born 1936 in the Philippines | confirmed (secondary only) | https://en.wikipedia.org/wiki/Leon_O._Chua (full text; cites IEEE History Center); Berkeley pages give no birth data | unchanged |
| chua | UC Berkeley professor since the early 1970s | confirmed | https://www2.eecs.berkeley.edu/Faculty/Homepages/chua.html (says 1970); https://people.eecs.berkeley.edu/~chua/biography.html (CV says 1971) | unchanged |
| chua | Predicted the memristor (1971) [16] | confirmed | Crossref record of 10.1109/TCT.1971.1083337 (catalogue record) | unchanged |
| chua | Arrived in Tokyo late October 1983 for a fellowship | corrected (detail added) | https://www2.eecs.berkeley.edu/Pubs/TechRpts/1992/ERL-92-1.pdf (full text: JSPS fellowship, late October 1983) | names the JSPS fellowship |
| chua | Next day visited Matsumoto's lab at Waseda to see first Lorenz circuit | confirmed | https://www2.eecs.berkeley.edu/Pubs/TechRpts/1992/ERL-92-1.pdf (full text: "presumably the world's first" Lorenz circuit, the day after arrival) | unchanged |
| chua | Over a year of work; failed because analog multipliers not good enough | confirmed | https://www2.eecs.berkeley.edu/Pubs/TechRpts/1992/ERL-92-1.pdf (full text: toiled for over a year; dearth of a near-ideal analog multiplier) | unchanged |
| chua | That night: Lorenz and Rössler owe chaos to at least two unstable equilibria | confirmed | https://www2.eecs.berkeley.edu/Pubs/TechRpts/1992/ERL-92-1.pdf (full text: realized about bedtime that evening) | unchanged |
| chua | Eight candidates, narrowed to one, under an hour | confirmed | https://www2.eecs.berkeley.edu/Pubs/TechRpts/1992/ERL-92-1.pdf (full text: 8 topologies, two contenders, less than an hour) | unchanged |
| chua | Napkins and envelopes because his new dormitory had no paper | corrected | https://www2.eecs.berkeley.edu/Pubs/TechRpts/1992/ERL-92-1.pdf (full text: no paper could be found at that late hour in the dormitory he moved into the night before) | no paper found that late in the dormitory he had moved into the night before |
| chua | Next morning Matsumoto programmed it in BASIC and soon found a strange attractor | confirmed | https://www2.eecs.berkeley.edu/Pubs/TechRpts/1992/ERL-92-1.pdf (full text) | unchanged |
| chua | Matsumoto published in December 1984 and named it "Chua's circuit" [2] | confirmed | https://www2.eecs.berkeley.edu/Pubs/TechRpts/1992/ERL-92-1.pdf (full text, concluding remarks); Crossref 10.1109/TCS.1984.1085459 (31(12), Dec 1984) | unchanged |
| chua | Matsumoto's group held off building it | confirmed, reason added | https://www2.eecs.berkeley.edu/Pubs/TechRpts/1992/ERL-92-1.pdf (full text: group had never synthesized a non-monotonic v-i characteristic) | adds the reason |
| chua | Chua asked Zhong and Ayrom in Berkeley; breadboard worked with almost no tuning [1,3] | confirmed | https://www2.eecs.berkeley.edu/Pubs/TechRpts/1992/ERL-92-1.pdf (full text: "virtually no fine tuning"; first documented experimental chaos) | unchanged |
| chua | 1985 "The double scroll" (Matsumoto, Chua, Komuro) [4] | confirmed | Crossref 10.1109/TCS.1985.1085791 (catalogue record: author order Matsumoto, Chua, Komuro; 32(8) 797-818) | unchanged |
| chua | 1986 Chua-Komuro-Matsumoto proof via Shil'nikov [5] | confirmed | https://www.eecs.berkeley.edu/~chua/papers/Chua86.pdf (excerpt: abstract and introduction) | unchanged |
| chua | Their folded form, slopes -1/7, 2/7, double scroll near alpha=9, beta=100/7 [5] | confirmed | Chua86.pdf (excerpt: eq. 1.1, neighbourhood of {9, 14 2/7, -1/7, 2/7}) | unchanged |
| chua | dysts' alpha=15.6, beta=28 "commonly used" | softened | dysts data file at the pinned commit 2a03f1a (excerpt); only a notebook found using the same pair | "commonly used" removed |
| chua | Scholarpedia figures taken from Alligood et al., same alpha, m0, m1, vary beta [6] | removed | scholarpedia.org unreachable (expired certificate); not checked | sentence cut |
| chua | Real diode has five segments, outer ones passive [1,7] | confirmed | https://www2.eecs.berkeley.edu/Pubs/TechRpts/1992/ERL-92-1.pdf (full text); https://www2.eecs.berkeley.edu/Pubs/TechRpts/1991/ERL-91-95.pdf (full text) | unchanged |
| chua | Piecewise linear made a proof possible [5, 6] | corrected (citation) | Chua86.pdf (excerpt); Scholarpedia not opened | cites [5] only |
| chua | Kennedy breadboard sequence: ..., Rössler-type, period-3 window, ... [7] | corrected (order) | ERL-91-95.pdf (full text: Fig. 8/9 order is period-4, period-3 window, Rössler-type, double scroll, large limit cycle) | period-3 window before Rössler-type |
| chua | Kennedy's version: two op-amps, off-the-shelf parts [7] | confirmed | ERL-91-95.pdf (full text: AD712/TL082, two 9 V batteries, six resistors) | unchanged |
| chua | Rodet heard cascade with CKM parameters; printed eqs keep -x; alpha 8.0/8.2/8.24 = period 1/2/4; Euler; differs a little from theory [10] | confirmed | https://www2.eecs.berkeley.edu/Pubs/TechRpts/1992/ERL-92-108.pdf (full text) | unchanged |
| chua | Kennedy 1993: the only physical system for which chaos had been proved mathematically [8] | confirmed | https://www.eecs.berkeley.edu/~chua/papers/Kennedy93b.pdf (excerpt: abstract, "only physical system for which the presence of chaos has been proved mathematically") | unchanged |
| chua | Lorenz attractor: Tucker's computer-assisted proof of 1999 [6, 19] | confirmed, citation corrected | Crossref 10.1016/S0764-4442(99)80439-X (catalogue); https://www2.math.uu.se/~watuc425/main/rodes/JFoCM.pdf (excerpt: abstract of the full 2002 proof, rigorous computations) | cites [19] only |
| chua | Alligood, Sauer and Yorke, Chaos, section 9.4 [9] | confirmed | https://math.gmu.edu/~tsauer/chaos/table.html (full text TOC: 9.4 Chua's circuit) | unchanged |
| chua | 1993 book called it "a paradigm for chaos" [17] | confirmed | Crossref 10.1142/1997 (catalogue record: Madan, R. N., Nov 1993); genesis editorial note names the special issue | unchanged |
| chua | Rodet at CNMAT early 1990s, IRCAM; periodic = harmonic tones, chaos = noise with harmonics [10] | confirmed | ERL-92-108.pdf (full text: affiliation IRCAM & CNMAT, Sept 1992) | unchanged |
| chua | Time-delayed version modelled clarinet-like instruments [10, 11] | confirmed | ERL-92-108.pdf (full text); [11] catalogue record only | unchanged |
| chua | David Wessel used its output to drive pitch, duration, dynamics [10] | confirmed | ERL-92-108.pdf (full text) | unchanged |
| chua | Mayer-Kress and colleagues followed [12] | confirmed | Crossref 10.1109/82.246172 (catalogue record) | unchanged |
| chua | Zhong, Bargar, Halle: voltage-controlled tuning for live use [13] | confirmed | https://www.eecs.berkeley.edu/~chua/papers/Zhong94b.pdf (excerpt: abstract, live performances at Expo '93) | unchanged |
| chua | Choi: real-time concert performance [14] | confirmed | https://www.eecs.berkeley.edu/~chua/papers/Choi94.pdf (excerpt) | unchanged |
| chua | Bilotta and colleagues followed [15] | confirmed | Crossref 10.1142/S0218127405012156 (catalogue record) | unchanged |
| chua | Ref 1: AEÜ 46, 250-257 (1992) | confirmed (partly) | Caltech bibliography via search (secondary: AEU 46, 250); preprint dated 6 Jan 1992 names the AEÜ special issue | unchanged |
| chua | Ref 2-5, 8, 10-14, 16, 17, 19 bibliographic data | confirmed | Crossref API records for each DOI (catalogue record) | unchanged |
| chua | Ref 15: pages 253-382 (translators doubted) | confirmed | Crossref record; issue listing shows the next article starts at p. 383 (catalogue record) | unchanged |
| chua | Ref 18: Gilpin 2021, arXiv:2110.05266 | confirmed | arXiv API record (catalogue record: NeurIPS 2021) | unchanged |
| chua | dysts values cited [18]: KY 2.11, spectrum (0.46, 0.00, -4.32), largest 1.23, period 1.4235 | confirmed | dysts data file at pinned commit 2a03f1a (excerpt); current master differs (KY 2.10, largest 0.43) | unchanged |
| chua | Fact card: who Leon O. Chua, year 1983, field Electronics, referenceLabel dysts | confirmed | https://www2.eecs.berkeley.edu/Pubs/TechRpts/1992/ERL-92-1.pdf (full text); dysts data file (alpha 15.6 is dysts' value) | unchanged |
| chua | "values under 13.7 ... not yet checked against the literature" | softened (mark removed) | our own computation, labelled as ours | mark removed |

## Rikitake

| Page | Claim as it stood | Verdict | Source (address, what was read) | The page now says |
|---|---|---|---|---|
| rikitake | Faraday showed in 1831 that a spinning copper disc near a magnet gives a current between axle and rim | confirmed | Faraday, Experimental Researches, First Series (read 24 Nov 1831), §§85–90, full text at https://www.gutenberg.org/cache/epub/14986/pg14986.txt; Phil. Trans. 122, 125–162 via Crossref | Same, now cites new ref [23] |
| rikitake | A single disc never reverses, while Earth's poles swapped at irregular moments [2, 3] | confirmed | Lowes 2007 letter, full text at https://physicstoday.aip.org/letters/postscripts-on-geodynamos-beginnings ("periodic oscillation but no reversals"; reversal record erratic) | Unchanged |
| rikitake | Rikitake 1958: two identical discs, same steady torque, crossed wiring [15] | confirmed | Danca & Codreanu arXiv:1102.2164 full text (same L, R, torque G; each coil feeds the other's field); Nakajima & Inoue 2010 full text | Now cites [5, 15] |
| rikitake | Currents swing with growing amplitude, then flip; next flip unpredictable | confirmed | Lowes 2007 full text ("oscillations of increasing amplitude, which led to reversals"; not periodic; chaotic) | Now cites [3] |
| rikitake | μ is resistive damping proportional to each circuit's resistance [15] | confirmed | arXiv:1102.2164 full text, Eq. 1: a = R√(LC/(GM)), p = (ω1−ω2)√(CM/G) | Unchanged |
| rikitake | a is the (scaled) difference of the two disc speeds | confirmed | arXiv:1102.2164 full text, Eq. 1 (p ∝ ω1−ω2) | Unchanged |
| rikitake | Rikitake wrote four equations, one per current and one per disc speed [1, 5] | confirmed | Nakajima & Inoue 2010, full text (PDF from kurims.kyoto-u.ac.jp), eq. (1) with z1, z2 | Unchanged |
| rikitake | Cook and Roberts analysed the three-variable system; whether they used these symbols "is unverified" | softened | Cook & Roberts 1970 abstract only (Cambridge Core); notation not visible; Llibre & Messias abstract (unesp repository) uses μ, a; dysts flows.py read locally | Mark removed: "written here in the symbols of dysts [14], which Llibre and Messias also use [18]" |
| rikitake | dysts class RikitakeDynamo, a = μ = 1 | confirmed | dysts source read locally (lab/.venv dysts/flows.py and chaotic_attractors.json) | Unchanged |
| rikitake | Cook & Roberts: point near a bounded two-sheeted surface, reversals where sheets come close | confirmed | Cook & Roberts 1970 abstract, https://www.cambridge.org/core/product/identifier/S0305004100046338/type/journal_article | Unchanged |
| rikitake | Cook & Roberts showed the equilibria are "unstable foci" | confirmed | Same abstract (by Liapounov's direct method) | Unchanged |
| rikitake | Llibre & Messias: some orbits escape to infinity; attractor bounded by no ellipsoid, unlike Lorenz [18] | confirmed | Abstract at https://repositorio.unesp.br/handle/11449/7116 (meta description) | Unchanged |
| rikitake | Bullard, at the National Physical Laboratory, 1955 | confirmed | Bullard 1955 abstract page lists "National Physical Laboratory, Teddington" | Unchanged |
| rikitake | Bullard's disc settles to steady spinning, oscillates about it, or with parallel load oscillates ever more widely; never reverses | corrected | Bullard 1955 abstract (Cambridge Core): steady with axle friction, constant-amplitude oscillation without, parallel load MAY make oscillations grow; Lowes 2007 full text: no reversals | Conditions made explicit (friction / none / parallel load "can") |
| rikitake | Rikitake lived 1921–2004 [16] | confirmed | BnF authority record, https://catalogue.bnf.fr/ark:/12148/cb122993239 (born 30 Mar 1921 Tokyo, died 22 Aug 2004) | Unchanged |
| rikitake | Rikitake was at the Earthquake Research Institute in Tokyo | corrected | Rikitake 1958 abstract page: "Earthquake Research Institute, Tokyo University" | "Earthquake Research Institute of the University of Tokyo" |
| rikitake | Rikitake found reversals "unlike the case of a single disk dynamo" [1] | confirmed | Rikitake 1958 abstract, https://www.cambridge.org/core/product/identifier/S0305004100033223/type/journal_article | Unchanged (exact words) |
| rikitake | Brunhes 1905–06 found lava and the clay it baked magnetized the wrong way, concluded the field had reversed [9, 17] | confirmed | Eos 2014 full text (lava flow and baked argillaceous sediments, Pont Farin; monument says 1906); Linda Hall full text (1905); Kono 2024 cites Brunhes 1906 | Unchanged |
| rikitake | Matuyama 1929: basalts from Japan, Korea, Manchuria; reversed rocks older [21] | confirmed | Kono 2024 full text (J-STAGE HTML): "Japan, Korea, and NE China"; reversed rocks early Pleistocene or older | Unchanged |
| rikitake | Neither Brunhes nor Matuyama made many converts [17] | confirmed | Linda Hall, full text | Unchanged |
| rikitake | Self-reversal was an obstacle [21] | confirmed | Kono 2024 full text (Uyeda's Haruna rock; "one of the remaining problems") | Unchanged |
| rikitake | Wide acceptance in 1960s when dated lavas gave a reversal timescale [19, 21] | confirmed | Kono 2024 full text (USGS team Cox, Doell, Dalrymple 1963 on; ANU; complete ~1966); Cox et al. 1964 catalogue record (Crossref) only | Unchanged |
| rikitake | Vine & Matthews 1963 [10] and independently Morley [20] read sea-floor stripes as a tape recording of reversals | confirmed | Wikipedia "Vine–Matthews–Morley hypothesis", full text (new ref [24]); Vine & Matthews catalogue record (Crossref); Morley chapter: only publisher's contents page | Now cites [10, 24] and [20, 24] |
| rikitake | Allan 1962: coupled disc dynamos; extended numerical runs show a true reversal can occur [6] | confirmed | Allan 1962 abstract, Cambridge Core (affiliation Culham Laboratory) | Unchanged |
| rikitake | Cook & Roberts 1970, Roberts then at Newcastle | confirmed | Cook & Roberts abstract page: P. H. Roberts, School of Mathematics, Newcastle University | Unchanged |
| rikitake | Ruelle and Takens "coined the term strange attractor" in 1971 [11] | softened | Ruelle & Takens 1971 full text (scan at https://www.math.ucdavis.edu/~hunter/m207/ruelle.pdf): they write of a "strange" attractor; no source opened states they coined it | "called such attractors 'strange'", while studying how turbulence begins |
| rikitake | By 1980 "chaos" was in the title of a paper on the system [7] | confirmed | Crossref record of Ito 1980 (title "Chaos in the Rikitake two-disc dynamo system", EPSL 51(2), 451–456) | Unchanged |
| rikitake | Now a textbook model of the geodynamo [8] | confirmed | Moffatt & Dormy 2019 ch. 11 summary page on Cambridge Core (mentions the Rikitake two-disc system and its random reversals) | Unchanged |
| rikitake | Roberts, by then at UCLA, with Glatzmaier 1995: first 3D self-consistent geodynamo model, its field reversed [13, 22] | confirmed | Soward memoir abstract (Semantic Scholar API); UCSC News 2000 full text (Roberts at UCLA; first self-consistent 3D model; reversals); Nature title via Crossref | Now cites [13, 22, 25] |
| rikitake | Brunhes–Matuyama usually dated ~780,000 years ago [17] | confirmed | Linda Hall full text (0.78 million years ago) | Unchanged |
| rikitake | Final flip ~773,000 years ago after ~22,000 unstable years from ~795,000; lavas with sediment and ice records [12] | confirmed | Singer et al. 2019 abstract via Europe PMC REST API | Unchanged |
| rikitake | Ref 8: chapter without pages | corrected | Crossref and Cambridge Core: pp. 299–314, title "Low-Dimensional Models of the Geodynamo" | Pages 299–314 added |
| rikitake | Ref 20: note "located, not read" and Wikipedia mention | corrected | Routledge contents page (chapter "The Zebra Pattern" listed) | Note says only the contents list was seen; cites [24] |
| rikitake | Ref 22: "(abstract read)" | corrected | Abstract read; Crossref: online 29 Nov 2023, vol. 76 (print 2024), pp. 365–387 | Note dropped (Sources section records it) |
| rikitake | Refs 1, 2, 4, 6: journal name Proceedings of the Cambridge Philosophical Society | confirmed | Cambridge Core lists the journal under its later name (Mathematical Proceedings…); the 1955–1970 name is Proceedings… | Unchanged |
| rikitake | Refs 3, 7, 11, 13, 18, 19 bibliographic data | confirmed | Crossref API records | Unchanged |
| rikitake | Ref 15 Danca & Codreanu, arXiv 2011 and J. Franklin Inst. 349(3), 861–878 (2012) | confirmed | arXiv PDF full text; Crossref record | Unchanged |
| rikitake | New refs 23 (Faraday 1832), 24 (Wikipedia VMM), 25 (UCSC News 2000) | added | As above | Appended |
| rikitake | Fact card: who Tsuneji Rikitake, 1958, Geophysics | confirmed | Rikitake 1958 abstract page | No change needed |
| rikitake | Fact card: 780 000 years since last reversal (usual date), ref 17 | confirmed | Linda Hall full text | No change needed |
| rikitake | Fact card: golden ratio z at equilibria for μ = 1 | confirmed | Our algebra: μk⁴ − k² − μ = 0 with μ = 1 gives k² = (1+√5)/2 = z | No change needed |

## Duffing

| Page | Claim as it stood | Verdict | Source (address, what was read) | The page now says |
|---|---|---|---|---|
| duffing | Duffing (1918) studied a single-well spring with cubic and quadratic corrections [1, 5] | confirmed | Rimrott 1994 (https://journals.ub.ovgu.de/ojs/techmech/article/download/1285/1259/3983, full text: quotes the 1916–18 Jahrbuch review with equation a²ψ − βψ² − γψ³); Nolte blog (full text) | same, cites [1, 4, 5] |
| duffing | Double well made famous in 1979 by Holmes [9] and Moon & Holmes [10] | confirmed | Holmes 1979 abstract via Crossref; Tam & Holmes 2014 full text (https://mae.princeton.edu/sites/default/files/TamH-JSV14.pdf): "central example ... since its introduction in 1979" | unchanged |
| duffing | Sometimes called the Duffing–Holmes oscillator | confirmed | web search results: several arXiv paper titles use "Duffing–Holmes oscillator" (secondary, titles only) | unchanged |
| duffing | Holmes wrote −βx with β > 0 [9] | confirmed | Holmes 1979 abstract (Crossref api.crossref.org/works/10.1098/rsta.1979.0068) | unchanged |
| duffing | dysts' description "a monochromatically-forced rigid pendulum" | confirmed | dysts chaotic_attractors.json, Duffing entry (full description adds "with the nonlinearity approximated as cubic") | unchanged |
| duffing | Holmes: simple motion for weak and strong forcing, complicated in between [9] | confirmed | Holmes 1979 abstract | unchanged |
| duffing | Melnikov estimate γ_c formula, ≈ 0.098 [11, 12] | confirmed | Tam & Holmes 2014 eq. (14), full text (with α=β=1 gives the page's formula) | cites [11, 12, 14] |
| duffing | Horseshoe: chaotic transients, fractal basin boundary [13, 14]; no guarantee of attractor [14] | confirmed | Moon & Li 1985 abstract (journals.aps.org); Tam & Holmes 2014 full text p. 1768 | unchanged |
| duffing | Area kept per cycle e^{−2πδ/ω} ≈ 0.64 [14] | confirmed | Tam & Holmes 2014 full text: det(DP) = exp(−2πδ/ω) | unchanged |
| duffing | Brunsden & Holmes: spectra from random train of near-homoclinic pulses, compared with Duffing [15] | confirmed | Brunsden & Holmes 1987 abstract (journals.aps.org) | unchanged |
| duffing | γ table "hops rising from about 0.45 to 0.8 per cycle" (ambiguous) | corrected (wording only) | project's own measurement | "rate of hops between the wells (our measurement) rises from about 0.45 to 0.8 hops per drive cycle" |
| duffing | Duffing 1861–1944, born in Waldshut | confirmed | Rimrott 1994 full text (born 11 April 1861 Waldshut; died 5 April 1944 Schwedt); Nolte full text | unchanged |
| duffing | Trained as an engineer in Karlsruhe | confirmed | Rimrott 1994 full text: Polytechnic School Karlsruhe 1878–1883 (Nolte does not mention it) | "studied engineering at the Polytechnic School in Karlsruhe" |
| duffing | After a spell at Westinghouse, settled in Berlin in 1913 as independent inventor and vibration researcher [3–5] | corrected | Rimrott full text: Westinghouse invitation 1910, several months; then inventor and free scientist; family moved to Berlin 1913; Nolte agrees | "After some months at Westinghouse in the US in 1910, he worked as an independent inventor and researcher, and in 1913 he moved to Berlin [4, 5]" (Kovacic & Brennan not readable, dropped from the citation) |
| duffing | Machine vibrations motivated the 1918 booklet | confirmed | Rimrott quotes the preface: prompted "durch Beobachtungen an Maschinen" | "Observations on machines prompted ..." [1, 2, 4] |
| duffing | Booklet title, Vieweg, 134 pages, Heft 41/42 | confirmed | Crossref record of Hamel 1921 (title contains full bibliographic data); Rimrott full text (Doppelheft 41/42, 134 Seiten) | adds "Heft 41/42" |
| duffing | Checked approximate solutions against a pendulum apparatus [5] | confirmed | Nolte full text (drive pendulum and test pendulum); Rimrott: review says results agree qualitatively very well with experience, pendulum oscillations | "compared his approximate solutions with experiments on a driven pendulum [4, 5]" |
| duffing | 27 November 1961, Ueda, graduate student, Hayashi's lab, Kyoto | confirmed | Ueda 2010 Kharkov full text; Road to Chaos back cover (Kyoto repository text file) | unchanged |
| duffing | Vacuum-tube analog computer built by "his senior colleague M. Abe" | confirmed (reworded) | Ueda 2010 abstract: built by "three years his senior Mr. M. Abe using vacuum-tubes" | "built by M. Abe, three years his senior" |
| duffing | Equation ẍ − μ(1−γx²)ẋ + x³ = B cos νt; "broken egg" [16] | confirmed | Ueda 2010 full text, eq. (1) and abstract | unchanged |
| duffing | By 1963 the same behaviour in the Duffing equation [8] | confirmed | Road to Chaos front matter: Abraham's chronology (1963) and Stewart's comments | unchanged |
| duffing | Became a point of disagreement with Hayashi | softened | Stewart, Road to Chaos p. vi: "a source of misunderstanding between Hayashi and Ueda"; Ueda avoided contentious discussion in the thesis | "a source of misunderstanding between Ueda and Hayashi"; thesis "avoided the dispute" |
| duffing | 1965 thesis; first chaotic examples in Japanese 1970 and 1973 [8] | confirmed | Road to Chaos table of contents and Stewart's comments (Trans. IECE Japan 53-A 1970; 56-A 1973) | unchanged |
| duffing | 1979 paper [6] studied ẍ + kẋ + x³ = B cos t | confirmed (indirect) | Road to Chaos selection 6 (1991 survey) abstract gives this equation; selection 4 postscript: Ruelle advised submitting to J. Stat. Phys.; 1979 paper itself: Crossref record only | adds "sent to that journal on David Ruelle's advice", cites [8] |
| duffing | k = 0.05, B = 7.5 gives Ueda's attractor, nicknamed the "Japanese attractor" | corrected | Road to Chaos selection 6 (1991 survey, text): Ruelle named the attractor at k = 0.10, B = 12.0 "Japanese attractor"; Thompson & Stewart called k = 0.05, B = 7.5 "Ueda's chaotic attractor"; selection 4 postscript confirms Ruelle named the (0.1, 12.0) attractor | "Japanese attractor" = k = 0.1, B = 12 (Ruelle); k = 0.05, B = 7.5 = Ueda's chaotic attractor |
| duffing | 1980 paper [7] on "explosion" of strange attractors, now called interior crisis | confirmed | Road to Chaos TOC and Stewart's comments; Crossref record of [7] | unchanged |
| duffing | Stewart: Yorke and colleagues, "who coined that name", overlooked Ueda's priority | softened | Stewart p. vii: event "became widely known as an interior crisis due to the work of James Yorke and colleagues, who overlooked Ueda's claim to precedence" (says nothing about coining) | "became widely known as an interior crisis through the work of James Yorke and colleagues, who, as Stewart notes, overlooked Ueda's claim to precedence" |
| duffing | Holmes used Melnikov's 1963 method, analog and digital simulations [9] | confirmed | Holmes 1979 abstract | unchanged |
| duffing | Moon & Holmes 1979: steel cantilever beam, two magnets, shaken sinusoidally [10] | confirmed | Tam & Holmes 2014 full text (describes the device; slender steel cantilever, two magnets, shaker); Moon & Holmes 1979 catalogue record only | cites [10, 14] |
| duffing | Rebuilt in 2013 as an undergraduate thesis project [14] | confirmed | Tam & Holmes 2014 full text: apparatus built by the first author over seven months as senior thesis; ref [14] Tam, Senior Thesis, Princeton, 2013 | "in 2013 a Princeton student rebuilt it for his senior undergraduate thesis" |
| duffing | van der Pol & van der Mark 1927: telephone receivers, subharmonics, "an irregular noise is heard" [17] | confirmed | Kennedy & Chua 1985 ERL memo (https://www2.eecs.berkeley.edu/Pubs/TechRpts/1985/ERL-85-97.pdf), full text, quoting the Nature letter | unchanged |
| duffing | Noise later read as chaos [18] | confirmed | Kennedy & Chua 1985 memo full text (period-adding route to chaos); 1986 IEEE paper: Crossref record only | cites [18, 22]; new ref 22 = the 1985 memo |
| duffing | Fletcher: shell pitch falls then rises; explains glide of certain Chinese opera gongs [19] | confirmed | Fletcher 1985 abstract (Crossref) | unchanged |
| duffing | Ref 2: "Hamel (1921). Review of Duffing (1918)" | corrected | Crossref record 10.1002/zamm.19210010109 | title given as in the record, marked [Review] |
| duffing | Ref 17: Nature 120, 363–364 | corrected (issue added) | Crossref: 120(3019), 363–364 | 120(3019) |
| duffing | Ref 3 Kovacic & Brennan (2011) ch. 1, pp. 1–23 | confirmed (catalogue record) | Crossref; Wiley page blocked | no longer cited in text; kept in list |
| duffing | Ref 4 Rimrott 1994, Technische Mechanik 14(1), 77–82 | confirmed | journal page and PDF | unchanged |
| duffing | Ref 5 Nolte blog, 2019, updated 2023, title | confirmed | blog page (20 March 2019, updated 24 October 2023) | unchanged |
| duffing | Refs 6, 7, 9, 10, 13, 14, 15, 18, 19 bibliographic data | confirmed | Crossref records | unchanged |
| duffing | Ref 8 Road to Chaos 1992, Aerial Press, Abraham preface, Stewart comments | confirmed | Kyoto repository record (REST API, hdl 2433/71101) | unchanged |
| duffing | Ref 11 Mel'nikov 1963 Trudy MMO 12, 3–52; Trans. MMS 12, 1–56 | confirmed | mathnet.ru/eng/mmo137 (catalogue); Tam & Holmes ref [23] for the translation pages | unchanged |
| duffing | Ref 16 Ueda 2010, ND-KhPI2010 Kharkov, 213–218 | confirmed | PDF full text (page numbers 213–218 printed) | unchanged |
| duffing | Fact card: who Georg Duffing, 1918, Mechanical engineering | confirmed | Rimrott (Maschinenbauschule, engineer) | unchanged |
| duffing | Fact card summary "Duffing studied nonlinear springs in 1918; Holmes made this two-well form famous in 1979" | confirmed | Rimrott; Holmes abstract; Tam & Holmes | suggest summaryRefs [1, 4, 9] |
| duffing | Fact card number 0.098 refs [11, 12] | confirmed | Tam & Holmes eq. (14) | suggest refs [11, 12, 14] |
| duffing | Fact card number 0.64 ref [14] | confirmed | Tam & Holmes full text | unchanged |

## Moore–Spiegel

| Page | Claim as it stood | Verdict | Source (address, what was read) | The page now says |
|---|---|---|---|---|
| moorespiegel | Summary: "a blob of hot gas in a star bobs up and down" | corrected | https://articles.adsabs.harvard.edu/pdf/1966ApJ...143..871M (full text, ADS scan) | A small fluid parcel on a spring in a layer unstable to convection; a toy model for pulsating stars |
| moorespiegel | Summary: "one of the earliest equations seen to oscillate forever without repeating" | confirmed | MS 1966 full text (aperiodic solutions, 1000 cooling times); Balmforth & Craster 1997 full text ("one of the classical low-order systems exhibiting chaos") | Kept |
| moorespiegel | Plain words: parcel of gas inside a star; "the layer around it pushes it back down" | corrected | MS 1966 full text, §II | Membrane-wrapped fluid element tied to a spring; the spring restores; middle layer convectively unstable, outer layers stable (§IV) |
| moorespiegel | Plain words: heat exchange feeds the bobbing in some layers, outer layers damp it | confirmed | MS 1966 full text, §III–IV | Kept, reworded |
| moorespiegel | Plain words: model written "to ask how thermal effects could make stars pulse irregularly" | corrected | MS 1966 full text, abstract and §I | Purpose: clarify how thermal dissipation causes overstability and explore nonlinear behaviour; irregular stars raised as a possibility |
| moorespiegel | "for a wide range of settings the parcel never settles" | softened | MS 1966 full text, §VII, Fig. 7 | "in a band of settings" (R=100: 26<=T<40; none for R<~11) |
| moorespiegel | Small differences grow, unpredictable [1, 2] | confirmed | MS 1966 full text (random impulses of 0.01 change the later solution, Fig. 9); BMS 1971 abstract via https://www.giss.nasa.gov/pubs/abs/ba07700z.html | Kept |
| moorespiegel | (new) they suggested it may explain irregular variable stars (semiregular variables) | confirmed | MS 1966 full text, abstract and §VIII | Added |
| moorespiegel | Equations bullet: -bx is "restoring push of the stable layer (the spring)" | corrected | MS 1966 full text, eqs (26)-(27) | "the pull of the spring" |
| moorespiegel | Equations bullet: eps*y - y*x^2 is "heat exchange" | corrected | MS 1966 full text, eqs (25)-(27) | Buoyancy of the unstable middle vs stable outer layers (marked our reading) |
| moorespiegel | -z is the thermal lag | confirmed | MS 1966 full text (cooling time as time unit, eq. 39) | Kept, with cooling-time unit |
| moorespiegel | dysts mapping to MS's own numbers "needs checking" | corrected | MS 1966 full text, eqs (21), (22), (39) (equation image checked) | MS form z'''+z''+(T-R+Rz^2)z'+Tz=0; T=ab, R=a(b+eps) after scaling x by sqrt(b+eps) (our algebra); dysts T=40,R=130 |
| moorespiegel | dysts uses a=10,b=4,eps=9 and cites MS | confirmed | dysts chaotic_attractors.json at pinned commit 2a03f1a (local copy) | Kept |
| moorespiegel | (new) R and T meanings; aperiodic at R=100 for T 26 to <40, none below R~11 | confirmed | MS 1966 full text, §III, §VII | Added |
| moorespiegel | Origin eigenvalues real; "single saddle-focus" bullet contradicting | corrected | MS 1966 full text, eqs (17)-(24) (overstable region); our numpy check across the knob | Origin is a plain saddle at all knob values (ours); saddle-focus only when spring strong vs buoyancy (MS linear theory) |
| moorespiegel | dysts Lyapunov 0.70 and KY dimension 2.32 at a=10 | confirmed | dysts json at pinned commit (0.6977, 2.3218) | Kept |
| moorespiegel | Shilnikov bullet: "equation belongs to a family ... ACT found chaos; whether literally MS needs checking" | corrected | ACT 1982 Crossref record incl. reference list (cites MS 1966) (catalogue record); MathWorld ACT system page (full text); MS 1966 §VII explanation | ACT system x'''=ax-bx'-cx''-x^3 is not MS; theorem does not apply directly here; MS traced irregularity to orbits near the unstable origin |
| moorespiegel | History: Spiegel worked on convection and pulsation in stars | confirmed | MS 1966 full text (NYU physics; cites Spiegel 1957, 1963 on radiative damping and overstable atmospheres); WHOI obituary (full text) | Kept, with NYU affiliation |
| moorespiegel | History: Moore was an applied mathematician working on fluids | confirmed | Imperial College obituary (Batten), https://www.imperial.ac.uk/news/53754/... (full text); MS 1966 byline (GISS, NAS senior postdoc) | Kept, with GISS fellowship and Cambridge training |
| moorespiegel | (new) Moore a jazz clarinettist and tenor saxophonist at Cambridge | confirmed | Imperial College obituary (full text) | Added |
| moorespiegel | Paper title, ApJ 1966, reduced a parcel in a thermally relaxing stratified layer to a 3rd-order equation, aperiodic oscillations | confirmed | MS 1966 full text; Crossref record (ApJ 143, 871, March 1966) | Kept, expanded (overstability, radiative cooling, two parameters) |
| moorespiegel | Context: irregular variability "of some stars (needs checking: which stars)" | corrected | MS 1966 full text, §VIII | Semiregular variables named; also recurrent novae mentioned for squegging |
| moorespiegel | Lorenz paper little known outside meteorology | removed | not checked against a source | Dropped |
| moorespiegel | Whether MS knew Lorenz's work in 1966 | softened | MS 1966 full text (reference list has no Lorenz); WHOI obituary (colleague says Spiegel found chaos about the same time) | "paper does not cite it; colleagues later said Spiegel came upon chaos about the same time" |
| moorespiegel | Baker, Moore & Spiegel 1971 studied aperiodic behaviour in detail | confirmed | GISS abstract page (abstract); OUP page lists Baker and Moore only, but GISS record, Marzec & Spiegel 1980 abstract and B&C 1997 reference list give three authors | Kept three authors; content: periodic solutions and their instability |
| moorespiegel | Marzec & Spiegel 1980 surveyed a family of ODEs with strange attractors including MS | confirmed | OpenAlex abstract of 10.1137/0138034 (abstract) | Kept; adds potential-family and Lorenz as member |
| moorespiegel | ACT early 1980s used third-order equations of this kind to illustrate Shilnikov | softened | ACT 1982 Crossref record and reference list (catalogue record); MathWorld | "citing Moore and Spiegel among others, used third-order oscillators" |
| moorespiegel | Balmforth & Craster 1997 studied coupled MS oscillators, after Pecora-Carroll | confirmed | B&C 1997 full text, https://secure.math.ubc.ca/~njb/Research/ms.pdf | Kept (bifurcations and master-slave synchronization) |
| moorespiegel | Ref 4 DOI 10.1063/1.166272 | corrected | Crossref: 1.166272 is Saichev & Zaslavsky; 1.166271 is B&C | DOI 10.1063/1.166271 |
| moorespiegel | Spiegel credited with phrase "cosmic arrhythmias" for irregular astrophysical rhythms | softened | Crossref record 10.1007/978-94-009-5468-7_3 (catalogue record) | "gave the title 'Cosmic arrhythmias' to a 1985 review in Chaos in Astrophysics" [14] |
| moorespiegel | (new) Spiegel later moved to Columbia | confirmed | WHOI obituary (full text); Spiegel 1993 Ap&SS 210 byline (Columbia) | Added |
| moorespiegel | Ref 1 bibliographic data | confirmed | Crossref + ADS scan | Unchanged |
| moorespiegel | Ref 2 bibliographic data | confirmed | Crossref (24(4), 391-422, 1971) | Unchanged |
| moorespiegel | Ref 3 bibliographic data | confirmed | Crossref (38(3), 403-421, 1980) | Unchanged |
| moorespiegel | Ref 5 bibliographic data | confirmed | Crossref (27(1), 171-182, 1982) | Unchanged |
| moorespiegel | Ref 6 Shil'nikov 1965, pages 163-166 | confirmed (not opened) | Cited as Sov. Math. Dokl. 6:163 in ACT 1982 refs; Rucklidge 1992 gives 163-167 | Unchanged; page range differs between citing sources |
| moorespiegel | Ref 9 Lorenz 1963 | confirmed | Crossref | Unchanged |
| moorespiegel | Ref 13 Pecora & Carroll 1990 | confirmed | Crossref; cited in B&C abstract | Unchanged |
| moorespiegel | New refs 14-17 (Spiegel 1985, MathWorld ACT, Moore obituary, WHOI Spiegel obituary) | added | addresses as listed | Appended |

## Aizawa (Langford)

| Page | Claim as it stood | Verdict | Source (address, what was read) | The page now says |
|---|---|---|---|---|
| aizawa | In plain words: a "textbook case" of torus bifurcation; mathematicians in the 1970s–80s "following Ruelle and Takens [3, 4]" used models like it | corrected | https://arxiv.org/pdf/1905.08828v2 (Fleurantin & Mireles James, full text, §1.1 and remark p. 4–5); Langford 1984 catalogue record via api.crossref.org | Langford wrote the equations in 1984 to study the breakdown of quasi-periodic motion; not from Aizawa [2, 3, 13] |
| aizawa | History: "The name comes from Yoji Aizawa ... dysts cites Aizawa and Uezu (1982)" | confirmed | dysts pinned commit 2a03f1a, dysts/data/chaotic_attractors.json entry "Aizawa" (full text) | dysts listed the equations as Aizawa citing Aizawa & Uezu with Langford as second source [1, 10] |
| aizawa | Yoji Aizawa "a Japanese physicist who studied chaos in the early 1980s" | softened | https://academic.oup.com/ptp/article/67/3/982/1879583 (abstract page: Aizawa & Uezu, Kyoto University, 1982) | Aizawa and Uezu, of Kyoto University, wrote a 1982 note on chaos |
| aizawa | "Whether these exact equations appear in that paper needs checking" | corrected | OUP abstract (studies the forced Lorenz system); Fleurantin & Mireles James p. 4–5 (full text: equations do not appear in Aizawa's works, name a misnomer) | The paper studies a forced Lorenz system; the equations are not in Aizawa's work [1, 13] |
| aizawa | Aizawa & Uezu paper studies "topological aspects of chaos and period-doubling cascades" | confirmed | OUP abstract page; Crossref record 10.1143/PTP.67.982 | Same, plus: it studies a forced Lorenz system [1] |
| aizawa | "Also known as the Langford system (needs checking)" | confirmed | Fleurantin & Mireles James full text ("referred to hereafter as the Langford system", first introduced by Langford [20]) | The equations are Langford's [2, 13] |
| aizawa | Langford 1984 studied torus bifurcations numerically with a model of this shape | confirmed | Crossref record of 10.1007/978-3-0348-6256-1_19 (catalogue record); Fleurantin & Mireles James §1.1 (full text) describes Langford's derivation and numerics | Confirmed, cited [2, 13] |
| aizawa | Langford's model is "a normal form for the interaction of a Hopf bifurcation with a steady bifurcation" | corrected | Fleurantin & Mireles James §1.1 (full text): truncated cusp–Hopf normal form plus a third-order symmetry-breaking term | Cusp–Hopf normal form, truncated, plus the $f z x^3$ term breaking rotational symmetry [2, 13] |
| aizawa | "a steady state gives birth to a limit cycle, the cycle to a torus, and the torus can break into chaos [2, 7]" | confirmed | Fleurantin & Mireles James abstract and §1 (full text): Neimark–Sacker torus, global bifurcations, chaotic attractor; Kuznetsov [7] not opened, dropped from this sentence | Same claim, cited [13] |
| aizawa | dysts gives Langford as second source | confirmed | dysts pinned JSON "citation" field (full text) | Kept [1, 10] |
| aizawa | (new) dysts renamed the entry Langford in November 2026 | confirmed | https://github.com/GilpinLab/dysts/commit/620eaf28e62ec5ec81f15abc7291f5600c675a4b (full commit message and diff) | dysts renamed its entry "Langford" for that reason [14] |
| aizawa | Landau (1944) pictured turbulence as an ever-growing stack of independent frequencies [12] | confirmed | https://en.wikipedia.org/wiki/Landau%E2%80%93Hopf_theory_of_turbulence (secondary, bibliographic data and picture); Ruelle & Takens 1971 §1 (full text, describes Landau–Lifschitz quasi-periodic picture with k growing) | "a growing stack of independent frequencies" [12] |
| aizawa | Ruelle & Takens (1971) and NRT (1978): "after two or three frequencies a strange attractor is typical" | corrected | Ruelle & Takens 1971 full text (https://www.math.ucdavis.edu/~hunter/m207/ruelle.pdf, §1 and §9: T^4 case); NRT title/Crossref record; Cross, Caltech notes ch. 21 (full text: theorem for n ≥ 3; "typical" is set-theoretic, not physical) | RT: near a 4-frequency flow, arbitrarily small changes give a strange attractor; NRT: three; such changes exist but are not thereby likely [3, 4, 15] |
| aizawa | Gollub & Swinney (1975) saw a few frequencies then broad-band noise "as Ruelle and Takens predicted" | softened | https://journals.aps.org/prl/abstract/10.1103/PhysRevLett.35.927 (abstract: transitions each adding a frequency, then sudden loss of discrete peaks; contradicts Landau, "may support" RT) | New frequencies one at a time, then broad-band noise at a sharp threshold: at odds with Landau, consistent with RT [5] |
| aizawa | Gollub–Swinney: fluid between rotating cylinders | confirmed | PRL abstract (rotating fluid; Couette geometry is the standard description) | Kept |
| aizawa | "Models like this one let mathematicians watch a torus break down on a computer" | confirmed | Fleurantin & Mireles James full text (Langford's numerical phase-space sampling) | Kept, now cited [2, 13] |
| aizawa | Fame "a favourite of generative artists and attractor galleries, under Aizawa's name" | confirmed | Fleurantin & Mireles James p. 4 (full text: name used in animation, 3D printing, graphic arts, refs 37–39); http://www.3d-meier.de/tut19/Seite3.html (full text) | By the 2010s a favourite of galleries, animators, 3D printers and artists under Aizawa's name with these values [13, 16] |
| aizawa | "(needs checking: who first used the name)" | softened | 3d-meier.de Seite3 (full text: "Aizawa Attraktor", a=0.95 … f=0.1, credits literature item [34]); Seite301 (literature list: [34] JLS "Chaos blog" post jlswbs.blogspot.de/2011/10/aizawa.html); Wayback CDX: Meier page archived from 2017-02-02, the 2011 blog post not archived and now gone; chaoticatmospheres.com Strange Attractors (archived 2016-01-26) credits a German Cinema 4D site, i.e. Meier | Earliest page we could open is Meier's tutorial, which credits a 2011 blog post no longer online; who first used the name is unknown (said honestly) |
| aizawa | Reference 1: "(As cited by dysts; not checked.)" | corrected | Crossref 10.1143/PTP.67.982 (title, authors, 67(3), 982–985, 1982-03-01) | Bibliographic data confirmed, DOI added, note removed |
| aizawa | Reference 2: Langford 1984, ISNM 70, pp. 285–295, Birkhäuser | confirmed | Crossref 10.1007/978-3-0348-6256-1_19 (pages 285–295, 1984) | DOI added |
| aizawa | Reference 3: Ruelle & Takens 1971, CMP 20(3), 167–192 | confirmed | Crossref record and full text header ("Commun. math. Phys. 20, 167–192 (1971)") | Unchanged |
| aizawa | Reference 4: NRT 1978, CMP 64(1), 35–40 | confirmed | Crossref record 10.1007/BF01940759 | Unchanged |
| aizawa | Reference 5: Gollub & Swinney 1975, PRL 35(14), 927–930 | confirmed | Crossref record and APS abstract page | Unchanged |
| aizawa | Reference 12: Landau 1944, Doklady 44, 339–342 | confirmed | Wikipedia "Landau–Hopf theory of turbulence" reference list (secondary) | Unchanged |
| aizawa | (new refs) 13 Fleurantin & Mireles James 2020 CNSNS 85, 105226; 14 dysts commit; 15 Cross notes; 16 Meier tutorial | confirmed | Crossref 10.1016/j.cnsns.2020.105226; GitHub API; Caltech PDF; 3d-meier.de | Appended as 13–16 |
| aizawa | Fact card who "Yoji Aizawa; William F. Langford", year 1982 | corrected | as above | Proposed: who "William F. Langford", year 1984 (report) |
| aizawa | Fact card number "1971: Ruelle and Takens: a few frequencies typically break into chaos" [3] | corrected | RT 1971 full text; Cross notes | Proposed label: "Ruelle and Takens: motion with a few frequencies can break into chaos" (report) |

## Rucklidge

| Page | Claim as it stood | Verdict | Source (address, what was read) | The page now says |
|---|---|---|---|---|
| rucklidge | Summary: "a second effect (a magnetic field, or salt)" stops the rolls | corrected | Rucklidge 1992 JFM full text, https://www.cambridge.org/core/services/aop-cambridge-core/content/view/29A1D82111941E50EE0D4A31DF09BE1D/S0022112092003392a.pdf/... | This model is for a vertical magnetic field or a rotating layer; salt and horizontal field give a different model |
| rucklidge | Summary: rolls rock and flip sense at random | confirmed | Rucklidge 1992 full text, §4 | Kept |
| rucklidge | Plain words: double convection, magnetic field (Sun), salt (ocean), competition makes rolls oscillate [6] | confirmed | Rucklidge 1992 full text §1; Proctor & Weiss 1982 abstract via OpenAlex | Kept; rotation added; cites [1, 6] |
| rucklidge | Plain words: in 1992 Rucklidge reduced "such a system" to three equations | corrected | Rucklidge 1992 full text, §3 eq. (19)-(20) | Tall thin rolls, vertical field or rotation, near the point where steady and oscillatory onset coincide |
| rucklidge | Plain words: rolls swing wider and wider, then flip | softened | Rucklidge 1992 full text, §4 ("mild" chaos: amplitude varies little, only sense unpredictable) | Rock around one sense, flip at unpredictable moments; mildest chaos only the sense is unpredictable |
| rucklidge | Identification of x, y, z with fluid modes "needs checking" | corrected | Rucklidge 1992 full text §2 (a = stream-function roll mode, c = sin 2pi z temperature mode); Rucklidge 1993 author copy, https://eprints.whiterose.ac.uk/975/1/rucklidgeam6_R_chaos_odes.ps%5B1%5D.pdf, Introduction (excerpt) | y = roll amplitude (stream function prop. to it), x = its rate, z = horizontally averaged temperature |
| rucklidge | a damping, b driving | confirmed | Rucklidge 1992 eq. (20) (kappa, lambda); 1993 intro (R = R_C + kappa - lambda) | Added mapping a = -kappa, b = -lambda; raising b = heating harder (our reading) |
| rucklidge | (new) dysts values a=2, b=6.7 come from Rucklidge's Fig. 9 | confirmed | Rucklidge 1992 full text, Fig. 9 caption (kappa, lambda) = (-2.0, -6.7) | Added |
| rucklidge | Shimizu-Morioka rescaling equivalence (ours) | confirmed | Rucklidge 1992 full text, §3 ("equivalent to a set of equations put forward by Shimizu & Morioka") | Kept as our algebra, attributed to Rucklidge |
| rucklidge | Default lambda=0.81, alpha=0.40 "close to values SM studied (needs checking)" | corrected | Rucklidge 1992 full text, §3 (SM considered only very large negative lambda); SM 1980 catalogue record only | Numbers kept as ours; SM looked only at very large b (Rucklidge's statement); closeness claim removed |
| rucklidge | Properties: "each is a saddle-focus" ambiguous | corrected | Our eigenvalue check (numpy); Rucklidge 1992 §3 (chaos via homoclinic connection to a saddle) | Steady rolls are saddle-foci; origin is a saddle with real eigenvalues (1.66, -1, -3.66; ours) |
| rucklidge | Equilibria, Hopf at b=3, symmetry, divergence -(a+1) | confirmed | Rucklidge 1992 §4 (symmetry (u,v,w)->(-u,-v,w); divergence kappa-1; pitchfork, Hopf) | Kept (numbers ours) |
| rucklidge | dysts lists 0.19 at b=6.7 and KY 2.06 | confirmed | dysts json at pinned commit 2a03f1a (0.1936, 2.0557) | Kept |
| rucklidge | Shilnikov mechanism: origin's homoclinic orbits organize chaos "as in Shilnikov's theory" | corrected | Rucklidge 1992 full text, §3-4 (homoclinic explosion at a saddle, as in Lorenz; PD cascade for lambda < -6; Shilnikov line only from a codim-2 heteroclinic point) | Two routes: homoclinic explosion at the saddle origin and period doubling; Shilnikov connections to the rolls appear only farther out |
| rucklidge | History: came out of the Cambridge school; affiliation and advisers "needs checking" | corrected | Rucklidge 1992 full text (DAMTP Cambridge address; acknowledgement: work under supervision of Nigel Weiss; thanks Mike Proctor; Commonwealth Scholarship, Trinity College) | DAMTP Cambridge, supervised by Nigel Weiss |
| rucklidge | Weiss and Proctor had studied magnetoconvection [6] | confirmed | Proctor & Weiss 1982 abstract (OpenAlex) | 1982 review of magnetoconvection in Sun and late-type stars |
| rucklidge | 1992 JFM paper title; 2D convection in a horizontal layer with lateral constraints | confirmed | Rucklidge 1992 full text, abstract | Kept |
| rucklidge | "near a special point where two instabilities meet (needs checking)" | confirmed | Rucklidge 1992 full text §1 (codimension-two Bogdanov point C); 1993 intro (Takens-Bogdanov) | Takens-Bogdanov point where steady and oscillatory onset coincide; exact for tall thin rolls |
| rucklidge | (new) four cases: salt, vertical/horizontal field, rotation; salt and horizontal field give Proctor-Weiss model | confirmed | Rucklidge 1992 full text, abstract and §1 | Added |
| rucklidge | (new) established chaos in the PDEs in that limit | confirmed | Rucklidge 1992 full text, §1 and abstract | Added |
| rucklidge | Followed with a study of chaos in a low-order model of magnetoconvection [2] | confirmed | Rucklidge 1993 author copy (excerpt: title page and introduction) | Kept, dated 1993 |
| rucklidge | Ref 2: Physica D 62, 323-337, "(Not checked.)", no DOI | corrected | White Rose record and Crossref (62(1-4), 323-337, doi 10.1016/0167-2789(93)90291-8) | Note removed; issue and DOI added |
| rucklidge | SM 1980 equivalent model; symmetric oscillation can lose symmetry; "whether Rucklidge pointed out the equivalence" | confirmed | Rucklidge 1992 full text §3 (he did); 1993 intro; SM title (catalogue record via Crossref) | Rucklidge pointed it out; SM proposed it as ad hoc Lorenz model at large Rayleigh number |
| rucklidge | (new) A. L. Shil'nikov studied the equations independently | confirmed | Rucklidge 1993 intro (excerpt) | Added |
| rucklidge | Lorenz 1963 at start of this line | confirmed | Rucklidge 1992 full text §1 | Kept; added that Rucklidge's equations are accurate where their chaos appears (unlike Lorenz) |
| rucklidge | Convection studied since Rayleigh (1916) | softened | Crossref record of Rayleigh 1916 (catalogue record) | "analysed since Rayleigh (1916)" |
| rucklidge | History: chaos organized by orbits leaving the motionless state, "the mechanism Shilnikov described" | corrected | Rucklidge 1992 full text §3-4 | Homoclinic to a saddle, as in Lorenz, not Shilnikov (saddle-focus), which drives the related salt model |
| rucklidge | Glendinning & Sparrow 1984 worked out behaviour near homoclinic orbits | confirmed | Crossref record (catalogue record); cited by Rucklidge 1992 with Shil'nikov's criterion | Kept |
| rucklidge | Ref 1 bibliographic data | confirmed | Crossref + full text (237, 209-229, April 1992) | Unchanged |
| rucklidge | Ref 3 bibliographic data | confirmed | Crossref (76(3-4), 201-204, 1980) | Unchanged |
| rucklidge | Ref 4 Shil'nikov 1965 pages 163-166 | confirmed (not opened) | Rucklidge 1992 cites "countable number ... 163-167" | Unchanged; page range and title translation differ between citing sources |
| rucklidge | Ref 6 Proctor & Weiss 1982 | confirmed | Crossref (45(11), 1317-1379) | Unchanged |
| rucklidge | Ref 9 Glendinning & Sparrow 1984 | confirmed | Crossref (35(5-6), 645-696) | Unchanged |
| rucklidge | Ref 12 Rayleigh 1916 | confirmed | Crossref (Phil. Mag. 32(192), 529-546, Dec 1916) | Unchanged |
| rucklidge | Fact card who/year/field: Alastair M. Rucklidge, 1992, Fluid dynamics | confirmed | Rucklidge 1992 full text (byline A. M. Rucklidge; JFM; Crossref April 1992); first name from Leeds staff profile https://eps.leeds.ac.uk/staff/4075/professor-alastair-m-rucklidge (search-result summary; magnetoconvection research matches) | Kept |

## Sprott's jerk

| Page | Claim as it stood | Verdict | Source (address, what was read) | The page now says |
|---|---|---|---|---|
| sprottjerk | Jerk = rate of change of acceleration, "the lurch when a lift starts" [8] | softened | https://doi.org/10.1119/1.11504 via api.openalex.org (Schot 1978 abstract: jerk = time rate of change of acceleration, important in mechanics and acoustics) | Citation [8] moved to the definition; the lift example stands as our illustration |
| sprottjerk | Many chaotic systems can be rewritten as jerk equations [5, 6] | confirmed | Linz 1997 abstract (OpenAlex); Eichhorn, Linz & Hänggi 1998 abstract (journals.aps.org); Sprott AJP 1997 full text ("most if not all" 19 cases) | Kept |
| sprottjerk | "In 1996 Harold Gottlieb asked in AJP what the simplest jerk equation with chaos might be" | corrected | Crossref 10.1119/1.18276 ("Question #38", AJP 64(5), 525); Sprott AJP 1997 full text §II | "H. P. W. Gottlieb" (first name not confirmed, dropped); "simplest jerk function that gives chaos" |
| sprottjerk | J. C. (Clint) Sprott, searching for simple chaotic flows by computer [3] | confirmed | https://sprott.physics.wisc.edu/ ("Clint Sprott", UW–Madison); PRE 1994 full text (scan of paper212.pdf) | Kept |
| sprottjerk | Answered in 1997 with "an equation of only five terms and a single squared term" | corrected | Sprott PLA 1997 full text (https://sprott.physics.wisc.edu/pubs/paper227.pdf, p. 272): jerk form x''' + A x'' − x'^2 + x = 0; five terms as three first-order ODEs | Jerk has three terms, one squared; five terms in all as three first-order equations [1, 2] |
| sprottjerk | Equation x''' + A x'' − x'^2 + x = 0, sign conventions, μ = A | confirmed | PLA 1997 eq. (3) and AJP 1997 eqs. (9)–(10) (full text) | Unchanged |
| sprottjerk | Chaotic only in a sliver; just below, motion runs away | confirmed | PLA 1997 p. 272 (chaos for 2.0168… < A < 2.0577…, unbounded over most of the rest) | Unchanged |
| sprottjerk | dysts uses Sprott's 2.017 [1, 11] | confirmed | PLA 1997 (A = 2.017 region of greatest chaos); dysts pinned JSON SprottJerk mu = 2.017 | Unchanged |
| sprottjerk | dysts lists 0.088 and KY 2.03 [11] | confirmed | dysts pinned commit 2a03f1a JSON (0.0879, 2.031); current dysts master gives 0.055 | Unchanged; added Sprott's own 0.055 and 2.0265 [2] |
| sprottjerk | dysts warns "extremely sensitive to the initial conditions" [11] | confirmed | dysts JSON description field (full text) | Unchanged |
| sprottjerk | Sprott at UW–Madison | confirmed | PLA, AJP, PRE affiliation lines (Department of Physics, University of Wisconsin, Madison) | Kept |
| sprottjerk | 1994: computer search through "a very large number" of quadratic systems, 19 flows A–S, fewer terms than Lorenz/Rössler [3, 14] | confirmed | PRE 50, R647 full text (scan): ~10^8 of 10^20 cases examined; 19 cases, A–E five terms two nonlinearities, F–S six terms one; Lorenz and Rössler seven terms | Made precise: about a hundred million random systems; five or six terms vs seven |
| sprottjerk | (new) the 1994 search found no chaotic case with five terms and one nonlinearity | confirmed | PRE 1994 full text p. R647 | Added |
| sprottjerk | Gottlieb (1996) then asked for the simplest jerk function | confirmed | Sprott AJP 1997 §II (full text): Gottlieb noted third order is the minimum for one variable, recast case A, asked whether simpler jerks exist | Kept, with Gottlieb's point added [2, 4] |
| sprottjerk | Sprott answered with two papers in 1997 (AJP survey [2], PLA "Simplest dissipative chaotic flow" [1]) | confirmed | Both full texts (AJP received Sep 1996, June 1997; PLA received Dec 1996, 14 April 1997) | Kept |
| sprottjerk | (new) missed earlier because chaos occurs in a narrow range | confirmed | PLA p. 272 and AJP p. 538 (full text) | Added [1, 2] |
| sprottjerk | "Linz (1997) had independently written chaotic models as jerk equations [5]" | corrected | Linz 1997 abstract (OpenAlex): Rössler and Lorenz models as jerky motion; Crossref: same AJP issue 65(6) | "In the same issue of AJP, Linz showed the Rössler and Lorenz models can be rewritten as jerky motion" |
| sprottjerk | Eichhorn, Linz & Hänggi (1998) "showed how to transform many flows into jerky form and classified the minimal ones" | corrected | APS abstract page (abstract): conditions for jerky equivalents; classify jerky forms of Sprott's minimal flows by polynomial complexity | Worked out when a 3D flow can be turned into a jerk equation; ordered Sprott's minimal flows by complexity [6] |
| sprottjerk | Malasoma (2000) "found the simplest chaotic jerk equation that is symmetric under x → −x" | softened | Sprott & Linz 2000 (full text, https://plasma2.physics.wisc.edu/pub_files/journal/Sprott126.pdf): cubic case as simple as Sprott's, parity invariant, Malasoma "speculates" it is simplest; Malasoma: catalogue record (Crossref, zbMATH, MaRDI) | Found a cubic jerk as simple as Sprott's, invariant under x → −x, and suggested it is the simplest such [7, 15] |
| sprottjerk | "Sprott argued that no chaotic jerk with fewer terms and a quadratic nonlinearity exists (needs checking: later proved?)" | corrected | PLA 1997 p. 272 ("It is unlikely that any algebraically simpler form ... exists", abstract "appears to be"); Fu & Heidel 1997 abstract (iopscience): 4-term 3D dissipative quadratic systems not chaotic; Sprott & Linz 2000 (full text): Fu & Heidel, with a correction, proved fewer than five terms cannot be chaotic | Sprott did not prove minimality; Fu & Heidel (1997) proved fewer than five terms cannot be chaotic, so five is the minimum [1, 15, 16] |
| sprottjerk | "the equation is easy to build as an electronic circuit [12] (needs checking)" | corrected | Sprott PLA 266 (2000) full text (https://sprott.physics.wisc.edu/pubs/paper244.pdf): circuits solve x''' + A x'' + x' = G(x), G piecewise linear; |x'| in place of x'^2 not chaotic; audio-range scaling so chaos can be heard; Sprott & Linz 2000 §6 | Sprott's circuits solve a piecewise-linear cousin, not this equation [12, 15] |
| sprottjerk | "it appears in Sprott's book Elegant Chaos [9]" | softened | Crossref record 10.1142/7183 (Elegant Chaos: Algebraically Simple Chaotic Flows, World Scientific, 2010); Sprott's publication list | He later surveyed the family of algebraically simple flows in Elegant Chaos (2010) [9] |
| sprottjerk | Reference 12: "(Not checked.)", no DOI | corrected | Crossref 10.1016/S0375-9601(00)00026-8 (PLA 266(1), 19–23, Feb 2000); PDF PII line | DOI added, note removed |
| sprottjerk | References 1–8, 9, 14 bibliographic data | confirmed | Crossref records for each DOI (all volumes, issues, pages and years match; Gottlieb 64(5) 525; Malasoma 264(5) 383–389) | Unchanged |
| sprottjerk | (new refs) 15 Sprott & Linz 2000 IJCTA 5(2) 3–22; 16 Fu & Heidel 1997 Nonlinearity 10(5) 1289–1303 (+ erratum 12(3) 739) | confirmed | Sprott's publication list (pubs.htm, pages 3–22); Crossref records | Appended as 15–16 |
| sprottjerk | Fact card summary "the simplest chaotic jerk equation, with five terms" | corrected | PLA 1997 ("appears to be"), Fu & Heidel 1997 | Proposed: "what appears to be the simplest chaotic flow" (report) |
| sprottjerk | Fact card number "5 terms in the equation, one of them nonlinear" [1] | corrected | PLA 1997 p. 272 (five terms as three first-order ODEs; three in the jerk) | Proposed label: "terms when written as three first-order equations, one of them nonlinear" (report) |
| sprottjerk | Fact card who "J. C. Sprott", year 1997, field "Computer search" | confirmed | PLA 1997 (search of ~10^7 cases, months of CPU) | Unchanged |
