<!-- Traducción al español de docs/systems/rucklidge.md (ADR 0030). El texto inglés es la fuente; esta página cambia palabras, nunca contenido. -->

# Sistema de Rucklidge

> Una convección que se disputan dos efectos: el calor impulsa los rollos y un segundo efecto (un campo magnético, o la sal) intenta detenerlos. Los rollos se mecen de un lado a otro e invierten su sentido de giro al azar.

## En pocas palabras

Si calientas desde abajo una capa de fluido, empieza a voltearse en rollos: el fluido caliente sube por un lado y el frío baja por el otro. Eso es convección sin más, y el famoso modelo de Lorenz es una caricatura de ella [5]. En la convección *doble* entra en juego un segundo efecto: un campo magnético que atraviesa un fluido conductor de la electricidad (como en el Sol), o una sal disuelta cuya concentración cambia con la profundidad (como en el océano). El segundo efecto se opone al volteo, y la competencia puede hacer que los rollos oscilen en lugar de girar de forma constante [6].

En 1992, Alastair Rucklidge redujo un sistema así a tres ecuaciones [1]. En ellas, los rollos se mecen en un sentido, con oscilaciones cada vez más amplias, y luego, en un momento imprevisible, empiezan a mecerse en el sentido contrario.

Para quien hace música: $z$ sube y baja una vez por vaivén, un pulso de altura clara; $x$ e $y$ llevan las inversiones de sentido y suenan ásperas y con una altura apenas definida.

## Ecuaciones

$$
\begin{aligned}
\dot{x} &= -a\,x + b\,y - y\,z\\
\dot{y} &= x\\
\dot{z} &= -z + y^2
\end{aligned}
$$

- $y$: la intensidad y el sentido del volteo (su signo indica hacia dónde giran los rollos); $x = \dot y$ es su ritmo de cambio.
- $z$: un modo impulsado por el cuadrado del movimiento, así que no le importa el sentido de giro (como la $z$ de Lorenz). Se realimenta a través de $-y\,z$ y limita el crecimiento.
- $a = 2$: la amortiguación. $b$: el impulso; la perilla.
- La correspondencia exacta de $x$, $y$, $z$ con los modos del fluido en la deducción de Rucklidge está por comprobar en el artículo.

Escrita solo en términos de $y$, queda $\ddot y = -a\,\dot y + b\,y - y\,z$: un oscilador empujado lejos del reposo ($+b\,y$) y frenado por $z$, que va con retraso respecto a $y^2$.

**Un pariente.** Reescalar el tiempo por $\sqrt b$, y las variables en consecuencia, convierte estas ecuaciones en el sistema de Shimizu–Morioka $\dot X = Y$, $\dot Y = X - \lambda Y - X W$, $\dot W = -\alpha W + X^2$ con $\lambda = a/\sqrt b$ y $\alpha = 1/\sqrt b$ (cálculo nuestro). En el valor por defecto, $\lambda = 0.81$ y $\alpha = 0.40$, cerca de los valores que estudiaron Shimizu y Morioka en 1980 [3] (por comprobar: qué valores usaron).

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

- **Equilibrios:** el origen (sin movimiento), una silla para todo $b > 0$; y $(0, \pm\sqrt b, b)$, rollos constantes que giran en uno u otro sentido. Su polinomio característico es $\lambda^3 + 3\lambda^2 + 2\lambda + 2b$ (con $a = 2$; cálculo nuestro), así que son estables para $b < 3$. En el valor por defecto los autovalores son $-3.45$ y $0.22 \pm 1.87i$: cada uno es una silla-foco de la que las órbitas se alejan en espiral.
- **Simetría:** $(x, y, z) \mapsto (-x, -y, z)$: girar en el otro sentido es igual de válido.
- **Disipación:** divergencia constante $-(a + 1) = -3$.
- **Exponente de Lyapunov:** 0.15 por unidad de tiempo en el valor por defecto (catálogo), unos 0.57 por vaivén: el caos más fuerte por período de los cuatro sistemas añadidos en el ADR 0029. dysts indica 0.19 en $b = 6.7$ y una dimensión de Kaplan–Yorke de 2.06 [11].
- **Inversiones:** en nuestra simulación en el valor por defecto, el signo de $x$ se mantuvo en promedio durante 1.4 vaivenes.
- **Mecanismo de Shilnikov:** las órbitas homoclínicas del origen organizan el caos, como en la teoría de Shilnikov [4, 9] (por comprobar: qué bifurcación homoclínica identificó Rucklidge).

