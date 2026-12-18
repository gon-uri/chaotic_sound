<!-- Draft written by an AI agent; facts need human review before publishing. History checked against sources on 2026-12-18 (see the Sources section). Last updated: 2026-12-18 -->

# Neurona de Hindmarsh–Rose

> Una célula nerviosa modelo que dispara en ráfagas: un puñado de disparos rápidos, luego un silencio, luego otra ráfaga. En chaotic_sound no canta: lleva el tiempo, en el módulo Caos.

## En pocas palabras

Una célula nerviosa mantiene un voltaje a través de su membrana. Si se la empuja lo bastante, el voltaje salta y vuelve a caer en un milisegundo o dos: un disparo, la única palabra de la célula. Muchas células no disparan un pulso tras otro sin fin. Disparan unos pocos seguidos, se callan y vuelven a empezar: disparan en *ráfagas*.

En 1984 J. L. Hindmarsh y R. M. Rose escribieron tres ecuaciones que hacen esto [1]. Dos variables rápidas producen los disparos. Una tercera, lenta, lleva la cuenta: cada disparo la empuja un poco hacia arriba y, cuando sube lo suficiente, silencia la célula; en el silencio se vacía despacio y la célula vuelve a disparar. Con una corriente constante entrando, la célula dispara ráfaga tras ráfaga [1].

Los disparos y los silencios son dos relojes que marchan a velocidades muy distintas, y en un intervalo de la corriente el relevo entre ellos se vuelve caótico: el número de disparos de una ráfaga y la duración del silencio cambian de una ráfaga a otra, sin repetirse nunca.

Para un músico: cada ráfaga es un golpe, y los disparos son un redoble de tambor. Dentro de una ráfaga los disparos se frenan, una o dos octavas si los oyeras como una altura, así que la neurona no tiene nota. Lo que tiene es ritmo.

## Ecuaciones

$$
\begin{aligned}
\dot{x} &= y - a\,x^3 + b\,x^2 - z + I\\
\dot{y} &= c - d\,x^2 - y\\
\dot{z} &= r\,\bigl(s\,(x - x_R) - z\bigr)
\end{aligned}
$$

- $x$: el potencial de membrana (el voltaje), en las unidades propias del modelo [1].
- $y$: una corriente rápida de recuperación, que devuelve el voltaje hacia abajo tras un disparo.
- $z$: una corriente lenta de adaptación. Sube mientras la célula dispara y baja mientras descansa; es el contador de ráfagas.
- $I$: la corriente que se inyecta en la célula; la perilla.
- $a = 1$, $b = 3$, $c = 1$, $d = 5$, $s = 4$, $x_R = -1.6$: las constantes de manual. $r = 0.006$ hace a $z$ unas cien veces más lenta que los disparos; las ráfagas caóticas solo ocupan un intervalo ancho con $r$ cerca de 0.006 a 0.008 (nuestros barridos de $r$).

El par rápido $(x, y)$ solo, con $z$ congelada, o descansa o dispara, según $z$. La idea de Hindmarsh y Rose fue que, para la misma entrada, puede hacer ambas cosas: un punto de silla separa una región que se asienta en reposo de otra que gira en un ciclo límite, de modo que un empujón breve hace disparar a una célula callada y la lenta $z$ la devuelve al silencio [1].

dysts incluye un sistema de Hindmarsh–Rose con otras constantes y un tiempo reescalado [13]; chaotic_sound usa la forma estándar de arriba.

## El parámetro que controlas

$I$ es la corriente inyectada, con $r = 0.006$ fija. Las filas salen de nuestros propios barridos:

| $I$ | Qué pasa |
|---|---|
| por debajo de 1.3 | Reposo: la célula está callada. |
| 1.32–1.54 | Un disparo por ciclo lento. |
| 1.56–3.30 | Ráfagas regulares; el número de disparos por ráfaga crece con $I$, de un escalón en un escalón. |
| 2.92–3.34 | Ráfagas caóticas, mezcladas con ráfagas regulares en el extremo bajo. |
| 3.0375 | Extremo inferior de la perilla: por debajo, el período de las ráfagas salta (una ventana regular). |
| 3.1083 | El valor predeterminado de chaotic_sound, a mitad de la perilla. |
| 3.1833 | Extremo superior de la perilla: por encima, el período de las ráfagas vuelve a saltar. |
| 3.25 | El valor de referencia (la marca de la perilla), por encima de la perilla. |
| por encima de 3.40 | Disparo tónico: la célula dispara sin pausa. |

