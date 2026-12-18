<!-- Draft written by an AI agent; facts need human review before publishing. History checked against sources on 2026-12-18 (docs/systems/sources-check.md). Last updated: 2026-12-18 -->

# Atractor de Aizawa

> Un ovillo de hilo enrollado en un huso: un punto gira alrededor del eje vertical a un ritmo perfectamente constante mientras sube y baja de forma caótica, así que la altura musical es exacta y solo el volumen es salvaje.

## En pocas palabras

Imagina una cuenta que gira alrededor de un poste vertical siempre a la misma velocidad, como la aguja de un reloj. Su distancia al poste y su altura son otra historia: crecen, se desploman y suben y bajan a la deriva sin repetirse nunca. La figura es una bola casi esférica atravesada por un tubo a lo largo de su eje, que suele dibujarse en colores brillantes en los pósteres de atractores extraños.

Las ecuaciones vienen del estudio de lo que ocurre cerca de una bifurcación de *toro*, donde un giro estable se encuentra con una segunda oscilación más lenta y el movimiento deja de ser regular. El matemático William F. Langford las escribió en 1984 para ver cómo el movimiento cuasiperiódico se descompone en caos, una cuestión que Ruelle y Takens habían puesto en primer plano [2, 3, 13]. Pese al nombre popular, no vienen de Yoji Aizawa (ver Historia).

Para quien hace música: $x$ e $y$ son la sombra de la cuenta sobre dos paredes. Su altura musical la fija el giro y no puede desviarse en absoluto, pero su volumen respira con fuerza y de forma irregular. $z$, la altura de la cuenta, se mueve más despacio y de forma más áspera.

## Ecuaciones

$$
\begin{aligned}
\dot{x} &= (z - b)\,x - d\,y\\
\dot{y} &= d\,x + (z - b)\,y\\
\dot{z} &= c + a\,z - \frac{z^3}{3} - (x^2 + y^2)(1 + e\,z) + f\,z\,x^3
\end{aligned}
$$

- En coordenadas polares $x = r\cos\theta$, $y = r\sin\theta$, las dos primeras líneas se convierten en $\dot r = (z - b)\,r$ y $\dot\theta = d$ (cálculo nuestro): el ángulo gira al ritmo constante $d = 3.5$, y el radio crece mientras $z > b$ y se reduce mientras $z < b$.
- $c + a z - z^3/3$: una cúbica que, por sí sola, mantendría $z$ en una de sus alturas estables.
- $-(x^2 + y^2)(1 + e z)$: una órbita amplia tira de $z$ hacia abajo; $e$ hace que ese tirón dependa de la altura.
- $f\,z\,x^3$: el único término que depende del ángulo, a través de $\cos^3\theta$. Convierte el movimiento en un sistema de dos variables *forzado periódicamente* disfrazado, forzado al ritmo del giro.
- Valores de dysts: $a = 0.95$, $b = 0.7$, $c = 0.6$, $d = 3.5$, $e = 0.25$, $f = 0.1$ [10].

## El parámetro que controlas

$e$ fija con qué fuerza una órbita amplia tira de la altura hacia abajo, más aún cuando $z$ es alta. Todas las filas provienen de nuestros propios barridos:

| $e$ | Qué ocurre |
|---|---|
| por debajo de 0.127 | El movimiento depende del sentido del barrido (histéresis), así que la perilla se detiene aquí. |
| 0.127 | Extremo inferior de la perilla. |
| ≈ 0.148 | El caos más fuerte, $\lambda \approx 0.18$ por unidad de tiempo. |
| 0.143, 0.175, 0.184, 0.190, 0.197, 0.206 | Ventanas periódicas estrechas (puntos aislados de la tabla o unos pocos). |
| 0.187 | El valor por defecto de chaotic_sound, a media perilla. |
| 0.221–0.240 | La única ventana periódica ancha: la altura se asienta en un patrón que se repite. |
| 0.25 | El valor de dysts, en 0.99 de la perilla; periódico justo por encima, donde termina la perilla (0.2508). |

La altura musical no se mueve en absoluto: el ritmo de giro $d$ no depende de $e$.

## Propiedades

