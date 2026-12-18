<!-- Draft written by an AI agent; facts need human review before publishing. History checked against sources on 2026-12-18 (docs/systems/sources-check.md). Last updated: 2026-12-18 -->

# El jerk de Sprott

> La respuesta a un acertijo: ¿cuántos términos, como mínimo, necesita una ecuación para ser caótica? Una ecuación para un punto en movimiento, un término al cuadrado, un parámetro, en equilibrio sobre el filo de una navaja.

## En pocas palabras

Las leyes de Newton relacionan la fuerza con la aceleración, y por eso casi toda la física se escribe con derivadas segundas. Un paso más allá está el *jerk*, la rapidez con que cambia la aceleración [8]: el tirón que sientes cuando arranca un ascensor o cuando un conductor pisa el freno de golpe. Una regla que fija el jerk a partir de la posición, la velocidad y la aceleración es una *ecuación jerk*, y muchos sistemas caóticos pueden reescribirse como una de ellas [5, 6].

En 1996, el físico H. P. W. Gottlieb preguntó en el *American Journal of Physics* cuál podría ser la función jerk más sencilla que diera caos [4]. El físico J. C. (Clint) Sprott, que llevaba tiempo buscando flujos caóticos sencillos con la computadora [3], respondió en 1997 con una ecuación cuyo jerk tiene solo tres términos, uno de ellos al cuadrado: cinco términos en total cuando se escribe como tres ecuaciones de primer orden [1, 2]. Es caótica solo en una franja estrechísima de su parámetro, y justo por debajo de esa franja el movimiento se escapa al infinito.

Para quien hace música: $x$ es una posición que oscila de un lado a otro con una altura casi fija, un tono puro y de altura muy definida, con un vaivén muy lento y suave.

## Ecuaciones

$$
\dddot{x} = -\mu\,\ddot{x} + \dot{x}^2 - x
$$

o, como tres ecuaciones de primer orden con $y = \dot x$ (velocidad) y $z = \dot y$ (aceleración):

$$
\begin{aligned}
\dot{x} &= y\\
\dot{y} &= z\\
\dot{z} &= -x + y^2 - \mu\,z
\end{aligned}
$$

- $-x$: un resorte que tira hacia el origen.
- $-\mu\,\ddot x$: una amortiguación, pero de la aceleración y no de la velocidad.
- $\dot x^2$: el único término no lineal. Empuja en el mismo sentido sea cual sea el sentido en que se mueve el punto.
- $\mu$ es el único parámetro; dysts usa el 2.017 de Sprott [1, 11].

## El parámetro que controlas

$\mu$ amortigua la aceleración. Todas las filas salen de nuestros propios barridos, salvo el valor de dysts:

| $\mu$ | Qué ocurre |
|---|---|
| por debajo de ≈ 2.0167 | Las órbitas se escapan al infinito: el atractor caótico deja de existir (una crisis de frontera [10]). |
| 2.017 | El valor de Sprott y el predeterminado de dysts: caótico, pero solo 0.0003 por encima del escape. No está en la perilla. |
| 2.0263 | El extremo inferior de la perilla, apartado del escape por el margen de seguridad del laboratorio. |
| 2.0285–2.0298, 2.0382, 2.0424, 2.0507–2.0512, 2.0537 | Ventanas periódicas estrechas. |
| 2.0413 | El valor predeterminado de chaotic_sound, a mitad de la perilla. |
| 2.055 | El extremo superior de la perilla: justo por encima, periódico. |

Toda la perilla abarca solo el 1.4% del valor. El período apenas se mueve: de 11.75 a 12.11 unidades de tiempo (53 cents).

## Propiedades

- **Equilibrio:** solo el origen. Sus autovalores resuelven $\lambda^3 + \mu\lambda^2 + 1 = 0$: en el valor predeterminado, $-2.24$ y $0.10 \pm 0.66i$ (nuestros), una silla-foco cuya lenta espiral hacia fuera (de período cercano a 9.5) marca el ritmo de las oscilaciones.
- **Simetría:** ninguna.
- **Disipación:** divergencia constante $-\mu$.
- **Exponente de Lyapunov:** 0.031 por unidad de tiempo en el valor predeterminado (catálogo), unos 0.36 por oscilación. dysts da 0.088 en $\mu = 2.017$ y una dimensión de Kaplan–Yorke de 2.03 [11]; la estimación del propio Sprott para ese valor fue 0.055, con una dimensión de 2.0265 [2].
- **Cuenca pequeña.** La mayoría de los puntos de partida al azar se escapan al infinito; solo se quedan los cercanos al atractor. dysts advierte que el atractor es "extremadamente sensible a las condiciones iniciales" [11]. El motor siempre arranca sobre el atractor.