## Historia

El modelo de Rucklidge salió de la escuela de dinámica de fluidos astrofísica de Cambridge, donde Nigel Weiss y Michael Proctor habían estudiado la magnetoconvección (por comprobar: la afiliación y los directores de Rucklidge en 1992) [6]. Su artículo de 1992 en el *Journal of Fluid Mechanics*, "Chaos in models of double convection", dedujo las tres ecuaciones como modelo de la convección bidimensional en una capa horizontal con restricciones laterales, válido cerca de un punto especial del espacio de parámetros donde se encuentran dos inestabilidades (por comprobar) [1]. Después publicó un estudio del caos en un modelo de bajo orden de la magnetoconvección [2].

Las ecuaciones tuvieron un precursor. Shimizu y Morioka (1980) habían estudiado un modelo que, según nuestro reescalado, es equivalente, y encontraron que una oscilación simétrica puede perder su simetría [3] (por comprobar: si Rucklidge señaló la equivalencia). Las ecuaciones de Lorenz (1963), también una caricatura de la convección, están en el origen de esta línea [5]; la convección en una capa calentada desde abajo se estudiaba desde Rayleigh (1916) [12].

El análisis de Rucklidge mostró que el caos de su modelo está organizado por órbitas que salen del estado de reposo y vuelven a él, el mecanismo que Shilnikov describió en la década de 1960 [4]. Glendinning y Sparrow (1984) habían estudiado en detalle lo que ocurre cerca de esas órbitas homoclínicas [9].

## En chaotic_sound

La perilla recorre $b$ de 4.6 a 7.6, con ambos extremos fijados a mano a partir del cribado. El valor por defecto, 6.1, está en $u = 0.5$; el valor de dysts, 6.7, está en $u = 0.7$. Los tiempos están en unidades del sistema.

- **Afinación.** La aplicación afina con el centroide del pico de $z$ (prominencia 0.49 en el valor por defecto, al menos 0.29 en todo el recorrido); $x$ e $y$ tienen una altura apenas definida (0.04 y 0.08). En el valor por defecto $P = 3.660$, así que A4 avanza unas 1 610 unidades de tiempo por segundo. Los errores de afinación medidos promedian de −2.4 a −5.1 cents (peor render individual: 8.9 cents): un sesgo constante hacia abajo de unos 3.6 cents.
- **Cómo se mueve el período.** $P$ baja de forma suave de 4.820 a 3.175 (723 cents; ningún escalón mayor del 1.3%). Con Nota fija desactivada, la nota queda 4.8 semitonos por debajo en el extremo inferior y 2.5 por encima en el superior.
- **Cuán caótico es.** $\lambda \approx 0.15$ por unidad de tiempo en el valor por defecto, 0.57 por vaivén. Los 130 puntos de la tabla son todos caóticos: no hay ventanas periódicas en la perilla.
- **Nivel.** $y$ y $z$ suenan con RMS 0.25 en todas partes; $x$, con más picos (factor de cresta robusto de hasta 3.8), baja a 0.21 en el peor caso.
- **Acoplamiento.** La variable acoplada por defecto es $y$: umbral de enganche $\kappa \approx 2.1$ en el valor por defecto (2.1–3.0 a lo largo de la perilla); dos gemelos se enganchan a partir de un acoplamiento de unos 0.4, sin escapes. Las señales de guía hostiles no provocan reinicios de seguridad.
- **Módulo Caos.** En la sección $y$, el gate sube solo unas 3.6 veces cada 10 períodos (una vez por inversión de sentido, de forma irregular); en $z$, una vez por vaivén.

## Notas de sonido

Por completar tras las pruebas de escucha.

## Referencias

1. Rucklidge, A. M. (1992). Chaos in models of double convection. *Journal of Fluid Mechanics*, 237, 209–229. https://doi.org/10.1017/S0022112092003392
2. Rucklidge, A. M. (1993). Chaos in a low-order model of magnetoconvection. *Physica D*, 62, 323–337. (No comprobado.)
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
