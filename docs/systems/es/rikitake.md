<!-- Draft written by an AI agent; facts need human review before publishing. History checked against sources on 2026-12-18 (docs/systems/sources-check.md). Last updated: 2026-12-18 -->

# Dinamo de Rikitake

> Dos discos de cobre que giran y alimentan cada uno el imán del otro: una caricatura de sobremesa del núcleo de la Tierra, en la que el campo magnético se invierte sin previo aviso.

## En pocas palabras

Haz girar un disco de cobre cerca de un imán y circulará una corriente entre su eje y su borde, como mostró Michael Faraday en 1831 [23]. Haz pasar esa corriente por una bobina que genere el mismo campo en el que gira el disco, y la máquina mantiene su propio campo: una dinamo autoexcitada. La Tierra produce su campo de un modo parecido, con hierro fundido que fluye en su núcleo externo. Sin embargo, las rocas muestran que los polos de la Tierra se han intercambiado muchas veces, en momentos irregulares, algo que un solo disco nunca hace [2, 3].

En 1958 Tsuneji Rikitake tomó dos discos idénticos, impulsó ambos con el mismo empuje constante y cruzó el cableado: cada disco gira en el campo de la bobina del *otro* disco [5, 15]. Las corrientes oscilan con amplitud creciente alrededor de una polaridad hasta que, de repente, ambas cambian de signo y la oscilación se reanuda alrededor de la otra [3]. En la práctica es imposible predecir cuándo llegará la siguiente inversión.

Para quien hace música: la velocidad del disco, $z$, sube y baja una vez por oscilación, un pulso regular, mientras que las corrientes $x$ e $y$ llevan las inversiones, como una línea de bajo que salta al azar a su imagen especular.

## Ecuaciones

$$
\begin{aligned}
\dot{x} &= -\mu\,x + y\,z\\
\dot{y} &= -\mu\,y - a\,x + x\,z\\
\dot{z} &= 1 - x\,y
\end{aligned}
$$

- $x$, $y$: las corrientes de los dos circuitos. El disco 1 gira en el campo de la bobina 2, así que el voltaje que impulsa $x$ es proporcional a $y\,z$.
- $z$: la velocidad angular del disco 1. El disco 2 gira a $z - a$, de ahí el término $(z - a)\,x$ en $\dot y$.
- En $\dot z$, el 1 es el par motor constante y $-xy$, el frenado magnético.
- $a = 1$: la diferencia entre las velocidades de los dos discos.
- $\mu = 1$: la amortiguación resistiva, proporcional a la resistencia eléctrica de cada circuito [15].

**dysts frente al original.** Rikitake escribió cuatro ecuaciones, una por cada corriente y una por cada velocidad de disco [1, 5]. Las dos velocidades obedecen la misma ecuación, así que su diferencia $a$ nunca cambia, y quedan tres: el sistema que analizaron Cook y Roberts [4]. Aquí se escribe con los símbolos de dysts (clase `RikitakeDynamo`) [14], que también usan Llibre y Messias [18]. dysts toma $a = \mu = 1$. Todas las magnitudes son adimensionales.

## El parámetro que controlas

$\mu$ fija lo rápido que la corriente se disipa en forma de calor. Con $a = 1$ (las filas posteriores a la primera proceden de nuestros propios barridos y simulaciones; no encontramos ningún mapa publicado):

| $\mu$ | Qué ocurre |
|---|---|
| 0 | Sin resistencia: el flujo conserva el volumen (divergencia $-2\mu$), así que nada puede atraer, y no hay equilibrios. |
| 0.2–0.5 | Periódico en nuestras simulaciones ($\lambda \approx 0$; $x$ cambia de signo en cada oscilación). |
| ≈ 0.51 | Aparece el caos; la perilla empieza en 0.513. Aquí el campo se invierte en cada oscilación; hasta $\mu \approx 0.6$, normalmente cada una o dos oscilaciones. |
| 0.54–0.76 | Al menos ocho ventanas periódicas estrechas: 0.54–0.56, 0.574, 0.606, 0.630, 0.642, 0.666, 0.706 y 0.75. La tabla de 130 puntos del catálogo solo resuelve las dos primeras. Un barrido con pasos de 0.002 no encontró ninguna ventana entre 0.76 y 1.8. |
| ≈ 0.7–0.8 | El caos más fuerte, $\lambda \approx 0.14$–$0.15$ por unidad de tiempo, en una meseta amplia. |
| 1 | El valor de dysts. Los equilibrios están en $z = (1+\sqrt5)/2$, el número áureo. |
| 1.153 | El valor por defecto de chaotic_sound. |
| 1.8 | El extremo superior de la perilla, fijado a mano. |
| ≈ 2.1 | El propio atractor empieza a tener tramos silenciosos. |

