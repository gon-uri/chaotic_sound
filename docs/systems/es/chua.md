<!-- Draft written by an AI agent; facts need human review before publishing. History checked against sources on 2026-12-18 (docs/systems/sources-check.md). Last updated: 2026-12-18 -->

# Circuito de Chua

> Cinco componentes electrónicos, esbozados en servilletas una noche de 1983, que ayudaron a demostrar que el caos es algo real y físico, y no un fallo informático.

## En pocas palabras

Casi todos los sistemas de este sintetizador nacieron como ecuaciones. El de Chua nació como el diseño de un circuito electrónico real: dos condensadores, una bobina, una resistencia y una pieza extraña, el «diodo de Chua». Los componentes corrientes solo absorben energía; este, alimentado por una batería, la devuelve al circuito. Los voltajes empiezan a girar en remolino, el remolino crece y, en algún momento, salta a un remolino gemelo, su imagen especular, y luego vuelve, sin repetir nunca el mismo camino.

Dibujado en 3D, el movimiento traza dos espirales una junto a otra: la **doble espiral**. Imagina un zumbido de lengüeta que mantiene su nota pero que de vez en cuando se pone del revés, en momentos que nadie puede predecir. Gira la perilla hacia abajo y los saltos cesan: el circuito da vueltas sobre una sola espiral, un zumbido más estable y más tonal.

## Ecuaciones

$$
\begin{aligned}
\dot{x} &= \alpha\,\bigl(y - x - h(x)\bigr)\\
\dot{y} &= x - y + z\\
\dot{z} &= -\beta\,y\\
h(x) &= m_1 x + \tfrac{1}{2}(m_0 - m_1)\bigl(|x+1| - |x-1|\bigr)
\end{aligned}
$$

- $x$, $y$: los voltajes en los condensadores $C_1$ (conectado en paralelo con el diodo) y $C_2$, divididos por el voltaje del punto de quiebre del diodo, $E$; $z = R\,i_L/E$: la corriente por la bobina $L$, en unidades de $E/R$. El tiempo se mide en unidades de $RC_2$ (la normalización habitual).
- $\alpha = C_2/C_1 = 15.6$ y $\beta = C_2R^2/L = 28$: cocientes entre valores de los componentes (los de dysts; en la app $\alpha$ es la perilla, con valor por defecto 15.8).
- $h(x)$: el diodo de Chua, tres tramos rectos con pendiente $m_0 = -8/7 \approx -1.143$ para $|x|<1$ y $m_1 = -5/7 \approx -0.714$ fuera de ese intervalo. Las dos pendientes son negativas: una «resistencia negativa».
- El término $y - x$ de $\dot{x}$ (y $x - y$ en $\dot{y}$) es la corriente por la resistencia ordinaria $R$ que acopla los dos condensadores.

**dysts frente al original.** Chua, Komuro y Matsumoto [5] incorporan al diodo la parte $-x$ de la corriente de la resistencia y escriben $\dot{x} = \alpha\,(y - \tilde h(x))$ con $\tilde h = x + h$, de modo que sus pendientes son $m_0+1 = -1/7$ y $m_1+1 = 2/7$; su punto clásico de doble espiral es $\alpha = 9$, $\beta = 100/7$. dysts [18] usa otro ajuste, $\alpha = 15.6$, $\beta = 28$, con las pendientes redondeadas. Un diodo real tiene cinco tramos, no tres: sus tramos exteriores se vuelven pasivos y mantienen acotados los voltajes [1, 7].

## El parámetro que controlas

La perilla fija $\alpha = C_2/C_1$; subirlo equivale a reducir $C_1$. Abajo está la secuencia para $\beta = 28$; los valores por debajo de 13.7 y la ventana cerca de 13.9 salen de nuestras propias simulaciones y cálculos de autovalores (corridas independientes coinciden).

