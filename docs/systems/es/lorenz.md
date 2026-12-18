<!-- Draft written by an AI agent; facts need human review before publishing. History checked against sources on 2026-12-18 (docs/systems/sources-check.md). Last updated: 2026-12-18 -->

# Sistema de Lorenz

> Tres ecuaciones breves para un fluido calentado que nunca se repite: el sistema que más a menudo se asocia con el «efecto mariposa».

## En pocas palabras

Imagina una olla con agua que se calienta desde abajo. El agua caliente sube, la fría baja, y el fluido se revuelve en rollos lentos. En 1963 el meteorólogo Edward Lorenz redujo esta imagen a tres números: lo rápido que gira el rollo, cuánto más caliente está el lado que sube que el que baja, y cuánto se aparta de una línea recta la temperatura entre el fondo y la superficie. Con calor suficiente, el rollo nunca se aquieta: gira un rato en un sentido, se invierte, gira en el otro, y nunca hay dos tramos iguales.

Dibujado en 3D, el movimiento traza dos «alas» hechas de bucles. La trayectoria rodea un ala unas cuantas veces, cruza a la otra y sigue adelante. No hay en ella nada aleatorio y, sin embargo, dos puntos de partida separados por un pelo pronto toman caminos completamente distintos. Piensa en alguien que repite una y otra vez un riff corto y, sin previo aviso, pasa a su imagen especular: los bucles marcan un pulso; los cambios no se pueden predecir.

## Ecuaciones

$$
\begin{aligned}
\dot{x} &= \sigma\,(y - x)\\
\dot{y} &= x\,(\rho - z) - y\\
\dot{z} &= x\,y - \beta\,z
\end{aligned}
$$

- $x$ es proporcional a la intensidad del rollo de convección; su signo indica el sentido de giro.
- $y$ es proporcional a la diferencia de temperatura entre el fluido que sube y el que baja.
- $z$ es proporcional a cuánto se aparta de una línea recta el perfil vertical de temperatura.
- $\sigma = 10$: el número de Prandtl (la viscosidad dividida por la difusividad térmica).
- $\rho = 28$: el número de Rayleigh dividido por su valor al comenzar la convección, es decir, cuán fuerte se calienta la capa.
- $\beta = 2.667$: un factor geométrico que fija la relación entre el ancho y el alto de los rollos.

**dysts frente al original.** La forma es exactamente la de Lorenz (1963) [1], que escribía $X, Y, Z$ y $\sigma, r, b$. dysts [18] usa $\beta = 2.667$ en lugar de $8/3 \approx 2.6667$, lo que desplaza apenas los hitos que siguen (el valor de Hopf pasa de 24.737 a 24.739). Conservar solo tres modos de Fourier es una simplificación drástica: el modelo es el paradigma clásico del caos, pero el propio Lorenz advirtió que, dado lo extremo del truncamiento, no cabe esperar que sus soluciones se parezcan a la convección real cuando esta es intensa [1].

## El parámetro que controlas

$\rho$ es la perilla del calor. Estos son los hitos clásicos para $\sigma = 10$, $\beta = 8/3$ [3, 7, 13]:

| $\rho$ | Qué ocurre |
|---|---|
| $< 1$ | El fluido permanece quieto: todas las trayectorias van al origen. |
| $1$ | Empieza la convección (bifurcación de horquilla): aparecen dos rollos estacionarios $C^\pm$, y son estables. |
| $\approx 13.93$ | Una «explosión homoclínica» crea un conjunto caótico que no atrae: las trayectorias vagan de forma caótica y luego se asientan en un rollo estacionario (caos transitorio). |
| $\approx 24.06$ | Aparece un atractor caótico, que convive con los rollos estacionarios, todavía estables. |
| $\approx 24.74$ | $\rho_H = \sigma(\sigma+\beta+3)/(\sigma-\beta-1)$: los rollos pierden la estabilidad en una bifurcación de Hopf subcrítica; el caos es el único atractor que queda. |
| $24.8$–$69.45$ | El recorrido de la perilla de chaotic_sound, que termina justo antes de la ventana de 69.72. Su valor por defecto, 48.03, está cerca del centro; el valor clásico de Lorenz, 28, queda cerca del extremo inferior. |
| $69.72$–$69.84$, $71.41$–$71.52$ | Dos de las muchas ventanas periódicas finas (órbitas estables de período 8 y 4 en términos simbólicos) [13]. |
| $\approx 99.5$–$100.8$, $\approx 146$–$166$ | Ventanas periódicas más anchas, con cascadas de duplicación de período en sus bordes inferiores [3, 13]. |
| por encima de $\approx 229$ | Las tablas publicadas registran una órbita periódica estable en todo el tramo, hasta $\rho = 10\,000$ [13]. |

