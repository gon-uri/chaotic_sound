<!-- Draft written by an AI agent; facts need human review before publishing. History checked against sources on 2026-12-18 (docs/systems/sources-check.md). Last updated: 2026-12-18 -->

# Oscilador de Moore–Spiegel

> Una pequeña parcela de fluido sujeta a un resorte sube y baja a través de una capa inestable frente a la convección, intercambiando calor con su entorno: un modelo de juguete de las estrellas pulsantes, y una de las primeras ecuaciones en las que se vio una oscilación eterna que nunca se repite.

## En pocas palabras

Imagina una pequeña parcela de fluido, envuelta en una membrana fina y atada a un resorte, dentro de una capa de fluido cuya temperatura cambia con la altura. El resorte la devuelve hacia su lugar de reposo, así que la parcela va y viene como un peso colgado de un resorte. Pero también intercambia calor con su entorno, despacio, y en el centro de la capa, donde el fluido es inestable frente a la convección, ese intercambio con retraso hace que cada vaivén sea un poco mayor que el anterior: las oscilaciones crecen. Por encima y por debajo, la capa es estable y vuelve a quitarle energía. Derek Moore y Edward Spiegel construyeron este juguete en 1966 para mostrar cómo el intercambio de calor puede impulsar oscilaciones, un proceso que actúa en las estrellas pulsantes, y para ver qué hacen las oscilaciones cuando se hacen grandes [1].

La respuesta los sorprendió: en una franja de ajustes, la parcela nunca se asienta en una oscilación que se repita. Cada vaivén es un poco distinto del anterior, y una perturbación diminuta acaba cambiando el movimiento por completo, así que no se puede predecir a largo plazo [1, 2]. Sugirieron que esto podría explicar por qué algunas estrellas variables pulsan de forma irregular [1].

Para quien hace música: $x$ es la elevación de la parcela, una oscilación estable y de altura bien definida, cuyo volumen y forma vacilan de un vaivén a otro; $y$ (su velocidad) y $z$ (su aceleración) llevan la misma nota con un timbre más incisivo.

## Ecuaciones

$$
\begin{aligned}
\dot{x} &= y\\
\dot{y} &= a\,z\\
\dot{z} &= -z + \varepsilon\,y - y\,x^2 - b\,x
\end{aligned}
$$

- $x$: la elevación de la parcela sobre su lugar de reposo; $y$, su velocidad; $z$, su aceleración dividida por $a$.
- $-b\,x$: el tirón del resorte.
- $\varepsilon\,y - y\,x^2$: el empuje del centro inestable de la capa, que alimenta el movimiento cerca del centro ($x^2 < \varepsilon$) y lo amortigua más lejos, donde la capa es estable, como la amortiguación negativa de un oscilador de van der Pol (lectura nuestra).
- $-z$: el retardo térmico, el lento intercambio de calor de la parcela; Moore y Spiegel tomaron su tiempo de enfriamiento como unidad de tiempo [1]. Sin él, el sistema sería de segundo orden y no podría ser caótico.

Al eliminar $y$ y $z$ se obtiene una única ecuación de tercer orden para la elevación (el cálculo es nuestro):
$$x''' + x'' - a\,(\varepsilon - x^2)\,x' + a\,b\,x = 0.$$
La perilla $a$ multiplica a la vez el bombeo y el resorte, así que fija con cuánta fuerza se empuja la parcela en relación con su retardo térmico.

**dysts frente al original.** dysts (clase `MooreSpiegel`) usa $a = 10$, $b = 4$, $\varepsilon = 9$ y cita a Moore y Spiegel [1, 12]. Moore y Spiegel escribieron la ecuación como $z''' + z'' + (T - R + R\,z^2)\,z' + T\,z = 0$, con el tiempo en unidades del tiempo de enfriamiento y la altura en unidades de la semianchura de la capa inestable [1]. $R$ es el cuadrado del cociente entre el tiempo de enfriamiento y el tiempo de caída libre por flotación (lo compararon con el número de Rayleigh multiplicado por el de Prandtl), y $T$, el cuadrado del cociente entre el tiempo de enfriamiento y el período libre del resorte. Al escalar la altura por $\sqrt{b + \varepsilon}$, su ecuación toma la forma de dysts con $T = a\,b$ y $R = a\,(b + \varepsilon)$ (cálculo nuestro). Los valores de dysts dan $T = 40$, $R = 130$; el valor por defecto de chaotic_sound da $T \approx 54.8$, $R \approx 178$. Así, la perilla $a$ se mueve a lo largo de una recta con $T/R = 4/13$ fijo. Moore y Spiegel encontraron soluciones aperiódicas en $R = 100$ para $T$ desde 26 hasta justo por debajo de 40, y ninguna para $R$ por debajo de unos 11 [1].

