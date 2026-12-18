<!-- Draft written by an AI agent; facts need human review before publishing. History checked against sources on 2026-12-18 (docs/systems/sources-check.md). Last updated: 2026-12-18 -->

# Sistema de Rössler

> Una receta de caos deliberadamente mínima: una espiral lenta hacia fuera, un salto repentino, una caída de vuelta al centro y un tono que casi se repite, pero nunca del todo.

## En pocas palabras

Imagina una canica que da vueltas en un plato que la empuja suavemente hacia fuera, de modo que cada vuelta es un poco más ancha que la anterior. Cuando una vuelta se abre lo suficiente, un tercer ingrediente levanta la canica, la hace pasar por encima y la deja caer cerca del centro, y la espiral lenta vuelve a empezar. El punto de aterrizaje nunca es exactamente el mismo, así que la siguiente tanda de vueltas tampoco lo es. La espiral separa trayectorias vecinas y el salto pliega la banda estirada sobre sí misma, como una máquina de estirar caramelo trabaja la masa.

Para quien hace música, lo esencial es que cada vuelta dura casi lo mismo. Una vuelta es un ciclo de la forma de onda y, según nuestras mediciones, este es el sistema con la altura más clara de la aplicación. Lo que varía es el tamaño de cada vuelta. Por eso esperamos que el caos suene menos a ruido y más a una respiración irregular sobre una nota clara (falta confirmarlo escuchando).

## Ecuaciones

$$
\begin{aligned}
\dot{x} &= -y - z\\
\dot{y} &= x + a\,y\\
\dot{z} &= b + z\,(x - c)
\end{aligned}
$$

- $x$ e $y$ son la pareja que gira. Con $z = 0$ forman un oscilador que da aproximadamente una vuelta cada $2\pi$ unidades de tiempo mientras se abre lentamente en espiral.
- $z$ actúa como un interruptor. Se mantiene cerca de cero durante la mayor parte de cada vuelta y dispara un pico breve y alto cuando $x$ sube por encima de $c$. El pico devuelve la órbita hacia el centro, a través del término $-z$ de $\dot x$.
- $a = 0.2$ fija la rapidez con que se abre la espiral.
- $b = 0.2$ es un pequeño aporte constante a $z$, que mantiene $z$ positiva.
- $c = 5.7$ es el umbral de disparo. Es el parámetro que controla la perilla; el valor por defecto de la aplicación es 6.5625 (ver "En chaotic_sound").

Hay un solo término no lineal, $zx$; el sistema de Lorenz tiene dos.

**dysts frente al original.** dysts usa la forma de Rössler con $a = b = 0.2$ y $c = 5.7$, y cita su carta de 1976 [1, 19]. Son los valores que el propio Rössler da cuando recuerda cómo encontró el sistema [3, 5]. Trabajos posteriores usan a menudo otros valores (el artículo de Scholarpedia, por ejemplo, usa $a = 0.432$, $b = 2$, $c = 4$ [5]). Aunque el modelo se inspiró en la química, $x$ e $y$ toman valores negativos, así que no son concentraciones: es un prototipo abstracto.

## El parámetro que controlas: $c$

$c$ fija cuánto puede crecer la espiral antes de que salte el interruptor, así que al subirlo las vueltas son más grandes y los picos de $z$ más altos. Con $a = b = 0.2$, aumentar $c$ da la ruta al caos por duplicación de período de los libros de texto [15, 18]:

| $c$ | Qué ocurre ($a = b = 0.2$) |
|---|---|
| por debajo de ≈ 2.83 | Un único lazo simple (período 1), p. ej. $c = 2.5$. |
| ≈ 2.8324 | Primera duplicación de período, demostrada con ayuda de computadora [15]. Dos vueltas que se alternan (p. ej. $c = 3.5$). |
| ≈ 3.8374 | Segunda duplicación de período (período 4, p. ej. $c = 4$), también demostrada en [15]. |
| ≈ 4.1 | Período 8, y luego duplicaciones cada vez más rápidas. |
| ≈ 4.2 | La cascada se acumula. El caos aparece primero en 4 y después en 2 bandas separadas, que se funden en una sola banda en $c \approx 4.5$. |
| ≈ 5.19–5.5 | Ventana de período 3: período 3, luego duplicaciones a 6 y 12, y otra vez caos. |
| 5.7 | El valor clásico de Rössler. |
| ≈ 8.1 y más | Algunas vueltas pequeñas dejan de rodear el centro: el atractor se vuelve en parte de tipo "embudo". |