Por encima de 24.74 el caos es la regla, pero hay muchas ventanas periódicas dispersas entre él, la mayoría extremadamente finas [13]. Subir $\rho$ también agranda el atractor (los centros de las alas están en $z = \rho - 1$) y acelera los bucles.

## Propiedades

- **Atractor:** un atractor extraño de dos lóbulos; dimensión de Kaplan–Yorke ≈ 2.06 (Sprott [10]; dysts da 2.08), dimensión de correlación ≈ 2.05 [11]. El problema 14 de Smale [9] preguntaba si las ecuaciones se comportan de verdad como el «atractor geométrico de Lorenz» idealizado y tienen, por tanto, un auténtico atractor extraño. La demostración asistida por computadora de Warwick Tucker, publicada completa en 2002 para los parámetros clásicos ($\sigma = 10$, $\beta = 8/3$, $\rho = 28$), respondió que sí y mostró que el atractor sobrevive a pequeños cambios en las ecuaciones [8].
- **Equilibrios:** el origen (una silla) y $C^\pm = (\pm\sqrt{\beta(\rho-1)},\ \pm\sqrt{\beta(\rho-1)},\ \rho-1)$, que en $\rho = 28$ son sillas-foco inestables que giran a ≈ 10.2 rad por unidad de tiempo.
- **Simetría:** $(x,y,z)\mapsto(-x,-y,z)$; el atractor en su conjunto es simétrico.
- **Disipación:** divergencia constante $-(\sigma+1+\beta) \approx -13.67$: los volúmenes se contraen alrededor de un millón de veces por unidad de tiempo, así que los transitorios se apagan enseguida.
- **Exponentes de Lyapunov:** $(0.906,\ 0,\ -14.57)$ (Sprott [10]); dysts estima $(1.09,\ 0.03,\ -14.9)$ y, por separado, $\lambda_{\max} \approx 0.892$.
- **Coherencia de fase:** mixta, y eso importa para la altura. Los saltos aleatorios de un ala a otra emborronan los espectros de $x$ y de $y$; $z$ sube y baja una vez por bucle en cualquiera de las dos alas, así que su pico es mucho más nítido. Pikovsky y sus colaboradores compararon Lorenz con el sistema de Rössler, más coherente, y definieron una fase a partir de la proyección $(\sqrt{x^2+y^2},\, z)$ [12].
- **Acotación:** todas las trayectorias entran en un elipsoide acotado [1], así que la integración es segura. Sobre el atractor, $z$ se mantiene positiva (media ≈ 23.5 en $\rho = 28$).

## Historia

Edward Norton Lorenz (1917–2008) fue meteorólogo en el MIT [23]. A fines de la década de 1950 hacía funcionar un modelo del tiempo de 12 variables en una Royal McBee LGP-30, una computadora de válvulas de vacío del tamaño de un escritorio [6, 22]. Un día reanudó una simulación a partir de una impresión que mostraba tres decimales, mientras que la máquina guardaba seis (0.506 en lugar de 0.506127, según el relato habitual [23]). Al cabo de unos dos meses simulados, la nueva simulación no se parecía en nada a la anterior [6, 22]. El episodio suele fecharse en 1961, pero Lorenz describió el efecto en un simposio en Tokio en noviembre de 1960 [6], y una historia de 2024 sitúa la simulación en 1959 [22].

