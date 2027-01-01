# Spanish glossary

The words the Spanish version of the app uses, so that every screen, lesson and preset says
the same thing the same way (ADR 0030). Change a word here first, then everywhere it is used
(`grep` the `*.es.ts` files).

## Register

- Neutral international Spanish: words understood the same way in Spain and in Latin
  America. Avoid regional words (no "darse vuelta": say "invertirse"). One exception,
  decided by the owner (2026-12-18): the machine is "la computadora", never "el
  ordenador". Where the keys are meant, "el teclado" is still the better word.
- The reader is "tú", in the imperative: *Pulsa*, *Gira*, *Arrastra*, *Escucha*. Not "vos",
  not "usted".
- Short sentences, as in English. Avoid gendered forms that need a guess about the reader
  ("¿Primera vez con el caos?", not "¿Nuevo en el caos?") and about a preset's name
  ("Cargado: Tócame.", not "Tócame cargado.").

## Numbers, notes, names

- Decimal point, as in English and on the knobs: `0.60`, `1.26 kHz`. Thousands are grouped
  with a narrow no-break space (U+202F): `48 000 Hz`, `1 000 000`.
- Note names stay as letters: C D E F G A B, with octave numbers (`A3`). Not do re mi.
- Proper names stay: Lorenz, Rössler, Chua, Rikitake, Duffing, Lyapunov, Pecora, Carroll.
  Only the descriptive part of a system name is translated: "Dinamo de Rikitake",
  "Duffing (forzado)".
- Units and symbols stay: Hz, s, ms, %, ×, the stage letters A D S R.

## The editor

| English | Spanish | Note |
|---|---|---|
| box | módulo | the usual word in modular synthesis |
| patch | patch | the usual word among Spanish-speaking synth players |
| preset | preset | idem |
| cable | cable | |
| port | conector | |
| input / output | entrada / salida | |
| knob | perilla | one word everywhere (not "potenciómetro", "mando", "botón") |
| button | botón | |
| press (a key or a button) | pulsa | one verb for both |
| tap (touch) | toca | |
| drag | arrastra | |
| turn (a knob) | gira | |
| Play / Stop | Tocar / Parar | "Tocar" as a musician plays |
| Record | Grabar | |
| Mute / Solo | Silenciar / Solo | the buttons keep the letters M and S |
| Add | Añadir | |
| File | Archivo | |
| Undo / Redo | Deshacer / Rehacer | |
| Share | Compartir | |
| Help / About | Ayuda / Acerca de | |
| Stage | Escenario | |
| Pad | Pad | the button and the name on a phone (ADR 0053) |
| Play view | Vista para tocar | in help and for screen readers; "tocar" as in Play |
| Home (on the pad) | Inicio | the sound as it was made: "el sonido original" |
| Keep (on the pad) | Conservar | not "Guardar", which writes a file (File menu) |
| the pad's switches | interruptores | |
| Lessons | Lecciones | |
| Learn more | Saber más | |
| Atlas | Atlas | |
| (now-playing) card | tarjeta | |
| worksheet (for a class) | ficha | only the printed sheet, never the card |
| Theme: Phosphor, Neon, Paper | Fósforo, Neón, Papel | |
| Shift, Delete, Space, Esc | Mayús, Supr, Espacio, Esc | the names printed on Spanish keyboards |

## Boxes and knobs