Subir $\mu$ hace más lenta la oscilación; su período casi se duplica a lo largo del recorrido de la perilla.

## Propiedades

- **Atractor:** dos lóbulos, uno por polaridad. Cook y Roberts lo describieron como un punto que vaga cerca de una superficie acotada de dos hojas y que se invierte donde las hojas se acercan [4]. Dimensión de Kaplan–Yorke ≈ 2.05 en el valor por defecto.
- **Equilibrios:** $(\pm k,\ \pm 1/k,\ \mu k^2)$ con $\mu k^4 - a k^2 - \mu = 0$, para todo $\mu > 0$; ninguno tiene corriente nula. Su polinomio característico, $(\lambda + 2\mu)(\lambda^2 + k^2 + k^{-2})$, da una dirección fuertemente atractora ($-2\mu$) y un centro lineal en el plano restante, con período $2\pi/\sqrt{k^2 + k^{-2}}$ (4.26 en el valor por defecto). En puntos no hiperbólicos como estos, los términos lineales no deciden la estabilidad: Cook y Roberts demostraron que son «focos inestables» [4]. Numéricamente repelen solo débilmente, así que una órbita que queda cerca de uno se demora allí (`docs/studies/fifth-system-screening.md`).
- **Simetría:** $(x, y, z) \mapsto (-x, -y, z)$. Un campo invertido es tan válido como el original.
- **Disipación:** divergencia constante $-2\mu$; en el valor por defecto, los volúmenes se contraen unas diez veces por unidad de tiempo.
- **Exponentes de Lyapunov:** $(0.12,\ 0,\ -2.43)$ en el valor por defecto (nuestros; el tercero se deduce de su suma, $-2\mu$). Simulaciones de 10 000 unidades de tiempo desde 40 puntos de partida aleatorios dan 0.116–0.125 (dejando aparte uno que se demoró cerca de un equilibrio); la simulación más corta del catálogo da 0.108. Con $\mu = 1$ medimos 0.124–0.129, y dysts, 0.132.
- **Coherencia de fase:** alta para $z$, una oscilación por vuelta en cualquiera de los dos lóbulos; las inversiones desdibujan $x$ e $y$.
- **Acotación:** el flujo en su conjunto no está acotado. Sobre el eje $z$, que es invariante ($x = y = 0$, sin corriente), $\dot z = 1$: nada frena los discos, que se aceleran sin fin. Llibre y Messias muestran que algunas órbitas escapan al infinito y que, a diferencia del de Lorenz, el atractor no cabe en ningún elipsoide [18]. El atractor en sí se mantuvo acotado en los 80 puntos de partida aleatorios de nuestro cribado (solo evidencia numérica); el eje repele las órbitas cercanas en cuanto $z(z - a) > \mu^2$.

## Historia

Edward Bullard, en el National Physical Laboratory, analizó en 1955 una dinamo de un solo disco: con rozamiento en el eje se estabiliza en un giro constante, sin él oscila en torno a ese estado, y una carga en paralelo con la bobina puede hacer que las oscilaciones crezcan sin fin, pero nunca se invierte [2, 3]. Tsuneji Rikitake (1921–2004) [16], del Instituto de Investigación de Terremotos de la Universidad de Tokio, acopló dos discos en 1958 y encontró inversiones, «a diferencia del caso de una dinamo de un solo disco» [1].

El momento resulta llamativo. En 1905–06 Bernard Brunhes encontró lava, y la arcilla que esta había cocido, magnetizadas en el sentido «equivocado», y concluyó que el campo había apuntado en otro tiempo en sentido contrario [9, 17]. En 1929 Motonori Matuyama encontró lo mismo en basaltos de Japón, Corea y Manchuria, y sostuvo que las rocas invertidas eran más antiguas que las normales [21]. Aun así, ni Brunhes ni Matuyama convencieron a mucha gente [17]. Un obstáculo era la autoinversión: unas pocas rocas se magnetizan en contra del campo en el que se enfrían [21]. La idea solo se aceptó ampliamente en la década de 1960, cuando las lavas datadas dieron una escala temporal de las inversiones [19, 21] y cuando Fred Vine y Drummond Matthews (1963) [10, 24], y de forma independiente Lawrence Morley [20, 24], leyeron las bandas magnéticas del fondo marino como una grabación en cinta de las inversiones, registrada por la corteza al expandirse.