En busca de un sistema más sencillo con este comportamiento, en 1961 Lorenz examinó un modelo de convección de siete modos de su colega Barry Saltzman [2, 22]. En una solución que se negaba a asentarse, cuatro de las siete variables pronto se volvían muy pequeñas; Lorenz se quedó con las otras tres [1, 22]. *Deterministic Nonperiodic Flow* (1963) [1] mostró la sensibilidad a cambios mínimos en el punto de partida, un movimiento sobre un conjunto delgado formado por infinitas capas y un sencillo mapa unidimensional que enlaza los máximos sucesivos de $z$. Su conclusión: en la práctica es imposible predecir un futuro lo bastante lejano. El artículo agradece a Ellen Fetter los cálculos numéricos [1]; antes que ella, Margaret Hamilton, que más tarde dirigiría el equipo que escribió el software de vuelo a bordo del Apolo, había programado la LGP-30 para Lorenz [6].

El reconocimiento tardó en llegar: fuera de la meteorología, el artículo se citó solo tres veces en su primera década [23]. En un artículo de 1963, Lorenz citaba a un meteorólogo sin nombrarlo: si la teoría era correcta, un solo aleteo de una gaviota bastaría para cambiar el curso del tiempo para siempre [4]. La mariposa llegó el 29 de diciembre de 1972, en la reunión de la AAAS en Washington D. C., cuando el organizador de la sesión, el meteorólogo Philip Merilees, eligió el título de la charla de Lorenz: *Predictability: Does the Flap of a Butterfly's Wings in Brazil Set Off a Tornado in Texas?* [5, 23]. Esa charla se apoyaba en el estudio de Lorenz de 1969 sobre flujos con muchas escalas de movimiento [20], no en el modelo de tres variables, una distinción que la versión popular suele pasar por alto [21].

Suele atribuirse al artículo de Li y Yorke de 1975, *Period three implies chaos*, haber dado a la palabra «caos» su sentido matemático [15]; ese mismo año, Haken mostró que las ecuaciones de un láser idealizado de un solo modo son equivalentes a las de Lorenz [16]. En la música, Diana Dabby usó pares de trayectorias de Lorenz cercanas entre sí para generar variaciones de piezas ya existentes [17].

## En chaotic_sound

Los números están en las unidades de tiempo propias del sistema.