| $\alpha$ | Qué ocurre |
|---|---|
| por debajo de ≈10.1 | El movimiento se asienta en uno de los dos equilibrios exteriores: silencio. |
| ≈10.1 | Pierden la estabilidad (de tipo Hopf) y nace una oscilación alrededor de cada uno. |
| ≈13.15–13.7 | Duplicación de período: período 2 desde ≈13.15, período 4 cerca de 13.6, período 8 cerca de 13.68, y luego caos. |
| 13.7–14.43 | Dos atractores caóticos de **espiral simple** (parecidos al de Rössler), imagen especular uno del otro, con estrechas ventanas periódicas (cerca de 13.9 y de 14.1). |
| ≈14.43 | Los gemelos se tocan y se funden en la **doble espiral** (crisis de fusión de atractores). |
| hasta ≈18.4 | Doble espiral, con estrechas ventanas periódicas. |
| ≈18.45 | En el modelo de tres tramos, las trayectorias escapan al infinito. |

Kennedy vio la misma historia en una placa de pruebas ajustando un solo componente: equilibrio, Hopf, períodos 1, 2 y 4, una ventana de período 3, un atractor de tipo Rössler, la doble espiral y, por último, un gran ciclo límite sobre los tramos exteriores del diodo [7]. Rodet *escuchó* la cascada con los parámetros de Chua, Komuro y Matsumoto [5] ($\beta = 100/7$, pendientes incorporadas $-1/7$ y $2/7$; las ecuaciones que imprime conservan el término $-x$, pero compara con el mapa de parámetros de ellos). En su simulación de Euler en tiempo real, $\alpha$ = 8.0, 8.2 y 8.24 dieron sonidos armónicos de período 1, 2 y 4, con la fundamental bajando a la mitad cada vez [10]. Él mismo advierte que su sencilla simulación se aparta un poco de la teoría; nuestra integración precisa sitúa el período 4 cerca de $\alpha \approx 8.4$.

## Propiedades

- **Atractor:** dos espirales entrelazadas; dimensión de Kaplan–Yorke ≈ 2.11 (dysts, con $\alpha = 15.6$).
- **Equilibrios:** el origen y $P^\pm = (\pm 1.5, 0, \mp 1.5)$, todos inestables en el valor por defecto ($\alpha = 15.8$), tal como Chua lo diseñó [1]. $P^\pm$ son puntos silla-foco (autovalores $\approx 0.31 \pm 4.53i$, $-6.14$): las trayectorias giran en espiral hacia afuera hasta que salen despedidas a través del centro.
- **Lineal a trozos:** en cada franja ($x<-1$, $|x|<1$, $x>1$) las ecuaciones son lineales y se resuelven de forma exacta, lo que hizo posible una demostración [5].
- **Simetría:** $(x,y,z)\mapsto(-x,-y,-z)$.
- **Disipación:** la divergencia es $\alpha/7 - 1$ en la franja central (≈ +1.26 en el valor por defecto: los volúmenes crecen) y $-2\alpha/7 - 1$ fuera de ella (≈ −5.51); en promedio, los volúmenes se contraen (los exponentes de dysts, con $\alpha = 15.6$, suman ≈ −3.86).
- **Exponentes de Lyapunov:** medimos $\lambda \approx 0.40$ en el valor por defecto y ≈ 0.43 en el valor de dysts, 15.6. Allí el espectro de dysts, $(0.46, 0.00, -4.32)$, coincide a grandes rasgos; su estimación aparte del exponente mayor, 1.23, es más alta. Como $\lambda P \approx 0.59$ en el valor por defecto, dos estados vecinos se separan casi al doble en cada ciclo ($e^{0.59} \approx 1.8$).
- **Coherencia de fase:** parcial. El giro alrededor de cada espiral es bastante regular, con un período de unas 1.4–1.7 unidades de tiempo en todo el recorrido de la perilla (1.45 en el valor por defecto; la estimación lineal en $P^\pm$, $2\pi/4.53 \approx 1.39$, se queda algo corta). Los saltos entre espirales son irregulares. $y$ está centrada en 0 en todos los equilibrios, así que los saltos la perturban mucho menos que a $x$, que salta entre aproximadamente ±1.5.
- **Acotación:** el modelo de tres tramos no está acotado globalmente; un circuito físico sí lo está.

## Historia