La perilla cambia más el detalle del ritmo que su paso. El tiempo de una ráfaga a la siguiente se queda entre unas 152 y 177 unidades de tiempo a lo largo de la perilla, sin tendencia (162 abajo, 164 arriba), y una ráfaga tiene de 4.5 a 5.2 disparos de media, con las más largas de 8 a 13 (nuestro: la tabla de períodos del catálogo y las mediciones de la lección).

## Propiedades

- **Dos escalas de tiempo.** Los disparos llegan cada unas 24 unidades de tiempo en el valor de referencia (la escala de referencia del catálogo); una ráfaga y su silencio duran unas 167 (nuestro). La variable lenta se mueve unas cien veces más despacio que el par rápido, según $r$.
- **Equilibrio:** con estas constantes los equilibrios cumplen $x^3 + 2x^2 + 4x + 5.4 - I = 0$, que tiene una sola raíz para cualquier $I$; a lo largo de la perilla está en $x \approx -0.75$ con dos direcciones inestables (autovalores de unos 0.16 y 0.014, y −7.3), así que la célula nunca se asienta (nuestra álgebra).
- **Disipación:** la divergencia es $-3a\,x^2 + 2b\,x - 1 - r$, positiva cerca de la cima de un disparo y negativa en el resto: los disparos estiran el flujo y los silencios lo comprimen (nuestra álgebra).
- **Exponente de Lyapunov:** 0.012 por unidad de tiempo en el valor predeterminado (catálogo), unos 2.0 por ráfaga. Medido por ráfaga, todos los puntos de la perilla son caóticos: como mínimo 0.13 por ráfaga, como máximo 2.4.
- **Los disparos se frenan dentro de una ráfaga.** Al final de la ráfaga la órbita pasa cerca de un punto de silla, y los últimos intervalos entre disparos se estiran hasta un tercio del silencio (nuestro). Oídos como una altura, los disparos de una ráfaga bajan de 1100 a 2100 cents.
- **Cómo nace el caos:** en la escalera de ráfagas regulares, entre un número de disparos y el siguiente; con $r$ cerca de 0.006 los escalones se funden en una sola banda caótica (nuestro). Wang relacionó el nacimiento de las ráfagas en este modelo con una silla caótica [9], y González-Miranda siguió un cambio brusco pero continuo del atractor caótico donde las ráfagas se convierten en disparo continuo [11].

## Historia

La descripción cuantitativa de la corriente de membrana del nervio que dieron Hodgkin y Huxley en 1952 es donde empiezan los modelos cuantitativos del impulso nervioso [3]. Siguieron modelos más simples: FitzHugh estudió los impulsos en modelos teóricos de la membrana nerviosa en 1961 [4], y Nagumo, Arimoto y Yoshizawa construyeron en 1962 una línea de transmisión electrónica que simula el axón [5].

En 1982 J. L. Hindmarsh y R. M. Rose publicaron en *Nature* un modelo del impulso nervioso con dos ecuaciones de primer orden [2]. En 1984, en los *Proceedings of the Royal Society B*, lo ampliaron [1]. Su resumen cuenta la idea: dos puntos de equilibrio más, uno de ellos un punto de silla cuyas separatrices dividen el plano de fases, de modo que de un lado toda órbita va a un ciclo límite (la célula dispara) y del otro a un reposo estable; un pulso despolarizante breve puede entonces convertir una célula callada en una que dispara una y otra vez; una tercera ecuación limita el disparo a una ráfaga aislada o a un pospotencial despolarizante; y con una corriente constante el modelo dispara en ráfagas periódicas. Pensadas para explicar ráfagas aisladas y provocadas, escribieron, las ecuaciones están entre los modelos más simples de la descarga oscilatoria en ráfagas en general [1]. El artículo está indexado bajo el caracol de agua dulce *Lymnaea* [1]. En 2005 Hindmarsh y Philip Cornelius, ambos de la Escuela de Matemáticas de la Universidad de Cardiff, contaron cómo se desarrolló el modelo en un libro sobre las ráfagas [6].