- **Lo que oyes:** por defecto, $z$, la variable con la altura más definida. La aplicación busca el pico espectral más fuerte de $z$ y toma su período $P$ en el centro del pico ponderado por la potencia (el «centroide del pico»). Un pico caótico es ancho y lleno de bultos; el centroide promedia los bultos, así que es más estable que el punto más alto por sí solo. $z$ sube y baja una vez por bucle en cualquiera de las dos alas, de modo que su pico destaca (prominencia de 0.30–0.52 en todo el recorrido, 0.43 en el valor por defecto). En $x$ y en $y$ domina el salto lento y aleatorio de un ala a otra, y apenas tienen altura (prominencia de 0.01–0.09). Tu nota se toca con la escala de tiempo $k = P\cdot f_0$: en el valor por defecto $P = 0.549$, así que con A4 = 440 Hz las ecuaciones avanzan unas 241 unidades de tiempo por segundo.
- **Recorrido de la perilla:** $\rho$ de 24.8 a 69.45. El valor por defecto es 48.03, con la perilla en 0.52, cerca del centro, para que puedas girarla en ambos sentidos. El 28 clásico de Lorenz, que también es el valor de dysts, se conserva solo como referencia: la aplicación mide allí su escala de tiempo de referencia (el tiempo medio entre máximos de $z$, 0.752), y la perilla todavía lo alcanza, hacia 0.07. El valor por defecto es el punto caótico más cercano al centro del primer recorrido que eligió la aplicación, 24.8–71.26. Más tarde, una segunda pasada más precisa bajó el techo a 69.45 pero mantuvo el valor por defecto; por eso la perilla queda en 0.52 y no en 0.5. Así que un módulo nuevo no arranca en la famosa imagen de Lorenz: en 48 el atractor es mayor (los centros de las alas están en $z = \rho - 1 = 47$) y sus bucles son más rápidos.
- **Deriva de la altura:** $P$ baja de forma continua a medida que sube $\rho$, de 0.831 en el extremo inferior a 0.4465 en el superior: un factor de 1.86, unos 10.8 semitonos. La curva es suave (los puntos vecinos de la tabla difieren como mucho en un 1.1 %). En $\rho = 28$ vale 0.764; dysts da un período de 1.50, casi el doble (alrededor de una octava más grave). Afinamos con el bucle más rápido de $z$ porque es el que da el pico más claro. Nota fija compensa la deriva, de modo que la nota no se mueve y solo cambia el timbre. Sin ella, el período se queda en el 0.549 del valor por defecto, así que la nota solo es exacta allí: queda unos 7.2 semitonos más grave en el extremo inferior (5.5 más grave en $\rho = 28$) y 3.6 semitonos más aguda en el superior.
- **Cuán caótico es:** en $\rho = 28$ el laboratorio mide $\lambda \approx 0.90$–0.93 por unidad de tiempo (cuatro simulaciones), en línea con dysts (0.892) y Sprott (0.906, para $\beta = 8/3$). En el valor por defecto, $\lambda \approx 1.25$ (los puntos de la tabla que lo rodean se dispersan entre 1.18 y 1.32): las trayectorias cercanas se separan un factor $e$ cada 0.8 unidades de tiempo, alrededor de 1.5 bucles. A lo largo del recorrido, $\lambda$ crece de 0.79 abajo a cerca de 1.4 arriba, pero los bucles se acortan casi al mismo ritmo. Por eso la divergencia por bucle, $\lambda P$, se mantiene entre 0.62 y 0.72 en todos los 130 puntos de la tabla menos uno. La excepción, 0.48 en $\rho \approx 64.56$, está justo al lado de una ventana periódica.
- **Ventanas periódicas:** los 130 puntos de la tabla de la aplicación (separados 0.35) son todos caóticos, así que el catálogo indica un 100 % de caos y ninguna ventana. Las ventanas existen, pero son mucho más finas que esa separación. Hao y sus colaboradores enumeran muchas en este tramo, por ejemplo 58.700–58.715 y 64.895–64.898 [13]; usaron $\beta = 8/3$, y su lista no es exhaustiva y solo empieza en $\rho = 28$. Las comprobaciones puntuales hechas para esta página (pasos de 0.01 en $\rho$, afinados alrededor de cada hallazgo) encontraron cinco ventanas dentro del recorrido: 58.69–58.71, 59.23–59.25, 64.565–64.571, 64.888–64.894 y 67.479–67.481. La primera y la cuarta están a menos de 0.01 de las publicadas. Juntas, las cinco cubren unas 0.06 unidades de un recorrido de 44.6 de ancho, cerca del 0.1 % del giro de la perilla; la más ancha, el 0.05 %. Dentro de una ventana, el movimiento se asienta en un bucle que se repite exactamente al cabo de varias vueltas, así que el espectro se convierte en líneas nítidas, con subarmónicos por debajo de la nota. En cuatro de las cinco, la línea más fuerte cae 3 semitonos o más por debajo de la nota. Nota fija no ve las ventanas (su tabla pasa por encima de ellas sin saltos), así que la escala de tiempo del módulo no cambia. Un barrido las cruza casi al instante: en un barrido de 10 segundos por todo el recorrido, la más ancha dura unos 5 ms, más o menos un ciclo de A3. Así que solo deberías oír una si dejas la perilla quieta dentro de ella (por ejemplo, hacia 0.759, para 58.70).
- **Dónde empieza el recorrido:** la aplicación solo buscó de 24.8 hacia arriba (su intervalo explorado es 24.8–80), así que el extremo inferior de la perilla es simplemente el borde de la búsqueda. Ese borde se fijó a mano justo por encima de $\rho_H \approx 24.74$, el valor en que los rollos estacionarios pierden su estabilidad. Por debajo son estables: de 24.06 a 24.74 conviven con el caos, y por debajo de 24.06 cualquier caos es solo un transitorio que acaba en un rollo. Un módulo llevado hasta allí podría caer en un rollo estacionario, un punto fijo que el bloqueador de continua de la aplicación convierte en silencio. En 24.8 el caos ya está plenamente desarrollado: $\lambda = 0.79$, o 0.66 por bucle.
- **Dónde termina:** en una ventana periódica, 69.72–69.84 (período 8 en los términos simbólicos de [13]). Allí el período medido es un 31 % más largo que justo por debajo (0.584 frente a 0.447): la línea espectral más fuerte salta, y Nota fija daría un tropiezo si intentara seguirla (el límite de la aplicación es un 15 % entre puntos vecinos). El primer barrido (puntos separados 0.23) pasó por encima de esta ventana sin tocarla. Se detuvo en 71.26, justo antes de un salto del 32 % en 71.49, dentro de la siguiente ventana publicada, 71.41–71.52 [13]. Después, la pasada de la tabla, con menos puntos (separados 0.36) pero simulaciones más largas, cayó en un punto en 69.81, dentro de la ventana de 69.72, y bajó el techo al último punto anterior a ella, 69.45.
- **Lo que no lo limitó:** el movimiento se mantiene acotado en todas partes (toda trayectoria queda atrapada dentro de un elipsoide [1]) y es estacionario. Girar la perilla hacia arriba o hacia abajo lleva al mismo sonido (un barrido en ambos sentidos no encontró histéresis). $z$ conserva una altura clara en todo el recorrido: su prominencia es mínima arriba, 0.30, todavía muy por encima del umbral de 0.15. Y $P$ cambia con suavidad (como mucho un 1.1 % entre puntos vecinos, frente al límite del 15 %).
- **Nivel:** la aplicación toca todos los módulos al mismo nivel RMS (0.25), salvo que su pico robusto (el nivel por debajo del cual la señal se mantiene el 99.9 % del tiempo) supere 0.8. Las variables de Lorenz no tienen picos bruscos: sus picos robustos llegan como mucho a 3.0 desviaciones estándar, por debajo de las 3.2 a partir de las cuales actúa ese límite. Así que $x$, $y$ y $z$ suenan todas al nivel estándar.
- **Sin ruta:** Lorenz también tiene una cascada de duplicaciones de período ($\rho$ de unos 314 hasta 215), pero antes una bifurcación que rompe la simetría parte la vuelta simétrica en dos vueltas espejo, y la caja tomaría una de ellas al azar, así que su caja no tiene el selector de Recorrido (exploración nuestra).