Los dos primeros valores de duplicación vienen de la literatura [15]. Los demás salen de nuestras propias simulaciones, no de una tabla publicada. El patrón de duplicaciones, fusiones de bandas y ventanas es el mismo que se conoce en los mapas de una sola joroba, como el mapa logístico. Si se corta el atractor con un plano y se representa cada cruce frente al siguiente, los puntos caen cerca de una única curva con joroba [5, 20].

## Propiedades

- **Atractor:** una sola banda estirada, plegada y vuelta a apoyar sobre sí misma, no las dos alas de Lorenz [5]. Es extremadamente delgada. Su dimensión de Kaplan–Yorke es de unos 2.01 (2.013 a partir de los exponentes de abajo; dysts da 2.015), así que es casi una superficie.
- **Equilibrios:** hay dos, en $(a z_\pm,\ -z_\pm,\ z_\pm)$ con $z_\pm = \big(c \pm \sqrt{c^2 - 4ab}\big)/(2a)$.
  - El interior, en aproximadamente $(0.007, -0.035, 0.035)$, es el centro de la espiral. Es una silla-foco con autovalores de aproximadamente $0.097 \pm 0.995i$ y $-5.69$.
  - El exterior, en aproximadamente $(5.69, -28.5, 28.5)$, queda muy lejos del atractor.
- **Simetría:** ninguna, así que no hay un lóbulo espejo.
- **Disipación:** la divergencia es $a + x - c$, que varía a lo largo de la órbita. Su promedio es de unos $-5.32$ por unidad de tiempo, la suma de los exponentes de Lyapunov.
- **Exponentes de Lyapunov:**
  - Este proyecto mide $\lambda \approx 0.071$ en $c = 5.7$ (cuatro corridas de 60 000 unidades de tiempo cada una).
  - Kuptsov y Kuznetsov dan $(0.072,\ \approx 0,\ -5.394)$ [16]. Nuestro propio cálculo del espectro coincide.
  - dysts indica $\lambda_{\max} \approx 0.15$, aproximadamente el doble que las otras estimaciones, pero su propia estimación del espectro empieza en 0.076 [19].
  - Por vuelta, $\lambda P \approx 0.4$, así que las trayectorias cercanas se separan aproximadamente ×1.5 por vuelta. En Lorenz es de unos 0.7 por lazo (0.6–0.7 en todo su recorrido).
- **Coherencia de fase:**
  - En el valor clásico $c = 5.7$, y también en el valor por defecto de la aplicación, $c = 6.5625$, el movimiento en $x$–$y$ gira siempre en el mismo sentido alrededor del equilibrio interior. El ángulo alrededor de ese centro es, por tanto, una buena fase y crece de manera casi uniforme, lo que da un pico espectral nítido sobre una base ancha.
  - El grupo de Santa Cruz estudió los espectros de este sistema en 1980 [9] y llamó a esta propiedad "coherencia de fase" en un artículo complementario [10]. Eso convirtió a Rössler en el modelo de referencia para la sincronización de fase: dos osciladores de Rössler acoplados pueden enganchar sus fases mientras sus amplitudes siguen siendo caóticas [11].
  - Si los lazos pequeños empiezan a no rodear el centro, el atractor se convierte en un "embudo" no coherente: se pierde la coherencia de fase y el pico se ensancha [10]. El mismo artículo de Santa Cruz le dio el nombre de embudo y llegó a él subiendo $a$: con $b = 0.4$ y $c = 8.5$, el atractor toma la forma de embudo a partir de aproximadamente $a = 0.18$ [10]. Estos atractores no coherentes son más difíciles de sincronizar en fase [13]. En nuestras simulaciones con $a = b = 0.2$, un pequeño porcentaje de las vueltas ya no rodea el centro a partir de $c \approx 8.1$.