| English | Spanish | Note |
|---|---|---|
| Dynamical | Dinámico | |
| Chaos | Caos | |
| Output | Salida | |
| Sum | Suma | |
| Control sum | Suma de control | |
| Modulator | Modulador | |
| Keyboard | Teclado | |
| Envelope | Envolvente | |
| Sample & hold | Sample & hold | no short Spanish name in use |
| Quantizer | Cuantizador | |
| Filter | Filtro | |
| Delay, Reverb | Delay, Reverb | the names on Spanish-language gear |
| Noise | Ruido | |
| Ring mod | Mod. en anillo | "modulador en anillo" in running text |
| pitch | altura | the musical term; "Nota" on the box face |
| Pitch lock | Nota fija | |
| Tonality | Tonalidad | |
| Pitch range | Registro | |
| Range (a voice's switch: Chaos / Route) | Recorrido (Caos / Ruta) | as the system pages' "Recorrido de la perilla" (ADR 0040) |
| Param, Amp, Cents, Gate, Glide, Sync, Feedback, Ping-pong | unchanged | synth vocabulary |
| Attack, Decay, Sustain, Release | Ataque, Caída, Sostenido, Liberación | |
| Cutoff, Resonance | Corte, Resonancia | |
| Damping | Amortiguación | |
| Mix | Mezcla | |
| Root | Tónica | |
| Low, High | Grave, Agudo | |
| Seed | Semilla | |
| Rand | Azar | |
| Volume | Volumen | |

## The words on the pad

The ends of the two directions and the switches of the Play view (`apps/web/src/pad/`). They
describe the sound ("el sonido"), so they are masculine; "separadas", "juntas", "pocas" and
"muchas" speak of the voices or the notes.

low = grave, high = agudo, calm = tranquilo, wild = salvaje, dark = oscuro, bright =
brillante, raw = crudo, pure = puro, near = cerca, far = lejos, dry = seco, echoes = ecos,
slow = lento, fast = rápido, soft = suave, loud = fuerte, short = corto, long = largo, apart
= separadas, together = juntas, thin = delgado, full = lleno, even = regular, uneven =
irregular, order = orden, chaos = caos, still = quieto, restless = inquieto, narrow =
estrecho, wide = ancho, few = pocas, many = muchas, muted = apagado, ringing = resonante,
smooth = liso, rough = áspero, steady = estable, drifting = a la deriva, octave down =
octava abajo, octave up = octava arriba, a fifth up = quinta arriba, echo = eco, space =
espacio, bass = graves, alone = a solas, major = mayor, minor = menor, bounce = rebote, hold
= sostener, sharp = nítido, blur = difuso, pulse = pulso, pull = tirón, free = libre, double
= doble, half = mitad, glide = deslizar.

## Coupling

| English | Spanish | Note |
|---|---|---|
| Coupling | Acoplamiento | |
| Drive (input) | Guía | |
| Variable | Variable | |
| leader / follower | líder / seguidor | |
| lock, locked | enganche, enganchado | the lamp says COPIA (copying) since ADR 0041 |
| pull | tirón | "20/vuelta" on the face |
| synchronization of chaos | sincronización del caos | |

## Science

| English | Spanish |
|---|---|
| chaos, chaotic | caos, caótico |
| attractor, strange attractor | atractor, atractor extraño |
| orbit | órbita |
| butterfly effect | efecto mariposa |
| Lyapunov exponent | exponente de Lyapunov |
| exponential growth | crecimiento exponencial |
| Poincaré section | sección de Poincaré |
| return map | mapa de retorno |
| orbit diagram | diagrama de órbitas |
| window of order | ventana de orden |
| period doubling | duplicación de período |
| route to chaos; the road to chaos (the lesson) | ruta al caos; la ruta al caos |
| bifurcation diagram | diagrama de bifurcación |
| period-3 window | ventana de período 3 |
| landmark (on the route) | hito |
| a breath of noise | un soplo de ruido |
| sub-octave; an octave below; a twelfth below | suboctava; una octava abajo; una duodécima abajo |
| initial condition, starting point | condición inicial, punto de partida |
| noise | ruido |
| neuron; nerve cell | neurona; célula nerviosa |
| spike (of a neuron) | disparo |
| burst (of spikes) | ráfaga |
| spike train | tren de disparos |
| membrane potential; slow current | potencial de membrana; corriente lenta |
| (drum) roll; beat (a pulse) | redoble; pulso |

## Preset tags

para empezar, para tocar, generativo, voz, acorde, drone, ritmo, movimiento, efectos,
estéreo, ciencia.

## The system pages (docs/systems/es/)

The pages are translated as a science writer would: whole sentences recast into natural
Spanish, never word for word, but with nothing added and nothing left out. No fact, date,
name or quote that the English page does not have.

**Fixed by the tests** (test/systemPages.test.ts): the same `##` sections in the same order;
every LaTeX block, display and inline, byte for byte (`$z$`, never `$z $` or `*z*`); the
same numbers, written the same way (decimal point, digits, not words: "3 semitones" →
"3 semitonos", not "tres"); the same citations `[1, 5]`; the reference list's numbers, links,
years and pages. Bibliographic entries stay as published (titles in their language); only
the notes in parentheses after an entry are translated.

**Marks** (counted by the tests): "needs checking" → **por comprobar**; "unverified" →
**sin verificar**; "*Hypothesis:*" → **"*Hipótesis:*"**. "To be filled in after listening
tests" → "Por completar tras las pruebas de escucha".

**Headings**

| English | Spanish |
|---|---|
| In plain words | En pocas palabras |
| Equations | Ecuaciones |
| The parameter you control | El parámetro que controlas |
| Properties | Propiedades |
| History | Historia |
| In chaotic_sound | En chaotic_sound |
| Sound notes | Notas de sonido |
| References | Referencias |
| dysts vs. the original / compared with the original | dysts frente al original |
| What you hear / Knob range / Pitch drift / How chaotic it is | Lo que oyes / Recorrido de la perilla / Deriva de la altura / Cuán caótico es |
| Periodic windows / Where the range starts / Where it stops | Ventanas periódicas / Dónde empieza el recorrido / Dónde termina |
| Level / Tuning / Coupling / Chaos box | Nivel / Afinación / Acoplamiento / Módulo Caos |
| Symmetry / Dissipation / Equilibria / Boundedness / Attractor / Dimension | Simetría / Disipación / Equilibrios / Acotación / Atractor / Dimensión |

**Terms**

| English | Spanish |
|---|---|
| pulsating star; stellar pulsation | estrella pulsante; pulsación estelar |
| parcel (of fluid, of gas) | parcela (de fluido, de gas) |
| convection; convection rolls | convección; rollos de convección |
| double convection; magnetoconvection | convección doble; magnetoconvección |
| stratified layer | capa estratificada |
| torus; torus bifurcation | toro; bifurcación de toro |
| jerk; jerk equation | jerk (la derivada de la aceleración); ecuación jerk |
| dynamo; geomagnetic reversal | dinamo; inversión geomagnética |
| double scroll | doble espiral |
| forced oscillator; forcing | oscilador forzado; forzamiento |
| damping | amortiguación |
| limit cycle; fixed point; equilibrium | ciclo límite; punto fijo; equilibrio |
| saddle; saddle-focus; node | silla; silla-foco; nodo |
| homoclinic orbit; heteroclinic | órbita homoclínica; heteroclínica |
| Hopf bifurcation; pitchfork | bifurcación de Hopf; bifurcación de horquilla |
| period doubling; cascade | duplicación de período; cascada |
| boundary crisis; basin (of attraction) | crisis de frontera; cuenca (de atracción) |
| transient | transitorio |
| stretching and folding | estiramiento y plegado |
| sensitive dependence on initial conditions | dependencia sensible de las condiciones iniciales |
| phase space; trajectory; flow | espacio de fases; trayectoria; flujo |
| phase coherence | coherencia de fase |
| spectral peak; prominence; peak centroid | pico espectral; prominencia; centroide del pico |
| time scale; time unit | escala de tiempo; unidad de tiempo |
| semitone; cent; octave; undertone | semitono; cent; octava; subarmónico |
| DC blocker | bloqueador de continua |
| RMS level; robust peak | nivel RMS; pico robusto |
| piecewise linear | lineal a trozos |
| dimensionless | adimensional |
| analog computer | computadora analógica |
| normal form | forma normal |

Chosen while translating the pages:

| English | Spanish | Note |
|---|---|---|
| height (of a parcel, a bead, a point) | elevación | "altura" is pitch; Aizawa's page says "altura musical" where both meet |
| swing, bob; rock | oscilación, vaivén; mecerse, balanceo | |
| lap, loop (of an orbit) | vuelta | as in the lessons |
| eigenvalue | autovalor | |
| screening | cribado | |
| safety resets | reinicios de seguridad | |
| hostile / foreign drive | guía hostil / ajena | the Drive input is "Guía" |
| twins | gemelos | as the exhibit's "Soltar gemelos" |
| robust crest factor | factor de cresta robusto | |
| breadboard | placa de pruebas | |
| attractor-merging crisis | crisis de fusión de atractores | |
| horseshoe | herradura | |
| For a musician: | Para quien hace música: | not gendered |
| in step (a face's state, ADR 0041) | a compás | "llevar el compás"; the plan's verb "acompasarse" |
| copying (the lamp, ADR 0041) | COPIA (copia) | |
| free (not in step) | libre | |
| silent (amplitude death) | en silencio | |
| amplitude death | muerte de amplitud | |
| Arnold tongue | lengua de Arnold | |
| partner (the other voice of a loop) | pareja | |
| beating | batido | |
| give way | ceder | "¿Quién cede?" |
| tug of war | tira y afloja | |
| the app | la aplicación | |
| the default | el valor por defecto | |

Numbers keep the decimal point, and thousands take a narrow no-break space (`60 000`).
A percent sign follows a no-break space: `70 %`.

"Computadora" is used only for historical machines and searches (the LGP-30, a
computer-assisted proof, "Búsqueda por computadora"), where Spanish has no neutral
alternative; elsewhere "informático" ("modelo informático", "fallo informático").