## Notas de sonido

Por completar tras las pruebas de escucha (fase 1).

Hipótesis que hay que poner a prueba:

- *Hipótesis:* $z$ debería sonar con una altura clara pero algo inestable, mientras que $x$ e $y$ (prominencia 0.01–0.09) deberían sonar como una textura retumbante, apenas afinada, cuya polaridad se invierte en momentos aleatorios. Puede que $z$ suene un poco menos afinada cerca del extremo superior, donde su prominencia cae a 0.30 (0.47 en el inferior).
- *Hipótesis:* con Nota fija activada, subir $\rho$ debería cambiar el timbre más que la aspereza, ya que la divergencia por ciclo se mantiene cerca de 0.6–0.7 en todo el recorrido. Sin ella, ir de abajo arriba sube la altura unos 11 semitonos (de unos 7 por debajo de la nota del valor por defecto a 3.6 por encima) y multiplica la divergencia por segundo por unos 1.8.
- *Hipótesis:* dejar la perilla quieta dentro de una de las ventanas finas (por ejemplo 58.69–58.71, perilla ≈ 0.759) debería fijar el sonido en un tono estable con subarmónicos, ya que el patrón solo se repite cada pocos bucles. Un barrido debería cruzar las ventanas sin que se oigan.

## Referencias

