<!-- Traducción al español de docs/systems/moorespiegel.md (ADR 0030). El texto inglés es la fuente; esta página cambia palabras, nunca contenido. -->

# Oscilador de Moore–Spiegel

> Una burbuja de gas caliente sube y baja dentro de una estrella, perdiendo y ganando calor a su paso: una de las primeras ecuaciones en las que se vio una oscilación eterna que nunca se repite.

## En pocas palabras

Imagina una pequeña parcela de gas en el interior de una estrella. Si sube, la capa que la rodea la empuja de vuelta hacia abajo, así que la parcela va y viene en torno a su altura de reposo, como un peso colgado de un resorte. Pero también intercambia calor con su entorno, y en algunas capas ese intercambio alimenta el vaivén en lugar de calmarlo: las oscilaciones crecen. Lejos del centro, la parcela encuentra un entorno que vuelve a frenarla. Derek Moore y Edward Spiegel formularon un modelo de esta parcela en 1966 para entender cómo esos efectos térmicos podían hacer que las estrellas pulsaran de forma irregular [1].

La respuesta fue sorprendente para su época: en un amplio abanico de ajustes, la parcela nunca se asienta en una oscilación que se repita. Cada vaivén es un poco distinto del anterior, y las pequeñas diferencias crecen, así que el movimiento no se puede predecir a largo plazo [1, 2].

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
- $-b\,x$: el empuje restaurador de la capa estable (el resorte).
- $\varepsilon\,y - y\,x^2$: el intercambio de calor, que alimenta el movimiento cerca del centro ($x^2 < \varepsilon$) y lo amortigua lejos de él, como la amortiguación negativa de un oscilador de van der Pol.
- $-z$: el retardo térmico. Sin él, el sistema sería de segundo orden y no podría ser caótico.

