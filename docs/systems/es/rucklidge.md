<!-- Draft written by an AI agent; facts need human review before publishing. History checked against sources on 2026-12-18 (docs/systems/sources-check.md). Last updated: 2026-12-18 -->

# Sistema de Rucklidge

> Una convección que se disputan dos efectos: el calor impulsa los rollos y un campo magnético vertical (o la rotación de la capa) los frena. Los rollos se mecen de un lado a otro e invierten su sentido de giro al azar.

## En pocas palabras

Si calientas desde abajo una capa de fluido, empieza a voltearse en rollos: el fluido caliente sube por un lado y el frío baja por el otro. Eso es convección sin más, y el famoso modelo de Lorenz es una caricatura de ella [5]. En la convección *doble* entra en juego un segundo efecto: un campo magnético que atraviesa un fluido conductor de la electricidad (como en el Sol), una sal disuelta cuya concentración cambia con la profundidad (como en el océano) o la rotación de la capa. El segundo efecto se opone al volteo, y la competencia puede hacer que los rollos oscilen en lugar de girar de forma constante [1, 6].

En 1992, Alastair Rucklidge mostró que la convección en rollos altos y estrechos, con un campo magnético vertical o en una capa en rotación, se reduce a estas tres ecuaciones cerca del punto en el que la convección constante y la oscilante aparecen a la vez [1]. En ellas, los rollos se mecen de un lado a otro en torno a un sentido de giro y, en momentos imprevisibles, pasan al otro. En el caos más suave, señaló Rucklidge, el tamaño de las oscilaciones apenas cambia; solo el sentido del volteo es imprevisible [1].

Para quien hace música: $z$ sube y baja una vez por vaivén, un pulso de altura clara; $x$ e $y$ llevan las inversiones de sentido y suenan ásperas y con una altura apenas definida.

## Ecuaciones

$$
\begin{aligned}
\dot{x} &= -a\,x + b\,y - y\,z\\
\dot{y} &= x\\
\dot{z} &= -z + y^2
\end{aligned}
$$

- $y$: la amplitud de los rollos de convección (la función de corriente es proporcional a ella), así que su signo indica hacia dónde giran; $x = \dot y$ es su ritmo de cambio [1, 2].
- $z$: la temperatura promediada en horizontal, impulsada por el cuadrado del movimiento, así que no le importa el sentido de giro (como la $z$ de Lorenz) [2]. Se realimenta a través de $-y\,z$ y limita el crecimiento.
- $a = 2$: la amortiguación. $b$: el impulso; la perilla. Rucklidge escribió las ecuaciones como $\dot u = \kappa u - \lambda v - v w$, $\dot v = u$, $\dot w = -w + v^2$, así que $a = -\kappa$ y $b = -\lambda$ [1]. En su identificación $R = R_C + \kappa - \lambda$, donde $R$ es el número de Rayleigh (el calentamiento) y $R_C$ su valor en el punto especial [2], de modo que subir $b$ significa calentar más (lectura nuestra). Los valores de dysts $a = 2$, $b = 6.7$ son los de una trayectoria caótica que Rucklidge dibujó, $(\kappa, \lambda) = (-2.0, -6.7)$ [1].

Escrita solo en términos de $y$, queda $\ddot y = -a\,\dot y + b\,y - y\,z$: un oscilador empujado lejos del reposo ($+b\,y$) y frenado por $z$, que va con retraso respecto a $y^2$.

**Un pariente.** Reescalar el tiempo por $\sqrt b$, y las variables en consecuencia, convierte estas ecuaciones en el sistema de Shimizu–Morioka $\dot X = Y$, $\dot Y = X - \lambda Y - X W$, $\dot W = -\alpha W + X^2$ con $\lambda = a/\sqrt b$ y $\alpha = 1/\sqrt b$ (cálculo nuestro); en el valor por defecto, $\lambda = 0.81$ y $\alpha = 0.40$. El propio Rucklidge señaló la equivalencia: Shimizu y Morioka habían propuesto las ecuaciones en 1980 como un modelo *ad hoc* de las ecuaciones de Lorenz, pero solo estudiaron valores muy grandes de lo que aquí es $b$, mientras que él estudió valores de orden 1 [1, 3].