1. Lorenz, E. N. (1963). Deterministic nonperiodic flow. *Journal of the Atmospheric Sciences*, 20(2), 130–141. https://doi.org/10.1175/1520-0469(1963)020<0130:DNF>2.0.CO;2
2. Saltzman, B. (1962). Finite amplitude free convection as an initial value problem—I. *Journal of the Atmospheric Sciences*, 19(4), 329–341. https://doi.org/10.1175/1520-0469(1962)019<0329:FAFCAA>2.0.CO;2
3. Sparrow, C. (1982). *The Lorenz Equations: Bifurcations, Chaos, and Strange Attractors*. Applied Mathematical Sciences 41. Springer. https://doi.org/10.1007/978-1-4612-5767-7
4. Lorenz, E. N. (1963). The predictability of hydrodynamic flow. *Transactions of the New York Academy of Sciences*, 25(4), 409–432. https://doi.org/10.1111/j.2164-0947.1963.tb01464.x
5. Lorenz, E. N. (1993). *The Essence of Chaos*. University of Washington Press. (El apéndice 1 reproduce la charla de 1972 en la AAAS.)
6. Sokol, J. (2019, May 20). The hidden heroines of chaos. *Quanta Magazine*. https://www.quantamagazine.org/hidden-heroines-of-chaos-ellen-fetter-and-margaret-hamilton-20190520/
7. Strogatz, S. H. (2024). *Nonlinear Dynamics and Chaos* (3rd ed.), ch. 9. Chapman and Hall/CRC. https://doi.org/10.1201/9780429398490
8. Tucker, W. (2002). A rigorous ODE solver and Smale's 14th problem. *Foundations of Computational Mathematics*, 2(1), 53–117. https://doi.org/10.1007/s002080010018
9. Smale, S. (1998). Mathematical problems for the next century. *The Mathematical Intelligencer*, 20(2), 7–15. https://doi.org/10.1007/BF03025291
10. Sprott, J. C. Lyapunov exponent spectrum software (values for the Lorenz attractor). https://sprott.physics.wisc.edu/chaos/lespec.htm
11. Grassberger, P., & Procaccia, I. (1983). Measuring the strangeness of strange attractors. *Physica D*, 9(1–2), 189–208. https://doi.org/10.1016/0167-2789(83)90298-1
12. Pikovsky, A., Rosenblum, M., Osipov, G., & Kurths, J. (1997). Phase synchronization of chaotic oscillators by external driving. *Physica D*, 104(3–4), 219–238. https://doi.org/10.1016/S0167-2789(96)00301-6
13. Hao, B.-L., Liu, J.-X., & Zheng, W.-M. (1998). Symbolic dynamics analysis of the Lorenz equations. *Physical Review E*, 57(5), 5378–5396. https://doi.org/10.1103/PhysRevE.57.5378 (arXiv:chao-dyn/9710014)
14. Siegfried, T. (2013, September 16). Born half a century ago, chaos theory languished for years. *Science News*. https://www.sciencenews.org/article/born-half-century-ago-chaos-theory-languished-years
15. Li, T.-Y., & Yorke, J. A. (1975). Period three implies chaos. *The American Mathematical Monthly*, 82(10), 985–992. https://doi.org/10.1080/00029890.1975.11994008
16. Haken, H. (1975). Analogy between higher instabilities in fluids and lasers. *Physics Letters A*, 53(1), 77–78. https://doi.org/10.1016/0375-9601(75)90353-9
17. Dabby, D. S. (1996). Musical variations from a chaotic mapping. *Chaos*, 6(2), 95–107. https://doi.org/10.1063/1.166171
18. Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. arXiv:2110.05266. Code: https://github.com/GilpinLab/dysts
19. Gleick, J. (1987). *Chaos: Making a New Science*. Viking.
20. Lorenz, E. N. (1969). The predictability of a flow which possesses many scales of motion. *Tellus*, 21(3), 289–307. https://doi.org/10.3402/tellusa.v21i3.10086
21. Palmer, T. (2024). The real butterfly effect and maggoty apples. *Physics Today*, 77(5), 30–35. https://doi.org/10.1063/pt.eike.hsbz
22. Lewis, J. M., & Lakshmivarahan, S. (2024). The Saltzman–Lorenz exchange in 1961: Bridge to chaos theory. *Bulletin of the American Meteorological Society*, 105(7), E1388–E1398. https://doi.org/10.1175/BAMS-D-23-0157.1
23. Dizikes, P. (2011, February 22). When the butterfly effect took flight. *MIT Technology Review*. https://www.technologyreview.com/2011/02/22/196987/when-the-butterfly-effect-took-flight/