- **Acotación y rigor:**
  - $z$ nunca se vuelve negativa, ya que $\dot z = b > 0$ en $z = 0$.
  - El atractor está acotado, pero algunos puntos de partida y valores de los parámetros mandan las órbitas al infinito [17].
  - Una demostración asistida por computadora muestra que el sistema clásico contiene dinámica simbólica caótica [14].

## Historia

**Un médico con una computadora analógica.** Otto E. Rössler se graduó en medicina, pero nunca la ejerció [3]. Su primer puesto científico fue en el Instituto Max Planck de Fisiología del Comportamiento en Seewiesen, donde se hizo muy amigo del etólogo Konrad Lorenz (sin parentesco con Edward). Tras un año con el biólogo teórico Robert Rosen, en 1970 se unió al nuevo grupo de Friedrich-Franz Seelig en Tubinga. Su proyecto común era buscar esquemas de reacción que se comportaran como circuitos electrónicos, y para ello Seelig compró una computadora analógica, una Dornier DO 240 [3].

**El desafío de Winfree.** Rössler conocía a Arthur Winfree desde que dio una charla en la Universidad Purdue en 1972. En un congreso de cronobiología en Viena en 1975, le habló de un ciclo límite de tres variables con forma de nudo. Winfree le dijo que aquello sonaba a caos. Acababa de asistir a un congreso sobre caos en Aspen y, unas cuatro semanas después, le envió una gran carpeta de artículos, entre ellos el de Lorenz de 1963, con un pedido explícito: encontrar una versión química del atractor de Lorenz [3, 4].

**Los artículos de 1976.** Rössler no encontró un atractor de Lorenz químico, así que se conformó con algo más sencillo [3, 5]. En 1976 publicó un artículo sobre el caos en modelos de reacción simples [2] y, poco después, una carta de dos páginas en *Physics Letters A* con la ecuación que hoy lleva su nombre, con $a = b = 0.2$ y $c = 5.7$ [1, 4, 20]. Recuerda que partió de la imagen de una cuerda enrollada varias veces alrededor de su nariz que se cae y vuelve en un lazo [3, 5]. Sus relatos del paso siguiente difieren: en 2021 cuenta que giraba las perillas de la computadora analógica y luego simplificaba por ensayo y error [3]; en 2006, una simplificación paso a paso de ecuaciones más complicadas, ejecutadas en una lenta computadora de escritorio HP 9820A [5]. Más tarde, para explicar el estiramiento y plegado, recurrió a una máquina de estirar caramelo: Ulrich Parlitz todavía recuerda sus diapositivas de la estiradora de caramelo en un seminario en Gotinga [3]. Un artículo matemático de 2023 llega a decir que el sistema se inspiró en una estiradora de caramelo, y cita el artículo de Rössler de 1983 [6, 20]; los recuerdos del propio Rössler parten, en cambio, de la cuerda [3, 5]. Poco después, Lars Folke Olsen y Hans Degn encontraron caos en una reacción enzimática real [8]. Olsen había conocido a Winfree y a Rössler en el mismo congreso de Viena y pasó unas semanas en el laboratorio de Rössler. De vuelta en Odense, le escribió sobre sus oscilaciones irregulares, y la respuesta fue: "Read Lorenz!" ("¡Lee a Lorenz!") [3].

**El sonido del caos.** Con su esposa, Reimara Waible, Rössler hizo una película en la computadora analógica con el "sonido del caos", un título que juega con "The Sound of Silence" de Simon y Garfunkel. Recuerda que el sonido le resultaba "familiar al oído", y lo tomó como señal de que el caos está cerca de la vida cotidiana [3].