## El parámetro que controlas

$b$ es el impulso, con $a = 2$ fijo. Las dos primeras filas son exactas; el resto sale de nuestros propios barridos:

| $b$ | Qué ocurre |
|---|---|
| por debajo de 3 | Los rollos se asientan en un volteo constante, en un sentido o en el otro: los equilibrios $(0, \pm\sqrt b, b)$ atraen. |
| 3 | Bifurcación de Hopf: los rollos constantes empiezan a oscilar. |
| ≈ 4.0–4.4 | Distintos puntos de partida dan distintos períodos (de 5.2 a 12.4 unidades de tiempo en 4.02), y la altura podría salir desviada una octava. |
| 4.6 | Extremo inferior de la perilla, fijado a mano. |
| 6.1 | El valor por defecto de chaotic_sound, a mitad de la perilla. |
| 6.7 | El valor de dysts, en 0.70 de la perilla. |
| 7.6 | Extremo superior de la perilla, fijado a mano: por encima, la altura de $z$ se desvanece (prominencia por debajo de 0.3). |
| ≈ 10 | Altura apenas definida: prominencia de $z$ de unos 0.1. |

Subir $b$ acorta el vaivén: el período baja de 4.82 a 3.17 unidades de tiempo a lo largo de la perilla.

## Propiedades

- **Equilibrios:** el origen (sin movimiento) y $(0, \pm\sqrt b, b)$, rollos constantes que giran en uno u otro sentido. El origen es una silla para todo $b > 0$, con autovalores reales ($1.66$, $-1$ y $-3.66$ en el valor por defecto; cálculo nuestro). El polinomio característico de los rollos constantes es $\lambda^3 + 3\lambda^2 + 2\lambda + 2b$ (con $a = 2$; cálculo nuestro), así que son estables para $b < 3$. En el valor por defecto sus autovalores son $-3.45$ y $0.22 \pm 1.87i$: los dos equilibrios de rollos constantes son sillas-foco, de las que las órbitas se alejan en espiral; el origen no lo es.
- **Simetría:** $(x, y, z) \mapsto (-x, -y, z)$: girar en el otro sentido es igual de válido.
- **Disipación:** divergencia constante $-(a + 1) = -3$.
- **Exponente de Lyapunov:** 0.15 por unidad de tiempo en el valor por defecto (catálogo), unos 0.57 por vaivén: el caos más fuerte por período de los cuatro sistemas añadidos en el ADR 0029. dysts indica 0.19 en $b = 6.7$ y una dimensión de Kaplan–Yorke de 2.06 [11].
- **Inversiones:** en nuestra simulación en el valor por defecto, el signo de $x$ se mantuvo en promedio durante 1.4 vaivenes.
- **Cómo nace el caos:** Rucklidge encontró dos caminos [1]. En una *explosión homoclínica*, las órbitas que salen de la silla del origen y vuelven a ella dan paso a infinitas órbitas irregulares, el mismo mecanismo que en las ecuaciones de Lorenz. Y, para $\lambda$ por debajo de unos $-6$ ($b$ por encima de unos 6 aquí), una cascada completa de duplicaciones de período. El mecanismo de Shilnikov, un regreso a una silla-foco [4, 9], aparece en su modelo solo más lejos, como una línea de conexiones homoclínicas con los rollos constantes [1].

## Historia

Rucklidge hizo este trabajo en el Department of Applied Mathematics and Theoretical Physics de Cambridge, bajo la dirección de Nigel Weiss [1]. Weiss y Michael Proctor habían publicado en 1982 una revisión sobre la magnetoconvección, la interacción entre la convección y los campos magnéticos en el Sol y en otras estrellas [6]. El artículo de Rucklidge de 1992 en el *Journal of Fluid Mechanics*, «Chaos in models of double convection», dedujo modelos de bajo orden para la convección bidimensional en una capa horizontal con restricciones laterales, en cuatro situaciones: con sal, con un campo magnético vertical u horizontal, y en una capa en rotación [1]. Los modelos valen cerca de un punto de Takens–Bogdanov, donde coinciden el inicio de la convección constante y el de la oscilante, y son exactos en el límite de rollos altos y estrechos [1, 2]. Con sal y con un campo horizontal recuperó ecuaciones que Proctor y Weiss habían estudiado; con un campo vertical y con rotación encontró estas ecuaciones nuevas y mostró que son caóticas, lo que establece la existencia de caos en las ecuaciones completas de ese tipo de convección, en ese límite [1]. Después publicó, en 1993, un estudio detallado de las bifurcaciones de este modelo [2].