- **Una altura musical exacta.** El ángulo gira exactamente a ritmo $d$, así que el período de $x$ y de $y$ es $2\pi/d = 1.7952$ unidades de tiempo en cualquier ajuste. El período medido del catálogo coincide en todas las cifras impresas. Ningún otro sistema de chaotic_sound tiene esta propiedad.
- **Equilibrios:** sobre el eje, en las alturas donde $c + a z - z^3/3 = 0$: aproximadamente $z = 1.943$, $-0.838$ y $-1.105$ (cálculo nuestro). Fuera del eje, $\dot\theta = d \neq 0$, así que no hay ninguno.
- **Simetría:** ninguna exacta; el término en $f$ rompe la simetría de rotación.
- **Disipación:** la divergencia es $2(z - b) + a - z^2 - e\,(x^2 + y^2) + f\,x^3$, que cambia de signo a lo largo de la órbita.
- **Exponente de Lyapunov:** 0.11 por unidad de tiempo en el valor por defecto (catálogo), unos 0.19 por vuelta; dysts indica 0.13 con $e = 0.25$ y una dimensión de Kaplan–Yorke de 2.35 [10].
- **Oleadas de volumen.** Los picos de $x$ varían mucho de una vuelta a otra: su dispersión (desviación típica sobre la media) es 0.86 en el valor por defecto (cálculo nuestro).

## Historia

Las ecuaciones de esta página son de William F. Langford. En un estudio numérico de bifurcaciones de toro de 1984, partió de la forma normal de una bifurcación *cúspide–Hopf*, donde un estado estacionario que empieza a oscilar (una bifurcación de Hopf) se encuentra con una cúspide (donde se funden tres estados estacionarios), la truncó y añadió el pequeño término $f\,z\,x^3$ para romper su simetría de rotación, como haría un sistema genérico [2, 13]. Al cambiar los parámetros, un estado estacionario da lugar a un ciclo límite, el ciclo a un toro, y el toro termina por romperse en un atractor extraño [13].

El nombre es otra historia. Las ecuaciones se conocen ampliamente como "atractor de Aizawa", y dysts las incluía con ese nombre, citando un artículo de 1982 de Yoji Aizawa y Tatsuya Uezu, de la Universidad de Kioto, con Langford como segunda fuente [1, 10]. Ese artículo es una nota breve sobre aspectos topológicos del caos y las cascadas de duplicación de período, y estudia un sistema de Lorenz forzado [1]. Fleurantin y Mireles James (2020) señalaron que las ecuaciones no aparecen en la obra de Aizawa y calificaron el nombre de inapropiado [13]; en noviembre de 2026, dysts rebautizó su entrada como "Langford" por ese motivo [14]. La app sigue usando el nombre conocido.

Esa ruta hacia el caos tuvo importancia histórica. Landau (1944) había imaginado el inicio de la turbulencia como una pila creciente de frecuencias independientes [12]. Ruelle y Takens (1971) sostuvieron que ese movimiento es frágil: cerca de un flujo con cuatro frecuencias independientes hay cambios arbitrariamente pequeños que producen un atractor extraño [3]; Newhouse, Ruelle y Takens (1978) redujeron ese número a tres [4]. "Arbitrariamente pequeños" se entiende en el sentido de los matemáticos: esos cambios existen, lo que no los hace probables en un experimento concreto [15]. El experimento de Gollub y Swinney con un fluido entre cilindros en rotación (1975) vio aparecer frecuencias nuevas una a una y luego, en un umbral nítido, ruido de banda ancha: en contra de la imagen de Landau y en línea con las ideas de Ruelle y Takens [5]. Modelos como el de Langford permitieron a los matemáticos ver en una computadora cómo se rompe un toro [2, 13].

La amplia fama del atractor es reciente y visual. En la década de 2010 ya era uno de los favoritos de las galerías de atractores, de la animación, de la impresión 3D y de los artistas generativos, con el nombre de Aizawa y con los valores de parámetros que se usan aquí [13, 16]. La página más antigua de ese tipo que pudimos abrir, un tutorial de atractores de Jürgen Meier, remite a una entrada de blog de 2011 que ya no está en línea [16]. No pudimos averiguar quién puso por primera vez el nombre de Aizawa a estas ecuaciones, ni por qué.

## En chaotic_sound