**Nombre y legado.** Rössler atribuye a Norman Packard, Rob Shaw, Jim Crutchfield y Doyne Farmer, de Santa Cruz, la invención del nombre "atractor de Rössler" [3]; su artículo de 1980 sobre sus espectros de potencia ya lo usa [9]. En 1979 usó un sistema de cuatro variables para presentar el hipercaos, un caos con dos exponentes de Lyapunov positivos [5, 7]. El sistema de 1976 llegó a ser un ejemplo de libro de texto de la duplicación de período [15, 18], el caballo de batalla de la sincronización de fase [11] y un banco de pruebas para las demostraciones asistidas por computadora [14, 15].

## En chaotic_sound

Los números están en las unidades de tiempo propias del sistema.

- **La perilla** recorre $c$ de 4.2375 a 8.8151. El valor por defecto, 6.5625, está en 0.51 de la perilla. Según las reglas de recorrido del proyecto, el valor por defecto es el valor caótico más cercano al centro del recorrido, y sus vecinos más próximos a ambos lados también deben ser caóticos, de modo que nunca queda en el borde de una ventana periódica. El 5.7 clásico de Rössler, el valor que usa dysts, queda ahora en 0.32 de la perilla y se conserva solo como referencia.
- **Cuán caótico es.** El proyecto considera caótico un punto cuando $\lambda P > 0.05$, donde $P = 5.8556$ es la duración de una vuelta medida en $c = 5.7$. Según esa prueba, el 78% de los 130 puntos de la tabla del recorrido son caóticos, incluidos los dos extremos. En el valor por defecto $\lambda \approx 0.085$, así que las trayectorias cercanas se separan aproximadamente ×1.65 por vuelta ($\lambda P \approx 0.5$), algo más rápido que en 5.7. El caos es más suave abajo ($\lambda P \approx 0.1$ en 4.24, aproximadamente ×1.1 por vuelta) y más fuerte cerca de arriba (unos 0.5–0.6).
- **Afinación.** La aplicación afina a partir de $x$, la variable con el pico espectral más nítido. Su prominencia (la parte de su potencia que está en ese pico) es 0.79 en el valor por defecto y nunca baja de 0.48 en todo el recorrido, muy por encima del mínimo del proyecto, 0.15. El período se mide como el *centroide del pico*: la frecuencia media del pico espectral ponderada por la potencia (dentro de ±10% de él), que es más estable que elegir la frecuencia más fuerte. En el valor por defecto $P = 5.8864$ unidades de tiempo; dysts indica 5.9086, un 0.4% más largo. Para tocar $f_0$, el motor avanza $k = P \cdot f_0$ unidades de tiempo por segundo, unas 2 590 para A4 = 440 Hz.
- **Un período casi fijo.** En todo el recorrido, $P$ solo se mueve entre 5.743 y 5.940: un 3.4%, unos 58 cents, algo más de medio semitono. Nunca cambia más de un 1.9% entre puntos vecinos de la tabla, así que la tabla de Nota fija es suave. Los períodos más cortos aparecen dentro de la ventana de período 5 (ver abajo); si se cuentan solo los puntos caóticos, el rango es 5.787–5.940 (45 cents). Una razón probable de esta estabilidad es que la velocidad de giro viene del oscilador $x$–$y$, que no contiene $c$. Con Nota fija activada, el motor sigue la tabla y la nota no se mueve. Con Nota fija desactivada, la nota deriva como mucho desde unos 16 cents por debajo (cerca de arriba) hasta 43 cents por encima (en la ventana de período 5). En ambos casos esperamos que la perilla cambie sobre todo el color y la aspereza del sonido, no su altura (falta confirmarlo escuchando).
- **Ventanas periódicas.** Once puntos dentro del recorrido no son caóticos ($\lambda P < 0.05$ en la tabla de 130 puntos, separados unos 0.036 entre sí). Tres son tramos lo bastante anchos como para encontrarlos con facilidad (número de vueltas según nuestras propias simulaciones):
  - $c \approx 5.20$–5.49 (perilla 0.21–0.27): la ventana de período 3 de la tabla de arriba. El movimiento se repite cada 3 vueltas, y se duplica a 6 y luego a 12 vueltas hacia el extremo superior de la ventana.
  - $c \approx 6.67$–6.78 (perilla 0.53–0.55): una ventana de período 4 (8 vueltas en su extremo superior). Está justo por encima del valor por defecto, así que subiendo $c$ desde allí se llega a ella enseguida.
  - $c \approx 7.89$–8.10 (perilla 0.80–0.84): una ventana de período 5 (10 vueltas en su extremo superior).

  Los otros ocho son puntos aislados de la tabla, en $c \approx$ 4.38, 4.70, 5.67, 5.99, 7.06, 7.35, 7.53 y 7.74, así que cada uno mide menos de unos 0.07 en $c$ (menos del 1.6% de la perilla). En la mayoría, nuestras simulaciones encuentran un ciclo que se repite exactamente al cabo de 5 a 9 vueltas (por ejemplo, 5 vueltas en 4.70 y 5.99, 7 en 7.06 y 7.53). El de 5.67 queda justo por debajo del valor clásico 5.7.

  **Lo que una ventana le hace al sonido.** Un ciclo de $n$ vueltas se repite exactamente, así que esperamos que la respiración irregular se detenga y el tono se vuelva estable. El ciclo también añade líneas espectrales en múltiplos de $f_0/n$. En nuestros espectros de $x$, la línea nueva más fuerte queda justo por debajo de la nota: $2f_0/3$, una quinta por debajo, en la ventana de período 3, donde es débil (menos de una décima de la potencia de la nota); $3f_0/4$, una cuarta por debajo, en la ventana de período 4 (aproximadamente una cuarta parte); y $4f_0/5$, una tercera mayor por debajo, en la ventana de período 5 (aproximadamente un tercio). Nota fija mantiene la nota misma en $f_0$ a través de todas las ventanas. Esperamos que las ventanas de un solo punto se oigan solo cuando la perilla se detiene sobre ellas.