## Historia

Sprott, físico de la Universidad de Wisconsin–Madison, recorrió con la computadora unos cien millones de sistemas cuadráticos elegidos al azar y en 1994 publicó diecinueve flujos caóticos, etiquetados de la A a la S, con cinco o seis términos cada uno, frente a los siete de los sistemas de Lorenz y de Rössler [3, 14]. Su búsqueda no encontró ningún caso caótico con cinco términos y una sola no linealidad [3]. Gottlieb (1996) señaló entonces que una sola variable necesita una ecuación de tercer orden para ser caótica, y preguntó por la función jerk más sencilla que diera caos [2, 4]. Sprott respondió con dos artículos en 1997: un repaso de funciones jerk caóticas sencillas en el *American Journal of Physics* [2] y, en *Physics Letters A*, "Simplest dissipative chaotic flow", la ecuación de esta página [1]. Con cinco términos y una no linealidad, es justo el tipo de flujo que la búsqueda de 1994 no había encontrado; Sprott lo atribuyó a lo estrechísimo del intervalo del parámetro en el que es caótica [1, 2].

Otros abordaron la cuestión al mismo tiempo. En el mismo número del *American Journal of Physics*, Linz (1997) mostró que los modelos de Rössler y de Lorenz pueden reescribirse como movimiento jerk [5]. Eichhorn, Linz y Hänggi (1998) determinaron cuándo un flujo tridimensional puede convertirse en una ecuación jerk y ordenaron las formas jerk de los flujos mínimos de Sprott por complejidad creciente [6]. Malasoma (2000) encontró una ecuación jerk con un término cúbico, tan sencilla como la de Sprott, que no cambia bajo $x \to -x$, y sugirió que es el ejemplo más sencillo de ese tipo [7, 15].

Sprott no demostró que su ecuación sea la más sencilla posible. La llamó lo que "parece ser" el flujo caótico disipativo algebraicamente más sencillo, porque tiene el menor número de términos que aún deja un parámetro ajustable y una sola no linealidad cuadrática [1]. Parte de la afirmación se demostró casi al mismo tiempo: Fu y Heidel (1997) probaron que los flujos disipativos tridimensionales con no linealidades cuadráticas y menos de cinco términos no pueden ser caóticos [15, 16]. Cinco términos es, por tanto, el mínimo para esos flujos.

Sprott también llevó las ecuaciones jerk sencillas a la electrónica. En 2000 describió circuitos caóticos hechos solo de resistencias, condensadores, diodos y amplificadores operacionales, que resuelven $\dddot x + A\ddot x + \dot x = G(x)$ con una $G$ lineal a trozos, como un valor absoluto, escalados a la banda audible para que las bifurcaciones y el caos puedan oírse [12, 15]. El circuito no resuelve la ecuación de esta página: en lugar del cuadrado de la velocidad, su no linealidad es una función lineal a trozos de la posición, que los diodos proporcionan con facilidad [12]. Más tarde repasó toda la familia de flujos algebraicamente sencillos en un libro, *Elegant Chaos* (2010) [9].

## En chaotic_sound

La perilla barre $\mu$ de 2.02625 a 2.055, un recorrido de solo el 1.4% de ancho. El valor predeterminado, 2.04125, está en $u = 0.52$; el valor de dysts, 2.017, queda por debajo de la perilla ($u = -0.32$). Los tiempos están en unidades del sistema.