**Una noche en Tokio.** Leon O. Chua (nacido en 1936 en Filipinas, profesor en UC Berkeley desde comienzos de la década de 1970 y conocido también por predecir el memristor [16]) llegó a Tokio a finales de octubre de 1983 con una beca de la Sociedad Japonesa para la Promoción de la Ciencia. Al día siguiente visitó el laboratorio de Takashi Matsumoto en la Universidad de Waseda para ver el que iba a ser el primer circuito electrónico que obedeciera las ecuaciones de Lorenz. Tras más de un año de trabajo, fracasó: los multiplicadores analógicos que necesitaba no eran lo bastante buenos [1].

Esa noche Chua razonó que los sistemas de Lorenz y de Rössler deben ambos su caos a, por lo menos, dos equilibrios inestables. En menos de una hora hizo una lista de ocho circuitos candidatos y la redujo a uno, garabateando en servilletas y sobres porque a esa hora no encontró papel en la residencia a la que se había mudado la noche anterior. A la mañana siguiente Matsumoto lo programó (en BASIC) y pronto encontró un atractor extraño [1]. Lo publicó en diciembre de 1984 y lo llamó «circuito de Chua» [2].

**Visto, construido, demostrado.** El grupo de Matsumoto, que nunca había construido un componente con una curva de corriente y voltaje tan quebrada (no monótona), aplazó la construcción del circuito, así que Chua se lo pidió a G.-Q. Zhong y F. Ayrom en Berkeley. Su placa de pruebas funcionó casi sin ajustes [1, 3]. El artículo de 1985 «The double scroll» describió el atractor en detalle [4]. En 1986 Chua, Komuro y Matsumoto aprovecharon la estructura lineal a trozos para demostrar que, para ciertos valores de los parámetros (no necesariamente los que usa esta app), el circuito tiene una dinámica caótica en el sentido del teorema de Shil'nikov [5]. El caos se había visto ya en simulación, en el laboratorio y en una demostración. En 1993 Kennedy lo llamó el único sistema físico para el que se había demostrado matemáticamente el caos [8]. El atractor de Lorenz tuvo que esperar a la demostración con ayuda informática de Warwick Tucker, de 1999 [19].

**Influencia.** La versión de Kennedy usa dos amplificadores operacionales y componentes comunes de catálogo [7]. El propio circuito entró en libros de texto como *Chaos* de Alligood, Sauer y Yorke (§9.4) [9], y un libro de 1993 lo llamó «un paradigma del caos» [17].

**Sonido y música.** A comienzos de la década de 1990, en el CNMAT de Berkeley, Xavier Rodet (IRCAM) lo simuló en tiempo real y lo escuchó: los regímenes periódicos daban sonidos armónicos; el caos, ruido mezclado con armónicos. Una versión con retardo temporal sirvió para modelar instrumentos parecidos al clarinete [10, 11]. Rodet cuenta que David Wessel usó su salida para controlar la altura, la duración y la dinámica [10]. Después vinieron Mayer-Kress y sus colegas [12], Zhong, Bargar y Halle (afinación controlada por voltaje para tocar en vivo) [13], Choi (interpretación en concierto en tiempo real) [14] y Bilotta y sus colegas [15].

## En chaotic_sound

Las cifras están en las unidades de tiempo propias del sistema.