- **Niveles.** $x$ e $y$ suenan al nivel normal de la aplicación. $z$ es un tren de picos altos: su pico robusto (el percentil 99.9) es unas 8 veces su desviación estándar en el valor por defecto, desde unas 6 abajo hasta 11 arriba. El motor limita la ganancia de cada módulo según ese pico para que no sature, así que $z$ suena unos 8 dB más bajo que $x$ en el valor por defecto (unos 5 dB abajo, 11 dB arriba).
- **Por qué el recorrido termina donde termina.**
  - *Abajo, 4.2375: donde empieza el caos.* El barrido del laboratorio empieza en $c = 3$ y no encontró nada inseguro por debajo del recorrido. Desde 3 hasta unos 4.2, el sistema atraviesa la cascada de duplicaciones de período (un lazo, y luego ciclos de 2, 4, 8 y 16 vueltas), que es acotada, estable y de altura clara, pero periódica. El proyecto quiere que los dos extremos de la perilla sean caóticos, así que el recorrido empieza en el primer valor caótico del barrido, 4.2375, justo después del punto donde se acumula la cascada. Este extremo lo fija solo la regla del caos, no un problema de seguridad.
  - *Arriba, 8.8151: donde la altura saltaría.* El barrido grueso (valores separados 0.0375) vio que el período medido saltaba un 24% en $c \approx 8.96$. La pasada más fina de la tabla (130 puntos, separados unos 0.036) encontró un salto del 19% ya en 8.852 y llevó el extremo al punto de la tabla inmediatamente inferior. Un salto de ese tamaño, unos 3 semitonos, haría fallar a Nota fija. Nuestra propia comprobación sugiere por qué ocurre: en $c \approx 8.85$ el movimiento se engancha en un ciclo de cinco vueltas en el que una de cada cinco es un lazo pequeño que no rodea el centro (el comportamiento de embudo descrito en Propiedades). Ese ciclo tiene dos líneas espectrales casi igual de fuertes, una a la frecuencia de las vueltas y otra cuyo período es aproximadamente un 19% más largo, y la medición cae en la más larga. Incluso antes de ese punto, desde justo por encima de la ventana de período 5 ($c \approx 8.14$), alrededor del 4–10% de las vueltas no rodean el centro. Por eso el extremo superior del recorrido es en parte de tipo embudo, y allí la prominencia de $x$ cae a unos 0.5.