- **Afinación.** La app afina con el centroide del pico de $x$, la variable de altura más definida del catálogo: prominencia 0.91 en el valor predeterminado y al menos 0.84 en todo el recorrido. En el valor predeterminado $P = 11.78$, así que un A4 recorre unas 5 180 unidades de tiempo por segundo. Los errores de afinación medidos promedian de −0.04 a +0.35 cents (el peor render individual, 1.2 cents).
- **Una altura casi fija.** $P$ se mueve solo 53 cents a lo largo de la perilla (el mayor paso, 1.2%); con Nota fija desactivada, la nota se mantiene a menos de medio semitono del objetivo (0.17 y 0.11 semitonos por debajo en los dos extremos).
- **Cuán caótico es.** $\lambda \approx 0.031$ por unidad de tiempo, 0.36 por oscilación en el valor predeterminado. El 89% de los 130 puntos de la tabla son caóticos.
- **Nivel.** Las tres variables suenan con RMS 0.25 (0.24 en el peor caso, para $z$).
- **Un seguidor frágil.** La variable acoplada por defecto es $y$: un gemelo arrastrado por el `sync` de su líder se engancha con cualquier acoplamiento a partir de 0.25 ($\kappa \approx 0.9$), sin reinicios. Pero una guía *ajena* (otro sistema, ruido o la salida de audio de un módulo) lo saca de su pequeña cuenca: con el acoplamiento predeterminado, un líder de Lorenz provocó unos 300 reinicios de seguridad en 2 s. Los reinicios mantienen el sonido finito, pero producen chasquidos. Es el único sistema del catálogo que no es seguro ante guías hostiles (ADR 0029).
- **Módulo Caos.** Cada sección da un reloj regular, una subida por oscilación; como fuente de melodías da solo dos notas.
- **La ruta (Recorrido: Ruta).** Un segundo recorrido da a la perilla $\mu$ de 2.16 hasta 2.0265, el fondo del recorrido caótico: aquí la perilla baja $\mu$, porque el jerk es caótico para los valores más chicos. Los hitos caen donde caen en todo sistema con ruta: una vuelta hasta 0.25 ($\mu \approx 2.126$), dos hasta 0.5 ($\mu \approx 2.071$), cuatro hasta 0.625 ($\mu \approx 2.061$), caos desde 0.75 ($\mu \approx 2.057$), y la ventana de período 3 sobre 0.851–0.899 ($\mu \approx 2.0301$–2.0291). En nuestras propias mediciones (tonalidad 0) $f_0/2$ queda unos 19 dB bajo la nota con dos vueltas, $f_0/4$ unos 35 dB bajo ella con cuatro, y $f_0/3$ unos 18 dB bajo ella en la ventana. De las tres rutas esta es la más fácil de oír, y su caos el más áspero: en 0.95 solo cerca del 20% de la potencia queda en esas líneas (medición nuestra).

## Notas de sonido

Por completar tras las pruebas de escucha.

## Referencias

1. Sprott, J. C. (1997). Simplest dissipative chaotic flow. *Physics Letters A*, 228(4–5), 271–274. https://doi.org/10.1016/S0375-9601(97)00088-1
2. Sprott, J. C. (1997). Some simple chaotic jerk functions. *American Journal of Physics*, 65(6), 537–543. https://doi.org/10.1119/1.18585
3. Sprott, J. C. (1994). Some simple chaotic flows. *Physical Review E*, 50(2), R647–R650. https://doi.org/10.1103/PhysRevE.50.R647
4. Gottlieb, H. P. W. (1996). What is the simplest jerk function that gives chaos? *American Journal of Physics*, 64(5), 525. https://doi.org/10.1119/1.18276
5. Linz, S. J. (1997). Nonlinear dynamical models and jerky motion. *American Journal of Physics*, 65(6), 523–526. https://doi.org/10.1119/1.18594
6. Eichhorn, R., Linz, S. J., & Hänggi, P. (1998). Transformations of nonlinear dynamical systems to jerky motion and its application to minimal chaotic flows. *Physical Review E*, 58(6), 7151–7164. https://doi.org/10.1103/PhysRevE.58.7151
7. Malasoma, J.-M. (2000). What is the simplest dissipative chaotic jerk equation which is parity invariant? *Physics Letters A*, 264(5), 383–389. https://doi.org/10.1016/S0375-9601(99)00819-1
8. Schot, S. H. (1978). Jerk: the time rate of change of acceleration. *American Journal of Physics*, 46(11), 1090–1094. https://doi.org/10.1119/1.11504
9. Sprott, J. C. (2010). *Elegant Chaos: Algebraically Simple Chaotic Flows*. World Scientific. https://doi.org/10.1142/7183
10. Grebogi, C., Ott, E., & Yorke, J. A. (1983). Crises, sudden changes in chaotic attractors, and transient chaos. *Physica D*, 7(1–3), 181–200. https://doi.org/10.1016/0167-2789(83)90126-4
11. Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. arXiv:2110.05266. Code and metadata: https://github.com/GilpinLab/dysts
12. Sprott, J. C. (2000). A new class of chaotic circuit. *Physics Letters A*, 266(1), 19–23. https://doi.org/10.1016/S0375-9601(00)00026-8
13. Strogatz, S. H. (2024). *Nonlinear Dynamics and Chaos* (3rd ed.). CRC Press. https://doi.org/10.1201/9780429398490
14. Rössler, O. E. (1976). An equation for continuous chaos. *Physics Letters A*, 57(5), 397–398. https://doi.org/10.1016/0375-9601(76)90101-8
15. Sprott, J. C., & Linz, S. J. (2000). Algebraically simple chaotic flows. *International Journal of Chaos Theory and Applications*, 5(2), 3–22. https://plasma2.physics.wisc.edu/pub_files/journal/Sprott126.pdf
16. Fu, Z., & Heidel, J. (1997). Non-chaotic behaviour in three-dimensional quadratic systems. *Nonlinearity*, 10(5), 1289–1303. https://doi.org/10.1088/0951-7715/10/5/014 (fe de erratas: *Nonlinearity*, 12(3), 739, 1999)