D. W. Allan (1962) estudió sistemas de dinamos de disco acopladas; sus largas simulaciones numéricas mostraron que puede producirse una verdadera inversión del campo [6]. A. E. Cook y Paul H. Roberts (1970), este último en Newcastle, aportaron la imagen geométrica [4], un año antes de que Ruelle y Takens, al estudiar cómo empieza la turbulencia, llamaran «extraños» a tales atractores [11]; hacia 1980 la palabra «caos» ya figuraba en el título de un artículo sobre el sistema [7]. Hoy es un modelo de libro de texto de la geodinamo [8].

Roberts, ya en UCLA, pasó a modelar el núcleo real: en 1995, junto con Gary Glatzmaier, publicó el primer modelo informático tridimensional y autoconsistente de la geodinamo, y su campo se invirtió [13, 22, 25]. La última inversión de la Tierra, la de Brunhes–Matuyama, suele datarse hace unos 780 000 años [17]. Trabajos recientes que combinan lavas datadas con registros de sedimentos y de testigos de hielo sitúan su inversión final hacia hace 773 000 años, tras unos 22 000 años de inestabilidad que empezaron hacia hace 795 000 [12]. Los discos siguen siendo una caricatura de un núcleo de fluido turbulento.

## En chaotic_sound

La perilla recorre $\mu$ desde 0.513 (el inicio del caos) hasta 1.8 (fijado a mano: el cribado encontró tramos silenciosos a partir de $\mu \approx 2.1$). El valor por defecto, 1.153, queda a mitad de la perilla ($u = 0.497$); el valor de dysts, 1, queda en $u = 0.378$. Los tiempos están en unidades del sistema.

- **Afinación.** La app afina con el centroide del pico de $z$, cuya prominencia es de al menos 0.46 en todo el recorrido (0.53 en el valor por defecto, frente a 0.014 para $x$ y 0.064 para $y$). En el valor por defecto $P = 5.474$, así que un A4 recorre unas 2 408 unidades de tiempo por segundo. dysts indica un período de 5.90; nosotros medimos 5.12 con $\mu = 1$. Los errores de afinación medidos promedian de −0.3 a +1.3 cents (el peor render individual, 5.5 cents). La demo `09_pitch_glide.wav` lo desliza de A1 a A5 a través de la entrada de altura.
- **Cómo se mueve el período.** $P$ sube suavemente de 3.785 a 7.016 (1068 cents; ningún paso supera el 1.3%). Con Nota fija desactivada, la altura sube 6.4 semitonos en el extremo inferior y baja 4.3 en el superior.
- **Cuán caótico es.** $\lambda \approx 0.12$ en el valor por defecto: trayectorias vecinas se separan en un factor $e$ cada 8.3 unidades de tiempo, unas 1.5 oscilaciones ($\lambda P \approx 0.66$). $\lambda P$ se mantiene cerca de 0.65–0.70 entre $\mu \approx 0.7$ y 1.5, ronda 0.5–0.6 a ambos lados y cae a 0.22 en el extremo inferior. El 98% de los 130 puntos de la tabla son caóticos.
- **Inversiones.** En nuestra propia comprobación (cuatro simulaciones de unas 37 000 oscilaciones cada una en el valor por defecto), el signo de $x$ se mantuvo 2.5 oscilaciones en promedio: alrededor de la mitad de los tramos duran una oscilación, el 0.6% dura 20 o más, y el más largo duró 37 en todas las simulaciones. En el extremo inferior de la perilla $x$ se invierte en (casi) cada oscilación, así que se repite con el doble del período de $z$.
- **Nivel.** Según la regla de nivel (RMS 0.25 con amp = 1, salvo que el pico robusto, el percentil 99.9, supere 0.8) y las tablas del catálogo, $z$ suena siempre con RMS 0.25. La más puntiaguda $y$ (factor de cresta robusto de hasta 4.2) se mantiene más baja, 0.22 en el valor por defecto y 0.19 en el extremo superior, y lo mismo ocurre con $x$ por encima de $\mu \approx 1.2$, que baja hasta 0.21.
- **Trampas silenciosas.** Un salto brusco de $\mu$ puede dejar el estado varado junto a un equilibrio: en el cribado, un modulador de onda cuadrada con un período de 7 oscilaciones dejó las 8 simulaciones en silencio el 7% del tiempo en promedio. Los puntos de partida aleatorios también pueden caer ahí (en nuestra comprobación, 1 de 40 en el valor por defecto giró alrededor de un equilibrio durante unas 1 300 oscilaciones). Se espera que la rampa del parámetro, de al menos $\max(5\text{ ms}, 2/f)$, ayude, pero esto no se ha medido para Rikitake: el cribado es anterior a la rampa.