## El parámetro que controlas

$a$ escala a la vez el bombeo y la fuerza restauradora, con $b = 4$ y $\varepsilon = 9$ fijos. Todas las filas proceden de nuestros propios barridos:

| $a$ | Qué ocurre |
|---|---|
| 4–5.1 | No es caótico en nuestro barrido ($\lambda P < 0.05$). |
| ≈ 5.1 | Aparece el caos. El recorrido automático del laboratorio empezaba aquí, pero en ese extremo la medida de afinación está sesgada (−150 cents), así que la perilla empieza más arriba. |
| 7.5 | Extremo inferior de la perilla, fijado a mano. |
| 10 | El valor de dysts, en 0.20 de la perilla. |
| 13.70 | El valor por defecto de chaotic_sound, a media perilla. |
| 7.8–18.7 | Diez puntos periódicos aislados en la tabla de 130 puntos, cada uno más estrecho que un paso de la tabla (unos 0.1 en $a$). |
| 19.95 | Extremo superior de la perilla: justo por encima, el movimiento es periódico. |

Subir $a$ acorta la oscilación: a lo largo de la perilla, el período baja de 1.41 a 0.86 unidades de tiempo.

## Propiedades

- **Equilibrio:** solo el origen. En el valor por defecto, sus autovalores son aproximadamente $-11.82$, $10.37$ y $0.45$ (cálculo nuestro): una silla con un lado inestable bidimensional, que lanza las órbitas hacia fuera en cada vaivén. Los autovalores siguen siendo reales en toda la perilla (cálculo nuestro), así que aquí el origen es una silla sin más, no una silla-foco. En la teoría lineal de Moore y Spiegel, el origen pasa a ser una silla-foco, una espiral hacia fuera (su «sobreestabilidad»), solo cuando el resorte es lo bastante fuerte frente a la flotación [1].
- **Simetría:** $(x, y, z) \mapsto (-x, -y, -z)$. Arriba y abajo son equivalentes.
- **Disipación:** divergencia constante $-1$: los volúmenes se contraen un factor $e$ por unidad de tiempo.
- **Exponente de Lyapunov:** 0.12 por unidad de tiempo en el valor por defecto (catálogo), unos 0.12 por vaivén. Varía entre 0.05 y 0.28 a lo largo de la perilla, con el máximo cerca de $a \approx 18.3$. dysts estima 0.70 en $a = 10$, con su propio escalado temporal de la estimación; no hemos conciliado las dos cifras.
- **Dimensión:** dysts da una dimensión de Kaplan–Yorke de 2.32 en $a = 10$ [12].
- **De dónde viene la irregularidad:** Moore y Spiegel la atribuyeron a órbitas que pasan cerca del origen inestable, donde órbitas vecinas se separan [1]. Más tarde, Arneodo, Coullet y Tresser demostraron la existencia de caos organizado por el mecanismo de Shilnikov, una órbita que sale de una silla-foco y vuelve a ella en espiral, en una familia de osciladores de tercer orden [5, 6]. Su artículo cita a Moore y Spiegel, pero el sistema que lleva sus nombres, $x''' = a\,x - b\,x' - c\,x'' - x^3$, tiene una fuerza cúbica en lugar del término $x^2 x'$ [15], y con los ajustes que se usan aquí el origen de Moore–Spiegel no es una silla-foco, así que el teorema no se aplica directamente.
- **El punto de partida importa un poco:** en nuestro cribado, distintos puntos de partida aleatorios en $a \approx 10.6$ se asentaron en notas separadas hasta por 26 cents. El motor siempre arranca sobre el atractor del catálogo.

## Historia

En 1966, Edward A. Spiegel estaba en el departamento de física de la Universidad de Nueva York y trabajaba en la convección y la radiación en las estrellas; Derek W. Moore, un matemático aplicado formado en dinámica de fluidos en Cambridge, era investigador en el Goddard Institute for Space Studies de Nueva York [1, 16]. Moore había sido además clarinetista y saxofonista tenor de jazz en sus años de Cambridge [16]. Su artículo en el *Astrophysical Journal*, «A thermally excited non-linear oscillator», se proponía explicar la *sobreestabilidad*: en un fluido inestable frente a la convección pero que tiene también una fuerza restauradora (la rotación, un campo magnético o la compresibilidad), el intercambio de calor puede convertir el movimiento en oscilaciones crecientes [1]. La modelaron con un pequeño elemento de fluido sujeto a un resorte en una capa estratificada, que se enfría por radiación, y obtuvieron una ecuación de tercer orden con dos parámetros. Al integrarla numéricamente encontraron oscilaciones de relajación y, en una franja de parámetros, soluciones sin un período reconocible, incluso en integraciones de mil tiempos de enfriamiento; añadir una perturbación aleatoria diminuta cambiaba por completo la solución posterior [1]. Sugirieron que ese comportamiento podría explicar las estrellas variables irregulares, en particular las variables semirregulares [1].

Lorenz había encontrado el mismo tipo de comportamiento en un modelo de convección tres años antes [9]. El artículo de Moore y Spiegel no lo cita; colegas de Spiegel dijeron más tarde que él había dado con el caos más o menos al mismo tiempo que Lorenz [17].

Baker, Moore y Spiegel volvieron al oscilador en 1971: calcularon sus soluciones periódicas, determinaron cuándo se vuelven inestables y atribuyeron a esa inestabilidad el comportamiento aperiódico [2]. Marzec y Spiegel (1980) lo situaron en una familia de ecuaciones de tercer orden, una partícula que se mueve en un potencial cuya forma cambia lentamente con el tiempo, que también contiene las ecuaciones de Lorenz, y vincularon su aperiodicidad con un atractor extraño [3]. A comienzos de la década de 1980, Arneodo, Coullet y Tresser, que citan a Moore y Spiegel entre otros, usaron osciladores de tercer orden para ilustrar el teorema de Shilnikov, que explica el caos cerca de una órbita que sale de una silla-foco y regresa a ella [5, 6]. Más tarde el oscilador se convirtió en un banco de pruebas para la sincronización del caos: Balmforth y Craster (1997) estudiaron sus bifurcaciones y cómo una copia puede arrastrar a otra hasta ir al paso [4], en el sentido que habían introducido Pecora y Carroll [13]. Spiegel, que después se trasladó a la Universidad de Columbia [17], tituló «Cosmic arrhythmias» (*arritmias cósmicas*) una revisión de 1985 en un libro sobre el caos en astrofísica [14].

## En chaotic_sound

La perilla recorre $a$ desde 7.5 (fijado a mano) hasta 19.948. El valor por defecto, 13.698, está en $u = 0.498$; el valor de dysts, 10, en $u = 0.20$. Los tiempos están en unidades del sistema.

- **Afinación.** La aplicación afina con el centroide del pico de $x$, cuya prominencia es 0.77 en el valor por defecto y al menos 0.32 en todo el recorrido. En el valor por defecto $P = 1.003$, así que en A4 las ecuaciones avanzan unas 441 unidades de tiempo por segundo. Los errores de afinación medidos promedian entre −2.7 y −3.5 cents (el peor renderizado individual, 8.3 cents, sobre 6 puntos de partida × A2/A3/A4 × 44.1 y 48 kHz).
- **Cómo se mueve el período.** $P$ baja de 1.414 en el extremo inferior a 0.856 en el superior (869 cents), con saltos de hasta un 5.7 % entre puntos vecinos de la tabla. Sin Nota fija, la nota queda 5.95 semitonos más grave en el extremo inferior de la perilla y 2.7 semitonos más aguda en el superior.
- **Cuán caótico es.** $\lambda \approx 0.12$ por unidad de tiempo en el valor por defecto, unos 0.12 por vaivén ($\lambda P \approx 0.12$): un caos suave, así que el tono es estable, con una ondulación lenta. El 92 % de los 130 puntos de la tabla son caóticos.
- **Nivel.** $x$ e $y$ suenan al nivel RMS normal de 0.25 en todo el recorrido. $z$, cuyos picos llegan a 4 veces su desviación estándar, se limita a 0.20 en el valor por defecto (0.19 en el peor caso).
- **Carga de cálculo.** La escala más rápida es corta: en A4 y a 48 kHz, el motor da 9 pasos de RK4 por muestra (unos 80 en C8), la cifra más alta de todos los sistemas del catálogo.
- **Acoplamiento.** La variable acoplada por defecto es $y$. Su umbral de enganche es alto, $\kappa \approx 8.5$ en el valor por defecto (2.3–10.3 a lo largo de la perilla): un gemelo solo se engancha de forma fiable a partir de una perilla de acoplamiento de unos 0.7. A través de $x$, los seguidores se escapan. Las guías hostiles en $y$ no provocan reinicios de seguridad.

## Notas de sonido

Por completar tras las pruebas de escucha.

## Referencias

1. Moore, D. W., & Spiegel, E. A. (1966). A thermally excited non-linear oscillator. *The Astrophysical Journal*, 143, 871–887. https://doi.org/10.1086/148562
2. Baker, N. H., Moore, D. W., & Spiegel, E. A. (1971). Aperiodic behaviour of a non-linear oscillator. *The Quarterly Journal of Mechanics and Applied Mathematics*, 24(4), 391–422. https://doi.org/10.1093/qjmam/24.4.391
3. Marzec, C. J., & Spiegel, E. A. (1980). Ordinary differential equations with strange attractors. *SIAM Journal on Applied Mathematics*, 38(3), 403–421. https://doi.org/10.1137/0138034
4. Balmforth, N. J., & Craster, R. V. (1997). Synchronizing Moore and Spiegel. *Chaos*, 7(4), 738–752. https://doi.org/10.1063/1.166271
5. Arneodo, A., Coullet, P., & Tresser, C. (1982). Oscillators with chaotic behavior: an illustration of a theorem by Shil'nikov. *Journal of Statistical Physics*, 27(1), 171–182. https://doi.org/10.1007/BF01011745
6. Shil'nikov, L. P. (1965). A case of the existence of a denumerable set of periodic motions. *Soviet Mathematics Doklady*, 6, 163–166.
7. Guckenheimer, J., & Holmes, P. (1983). *Nonlinear Oscillations, Dynamical Systems, and Bifurcations of Vector Fields*. Springer. https://doi.org/10.1007/978-1-4612-1140-2
8. Sprott, J. C. (2010). *Elegant Chaos: Algebraically Simple Chaotic Flows*. World Scientific. https://doi.org/10.1142/7183
9. Lorenz, E. N. (1963). Deterministic nonperiodic flow. *Journal of the Atmospheric Sciences*, 20(2), 130–141. https://doi.org/10.1175/1520-0469(1963)020<0130:DNF>2.0.CO;2
10. Pikovsky, A., Rosenblum, M., & Kurths, J. (2001). *Synchronization: A Universal Concept in Nonlinear Sciences*. Cambridge University Press. https://doi.org/10.1017/CBO9780511755743
11. Strogatz, S. H. (2024). *Nonlinear Dynamics and Chaos* (3rd ed.). CRC Press. https://doi.org/10.1201/9780429398490
12. Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. arXiv:2110.05266. Código y metadatos: https://github.com/GilpinLab/dysts
13. Pecora, L. M., & Carroll, T. L. (1990). Synchronization in chaotic systems. *Physical Review Letters*, 64(8), 821–824. https://doi.org/10.1103/PhysRevLett.64.821
14. Spiegel, E. A. (1985). Cosmic arrhythmias. En *Chaos in Astrophysics* (pp. 91–135). Springer Netherlands. https://doi.org/10.1007/978-94-009-5468-7_3
15. Weisstein, E. W. (s. f.). Arneodo–Coullet–Tresser system. *MathWorld*, Wolfram Research. https://mathworld.wolfram.com/Arneodo-Coullet-TresserSystem.html
16. Batten, P. (2009). Emeritus Professor Derek Moore (Applied Mathematics) [obituario, publicado primero en *The Guardian*, 22 de diciembre de 2008]. Imperial College London. https://www.imperial.ac.uk/news/53754/emeritus-professor-derek-moore-applied-mathematics/
17. Woods Hole Oceanographic Institution. (2020). Edward Spiegel [obituario]. https://www.whoi.edu/who-we-are/about-us/people/obituary/edward-spiegel/

## Fuentes

La historia y las atribuciones de esta página se comprobaron en diciembre de 2026 con las obras siguientes. La nota tras cada una dice qué pudimos leer.

- Moore, D. W., & Spiegel, E. A. (1966). A thermally excited non-linear oscillator. *The Astrophysical Journal*, 143, 871–887. https://doi.org/10.1086/148562 (texto completo)
- Baker, N. H., Moore, D. W., & Spiegel, E. A. (1971). Aperiodic behaviour of a non-linear oscillator. *The Quarterly Journal of Mechanics and Applied Mathematics*, 24(4), 391–422. https://doi.org/10.1093/qjmam/24.4.391 (resumen)
- Marzec, C. J., & Spiegel, E. A. (1980). Ordinary differential equations with strange attractors. *SIAM Journal on Applied Mathematics*, 38(3), 403–421. https://doi.org/10.1137/0138034 (resumen)
- Balmforth, N. J., & Craster, R. V. (1997). Synchronizing Moore and Spiegel. *Chaos*, 7(4), 738–752. https://doi.org/10.1063/1.166271 (texto completo)
- Arneodo, A., Coullet, P., & Tresser, C. (1982). Oscillators with chaotic behavior: an illustration of a theorem by Shil'nikov. *Journal of Statistical Physics*, 27(1), 171–182. https://doi.org/10.1007/BF01011745 (ficha de catálogo)
- Weisstein, E. W. (n.d.). Arneodo–Coullet–Tresser system. *MathWorld*, Wolfram Research. https://mathworld.wolfram.com/Arneodo-Coullet-TresserSystem.html (texto completo)
- Lorenz, E. N. (1963). Deterministic nonperiodic flow. *Journal of the Atmospheric Sciences*, 20(2), 130–141. https://doi.org/10.1175/1520-0469(1963)020<0130:DNF>2.0.CO;2 (ficha de catálogo)
- Pecora, L. M., & Carroll, T. L. (1990). Synchronization in chaotic systems. *Physical Review Letters*, 64(8), 821–824. https://doi.org/10.1103/PhysRevLett.64.821 (ficha de catálogo)
- Spiegel, E. A. (1985). Cosmic arrhythmias. In *Chaos in Astrophysics* (pp. 91–135). Springer Netherlands. https://doi.org/10.1007/978-94-009-5468-7_3 (ficha de catálogo)
- Batten, P. (2009). Emeritus Professor Derek Moore (Applied Mathematics) [obituary, first published in *The Guardian*, 22 December 2008]. Imperial College London. https://www.imperial.ac.uk/news/53754/emeritus-professor-derek-moore-applied-mathematics/ (texto completo)
- Woods Hole Oceanographic Institution. (2020). Edward Spiegel [obituary]. https://www.whoi.edu/who-we-are/about-us/people/obituary/edward-spiegel/ (texto completo)
- Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. https://github.com/GilpinLab/dysts (fragmento)