## Fuentes

La historia y las atribuciones de esta página se comprobaron en diciembre de 2026 con las obras siguientes. La nota tras cada una dice qué pudimos leer.

- Lorenz, E. N. (1963). Deterministic nonperiodic flow. *Journal of the Atmospheric Sciences*, 20(2), 130–141. https://doi.org/10.1175/1520-0469(1963)020<0130:DNF>2.0.CO;2 (texto completo)
- Lorenz, E. N. (1963). The predictability of hydrodynamic flow. *Transactions of the New York Academy of Sciences*, 25(4), 409–432. https://doi.org/10.1111/j.2164-0947.1963.tb01464.x (fragmento)
- Lorenz, E. N. (1969). The predictability of a flow which possesses many scales of motion. *Tellus*, 21(3), 289–307. https://doi.org/10.3402/tellusa.v21i3.10086 (ficha de catálogo)
- Lorenz, E. N. (1993). *The Essence of Chaos*. University of Washington Press. https://barrypopik.com/blog/does_the_flap_of_a_butterflys_wings_in_brazil_set_off_a_tornado_in_texas (fragmento)
- Sokol, J. (2019, May 20). The hidden heroines of chaos. *Quanta Magazine*. https://www.quantamagazine.org/hidden-heroines-of-chaos-ellen-fetter-and-margaret-hamilton-20190520/ (texto completo)
- Lewis, J. M., & Lakshmivarahan, S. (2024). The Saltzman–Lorenz exchange in 1961: Bridge to chaos theory. *Bulletin of the American Meteorological Society*, 105(7), E1388–E1398. https://doi.org/10.1175/BAMS-D-23-0157.1 (texto completo)
- Dizikes, P. (2011, February 22). When the butterfly effect took flight. *MIT Technology Review*. https://www.technologyreview.com/2011/02/22/196987/when-the-butterfly-effect-took-flight/ (texto completo)
- Palmer, T. (2024). The real butterfly effect and maggoty apples. *Physics Today*, 77(5), 30–35. https://doi.org/10.1063/pt.eike.hsbz (texto completo)
- Ghys, É. (2012). The butterfly effect. Lecture at the *12th International Congress on Mathematical Education*, Seoul. https://perso.ens-lyon.fr/ghys/articles/butterflyeffect.pdf (texto completo)
- Tucker, W. (2002). A rigorous ODE solver and Smale's 14th problem. *Foundations of Computational Mathematics*, 2(1), 53–117. https://doi.org/10.1007/s002080010018 (fragmento)
- Hao, B.-L., Liu, J.-X., & Zheng, W.-M. (1998). Symbolic dynamics analysis of the Lorenz equations. *Physical Review E*, 57(5), 5378–5396. https://doi.org/10.1103/PhysRevE.57.5378 (texto completo)
- Li, T.-Y., & Yorke, J. A. (1975). Period three implies chaos. *The American Mathematical Monthly*, 82(10), 985–992. https://doi.org/10.1080/00029890.1975.11994008 (ficha de catálogo)
- Wikipedia contributors. James A. Yorke. *Wikipedia*. https://en.wikipedia.org/wiki/James_A._Yorke (texto completo)
- Haken, H. (1975). Analogy between higher instabilities in fluids and lasers. *Physics Letters A*, 53(1), 77–78. https://doi.org/10.1016/0375-9601(75)90353-9 (ficha de catálogo)
- Dykstra, R., Li, M. Y., & Heckenberg, N. R. (1997). Route to chaos in the 15NH3 far infrared ring laser. arXiv:chao-dyn/9708012. https://arxiv.org/abs/chao-dyn/9708012 (fragmento)
- Dabby, D. S. (1996). Musical variations from a chaotic mapping. *Chaos*, 6(2), 95–107. https://doi.org/10.1063/1.166171 (fragmento)