## Notas de sonido

Por completar tras las pruebas de escucha (fase 1).

Hipótesis, por poner a prueba:

- *Hipótesis:* $z$ debería sonar con una altura clara y un volumen algo irregular; $x$, como una textura de altura apenas perceptible que invierte su polaridad cada pocas oscilaciones.
- *Hipótesis:* cerca del extremo inferior de la perilla, $x$ debería adquirir una altura definida (prominencia de hasta 0.84), una octava por debajo de la nota.
- *Hipótesis:* una voz atrapada cerca de un equilibrio debería cantar un tono débil, casi puro, en el período lineal, unos 4.4 semitonos por encima de la nota en el valor por defecto.

## Referencias

1. Rikitake, T. (1958). Oscillations of a system of disk dynamos. *Proceedings of the Cambridge Philosophical Society*, 54(1), 89–105. https://doi.org/10.1017/S0305004100033223
2. Bullard, E. (1955). The stability of a homopolar dynamo. *Proceedings of the Cambridge Philosophical Society*, 51(4), 744–760. https://doi.org/10.1017/S0305004100030814
3. Lowes, F. (2007). Postscripts on geodynamo's beginnings (letter). *Physics Today*, 60(7), 13–15. https://doi.org/10.1063/1.2761785
4. Cook, A. E., & Roberts, P. H. (1970). The Rikitake two-disc dynamo system. *Proceedings of the Cambridge Philosophical Society*, 68(2), 547–569. https://doi.org/10.1017/S0305004100046338
5. Nakajima, F., & Inoue, S. (2010). Modification of Rikitake's model for the geomagnetic field. *RIMS Kôkyûroku*, 1688, 39–48. https://www.kurims.kyoto-u.ac.jp/~kyodo/kokyuroku/contents/pdf/1688-05.pdf
6. Allan, D. W. (1962). On the behaviour of systems of coupled dynamos. *Proceedings of the Cambridge Philosophical Society*, 58(4), 671–693. https://doi.org/10.1017/S0305004100040718
7. Ito, K. (1980). Chaos in the Rikitake two-disc dynamo system. *Earth and Planetary Science Letters*, 51(2), 451–456. https://doi.org/10.1016/0012-821X(80)90224-1
8. Moffatt, H. K., & Dormy, E. (2019). *Self-Exciting Fluid Dynamos*, ch. 11, "Low-dimensional models of the geodynamo", 299–314. Cambridge University Press. https://doi.org/10.1017/9781107588691.015
9. Kornprobst, J., & Lénat, J.-F. (2014, November 4). Centenary of the discovery of Earth's magnetic field reversals. *Eos*. https://eos.org/articles/centenary-discovery-earths-magnetic-field-reversals
10. Vine, F. J., & Matthews, D. H. (1963). Magnetic anomalies over oceanic ridges. *Nature*, 199, 947–949. https://doi.org/10.1038/199947a0
11. Ruelle, D., & Takens, F. (1971). On the nature of turbulence. *Communications in Mathematical Physics*, 20(3), 167–192. https://doi.org/10.1007/BF01646553
12. Singer, B. S., Jicha, B. R., Mochizuki, N., & Coe, R. S. (2019). Synchronizing volcanic, sedimentary, and ice core records of Earth's last magnetic polarity reversal. *Science Advances*, 5(8), eaaw4621. https://doi.org/10.1126/sciadv.aaw4621
13. Glatzmaier, G. A., & Roberts, P. H. (1995). A three-dimensional self-consistent computer simulation of a geomagnetic field reversal. *Nature*, 377, 203–209. https://doi.org/10.1038/377203a0
14. Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. arXiv:2110.05266. Código: https://github.com/GilpinLab/dysts
15. Danca, M.-F., & Codreanu, S. (2011). Finding the Rikitake's attractors by parameter switching. arXiv:1102.2164. https://arxiv.org/abs/1102.2164 (Ec. 1: su $a = R\sqrt{LC/(GM)}$, proporcional a la resistencia $R$, es nuestro $\mu$; su $p$ es nuestro $a$.) Versión en revista: Danca, M.-F., & Codreanu, S. (2012). Modeling numerically the Rikitake's attractors by parameter switching. *Journal of the Franklin Institute*, 349(3), 861–878. https://doi.org/10.1016/j.jfranklin.2011.11.014
16. Bibliothèque nationale de France, authority record "Rikitake, Tsuneji (1921–2004)". https://catalogue.bnf.fr/ark:/12148/cb122993239
17. Linda Hall Library. Motonori Matuyama. *Scientist of the Day*. https://www.lindahall.org/about/news/scientist-of-the-day/motonori-matuyama/
18. Llibre, J., & Messias, M. (2009). Global dynamics of the Rikitake system. *Physica D*, 238(3), 241–252. https://doi.org/10.1016/j.physd.2008.10.011
19. Cox, A., Doell, R. R., & Dalrymple, G. B. (1964). Reversals of the Earth's magnetic field. *Science*, 144(3626), 1537–1543. https://doi.org/10.1126/science.144.3626.1537
20. Morley, L. W. (2001). The zebra pattern. In N. Oreskes (Ed.), *Plate Tectonics: An Insider's History of the Modern Theory of the Earth* (ch. 4). Westview Press. (Relato del propio Morley. Solo pudimos ver el índice del libro, en la página de la editorial: https://www.routledge.com/Plate-Tectonics-An-Insiders-History-Of-The-Modern-Theory-Of-The-Earth/Oreskes/p/book/9780813341323. Su propuesta independiente se describe también en [24].)
21. Kono, M. (2024). Motonori Matuyama and reversals of geomagnetic field. *Proceedings of the Japan Academy, Series B*, 100(9), 491–499. https://doi.org/10.2183/pjab.100.031
22. Soward, A. M. (2023). Paul Harry Roberts. 13 September 1929—17 November 2022. *Biographical Memoirs of Fellows of the Royal Society*, 76, 365–387. https://doi.org/10.1098/rsbm.2023.0019
23. Faraday, M. (1832). Experimental researches in electricity (First Series, read 24 November 1831). *Philosophical Transactions of the Royal Society of London*, 122, 125–162. https://doi.org/10.1098/rstl.1832.0006 (El disco de cobre: §§ 85–90.)
24. Vine–Matthews–Morley hypothesis. *Wikipedia* (consultado el 2026-12-18). https://en.wikipedia.org/wiki/Vine%E2%80%93Matthews%E2%80%93Morley_hypothesis
25. Research on earth's magnetic field. (2000, February 15). *UC Santa Cruz News*. https://news.ucsc.edu/?p=61823