Las ráfagas se volvieron un campo propio. Chay y Rinzel encontraron ráfagas, latidos y caos en un modelo de membrana excitable en 1985 [8]; Rinzel propuso una clasificación formal de los mecanismos de ráfagas en 1987 [7]; Izhikevich revisó la excitabilidad neuronal, los disparos y las ráfagas en 2000 [10]. Las ecuaciones de Hindmarsh–Rose se volvieron un banco de pruebas: para el nacimiento de las ráfagas a partir de una silla caótica [9], para las crisis de su atractor caótico [11], y como modelo canónico de ráfagas en estudios de cómo responde una célula que dispara en ráfagas a sus entradas [12].

## En chaotic_sound

La neurona funciona solo en el módulo Caos (lo dice su entrada del catálogo: `boxes` = chaos). La perilla recorre $I$ de 3.0375 a 3.1833; el valor predeterminado 3.1083 está en $u = 0.49$. Los tiempos están en unidades del sistema.

- **Afinación.** El catálogo mide su período como el tiempo medio entre los comienzos de las ráfagas, que encuentra por lo hondo que cae el voltaje entre dos disparos (el método `burst`). $P$ se queda entre 151.9 y 176.5 a lo largo de la perilla, sin tendencia (ningún paso de más de 5.4%), así que el `period_s` del módulo Caos es el tiempo de una ráfaga a la siguiente, haga lo que haga la perilla.
- **Cuánto caos.** 2.0 por ráfaga en el valor predeterminado; los 130 puntos de la tabla son caóticos, contados por ráfaga.
- **No es una voz.** Los disparos se deslizan hacia abajo dentro de cada ráfaga, así que no le cabe ninguna nota: el módulo Dinámico rechaza el sistema. Tocada como voz de todos modos en nuestro estudio, en A3 su parcial más fuerte queda a 268 cents de la nota, y solo el 34% de su potencia cae en los armónicos; la Tonalidad en 1 la vuelve armónica en un 98%, pero para entonces las ráfagas han desaparecido y es un tono liso. En A1 nunca pasa del 42% (`docs/studies/bursting.md`).
- **Los gates.** En la sección $z$ con el umbral en 0.5 el gate sube unas 11 veces cada 10 ráfagas; en 0.3 sube una vez por ráfaga (de 0.96 a 1.01 veces). En $x$ sube una vez por disparo, unas 49 veces cada 10 ráfagas.
- **Acoplamiento.** La variable de acoplamiento predeterminada es $y$: en nuestro estudio un gemelo se sincronizó en ráfagas y disparos desde un tirón de $\kappa = 1$.

## Notas de sonido

Se completarán tras las pruebas de escucha.

## Referencias

1. Hindmarsh, J. L., & Rose, R. M. (1984). A model of neuronal bursting using three coupled first order differential equations. *Proceedings of the Royal Society of London. Series B*, 221(1222), 87–102. https://doi.org/10.1098/rspb.1984.0024
2. Hindmarsh, J. L., & Rose, R. M. (1982). A model of the nerve impulse using two first-order differential equations. *Nature*, 296(5853), 162–164. https://doi.org/10.1038/296162a0
3. Hodgkin, A. L., & Huxley, A. F. (1952). A quantitative description of membrane current and its application to conduction and excitation in nerve. *The Journal of Physiology*, 117(4), 500–544. https://doi.org/10.1113/jphysiol.1952.sp004764
4. FitzHugh, R. (1961). Impulses and physiological states in theoretical models of nerve membrane. *Biophysical Journal*, 1(6), 445–466. https://doi.org/10.1016/S0006-3495(61)86902-6
5. Nagumo, J., Arimoto, S., & Yoshizawa, S. (1962). An active pulse transmission line simulating nerve axon. *Proceedings of the IRE*, 50(10), 2061–2070. https://doi.org/10.1109/JRPROC.1962.288235
6. Hindmarsh, J., & Cornelius, P. (2005). The development of the Hindmarsh–Rose model for bursting. In *Bursting: The Genesis of Rhythm in the Nervous System* (pp. 3–18). World Scientific. https://doi.org/10.1142/9789812703231_0001
7. Rinzel, J. (1987). A formal classification of bursting mechanisms in excitable systems. In *Mathematical Topics in Population Biology, Morphogenesis and Neurosciences*, Lecture Notes in Biomathematics 71 (pp. 267–281). Springer. https://doi.org/10.1007/978-3-642-93360-8_26
8. Chay, T. R., & Rinzel, J. (1985). Bursting, beating, and chaos in an excitable membrane model. *Biophysical Journal*, 47(3), 357–366. https://doi.org/10.1016/S0006-3495(85)83926-6
9. Wang, X.-J. (1993). Genesis of bursting oscillations in the Hindmarsh–Rose model and homoclinicity to a chaotic saddle. *Physica D*, 62(1–4), 263–274. https://doi.org/10.1016/0167-2789(93)90286-A
10. Izhikevich, E. M. (2000). Neural excitability, spiking and bursting. *International Journal of Bifurcation and Chaos*, 10(6), 1171–1266. https://doi.org/10.1142/S0218127400000840
11. González-Miranda, J. M. (2003). Observation of a continuous interior crisis in the Hindmarsh–Rose neuron model. *Chaos*, 13(3), 845–852. https://doi.org/10.1063/1.1594851
12. Sherwood, W. E., & Guckenheimer, J. (2010). Dissecting the phase response of a model bursting neuron. *SIAM Journal on Applied Dynamical Systems*, 9(3), 659–703. https://doi.org/10.1137/090773519
13. Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. arXiv:2110.05266. Code and metadata: https://github.com/GilpinLab/dysts