Las ecuaciones tuvieron un precursor, que el propio Rucklidge señaló. Shimizu y Morioka (1980) habían propuesto un conjunto equivalente como modelo *ad hoc* de las ecuaciones de Lorenz para números de Rayleigh grandes, y estudiaron cómo una oscilación simétrica puede volverse asimétrica [1, 3]. A. L. Shil'nikov también estudió las ecuaciones de forma independiente [2]. Las ecuaciones de Lorenz (1963), también una caricatura de la convección, están en el origen de esta línea [5]; a diferencia de ellas, las de Rucklidge describen el fluido con precisión en el intervalo en el que aparece su caos [1]. La convección en una capa calentada desde abajo se analizaba desde Rayleigh (1916) [12].

El análisis de Rucklidge mostró que el caos de su modelo empieza, como en las ecuaciones de Lorenz, con órbitas que salen del estado de reposo, una silla, y vuelven a él, y no por el mecanismo de Shilnikov en torno a una silla-foco, que es el que produce el caos del modelo emparentado con sal [1]. Glendinning y Sparrow (1984) habían estudiado lo que ocurre cerca de esas órbitas homoclínicas [9].

## En chaotic_sound

La perilla recorre $b$ de 4.6 a 7.6, con ambos extremos fijados a mano a partir del cribado. El valor por defecto, 6.1, está en $u = 0.5$; el valor de dysts, 6.7, está en $u = 0.7$. Los tiempos están en unidades del sistema.

- **Afinación.** La aplicación afina con el centroide del pico de $z$ (prominencia 0.49 en el valor por defecto, al menos 0.29 en todo el recorrido); $x$ e $y$ tienen una altura apenas definida (0.04 y 0.08). En el valor por defecto $P = 3.660$, así que A4 avanza unas 1 610 unidades de tiempo por segundo. Los errores de afinación medidos promedian de −2.4 a −5.1 cents (peor render individual: 8.9 cents): un sesgo constante hacia abajo de unos 3.6 cents.
- **Cómo se mueve el período.** $P$ baja de forma suave de 4.820 a 3.175 (723 cents; ningún escalón mayor del 1.3%). Con Nota fija desactivada, la nota queda 4.8 semitonos por debajo en el extremo inferior y 2.5 por encima en el superior.
- **Cuán caótico es.** $\lambda \approx 0.15$ por unidad de tiempo en el valor por defecto, 0.57 por vaivén. Los 130 puntos de la tabla son todos caóticos: no hay ventanas periódicas en la perilla.
- **Nivel.** $y$ y $z$ suenan con RMS 0.25 en todas partes; $x$, con más picos (factor de cresta robusto de hasta 3.8), baja a 0.21 en el peor caso.
- **Acoplamiento.** La variable acoplada por defecto es $y$: umbral de enganche $\kappa \approx 2.1$ en el valor por defecto (2.1–3.0 a lo largo de la perilla); dos gemelos se enganchan a partir de un acoplamiento de unos 0.4, sin escapes. Las señales de guía hostiles no provocan reinicios de seguridad.
- **Módulo Caos.** En la sección $y$, el gate sube solo unas 3.6 veces cada 10 períodos (una vez por inversión de sentido, de forma irregular); en $z$, una vez por vaivén.

## Notas de sonido

Por completar tras las pruebas de escucha.

## Referencias