## Fuentes

La historia y las atribuciones de esta página se comprobaron en diciembre de 2026 con las obras siguientes. La nota tras cada una dice qué pudimos leer.

- Rikitake, T. (1958). Oscillations of a system of disk dynamos. *Proceedings of the Cambridge Philosophical Society*, 54(1), 89–105. https://doi.org/10.1017/S0305004100033223 (resumen)
- Bullard, E. (1955). The stability of a homopolar dynamo. *Proceedings of the Cambridge Philosophical Society*, 51(4), 744–760. https://doi.org/10.1017/S0305004100030814 (resumen)
- Lowes, F. (2007). Postscripts on geodynamo's beginnings (letter). *Physics Today*, 60(7), 13–15. https://doi.org/10.1063/1.2761785 (texto completo)
- Faraday, M. (1832). Experimental researches in electricity (First Series, read 24 November 1831). *Philosophical Transactions of the Royal Society of London*, 122, 125–162. https://doi.org/10.1098/rstl.1832.0006 (texto completo)
- Danca, M.-F., & Codreanu, S. (2011). Finding the Rikitake's attractors by parameter switching. arXiv:1102.2164. https://arxiv.org/abs/1102.2164 (texto completo)
- Nakajima, F., & Inoue, S. (2010). Modification of Rikitake's model for the geomagnetic field. *RIMS Kôkyûroku*, 1688, 39–48. https://www.kurims.kyoto-u.ac.jp/~kyodo/kokyuroku/contents/pdf/1688-05.pdf (texto completo)
- Cook, A. E., & Roberts, P. H. (1970). The Rikitake two-disc dynamo system. *Proceedings of the Cambridge Philosophical Society*, 68(2), 547–569. https://doi.org/10.1017/S0305004100046338 (resumen)
- Llibre, J., & Messias, M. (2009). Global dynamics of the Rikitake system. *Physica D*, 238(3), 241–252. https://doi.org/10.1016/j.physd.2008.10.011 (resumen)
- Bibliothèque nationale de France, authority record "Rikitake, Tsuneji (1921–2004)". https://catalogue.bnf.fr/ark:/12148/cb122993239 (texto completo)
- Kornprobst, J., & Lénat, J.-F. (2014, November 4). Centenary of the discovery of Earth's magnetic field reversals. *Eos*. https://eos.org/articles/centenary-discovery-earths-magnetic-field-reversals (texto completo)
- Linda Hall Library. Motonori Matuyama. *Scientist of the Day*. https://www.lindahall.org/about/news/scientist-of-the-day/motonori-matuyama/ (texto completo)
- Kono, M. (2024). Motonori Matuyama and reversals of geomagnetic field. *Proceedings of the Japan Academy, Series B*, 100(9), 491–499. https://doi.org/10.2183/pjab.100.031 (texto completo)
- Cox, A., Doell, R. R., & Dalrymple, G. B. (1964). Reversals of the Earth's magnetic field. *Science*, 144(3626), 1537–1543. https://doi.org/10.1126/science.144.3626.1537 (ficha de catálogo)
- Vine, F. J., & Matthews, D. H. (1963). Magnetic anomalies over oceanic ridges. *Nature*, 199, 947–949. https://doi.org/10.1038/199947a0 (ficha de catálogo)
- Morley, L. W. (2001). The zebra pattern. In N. Oreskes (Ed.), *Plate Tectonics: An Insider's History of the Modern Theory of the Earth* (ch. 4). Westview Press. https://www.routledge.com/Plate-Tectonics-An-Insiders-History-Of-The-Modern-Theory-Of-The-Earth/Oreskes/p/book/9780813341323 (ficha de catálogo)
- Vine–Matthews–Morley hypothesis. *Wikipedia* (accessed 2026-12-18). https://en.wikipedia.org/wiki/Vine%E2%80%93Matthews%E2%80%93Morley_hypothesis (texto completo)
- Allan, D. W. (1962). On the behaviour of systems of coupled dynamos. *Proceedings of the Cambridge Philosophical Society*, 58(4), 671–693. https://doi.org/10.1017/S0305004100040718 (resumen)
- Ruelle, D., & Takens, F. (1971). On the nature of turbulence. *Communications in Mathematical Physics*, 20(3), 167–192. https://doi.org/10.1007/BF01646553 (texto completo)
- Ito, K. (1980). Chaos in the Rikitake two-disc dynamo system. *Earth and Planetary Science Letters*, 51(2), 451–456. https://doi.org/10.1016/0012-821X(80)90224-1 (ficha de catálogo)
- Moffatt, H. K., & Dormy, E. (2019). *Self-Exciting Fluid Dynamos*, ch. 11, "Low-dimensional models of the geodynamo", 299–314. Cambridge University Press. https://doi.org/10.1017/9781107588691.015 (resumen)
- Glatzmaier, G. A., & Roberts, P. H. (1995). A three-dimensional self-consistent computer simulation of a geomagnetic field reversal. *Nature*, 377, 203–209. https://doi.org/10.1038/377203a0 (ficha de catálogo)
- Soward, A. M. (2023). Paul Harry Roberts. 13 September 1929—17 November 2022. *Biographical Memoirs of Fellows of the Royal Society*, 76, 365–387. https://doi.org/10.1098/rsbm.2023.0019 (resumen)
- Research on earth's magnetic field. (2000, February 15). *UC Santa Cruz News*. https://news.ucsc.edu/?p=61823 (texto completo)
- Singer, B. S., Jicha, B. R., Mochizuki, N., & Coe, R. S. (2019). Synchronizing volcanic, sedimentary, and ice core records of Earth's last magnetic polarity reversal. *Science Advances*, 5(8), eaaw4621. https://doi.org/10.1126/sciadv.aaw4621 (resumen)