- **La ruta (Recorrido: Ruta).** Un segundo recorrido de la caja da a la perilla otro tramo de $c$, de 2.5 hasta el 5.7 del propio Rössler, donde la órbita recorre la cascada de duplicaciones de período que el recorrido caótico deja fuera. La perilla está deformada para que los hitos caigan en los mismos lugares en todo sistema con ruta: una vuelta hasta 0.25 ($c \approx 2.83$; el valor de la primera duplicación demostrado con ayuda de computadora es 2.8324 [15]), dos vueltas hasta 0.5 ($c \approx 3.84$), cuatro hasta 0.625 ($c \approx 4.13$), luego 8, 16 y más hasta el caos en 0.75 ($c \approx 4.21$), y la ventana de período 3 de 0.851 a 0.899 ($c \approx 5.19$–5.38). En nuestras propias mediciones (tonalidad 0, $x$) cada duplicación suma una línea bajo la nota: $f_0/2$ unos 17 dB por debajo con dos vueltas, $f_0/4$ unos 41 dB por debajo con cuatro. En la ventana esas líneas desaparecen y $f_0/3$, unos 20 dB bajo la nota, ocupa su lugar. El caos justo después de 0.75 es suave: en 0.8 cerca del 88% de la potencia sigue en esas líneas (medición nuestra), así que suena como un soplo de ruido alrededor de una nota firme. La nota se mantiene a menos de 5 cents de $f_0$ en todo el tramo.

## Notas de sonido

Por completar tras las pruebas de escucha (fase 1).

Hipótesis (pendientes de poner a prueba):

- $x$ debería ser el módulo con la altura más clara: un tono casi puro cuyo volumen respira de forma irregular, en lugar de uno que sisea. Las razones son su pico muy nítido (prominencia ≈ 0.79 en el valor por defecto, por encima de 0.9 cerca del extremo inferior del recorrido) y su caos lento ($\lambda P \approx 0.5$ en el valor por defecto).
- $z$, si se expone, debería sonar zumbante y brillante a la misma altura, ya que es un tren de picos estrechos. También debería sonar más bajo que $x$ (unos 8 dB en el valor por defecto), porque sus picos altos fijan su límite de nivel.
- Subir $c$ debería volver el tono más áspero con poco cambio de altura, desde casi estable abajo ($\lambda P \approx 0.1$) hasta lo más áspero cerca de arriba. En las tres ventanas anchas (5.20–5.49, 6.67–6.78 y 7.89–8.10) el tono debería volverse estable, con una línea añadida una quinta, una cuarta o una tercera mayor por debajo de la nota, respectivamente; las dos últimas pueden oírse con claridad. Por encima de $c \approx 8.14$, donde algunas vueltas no rodean el centro, la altura puede sonar algo menos limpia.

## Referencias