## Fuentes

La historia y las atribuciones de esta página se comprobaron en diciembre de 2026 con las obras siguientes. La nota tras cada una dice qué pudimos leer.

- Hindmarsh, J. L., & Rose, R. M. (1984). A model of neuronal bursting using three coupled first order differential equations. *Proceedings of the Royal Society of London. Series B*, 221(1222), 87–102. https://doi.org/10.1098/rspb.1984.0024 (resumen)
- Hindmarsh, J. L., & Rose, R. M. (1982). A model of the nerve impulse using two first-order differential equations. *Nature*, 296(5853), 162–164. https://doi.org/10.1038/296162a0 (ficha de catálogo)
- Hindmarsh, J., & Cornelius, P. (2005). The development of the Hindmarsh–Rose model for bursting. In *Bursting: The Genesis of Rhythm in the Nervous System* (pp. 3–18). World Scientific. https://doi.org/10.1142/9789812703231_0001 (ficha de catálogo)
- Hodgkin, A. L., & Huxley, A. F. (1952). A quantitative description of membrane current and its application to conduction and excitation in nerve. *The Journal of Physiology*, 117(4), 500–544. https://doi.org/10.1113/jphysiol.1952.sp004764 (ficha de catálogo)
- FitzHugh, R. (1961). Impulses and physiological states in theoretical models of nerve membrane. *Biophysical Journal*, 1(6), 445–466. https://doi.org/10.1016/S0006-3495(61)86902-6 (ficha de catálogo)
- Nagumo, J., Arimoto, S., & Yoshizawa, S. (1962). An active pulse transmission line simulating nerve axon. *Proceedings of the IRE*, 50(10), 2061–2070. https://doi.org/10.1109/JRPROC.1962.288235 (ficha de catálogo)
- Chay, T. R., & Rinzel, J. (1985). Bursting, beating, and chaos in an excitable membrane model. *Biophysical Journal*, 47(3), 357–366. https://doi.org/10.1016/S0006-3495(85)83926-6 (ficha de catálogo)
- Rinzel, J. (1987). A formal classification of bursting mechanisms in excitable systems. In *Mathematical Topics in Population Biology, Morphogenesis and Neurosciences*, Lecture Notes in Biomathematics 71 (pp. 267–281). Springer. https://doi.org/10.1007/978-3-642-93360-8_26 (ficha de catálogo)
- Izhikevich, E. M. (2000). Neural excitability, spiking and bursting. *International Journal of Bifurcation and Chaos*, 10(6), 1171–1266. https://doi.org/10.1142/S0218127400000840 (ficha de catálogo)
- Wang, X.-J. (1993). Genesis of bursting oscillations in the Hindmarsh–Rose model and homoclinicity to a chaotic saddle. *Physica D*, 62(1–4), 263–274. https://doi.org/10.1016/0167-2789(93)90286-A (ficha de catálogo)
- González-Miranda, J. M. (2003). Observation of a continuous interior crisis in the Hindmarsh–Rose neuron model. *Chaos*, 13(3), 845–852. https://doi.org/10.1063/1.1594851 (resumen)
- Sherwood, W. E., & Guckenheimer, J. (2010). Dissecting the phase response of a model bursting neuron. *SIAM Journal on Applied Dynamical Systems*, 9(3), 659–703. https://doi.org/10.1137/090773519 (fragmento)
- Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. https://github.com/GilpinLab/dysts (fragmento)