La perilla recorre $e$ de 0.1267 a 0.2508. El valor por defecto, 0.1867, está en $u = 0.483$; el valor de dysts, 0.25, en $u = 0.99$. Los tiempos están en unidades del sistema.

- **Afinación.** La app afina con el centroide del pico de $x$ (prominencia 0.56 en el valor por defecto, al menos 0.35 en todo el recorrido). $P = 2\pi/d = 1.7952$ en todas partes, así que A4 avanza unas 790 unidades de tiempo por segundo. Los errores de afinación medidos quedan por debajo de 0.1 cent: el sistema más preciso del catálogo.
- **Nota fija no hace nada.** El período es el mismo en cualquier posición de la perilla, así que la nota es la misma con Nota fija activada o desactivada.
- **Cuán caótico es.** $\lambda \approx 0.11$ por unidad de tiempo en el valor por defecto, unos 0.19 por vuelta. El 75% de los 130 puntos de la tabla son caóticos; la ventana ancha en 0.221–0.240 es la principal excepción.
- **Nivel.** $x$ e $y$ tienen un volumen a picos (factor de cresta robusto de hasta 3.7) y suenan con un RMS de 0.25 en el valor por defecto, que baja a 0.21–0.23 en el peor caso. $z$ suena siempre a 0.25.
- **Acoplamiento.** La variable acoplada por defecto es $z$: su umbral de enganche es $\kappa \approx 1.0$ (0.5–1.3 según la perilla), y dos gemelos se enganchan con cualquier acoplamiento a partir de 0.3. A través de $x$ o de $y$, los seguidores se enganchan desde un umbral más bajo (0.6), pero solo para $\kappa$ entre 3 y 10; con los tirones más fuertes (perilla de acoplamiento por encima de unos 0.87), la mitad de ellos siguen separados. Las guías hostiles no provocan reinicios de seguridad en ninguna variable.
- **Módulo Caos.** En la sección de $x$ o de $y$, la compuerta sube exactamente una vez por vuelta (dispersión de intervalos 0.00), un reloj perfecto; en $z$ sube unas cuatro veces más despacio y de forma irregular.

## Notas de sonido

Por completar tras las pruebas de escucha.

## Referencias

1. Aizawa, Y., & Uezu, T. (1982). Topological aspects in chaos and in 2^k-period doubling cascade. *Progress of Theoretical Physics*, 67(3), 982–985. https://doi.org/10.1143/PTP.67.982
2. Langford, W. F. (1984). Numerical studies of torus bifurcations. In *Numerical Methods for Bifurcation Problems* (International Series of Numerical Mathematics, vol. 70, pp. 285–295). Birkhäuser. https://doi.org/10.1007/978-3-0348-6256-1_19
3. Ruelle, D., & Takens, F. (1971). On the nature of turbulence. *Communications in Mathematical Physics*, 20(3), 167–192. https://doi.org/10.1007/BF01646553
4. Newhouse, S., Ruelle, D., & Takens, F. (1978). Occurrence of strange Axiom A attractors near quasi periodic flows on T^m, m ≥ 3. *Communications in Mathematical Physics*, 64(1), 35–40. https://doi.org/10.1007/BF01940759
5. Gollub, J. P., & Swinney, H. L. (1975). Onset of turbulence in a rotating fluid. *Physical Review Letters*, 35(14), 927–930. https://doi.org/10.1103/PhysRevLett.35.927
6. Hopf, E. (1942). Abzweigung einer periodischen Lösung von einer stationären Lösung eines Differentialsystems. *Berichte der Mathematisch-Physischen Klasse der Sächsischen Akademie der Wissenschaften zu Leipzig*, 94, 1–22.
7. Kuznetsov, Yu. A. (2004). *Elements of Applied Bifurcation Theory* (3rd ed.). Springer. https://doi.org/10.1007/978-1-4757-3978-7
8. Guckenheimer, J., & Holmes, P. (1983). *Nonlinear Oscillations, Dynamical Systems, and Bifurcations of Vector Fields*. Springer. https://doi.org/10.1007/978-1-4612-1140-2
9. Strogatz, S. H. (2024). *Nonlinear Dynamics and Chaos* (3rd ed.). CRC Press. https://doi.org/10.1201/9780429398490
10. Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. arXiv:2110.05266. Code and metadata: https://github.com/GilpinLab/dysts
11. Pikovsky, A., Rosenblum, M., & Kurths, J. (2001). *Synchronization: A Universal Concept in Nonlinear Sciences*. Cambridge University Press. https://doi.org/10.1017/CBO9780511755743
12. Landau, L. D. (1944). On the problem of turbulence. *Doklady Akademii Nauk SSSR*, 44, 339–342.
13. Fleurantin, E., & Mireles James, J. D. (2020). Resonant tori, transport barriers, and chaos in a vector field with a Neimark–Sacker bifurcation. *Communications in Nonlinear Science and Numerical Simulation*, 85, 105226. https://doi.org/10.1016/j.cnsns.2020.105226 (preprint: arXiv:1905.08828)
14. Gilpin, W. (2026, November 7). Rename Aizawa to Langford and correct its citation [commit 620eaf2]. *dysts*, GitHub. https://github.com/GilpinLab/dysts/commit/620eaf28e62ec5ec81f15abc7291f5600c675a4b
15. Cross, M. C. (n.d.). Ruelle–Takens theorem (Chapter 21 of lecture notes on chaos). California Institute of Technology. https://www.its.caltech.edu/~mcc/Chaos_Course/Lesson21/RTN.pdf
16. Meier, J. (n.d.). 2.2 Aizawa Attraktor. In *Attraktoren* (tutorial for Cinema 4D plugins). http://www.3d-meier.de/tut19/Seite3.html (archivada desde 2017)