- **Lo que oyes:** por defecto, $y$, la variable con la altura más definida. La app busca el pico espectral más fuerte de $y$ y toma su período $P$ en el centro del pico ponderado por la potencia (el «centroide del pico»). Un pico caótico es ancho e irregular; el centroide promedia esas irregularidades y por eso es más estable que el punto más alto por sí solo. Tu nota se toca con la escala de tiempo $k = P\cdot f_0$.
- **Recorrido de la perilla:** $\alpha$ de 13.7 a 18.05. El valor por defecto es 15.8, con la perilla en 0.48, cerca del centro, para que puedas girarla en ambos sentidos. El valor de dysts, 15.6, se conserva solo como referencia (la app mide allí su escala de tiempo de referencia). El valor por defecto es el punto caótico más cercano al centro del recorrido (15.875) cuyos vecinos a menos de 0.1 también son caóticos; la ventana periódica de 15.95 descarta 15.85 y 15.9. De los 130 puntos que la app tabula a lo largo del recorrido, alrededor del 91% son caóticos.
- **Deriva de la altura:** $P$ oscila (no de forma monótona) entre 1.409 y 1.685, una banda de unos 3.1 semitonos. Vale alrededor de 1.50–1.53 en la espiral simple, es mínimo (alrededor de 1.41–1.47) entre $\alpha \approx 14.8$ y 15.9 y máximo cerca del extremo superior. En el valor por defecto es 1.450. En el valor de dysts es 1.464; dysts indica 1.4235, alrededor de medio semitono más corto. Nota fija lo compensa. Sin ella, el período se queda en el 1.450 del valor por defecto, de modo que la nota puede subir alrededor de 0.5 semitono (cerca de $\alpha \approx 14.85$, en el borde de una ventana) o bajar hasta unos 2.6 semitonos. Esa caída máxima solo ocurre dentro de la ventana periódica de $\alpha \approx 17.91$ ($P \approx 1.68$); en la parte caótica del recorrido la nota baja como mucho unos 2.1 semitonos, cerca del extremo superior.
- **Dos caracteres:** de 13.7 a unos 14.43 oyes una espiral simple. Hay dos gemelas, imagen especular una de otra, y un módulo cae en una o en otra según su historia; oídas en $y$ suenan igual (una es la otra puesta del revés). En $\alpha \approx 14.43$ las dos espirales se funden y la amplitud de $x$ más o menos se duplica. La app iguala el nivel a medida que se mueve la perilla, así que la fusión se oye como un cambio de carácter, no de volumen.
- **Ventanas periódicas:** la tabla de la app (puntos separados 0.034) encuentra siete dentro del recorrido, en $\alpha \approx$ 13.90, 14.82, 15.09, 15.33–15.37, 15.94–15.98, 16.83–16.93 y 17.91. Las más estrechas pueden colarse entre los puntos: comprobaciones puntuales cada 0.005 encuentran también ventanas cerca de 14.1 y en 14.69–14.72, y muestran que la de 14.82 abarca en realidad unos 14.80–14.85. En una ventana el movimiento se repite exactamente, así que el zumbido se aclara en un sonido armónico estable. En la doble espiral, el pico espectral de $y$ se afila (prominencia 0.85–0.93, frente a unos 0.3–0.7 en torno a las ventanas); en la espiral simple, donde el pico ya es agudo (por encima de 0.9), el cambio es más sutil. Si la órbita solo se cierra tras varias vueltas (una ventana de período 3, por ejemplo), pueden sumarse débiles subarmónicos por debajo de la nota. Incluso la ventana más ancha, 16.83–16.93, ocupa apenas un 2% del recorrido de la perilla, así que un barrido atraviesa cada ventana como un breve destello de sonido limpio; dejar la perilla dentro de una lo mantiene. Las ventanas también desplazan $P$ (hasta alrededor de 1 semitono en 17.91), y Nota fija lo sigue.
- **Dónde empieza el recorrido:** por debajo de 13.7 no hay caos en absoluto, hasta $\alpha = 8$, el extremo inferior de la zona explorada. Justo por debajo de 13.7 está la cascada de duplicaciones de período (período 2 desde unos 13.15, período 4 cerca de 13.6), que solo se vuelve caótica hacia 13.7; más abajo están las oscilaciones simples nacidas en ≈10.1 y, por debajo de ellas, el silencio. Por eso el recorrido empieza en el primer punto caótico. Allí el caos es todavía débil ($\lambda \approx 0.07$: estados vecinos se separan solo un 10% por ciclo, aproximadamente).
- **Dónde termina:** desde $\alpha \approx 18.45$ las trayectorias escapan al infinito (en el modelo de tres tramos). La app guarda un margen de seguridad de 0.36 en $\alpha$ (el 3% del ancho explorado) respecto de cualquier valor donde eso ocurra, así que 18.1 ya está demasiado cerca, y el recorrido termina en el punto del barrido inmediatamente inferior, 18.05.
- **Lo que no lo limitó:** girar la perilla hacia arriba o hacia abajo lleva al mismo sonido (un barrido en ambos sentidos no encontró histéresis); $y$ conserva una altura definida en todo el recorrido (prominencia de al menos 0.24, por encima del mínimo de 0.15); y $P$ cambia suavemente entre puntos vecinos (como mucho un 5.8%, en la ventana de 17.91, frente al 15% a partir del cual Nota fija fallaría).
- **La ruta (Recorrido: Ruta):** un segundo recorrido da a la perilla $\alpha$ de 12.6 a 14.05: la cascada de duplicaciones de período bajo el recorrido caótico y el primer tramo de caos. La perilla está deformada para que los hitos caigan donde caen en todo sistema con ruta: una vuelta hasta 0.25 ($\alpha \approx 13.14$), dos hasta 0.5 ($\alpha \approx 13.58$), cuatro hasta 0.625 ($\alpha \approx 13.67$), caos desde 0.75 ($\alpha \approx 13.72$). La ventana de período 3 (la que la tabla encuentra cerca de 13.90) es muy angosta en $\alpha$, 13.917–13.920, pero la perilla la estira sobre 0.851–0.899. En nuestras propias mediciones (tonalidad 0) la línea $f_0/2$ queda unos 23 dB bajo la nota con dos vueltas, $f_0/4$ unos 48 dB bajo ella con cuatro, y $f_0/3$ unos 24 dB bajo ella en la ventana. El caos de Chua es más áspero que el de Rössler: en 0.95 solo cerca del 65% de la potencia queda en esas líneas (medición nuestra). Su cascada tarda en asentarse, así que en nuestro diagrama el tramo de ocho vueltas muestra más de ocho valores.