Al eliminar $y$ y $z$ se obtiene una única ecuación de tercer orden para la elevación (el cálculo es nuestro):
$$x''' + x'' - a\,(\varepsilon - x^2)\,x' + a\,b\,x = 0.$$
La perilla $a$ multiplica a la vez el bombeo y el resorte, así que fija con cuánta fuerza se empuja la parcela en relación con su retardo térmico.

**dysts frente al original.** dysts (clase `MooreSpiegel`) usa $a = 10$, $b = 4$, $\varepsilon = 9$ y cita a Moore y Spiegel [1, 12]. Moore y Spiegel escribieron la ecuación con sus propios números adimensionales; cómo se corresponden con $a$, $b$, $\varepsilon$ de dysts queda por comprobar en el artículo.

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

- **Equilibrio:** solo el origen. En el valor por defecto, sus autovalores son aproximadamente $-11.82$, $10.37$ y $0.45$ (cálculo nuestro): una silla con un lado inestable bidimensional, que lanza las órbitas hacia fuera en cada vaivén.
- **Simetría:** $(x, y, z) \mapsto (-x, -y, -z)$. Arriba y abajo son equivalentes.
- **Disipación:** divergencia constante $-1$: los volúmenes se contraen un factor $e$ por unidad de tiempo.
- **Exponente de Lyapunov:** 0.12 por unidad de tiempo en el valor por defecto (catálogo), unos 0.12 por vaivén. Varía entre 0.05 y 0.28 a lo largo de la perilla, con el máximo cerca de $a \approx 18.3$. dysts estima 0.70 en $a = 10$, con su propio escalado temporal de la estimación; no hemos conciliado las dos cifras.
- **Dimensión:** dysts da una dimensión de Kaplan–Yorke de 2.32 en $a = 10$ [12].
- **Caos de Shilnikov:** la ecuación pertenece a una familia (ecuaciones de tercer orden con una única silla-foco) en la que Arneodo, Coullet y Tresser encontraron caos organizado por el mecanismo homoclínico de Shilnikov [5, 6]. Queda por comprobar si su ejemplo es literalmente la ecuación de Moore–Spiegel.
- **El punto de partida importa un poco:** en nuestro cribado, distintos puntos de partida aleatorios en $a \approx 10.6$ se asentaron en notas separadas hasta por 26 cents. El motor siempre arranca sobre el atractor del catálogo.

## Historia

Edward A. Spiegel estudiaba la convección y la pulsación de las estrellas; Derek W. Moore era un matemático aplicado que trabajaba en fluidos. Su artículo de 1966 en el *Astrophysical Journal*, «A thermally excited non-linear oscillator», redujo una parcela de fluido en una capa estratificada con relajación térmica a una ecuación de tercer orden, y encontró en ella oscilaciones aperiódicas [1]. El contexto era la variabilidad irregular de algunas estrellas (por comprobar: en qué estrellas pensaba el artículo).

Lorenz había encontrado el mismo tipo de comportamiento en un modelo de convección tres años antes [9], pero entonces su artículo era poco conocido fuera de la meteorología. El resultado de Moore y Spiegel suele contarse entre los primeros avistamientos independientes del caos en una ecuación diferencial sencilla (por comprobar: si conocían el trabajo de Lorenz en 1966).

Baker, Moore y Spiegel volvieron al oscilador en 1971 y estudiaron en detalle su comportamiento aperiódico [2]. Marzec y Spiegel (1980) revisaron una familia de ecuaciones diferenciales ordinarias con atractores extraños que lo incluye [3]. A comienzos de la década de 1980, Arneodo, Coullet y Tresser usaron ecuaciones de este tipo, de tercer orden, para ilustrar el teorema de Shilnikov, que explica el caos cerca de una órbita que sale de una silla-foco y regresa a ella [5, 6]. Más tarde el oscilador se convirtió en un banco de pruebas para la sincronización del caos: Balmforth y Craster estudiaron osciladores de Moore–Spiegel acoplados en 1997 [4], en la línea de trabajo que habían abierto Pecora y Carroll [13]. A Spiegel se le atribuye la expresión «arritmias cósmicas» (*cosmic arrhythmias*) para los ritmos astrofísicos irregulares (por comprobar).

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
4. Balmforth, N. J., & Craster, R. V. (1997). Synchronizing Moore and Spiegel. *Chaos*, 7(4), 738–752. https://doi.org/10.1063/1.166272
5. Arneodo, A., Coullet, P., & Tresser, C. (1982). Oscillators with chaotic behavior: an illustration of a theorem by Shil'nikov. *Journal of Statistical Physics*, 27(1), 171–182. https://doi.org/10.1007/BF01011745
6. Shil'nikov, L. P. (1965). A case of the existence of a denumerable set of periodic motions. *Soviet Mathematics Doklady*, 6, 163–166.
7. Guckenheimer, J., & Holmes, P. (1983). *Nonlinear Oscillations, Dynamical Systems, and Bifurcations of Vector Fields*. Springer. https://doi.org/10.1007/978-1-4612-1140-2
8. Sprott, J. C. (2010). *Elegant Chaos: Algebraically Simple Chaotic Flows*. World Scientific. https://doi.org/10.1142/7183
9. Lorenz, E. N. (1963). Deterministic nonperiodic flow. *Journal of the Atmospheric Sciences*, 20(2), 130–141. https://doi.org/10.1175/1520-0469(1963)020<0130:DNF>2.0.CO;2
10. Pikovsky, A., Rosenblum, M., & Kurths, J. (2001). *Synchronization: A Universal Concept in Nonlinear Sciences*. Cambridge University Press. https://doi.org/10.1017/CBO9780511755743
11. Strogatz, S. H. (2024). *Nonlinear Dynamics and Chaos* (3rd ed.). CRC Press. https://doi.org/10.1201/9780429398490
12. Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. arXiv:2110.05266. Code and metadata: https://github.com/GilpinLab/dysts
13. Pecora, L. M., & Carroll, T. L. (1990). Synchronization in chaotic systems. *Physical Review Letters*, 64(8), 821–824. https://doi.org/10.1103/PhysRevLett.64.821
