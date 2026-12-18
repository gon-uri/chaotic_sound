# Spanish glossary

The words the Spanish version of the app uses, so that every screen, lesson and preset says
the same thing the same way (ADR 0030). Change a word here first, then everywhere it is used
(`grep` the `*.es.ts` files).

## Register

- Neutral international Spanish: words understood the same way in Spain and in Latin
  America. Avoid regional words (no "ordenador" or "computadora": say "el teclado"; no
  "darse vuelta": say "invertirse").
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
| Lessons | Lecciones | |
| Learn more | Saber más | |
| Atlas | Atlas | |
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

## Coupling

| English | Spanish | Note |
|---|---|---|
| Coupling | Acoplamiento | |
| Drive (input) | Guía | |
| Variable | Variable | |
| leader / follower | líder / seguidor | |
| lock, locked | enganche, enganchado | the lamp says ENGANCHE |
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
| initial condition, starting point | condición inicial, punto de partida |
| noise | ruido |

## Preset tags

para empezar, para tocar, generativo, voz, acorde, drone, ritmo, movimiento, efectos,
estéreo, ciencia.