## Notas de sonido

Por completar tras las pruebas de escucha (fase 1).

Hipótesis (por poner a prueba):

- $y$ debería sonar con una altura clara. La prominencia de su pico espectral es de unos 0.65 en el valor por defecto y 0.97 en el extremo inferior (espiral simple), pero casi siempre 0.3–0.45 por encima de $\alpha \approx 17$ y 0.24 en el extremo superior, donde además el caos es más fuerte ($\lambda \approx 0.5$–0.7, frente a 0.07 abajo). Así que el extremo inferior debería ser el más tonal y el superior, el más áspero.
- $x$ (prominencia ≈ 0.2 en el valor por defecto, 0.15 o menos por encima de $\alpha \approx 17$) probablemente gruña: un zumbido más saltos aleatorios entre espirales, parecidos a una onda cuadrada, con mucho contenido en graves.
- Cruzar $\alpha \approx 14.43$ debería sonar como un cambio brusco de carácter, de un zumbido estable a otro con inversiones aleatorias.
- Un barrido lento debería revelar las ventanas periódicas como breves momentos de sonido limpio, con más claridad en 16.83–16.93.
- Nota fija puede desviarse hasta alrededor de medio semitono justo en los bordes de algunas ventanas estrechas: comprobaciones puntuales encontraron 46–48 cents en $\alpha = 14.80$ y 17.90, porque esos bordes son más abruptos que la separación de 0.034 de la tabla. Presta atención a una breve desafinación ahí.

## Referencias