1. Rössler, O. E. (1976). An equation for continuous chaos. *Physics Letters A*, 57(5), 397–398. https://doi.org/10.1016/0375-9601(76)90101-8
2. Rössler, O. E. (1976). Chaotic behavior in simple reaction systems. *Zeitschrift für Naturforschung A*, 31(3–4), 259–264. https://doi.org/10.1515/zna-1976-3-408
3. Letellier, C., Abraham, R., Shepelyansky, D. L., Rössler, O. E., et al. (2021). Some elements for a history of the dynamical systems theory. *Chaos*, 31(5), 053110. La sección IV, "My Dance with Chaos", es de O. E. Rössler; la sección XII es de U. Parlitz. https://doi.org/10.1063/5.0047851
4. Letellier, C., & Messager, V. (2010). Influences on Otto E. Rössler's earliest paper on chaos. *International Journal of Bifurcation and Chaos*, 20(11), 3585–3616. https://doi.org/10.1142/S0218127410027854
5. Letellier, C., & Rössler, O. E. (2006). Rössler attractor. *Scholarpedia*, 1(10), 1721. Incluye los recuerdos del propio Rössler. https://doi.org/10.4249/scholarpedia.1721
6. Rössler, O. E. (1983). The chaotic hierarchy. *Zeitschrift für Naturforschung A*, 38(7), 788–801. https://doi.org/10.1515/zna-1983-0714 (solo ficha de catálogo)
7. Rössler, O. E. (1979). An equation for hyperchaos. *Physics Letters A*, 71(2–3), 155–157. https://doi.org/10.1016/0375-9601(79)90150-6
8. Olsen, L. F., & Degn, H. (1977). Chaos in an enzyme reaction. *Nature*, 267, 177–178. https://doi.org/10.1038/267177a0
9. Crutchfield, J. P., Farmer, J. D., Packard, N. H., Shaw, R. S., Jones, G., & Donnelly, R. J. (1980). Power spectral analysis of a dynamical system. *Physics Letters A*, 76(1), 1–4. https://doi.org/10.1016/0375-9601(80)90130-9
10. Farmer, J. D., Crutchfield, J. P., Froehling, H., Packard, N. H., & Shaw, R. S. (1980). Power spectra and mixing properties of strange attractors. *Annals of the New York Academy of Sciences*, 357, 453–471. https://doi.org/10.1111/j.1749-6632.1980.tb29710.x
11. Rosenblum, M. G., Pikovsky, A. S., & Kurths, J. (1996). Phase synchronization of chaotic oscillators. *Physical Review Letters*, 76(11), 1804–1807. https://doi.org/10.1103/PhysRevLett.76.1804
12. Pikovsky, A., Rosenblum, M., & Kurths, J. (2001). *Synchronization: A Universal Concept in Nonlinear Sciences*. Cambridge University Press. https://doi.org/10.1017/CBO9780511755743
13. Osipov, G. V., Hu, B., Zhou, C., Ivanchenko, M. V., & Kurths, J. (2003). Three types of transitions to phase synchronization in coupled chaotic oscillators. *Physical Review Letters*, 91(2), 024101. https://doi.org/10.1103/PhysRevLett.91.024101
14. Zgliczyński, P. (1997). Computer assisted proof of chaos in the Rössler equations and in the Hénon map. *Nonlinearity*, 10(1), 243–252. https://doi.org/10.1088/0951-7715/10/1/016
15. Wilczak, D., & Zgliczyński, P. (2009). Period doubling in the Rössler system—a computer assisted proof. *Foundations of Computational Mathematics*, 9(5), 611–649. https://doi.org/10.1007/s10208-009-9040-x (preprint: arXiv:0712.1123)
16. Kuptsov, P. V., & Kuznetsov, S. P. (2018). Lyapunov analysis of strange pseudohyperbolic attractors: angles between tangent subspaces, local volume expansion and contraction. *Regular and Chaotic Dynamics*, 23(7–8), 908–932. https://doi.org/10.1134/S1560354718070079
17. Barrio, R., Blesa, F., & Serrano, S. (2014). Unbounded dynamics in dissipative flows: Rössler model. *Chaos*, 24(2), 024407. https://doi.org/10.1063/1.4871712
18. Strogatz, S. H. (2024). *Nonlinear Dynamics and Chaos* (3rd ed.). CRC Press. https://doi.org/10.1201/9780429398490
19. Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. arXiv:2110.05266. Código y metadatos: https://github.com/GilpinLab/dysts
20. Igra, E. (2023/2024). One dimensional dynamics and the Rössler attractor. arXiv:2312.13840. https://arxiv.org/abs/2312.13840

## Fuentes

La historia y las atribuciones de esta página se comprobaron en diciembre de 2026 con las obras siguientes. La nota tras cada una dice qué pudimos leer.