## Fuentes

La historia y las atribuciones de esta página se comprobaron en diciembre de 2026 con las obras siguientes. La nota tras cada una dice qué pudimos leer.

- Sprott, J. C. (1997). Simplest dissipative chaotic flow. *Physics Letters A*, 228(4–5), 271–274. https://doi.org/10.1016/S0375-9601(97)00088-1 (texto completo)
- Sprott, J. C. (1997). Some simple chaotic jerk functions. *American Journal of Physics*, 65(6), 537–543. https://doi.org/10.1119/1.18585 (texto completo)
- Sprott, J. C. (1994). Some simple chaotic flows. *Physical Review E*, 50(2), R647–R650. https://doi.org/10.1103/PhysRevE.50.R647 (texto completo)
- Gottlieb, H. P. W. (1996). What is the simplest jerk function that gives chaos? *American Journal of Physics*, 64(5), 525. https://doi.org/10.1119/1.18276 (ficha de catálogo)
- Linz, S. J. (1997). Nonlinear dynamical models and jerky motion. *American Journal of Physics*, 65(6), 523–526. https://doi.org/10.1119/1.18594 (resumen)
- Eichhorn, R., Linz, S. J., & Hänggi, P. (1998). Transformations of nonlinear dynamical systems to jerky motion and its application to minimal chaotic flows. *Physical Review E*, 58(6), 7151–7164. https://doi.org/10.1103/PhysRevE.58.7151 (resumen)
- Malasoma, J.-M. (2000). What is the simplest dissipative chaotic jerk equation which is parity invariant? *Physics Letters A*, 264(5), 383–389. https://doi.org/10.1016/S0375-9601(99)00819-1 (ficha de catálogo)
- Fu, Z., & Heidel, J. (1997). Non-chaotic behaviour in three-dimensional quadratic systems. *Nonlinearity*, 10(5), 1289–1303. https://doi.org/10.1088/0951-7715/10/5/014 (resumen)
- Sprott, J. C., & Linz, S. J. (2000). Algebraically simple chaotic flows. *International Journal of Chaos Theory and Applications*, 5(2), 3–22. https://plasma2.physics.wisc.edu/pub_files/journal/Sprott126.pdf (texto completo)
- Sprott, J. C. (2000). A new class of chaotic circuit. *Physics Letters A*, 266(1), 19–23. https://doi.org/10.1016/S0375-9601(00)00026-8 (texto completo)
- Schot, S. H. (1978). Jerk: the time rate of change of acceleration. *American Journal of Physics*, 46(11), 1090–1094. https://doi.org/10.1119/1.11504 (resumen)
- Sprott, J. C. (2010). *Elegant Chaos: Algebraically Simple Chaotic Flows*. World Scientific. https://doi.org/10.1142/7183 (ficha de catálogo)
- Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. https://github.com/GilpinLab/dysts (fragmento)