1. Chua, L. O. (1992). The genesis of Chua's circuit. *Archiv für Elektronik und Übertragungstechnik (AEÜ)*, 46, 250–257. Prepublicación: UCB/ERL M92/1. https://www2.eecs.berkeley.edu/Pubs/TechRpts/1992/ERL-92-1.pdf
2. Matsumoto, T. (1984). A chaotic attractor from Chua's circuit. *IEEE Transactions on Circuits and Systems*, 31(12), 1055–1058. https://doi.org/10.1109/TCS.1984.1085459
3. Zhong, G.-Q., & Ayrom, F. (1985). Experimental confirmation of chaos from Chua's circuit. *International Journal of Circuit Theory and Applications*, 13(1), 93–98. https://doi.org/10.1002/cta.4490130109
4. Matsumoto, T., Chua, L. O., & Komuro, M. (1985). The double scroll. *IEEE Transactions on Circuits and Systems*, 32(8), 797–818. https://doi.org/10.1109/TCS.1985.1085791
5. Chua, L. O., Komuro, M., & Matsumoto, T. (1986). The double scroll family. *IEEE Transactions on Circuits and Systems*, 33(11), 1072–1118. https://doi.org/10.1109/TCS.1986.1085869
6. Chua, L. O. (2007). Chua circuit. *Scholarpedia*, 2(10), 1488. https://doi.org/10.4249/scholarpedia.1488
7. Kennedy, M. P. (1991). *Experimental chaos via Chua's circuit*. Memorandum UCB/ERL M91/95, UC Berkeley. https://www2.eecs.berkeley.edu/Pubs/TechRpts/1991/ERL-91-95.pdf
8. Kennedy, M. P. (1993). Three steps to chaos—Part II: A Chua's circuit primer. *IEEE Transactions on Circuits and Systems I*, 40(10), 657–674. https://doi.org/10.1109/81.246141
9. Alligood, K. T., Sauer, T. D., & Yorke, J. A. (1996). *Chaos: An Introduction to Dynamical Systems*. Springer. https://doi.org/10.1007/b97589
10. Rodet, X. (1993). Sound and music from Chua's circuit. *Journal of Circuits, Systems and Computers*, 3(1), 49–61. https://doi.org/10.1142/S0218126693000058 (prepublicación: UCB/ERL M92/108, https://www2.eecs.berkeley.edu/Pubs/TechRpts/1992/ERL-92-108.pdf)
11. Rodet, X. (1993). Models of musical instruments from Chua's circuit with time delay. *IEEE Transactions on Circuits and Systems II*, 40(10), 696–701. https://doi.org/10.1109/82.246173
12. Mayer-Kress, G., Choi, I., Weber, N., Bargar, R., & Hübler, A. (1993). Musical signals from Chua's circuit. *IEEE Transactions on Circuits and Systems II*, 40(10), 688–695. https://doi.org/10.1109/82.246172
13. Zhong, G.-Q., Bargar, R., & Halle, K. S. (1994). Circuits for voltage tuning the parameters of Chua's circuit: Experimental application for musical signal generation. *Journal of the Franklin Institute*, 331(6), 743–784. https://doi.org/10.1016/0016-0032(94)90088-4
14. Choi, I. (1994). Interactive exploration of a chaotic oscillator for generating musical signals in real-time concert performance. *Journal of the Franklin Institute*, 331(6), 785–818. https://doi.org/10.1016/0016-0032(94)90089-2
15. Bilotta, E., Gervasi, S., & Pantano, P. (2005). Reading complexity in Chua's oscillator through music. Part I: A new way of understanding chaos. *International Journal of Bifurcation and Chaos*, 15(2), 253–382. https://doi.org/10.1142/S0218127405012156
16. Chua, L. O. (1971). Memristor—The missing circuit element. *IEEE Transactions on Circuit Theory*, 18(5), 507–519. https://doi.org/10.1109/TCT.1971.1083337
17. Madan, R. N. (Ed.). (1993). *Chua's Circuit: A Paradigm for Chaos*. World Scientific. https://doi.org/10.1142/1997
18. Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. arXiv:2110.05266. Código: https://github.com/GilpinLab/dysts
19. Tucker, W. (1999). The Lorenz attractor exists. *Comptes Rendus de l'Académie des Sciences, Série I, Mathématique*, 328(12), 1197–1202. https://doi.org/10.1016/S0764-4442(99)80439-X

## Fuentes

La historia y las atribuciones de esta página se comprobaron en diciembre de 2026 con las obras siguientes. La nota tras cada una dice qué pudimos leer.