1. Rucklidge, A. M. (1992). Chaos in models of double convection. *Journal of Fluid Mechanics*, 237, 209–229. https://doi.org/10.1017/S0022112092003392
2. Rucklidge, A. M. (1993). Chaos in a low-order model of magnetoconvection. *Physica D*, 62(1–4), 323–337. https://doi.org/10.1016/0167-2789(93)90291-8
3. Shimizu, T., & Morioka, N. (1980). On the bifurcation of a symmetric limit cycle to an asymmetric one in a simple model. *Physics Letters A*, 76(3–4), 201–204. https://doi.org/10.1016/0375-9601(80)90466-1
4. Shil'nikov, L. P. (1965). A case of the existence of a denumerable set of periodic motions. *Soviet Mathematics Doklady*, 6, 163–166.
5. Lorenz, E. N. (1963). Deterministic nonperiodic flow. *Journal of the Atmospheric Sciences*, 20(2), 130–141. https://doi.org/10.1175/1520-0469(1963)020<0130:DNF>2.0.CO;2
6. Proctor, M. R. E., & Weiss, N. O. (1982). Magnetoconvection. *Reports on Progress in Physics*, 45(11), 1317–1379. https://doi.org/10.1088/0034-4885/45/11/003
7. Guckenheimer, J., & Holmes, P. (1983). *Nonlinear Oscillations, Dynamical Systems, and Bifurcations of Vector Fields*. Springer. https://doi.org/10.1007/978-1-4612-1140-2
8. Sprott, J. C. (2010). *Elegant Chaos: Algebraically Simple Chaotic Flows*. World Scientific. https://doi.org/10.1142/7183
9. Glendinning, P., & Sparrow, C. (1984). Local and global behavior near homoclinic orbits. *Journal of Statistical Physics*, 35(5–6), 645–696. https://doi.org/10.1007/BF01010828
10. Strogatz, S. H. (2024). *Nonlinear Dynamics and Chaos* (3rd ed.). CRC Press. https://doi.org/10.1201/9780429398490
11. Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. arXiv:2110.05266. Código y metadatos: https://github.com/GilpinLab/dysts
12. Rayleigh, Lord (1916). On convection currents in a horizontal layer of fluid, when the higher temperature is on the under side. *Philosophical Magazine*, 32(192), 529–546. https://doi.org/10.1080/14786441608635602

## Fuentes

La historia y las atribuciones de esta página se comprobaron en diciembre de 2026 con las obras siguientes. La nota tras cada una dice qué pudimos leer.

- Rucklidge, A. M. (1992). Chaos in models of double convection. *Journal of Fluid Mechanics*, 237, 209–229. https://doi.org/10.1017/S0022112092003392 (texto completo)
- Rucklidge, A. M. (1993). Chaos in a low-order model of magnetoconvection. *Physica D*, 62(1–4), 323–337. https://doi.org/10.1016/0167-2789(93)90291-8 (fragmento)
- Shimizu, T., & Morioka, N. (1980). On the bifurcation of a symmetric limit cycle to an asymmetric one in a simple model. *Physics Letters A*, 76(3–4), 201–204. https://doi.org/10.1016/0375-9601(80)90466-1 (ficha de catálogo)
- Proctor, M. R. E., & Weiss, N. O. (1982). Magnetoconvection. *Reports on Progress in Physics*, 45(11), 1317–1379. https://doi.org/10.1088/0034-4885/45/11/003 (resumen)
- Glendinning, P., & Sparrow, C. (1984). Local and global behavior near homoclinic orbits. *Journal of Statistical Physics*, 35(5–6), 645–696. https://doi.org/10.1007/BF01010828 (ficha de catálogo)
- Lorenz, E. N. (1963). Deterministic nonperiodic flow. *Journal of the Atmospheric Sciences*, 20(2), 130–141. https://doi.org/10.1175/1520-0469(1963)020<0130:DNF>2.0.CO;2 (ficha de catálogo)
- Rayleigh, Lord (1916). On convection currents in a horizontal layer of fluid, when the higher temperature is on the under side. *Philosophical Magazine*, 32(192), 529–546. https://doi.org/10.1080/14786441608635602 (ficha de catálogo)
- Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. https://github.com/GilpinLab/dysts (fragmento)