- Rössler, O. E. (1976). An equation for continuous chaos. *Physics Letters A*, 57(5), 397–398. https://doi.org/10.1016/0375-9601(76)90101-8 (ficha de catálogo)
- Rössler, O. E. (1976). Chaotic behavior in simple reaction systems. *Zeitschrift für Naturforschung A*, 31(3–4), 259–264. https://doi.org/10.1515/zna-1976-3-408 (ficha de catálogo)
- Letellier, C., Abraham, R., Shepelyansky, D. L., Rössler, O. E., et al. (2021). Some elements for a history of the dynamical systems theory. *Chaos*, 31(5), 053110. https://doi.org/10.1063/5.0047851 (texto completo)
- Letellier, C., & Messager, V. (2010). Influences on Otto E. Rössler's earliest paper on chaos. *International Journal of Bifurcation and Chaos*, 20(11), 3585–3616. https://doi.org/10.1142/S0218127410027854 (resumen)
- Letellier, C., & Rössler, O. E. (2006). Rössler attractor. *Scholarpedia*, 1(10), 1721. https://doi.org/10.4249/scholarpedia.1721 (texto completo)
- Rössler, O. E. (1979). An equation for hyperchaos. *Physics Letters A*, 71(2–3), 155–157. https://doi.org/10.1016/0375-9601(79)90150-6 (ficha de catálogo)
- Olsen, L. F., & Degn, H. (1977). Chaos in an enzyme reaction. *Nature*, 267, 177–178. https://doi.org/10.1038/267177a0 (ficha de catálogo)
- Crutchfield, J. P., Farmer, J. D., Packard, N. H., Shaw, R. S., Jones, G., & Donnelly, R. J. (1980). Power spectral analysis of a dynamical system. *Physics Letters A*, 76(1), 1–4. https://doi.org/10.1016/0375-9601(80)90130-9 (texto completo)
- Farmer, J. D., Crutchfield, J. P., Froehling, H., Packard, N. H., & Shaw, R. S. (1980). Power spectra and mixing properties of strange attractors. *Annals of the New York Academy of Sciences*, 357, 453–471. https://doi.org/10.1111/j.1749-6632.1980.tb29710.x (texto completo)
- Rosenblum, M. G., Pikovsky, A. S., & Kurths, J. (1996). Phase synchronization of chaotic oscillators. *Physical Review Letters*, 76(11), 1804–1807. https://doi.org/10.1103/PhysRevLett.76.1804 (resumen)
- Osipov, G. V., Hu, B., Zhou, C., Ivanchenko, M. V., & Kurths, J. (2003). Three types of transitions to phase synchronization in coupled chaotic oscillators. *Physical Review Letters*, 91(2), 024101. https://doi.org/10.1103/PhysRevLett.91.024101 (resumen)
- Zgliczyński, P. (1997). Computer assisted proof of chaos in the Rössler equations and in the Hénon map. *Nonlinearity*, 10(1), 243–252. https://doi.org/10.1088/0951-7715/10/1/016 (resumen)
- Wilczak, D., & Zgliczyński, P. (2009). Period doubling in the Rössler system—a computer assisted proof. *Foundations of Computational Mathematics*, 9(5), 611–649. https://doi.org/10.1007/s10208-009-9040-x (texto completo)
- Kuptsov, P. V., & Kuznetsov, S. P. (2018). Lyapunov analysis of strange pseudohyperbolic attractors: angles between tangent subspaces, local volume expansion and contraction. *Regular and Chaotic Dynamics*, 23(7–8), 908–932. https://doi.org/10.1134/S1560354718070079 (texto completo)
- Barrio, R., Blesa, F., & Serrano, S. (2014). Unbounded dynamics in dissipative flows: Rössler model. *Chaos*, 24(2), 024407. https://doi.org/10.1063/1.4871712 (resumen)
- Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. https://github.com/GilpinLab/dysts (fragmento)
- Igra, E. (2023/2024). One dimensional dynamics and the Rössler attractor. arXiv:2312.13840. https://arxiv.org/abs/2312.13840 (texto completo)