## Fuentes

La historia y las atribuciones de esta página se comprobaron en diciembre de 2026 con las obras siguientes. La nota tras cada una dice qué pudimos leer.

- Aizawa, Y., & Uezu, T. (1982). Topological aspects in chaos and in 2^k-period doubling cascade. *Progress of Theoretical Physics*, 67(3), 982–985. https://doi.org/10.1143/PTP.67.982 (resumen)
- Langford, W. F. (1984). Numerical studies of torus bifurcations. In *Numerical Methods for Bifurcation Problems* (International Series of Numerical Mathematics, vol. 70, pp. 285–295). Birkhäuser. https://doi.org/10.1007/978-3-0348-6256-1_19 (ficha de catálogo)
- Fleurantin, E., & Mireles James, J. D. (2020). Resonant tori, transport barriers, and chaos in a vector field with a Neimark–Sacker bifurcation. *Communications in Nonlinear Science and Numerical Simulation*, 85, 105226. https://doi.org/10.1016/j.cnsns.2020.105226 (texto completo)
- Gilpin, W. (2026, November 7). Rename Aizawa to Langford and correct its citation [commit 620eaf2]. *dysts*, GitHub. https://github.com/GilpinLab/dysts/commit/620eaf28e62ec5ec81f15abc7291f5600c675a4b (texto completo)
- Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. https://github.com/GilpinLab/dysts (fragmento)
- Ruelle, D., & Takens, F. (1971). On the nature of turbulence. *Communications in Mathematical Physics*, 20(3), 167–192. https://doi.org/10.1007/BF01646553 (texto completo)
- Newhouse, S., Ruelle, D., & Takens, F. (1978). Occurrence of strange Axiom A attractors near quasi periodic flows on T^m, m ≥ 3. *Communications in Mathematical Physics*, 64(1), 35–40. https://doi.org/10.1007/BF01940759 (ficha de catálogo)
- Cross, M. C. (n.d.). Ruelle–Takens theorem (Chapter 21 of lecture notes on chaos). California Institute of Technology. https://www.its.caltech.edu/~mcc/Chaos_Course/Lesson21/RTN.pdf (fragmento)
- Gollub, J. P., & Swinney, H. L. (1975). Onset of turbulence in a rotating fluid. *Physical Review Letters*, 35(14), 927–930. https://doi.org/10.1103/PhysRevLett.35.927 (resumen)
- Wikipedia contributors. Landau–Hopf theory of turbulence. *Wikipedia*. https://en.wikipedia.org/wiki/Landau%E2%80%93Hopf_theory_of_turbulence (texto completo)
- Meier, J. (n.d.). 2.2 Aizawa Attraktor. In *Attraktoren*. http://www.3d-meier.de/tut19/Seite3.html (texto completo)