- Chua, L. O. (1992). The genesis of Chua's circuit. *Archiv für Elektronik und Übertragungstechnik (AEÜ)*, 46, 250–257. Preprint: UCB/ERL M92/1. https://www2.eecs.berkeley.edu/Pubs/TechRpts/1992/ERL-92-1.pdf (texto completo)
- Matsumoto, T. (1984). A chaotic attractor from Chua's circuit. *IEEE Transactions on Circuits and Systems*, 31(12), 1055–1058. https://doi.org/10.1109/TCS.1984.1085459 (ficha de catálogo)
- Zhong, G.-Q., & Ayrom, F. (1985). Experimental confirmation of chaos from Chua's circuit. *International Journal of Circuit Theory and Applications*, 13(1), 93–98. https://doi.org/10.1002/cta.4490130109 (ficha de catálogo)
- Matsumoto, T., Chua, L. O., & Komuro, M. (1985). The double scroll. *IEEE Transactions on Circuits and Systems*, 32(8), 797–818. https://doi.org/10.1109/TCS.1985.1085791 (ficha de catálogo)
- Chua, L. O., Komuro, M., & Matsumoto, T. (1986). The double scroll family. *IEEE Transactions on Circuits and Systems*, 33(11), 1072–1118. https://doi.org/10.1109/TCS.1986.1085869 (fragmento)
- Kennedy, M. P. (1991). *Experimental chaos via Chua's circuit*. Memorandum UCB/ERL M91/95, UC Berkeley. https://www2.eecs.berkeley.edu/Pubs/TechRpts/1991/ERL-91-95.pdf (texto completo)
- Kennedy, M. P. (1993). Three steps to chaos—Part II: A Chua's circuit primer. *IEEE Transactions on Circuits and Systems I*, 40(10), 657–674. https://doi.org/10.1109/81.246141 (fragmento)
- Alligood, K. T., Sauer, T. D., & Yorke, J. A. (1996). *Chaos: An Introduction to Dynamical Systems*. Springer. https://doi.org/10.1007/b97589 (ficha de catálogo)
- Rodet, X. (1993). Sound and music from Chua's circuit. *Journal of Circuits, Systems and Computers*, 3(1), 49–61. https://doi.org/10.1142/S0218126693000058 (texto completo)
- Rodet, X. (1993). Models of musical instruments from Chua's circuit with time delay. *IEEE Transactions on Circuits and Systems II*, 40(10), 696–701. https://doi.org/10.1109/82.246173 (ficha de catálogo)
- Mayer-Kress, G., Choi, I., Weber, N., Bargar, R., & Hübler, A. (1993). Musical signals from Chua's circuit. *IEEE Transactions on Circuits and Systems II*, 40(10), 688–695. https://doi.org/10.1109/82.246172 (ficha de catálogo)
- Zhong, G.-Q., Bargar, R., & Halle, K. S. (1994). Circuits for voltage tuning the parameters of Chua's circuit: Experimental application for musical signal generation. *Journal of the Franklin Institute*, 331(6), 743–784. https://doi.org/10.1016/0016-0032(94)90088-4 (fragmento)
- Choi, I. (1994). Interactive exploration of a chaotic oscillator for generating musical signals in real-time concert performance. *Journal of the Franklin Institute*, 331(6), 785–818. https://doi.org/10.1016/0016-0032(94)90089-2 (fragmento)
- Bilotta, E., Gervasi, S., & Pantano, P. (2005). Reading complexity in Chua's oscillator through music. Part I: A new way of understanding chaos. *International Journal of Bifurcation and Chaos*, 15(2), 253–382. https://doi.org/10.1142/S0218127405012156 (ficha de catálogo)
- Chua, L. O. (1971). Memristor—The missing circuit element. *IEEE Transactions on Circuit Theory*, 18(5), 507–519. https://doi.org/10.1109/TCT.1971.1083337 (ficha de catálogo)
- Madan, R. N. (Ed.). (1993). *Chua's Circuit: A Paradigm for Chaos*. World Scientific. https://doi.org/10.1142/1997 (ficha de catálogo)
- Tucker, W. (1999). The Lorenz attractor exists. *Comptes Rendus de l'Académie des Sciences, Série I, Mathématique*, 328(12), 1197–1202. https://doi.org/10.1016/S0764-4442(99)80439-X (ficha de catálogo)
- Tucker, W. (2002). A rigorous ODE solver and Smale's 14th problem. *Foundations of Computational Mathematics*, 2(1), 53–117. https://doi.org/10.1007/s002080010018 (fragmento)
- Pivka, L., Wu, C. W., & Huang, A. (1994). Chua's oscillator: A compendium of chaotic phenomena. *Journal of the Franklin Institute*, 331(6), 705–741. https://doi.org/10.1016/0016-0032(94)90087-6 (fragmento)
- Sauer, T. (n.d.). *CHAOS: An Introduction to Dynamical Systems*: table of contents. George Mason University. https://math.gmu.edu/~tsauer/chaos/table.html (texto completo)
- Chua, L. O. (n.d.). Faculty homepage. UC Berkeley EECS. https://www2.eecs.berkeley.edu/Faculty/Homepages/chua.html (texto completo)
- Wikipedia contributors. (2026). Leon O. Chua. *Wikipedia*. https://en.wikipedia.org/wiki/Leon_O._Chua (texto completo)
- Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. https://github.com/GilpinLab/dysts (fragmento)
