<!-- Draft written by an AI agent; facts need human review before publishing. History checked against sources on 2026-12-18 (docs/systems/sources-check.md). Last updated: 2026-12-18 -->

# Oscilador de Duffing (forzado)

> Un resorte con dos posiciones de reposo, sacudido a un pulso constante. Nunca pierde el pulso, pero sus saltos entre las dos posiciones jamás se repiten.

## En pocas palabras

Imagina una regla delgada de acero que cuelga entre dos imanes. Si la dejas en paz, se dobla hacia uno de los imanes y se queda allí, como una bola en reposo en uno de dos valles. Ahora sacude el marco de lado a lado a un tempo constante. Con una sacudida suave, la regla tiembla cerca de un imán, a compás. Si sacudes más fuerte, el patrón solo se repite cada 2 sacudidas, luego cada 4, luego cada 8. Un poco más fuerte, y la regla salta al otro imán en momentos que nadie puede predecir.

Piensa en un baterista que nunca pierde el tempo, pero elige de forma caótica cuál de dos tambores golpear. Como el tempo viene de fuera, este módulo está afinado con exactitud: la sacudida *es* la nota. La perilla fija la fuerza con que se sacude el sistema y, con ella, cuán desenfrenado se vuelve lo que toca.

## Ecuaciones

$$
\begin{aligned}
\dot{x} &= y\\
\dot{y} &= -\delta\,y - \beta\,x - \alpha\,x^{3} + \gamma\cos z\\
\dot{z} &= \omega
\end{aligned}
$$

- $x$ es el desplazamiento e $y$ la velocidad. $z = \omega t$ es la fase del forzamiento, que convierte la ecuación forzada en autónoma.
- $\delta = 0.1$ es la amortiguación.
- $\beta = -1$ es la rigidez lineal. Como es negativa, $x = 0$ es la cima de una colina.
- $\alpha = 1$ es la rigidez cúbica, que hace volver las oscilaciones amplias.
- $\gamma$ es la amplitud del forzamiento, la perilla (por defecto 0.447; dysts usa 0.35).
- $\omega = 1.4$ es la frecuencia angular del forzamiento; su período es $2\pi/\omega \approx 4.488$.

Es decir, $\ddot x + 0.1\,\dot x - x + x^3 = \gamma\cos(1.4\,t)$: una bola en el potencial $V(x) = -x^2/2 + x^4/4$, con valles en $x = \pm 1$ y entre ellos una colina de altura $1/4$. Las oscilaciones pequeñas dentro de un valle tienen frecuencia angular $\sqrt{2}$, cercana al 1.4 del forzamiento.

**dysts [20] frente a otras formas.**

- **Las letras.** Una forma habitual es $\ddot x + \delta\dot x + \alpha x + \beta x^3 = \gamma\cos\omega t$, con $\alpha$ lineal [21]; dysts intercambia las dos letras. Holmes escribía $-\beta x$ con $\beta > 0$ [9].
- **El original.** Duffing (1918) estudió un resorte de un solo pozo con correcciones cúbicas (que endurecen o ablandan) y cuadráticas (asimétricas) [1, 4, 5]. El doble pozo se hizo famoso en 1979 gracias a Holmes [9] y a Moon y Holmes [10], y a veces se le llama oscilador de Duffing–Holmes. La descripción de dysts, «a monochromatically-forced rigid pendulum» (un péndulo rígido con forzamiento monocromático), encaja mejor con el pozo único de Duffing que con estos valores.

## El parámetro que controlas: γ

γ es la fuerza con que se sacude el sistema. Holmes halló movimientos simples con forzamiento débil y con forzamiento fuerte, y movimientos complicados en un amplio intervalo intermedio [9]. A primer orden en la amortiguación y el forzamiento, el método de Melnikov [11, 12, 14] estima el forzamiento a partir del cual los caminos que entran en la cima de la colina y salen de ella se cruzan y se enredan:

$$
\gamma_c = \frac{4\,\delta\,\cosh(\pi\omega/2)}{3\sqrt{2}\,\pi\,\omega} \approx 0.098.
$$

Por encima de $\gamma_c$, una «herradura» de órbitas caóticas trae transitorios caóticos y puede volver fractal la frontera entre las cuencas de los dos pozos [13, 14]. No garantiza un atractor caótico duradero [14]; aquí aparece uno solo hacia $3.5\,\gamma_c$. Los hitos que siguen provienen de nuestras propias simulaciones, no de la literatura, y coinciden con el barrido del proyecto:

| γ | Qué ocurre |
|---|---|
| < 0.31 | Balanceo periódico en un pozo (izquierdo o derecho, como imágenes especulares). Desde γ ≈ 0.28 existe además una oscilación amplia sobre los dos pozos (ver más abajo). |
| ≈ 0.31–0.3404 | Duplicación de período: el movimiento se repite cada 2, 4 (≈ 0.336), 8 (≈ 0.3396) y luego 16 (≈ 0.3402) ciclos del forzamiento. |
| ≈ 0.3404 | Caos, aún confinado a un pozo. |
| ≈ 0.341 | Los dos atractores de un pozo se fusionan en un único atractor simétrico que salta entre los pozos (probablemente una crisis de fusión de atractores). |
| ≈ 0.341–0.355 | Una pequeña isla caótica que contiene el valor de dysts, 0.35. |
| ≈ 0.355–0.375 | Ventana de período 5: dos saltos cada cinco ciclos del forzamiento. |
| ≈ 0.375–0.565 | Banda caótica principal. La tasa de saltos entre los pozos (medida nuestra) aumenta de unos 0.45 a 0.8 saltos por ciclo del forzamiento. El recorrido de la perilla (0.386–0.508) está dentro de ella. Hay ventanas estrechas, de unos 0.0001 a 0.001 de ancho, cerca de 0.381 (período 7), 0.443 y 0.464 (período 5, cada una con una breve cascada de duplicación de período en uno de sus bordes), 0.500 (período 3), 0.5055 (período 7), 0.511 (período 5), 0.514 (período 7) y 0.517 (período 13). En 0.500, 0.5055 y 0.511 la órbita solo se alcanza tras un transitorio caótico que puede durar miles de ciclos. |
| ≳ 0.57 | Subarmónico de período 3, mientras la oscilación amplia de un ciclo (ver más abajo) atrapa cada vez más estados iniciales. |

El atractor caótico no está solo. Una oscilación amplia de período 1 sobre los dos pozos, que cruza la colina dos veces por ciclo del forzamiento, es estable desde γ ≈ 0.28 aproximadamente hacia arriba, así que coexiste con el caos en todo el recorrido de la perilla. La fracción de estados iniciales que acaban en ella crece de forma continua con γ. Con estados tomados uniformemente en $|x|, |y| \le 2$ al inicio de un ciclo del forzamiento, alrededor de una décima parte termina en esa oscilación con el valor de dysts (0.35), casi una cuarta parte con el valor por defecto de la perilla (0.447), un 29% aproximadamente en lo alto del recorrido (0.508) y cerca de un tercio hacia 0.57.

## Propiedades

- **Atractor:** un atractor extraño. Muestreado una vez por ciclo del forzamiento (una sección de Poincaré), es una curva plegada y en capas.
- **Exponentes de Lyapunov:**
  - En el valor por defecto de la perilla, γ = 0.447, simulaciones largas dan $\lambda_1 \approx 0.18$, de acuerdo con la estimación más corta del catálogo (0.179). En el valor de dysts, γ = 0.35, una simulación larga da $\lambda_1 \approx 0.13$; allí, simulaciones más cortas de unos cientos de ciclos se dispersan entre 0.11 y 0.15 aproximadamente, y dysts indica 0.140.
  - $\lambda_2 = 0$ a lo largo del forzamiento. Los exponentes suman $-\delta$, así que $\lambda_3 \approx -0.28$ en el valor por defecto ($-0.23$ con γ = 0.35).
  - Por ciclo del forzamiento, $\lambda_1 P \approx 0.80$ en el valor por defecto: estados cercanos se separan en un factor $e$ en unos 1.25 ciclos (0.57 y 1.7 ciclos con γ = 0.35). A lo largo del recorrido de la perilla sube de unos 0.6 abajo a 0.9 arriba.
- **Dimensión:** de Kaplan–Yorke $\approx 2.64$ en el valor por defecto. Con γ = 0.35 los exponentes dan 2.56, el mismo valor que indica dysts; dysts da además allí una dimensión de correlación de 2.02.
- **Disipación:** la divergencia es la constante $-\delta$. Cada ciclo del forzamiento reduce las áreas en la sección de Poincaré por un factor $e^{-2\pi\delta/\omega} \approx 0.64$ [14]. Es mucho más suave que en Lorenz, así que los transitorios son largos y los atractores coexisten a menudo.
- **Simetría:** $(x, y, z) \mapsto (-x, -y, z + \pi)$. El caos que cruza entre pozos es simétrico, y los movimientos en un solo pozo vienen en parejas especulares.
- **Coherencia de fase:**
  - El forzamiento es un reloj perfecto, así que el espectro tiene una línea nítida en la frecuencia del forzamiento sobre un fondo caótico ancho.
  - $y$ conserva entre una cuarta y una tercera parte de su potencia a menos de ±3% de esa línea (0.26–0.33 en la parte caótica del recorrido de la perilla, unos 0.30 en el valor por defecto). $x$ conserva alrededor de 0.1, porque los saltos entre pozos alimentan las frecuencias bajas.
  - Brunsden y Holmes predijeron la forma de estos espectros tratando la señal como un tren aleatorio de pulsos casi homoclínicos, y compararon el resultado con simulaciones de Duffing [15].
- **Acotación:** en el atractor caótico, $|x|$ se mantiene por debajo de 1.8 aproximadamente en todo el recorrido de la perilla, y por debajo de unos 1.9 hasta γ ≈ 0.57. La oscilación amplia que coexiste llega a unos 2.1 (unos 2.15 cerca de 0.57). $z$ crece sin fin, así que la app lo reduce módulo $2\pi$.

## Historia

**Duffing.** Georg Duffing (1861–1944) nació en Waldshut y estudió ingeniería en la Escuela Politécnica de Karlsruhe. Tras pasar unos meses en Westinghouse, en Estados Unidos, en 1910, trabajó como inventor e investigador independiente, y en 1913 se mudó a Berlín [4, 5]. Sus observaciones de máquinas dieron pie a su opúsculo de 1918 *Erzwungene Schwingungen bei veränderlicher Eigenfrequenz und ihre technische Bedeutung* («Oscilaciones forzadas con frecuencia natural variable y su importancia técnica»; Vieweg, Heft 41/42, 134 páginas) [1, 2, 4]. El título enuncia la idea clave: la frecuencia natural de un resorte no lineal cambia con la amplitud. Comparó sus soluciones aproximadas con experimentos en un péndulo forzado [4, 5].

**Kioto, 1961.** El 27 de noviembre de 1961, Yoshisuke Ueda, estudiante de posgrado en el laboratorio de Chihiro Hayashi en la Universidad de Kioto, simulaba un oscilador autoexcitado y forzado con un resorte cúbico de tipo Duffing. Usaba una computadora analógica de válvulas construida por M. Abe, tres años mayor que él. La ecuación era $\ddot x - \mu(1-\gamma x^2)\dot x + x^3 = B\cos\nu t$, y sus puntos muestreados se dispersaban sobre lo que él llamó un «huevo roto» [16]. Hacia 1963 había visto el mismo comportamiento en la propia ecuación de Duffing [8].

Los resultados no encajaban en ningún tipo aceptado de oscilación y se convirtieron en fuente de malentendidos entre Ueda y Hayashi. La tesis de Ueda de 1965 evitó la discusión, y sus primeros ejemplos caóticos aparecieron en japonés en 1970 y 1973 [8]. En inglés, su artículo de 1979 [6], enviado a esa revista por consejo de David Ruelle, estudió $\ddot x + k\dot x + x^3 = B\cos t$ [8]. Ruelle apodó «atractor japonés» al atractor de esta ecuación con $k = 0.1$, $B = 12$; el de $k = 0.05$, $B = 7.5$ se conoce como atractor caótico de Ueda [8]. Su artículo de 1980 [7] describió la «explosión» de atractores extraños. Ese fenómeno se conoció después como crisis interior gracias al trabajo de James Yorke y sus colegas, que, como señala H. B. Stewart, pasaron por alto la prioridad de Ueda [8].

**Holmes y la viga pandeada, 1979.** Philip Holmes usó el método de Melnikov de 1963 [11] para demostrar que la ecuación de doble pozo tiene movimientos complicados, y trazó su atractor con simulaciones analógicas y digitales [9]. Ese mismo año, Francis Moon y Holmes construyeron una versión física [10, 14]: una viga voladiza de acero, pandeada hacia uno de dos imanes y sacudida de forma sinusoidal, que saltaba caóticamente entre ellos. Se convirtió en un clásico de la enseñanza: en 2013 un estudiante de Princeton la reconstruyó para su tesis de grado [14].

**Oído antes de ser comprendido.** En 1927, van der Pol y van der Mark escucharon con auriculares telefónicos un circuito forzado con un tubo de neón. Además de subarmónicos, informaron de que «se oye un ruido irregular» antes de los saltos de frecuencia [17], un ruido que más tarde se interpretó como caos [18, 22]. Era otro oscilador, pero literalmente se oyó a osciladores forzados comportarse de forma caótica. La frecuencia que depende de la amplitud, el tema de Duffing, también es musical. Fletcher mostró que un desplazamiento no lineal parecido en una lámina curva poco profunda, cuya altura primero baja y luego sube a medida que crece la vibración, explica el deslizamiento de altura de ciertos gongs de la ópera china [19]. Fletcher modeló una lámina, no el resorte de Duffing; la comparación es nuestra.

## En chaotic_sound

Los números están en las unidades de tiempo propias del sistema.

- **Lo que oyes:** por defecto $y$, la velocidad. Es la variable con la altura más definida: en el atractor caótico está enganchada al forzamiento, y su línea más fuerte es la nota $f_0$. $x$ salta entre los pozos, y los subarmónicos dominan su espectro.
- **Afinación:** la app toma $P$ del forzamiento (el método «drive»), $P = 2\pi/\omega \approx 4.488$, porque el período medido de $y$ coincide con él. Este período es exacto e igual para todo γ, así que cambia un 0% a lo largo del recorrido de la perilla y Nota fija no tiene nada que corregir. Con el tiempo reescalado por $k = P f_0$, el forzamiento va exactamente a la nota; las pruebas de render en A2, A3 y A4 salen con un error de alrededor de 0.1 cent.
- **Recorrido de la perilla:** γ de 0.386 a 0.508. El valor por defecto es 0.447, con la perilla en 0.5, en el centro, para que puedas girarla en ambos sentidos. Es el punto caótico más cercano al centro del recorrido cuyos vecinos en el barrido (a menos de unos 0.006) también son caóticos.
- **Por qué cambió el valor por defecto:** antes era el valor de dysts, 0.35. Ese valor se conserva ahora solo como referencia, y ni siquiera está en la perilla. Se encuentra en la pequeña isla caótica justo por debajo de la ventana de período 5 (0.355–0.375; ver la tabla). Cuando la prueba de dirección (más abajo) cortó el recorrido en γ ≈ 0.381, la isla y la ventana quedaron en un tramo aparte, mayormente periódico, y un recorrido tocable debe ser caótico al menos en un 60%.
- **Caos:** casi todo el recorrido es caótico. De los 129 puntos que tabula la app, el 98% tiene $\lambda P > 0.05$, y lo mismo ocurre con los 43 puntos del barrido más grueso que eligió el recorrido. $\lambda P$ sube de unos 0.6 por ciclo del forzamiento abajo a 0.9 arriba (0.8 en el valor por defecto), así que el caos es más fuerte arriba.
- **Ventanas periódicas:** la tabla marca dos puntos aislados, γ ≈ 0.4433 (perilla ≈ 0.47) y 0.4643 (perilla ≈ 0.64). Barridos más finos muestran que cada uno es una ventana de período 5, en torno a 0.4425–0.4435 y 0.4641–0.4648. Cada una ocupa menos del 1% del giro de la perilla y tiene una breve cascada de duplicación de período (5, 10, 20, …) en uno de sus bordes. El valor por defecto queda apenas unos 0.004 (el 3% del giro) por encima de la primera. Otras dos ventanas se cuelan entre los puntos de la tabla: período 3 hacia 0.5000–0.5002 (perilla ≈ 0.93) y período 7 hacia 0.5055–0.5061 (perilla ≈ 0.98).
- **Cómo suena una ventana:** dentro de ella el movimiento se repite exactamente, así que el siseo caótico debería aclararse en un tono estable y zumbante. Una órbita de período $n$ se repite cada $n$ ciclos del forzamiento, así que su verdadera fundamental es $f_0/n$. En las dos ventanas de período 5, la nota $f_0$ sigue siendo la línea más fuerte de $y$, con entre un tercio y dos quintos de la potencia. Le siguen $3f_0/5$ (una sexta mayor por debajo), $f_0/5$ (dos octavas y una tercera mayor por debajo) y $4f_0/5$ (una tercera mayor por debajo). Así que la nota se mantiene, con subarmónicos debajo. En 0.500, más de la mitad de la potencia de $y$ pasa a $f_0/3$, una octava y una quinta por debajo, así que la altura puede parecer que baja. En 0.5055 la potencia se reparte entre $f_0$ y $3f_0/7$, algo más de una octava por debajo. Una perilla que gira cruza cualquiera de estas ventanas en un instante. Una perilla detenida en una puede seguir sonando caótica durante un rato: cerca de 0.500 y 0.5055 la órbita solo se alcanza tras un transitorio caótico que puede durar miles de ciclos del forzamiento, varios segundos con una nota de registro medio.
- **Dónde termina el recorrido:** ambos extremos los fijó la prueba de dirección. La app barre el recorrido hacia arriba y luego hacia abajo y compara las dos pasadas. Donde acaban en movimientos distintos, lo que oyes dependería del sentido en que giraste la perilla, así que esos puntos y sus vecinos cercanos quedan fuera. Una primera selección, que solo pedía un tramo acotado, estable, con altura definida, mayormente caótico y caótico en ambos extremos, tomó 0.342–0.567, lo mismo que el recorrido de la versión anterior. Después, la prueba de dirección lo recortó dos veces.
  - **Arriba, 0.508:** en γ ≈ 0.514 la pasada ascendente seguía siendo caótica mientras la descendente se había asentado en una órbita de período 7. Es el grupo de ventanas estrechas justo por encima del recorrido (período 5 hacia 0.510–0.511, período 7 en 0.514 y período 13 en 0.517), a cada una de las cuales se llega tras largos transitorios caóticos. El recorrido se detiene en el último punto del barrido anterior a ellas.
  - **Abajo, 0.386:** en γ ≈ 0.381 una ventana de período 7, fina como un cabello, de unos 0.0001 de ancho, coexiste con el caos. La pasada descendente cayó en ella y la ascendente no. El recorrido empieza en el primer punto del barrido por encima de ella. Más abajo están la ventana de período 5, el valor de dysts y, por debajo de 0.341, los movimientos en un solo pozo.
- **Lo que no lo limitó:** el movimiento nunca escapa, pues el potencial de doble pozo lo mantiene acotado para todo γ. $y$ conserva una altura definida en todas partes (prominencia de al menos 0.26, por encima del mínimo de 0.15), y $P$ nunca salta. El nivel de $y$ crece un 15% aproximadamente de abajo a arriba del recorrido, y la app lo compensa al mover la perilla.
- **Un tono estable oculto:** la oscilación amplia de un ciclo coexiste con el caos en todo el recorrido (ver más arriba). Un módulo que caiga en ella toca un tono estable y periódico en $f_0$, sin halo caótico. Se queda ahí en cualquier posición de la perilla, porque la oscilación es estable en todo el recorrido. Sin embargo, la app arranca en el atractor caótico, y en nuestras simulaciones nunca se salió de él. Unos 550 000 ciclos del forzamiento con saltos aleatorios de la perilla, suavizados a lo largo de dos ciclos del forzamiento como la transición suave de parámetros de la app, más barridos completos repetidos hacia arriba y hacia abajo, nunca cayeron en la oscilación. Cambiar la altura, a mano o por la entrada de altura, solo reescala el tiempo, así que no cambia en qué movimiento está el módulo. Esto aún no se ha probado en la propia app.
- **El período de dysts:** dysts indica 7.45, que no es el período del forzamiento.
- **Sin ruta:** Duffing también tiene una cascada de duplicaciones de período ($\gamma$ de unos 0.31 a 0.34), pero dentro de uno de sus dos pozos: la caja tomaría una de dos órbitas espejo al azar, y enseguida sigue una crisis entre los pozos, así que su caja no tiene el selector de Recorrido (exploración nuestra).

## Notas de sonido

Por completar tras las pruebas de escucha (fase 1).

Hipótesis (por poner a prueba):

- $y$ debería sonar con una altura clara, con un halo aspirado y crepitante: una línea nítida en la nota sobre un fondo caótico ancho. Probablemente sea menos pura que Rössler, pero de altura más estable que los módulos autónomos.
- Barrer γ debería cambiar la aspereza, no la altura, y lo alto del recorrido debería sonar más áspero, ya que allí el caos es más fuerte. Un barrido debería atravesar las ventanas estrechas como destellos breves de un zumbido más limpio. Detenida en una ventana de período 5 (perilla ≈ 0.47 o 0.64), la nota debería mantenerse, con subarmónicos en $3f_0/5$ y $f_0/5$ debajo. Detenida en perilla ≈ 0.93 (período 3), la altura puede parecer que baja a $f_0/3$. Si el estado cae en la oscilación amplia de un ciclo, el módulo debería sostener en cambio un tono estable en la nota, sin halo caótico.
- $x$ sonará probablemente como un subgrave irregular y a tirones, con una altura apenas perceptible.

## Referencias

1. Duffing, G. (1918). *Erzwungene Schwingungen bei veränderlicher Eigenfrequenz und ihre technische Bedeutung*. Sammlung Vieweg, Heft 41/42. Braunschweig: F. Vieweg & Sohn. VI + 134 pp.
2. Hamel (1921). Georg Duffing, Ingenieur: Erzwungene Schwingungen bei veränderlicher Eigenfrequenz und ihre technische Bedeutung. Sammlung Vieweg. Heft 41/42, Braunschweig 1918. VI+134 S. [Review]. *ZAMM – Zeitschrift für Angewandte Mathematik und Mechanik*, 1(1), 72–73. https://doi.org/10.1002/zamm.19210010109 (es el DOI que dysts indica para el sistema)
3. Kovacic, I., & Brennan, M. J. (2011). Background: On Georg Duffing and the Duffing equation. In I. Kovacic & M. J. Brennan (Eds.), *The Duffing Equation: Nonlinear Oscillators and their Behaviour* (pp. 1–23). Wiley. https://doi.org/10.1002/9780470977859.ch1
4. Rimrott, F. P. J. (1994). Georg Duffing (1861–1944). *Technische Mechanik*, 14(1), 77–82. https://journals.ub.ovgu.de/index.php/techmech/article/view/1285
5. Nolte, D. D. (2019, updated 2023). Georg Duffing’s Equation. *Galileo Unbound* (blog). https://galileo-unbound.blog/2019/03/20/georg-duffing-and-his-equation/
6. Ueda, Y. (1979). Randomly transitional phenomena in the system governed by Duffing's equation. *Journal of Statistical Physics*, 20(2), 181–196. https://doi.org/10.1007/BF01011512
7. Ueda, Y. (1980). Explosion of strange attractors exhibited by Duffing's equation. *Annals of the New York Academy of Sciences*, 357, 422–434. https://doi.org/10.1111/j.1749-6632.1980.tb29708.x
8. Ueda, Y. (1992). *The Road to Chaos*. Santa Cruz: Aerial Press. Includes a preface and chronology by R. H. Abraham and technical comments by H. B. Stewart. Front matter: https://repository.kulib.kyoto-u.ac.jp/dspace/handle/2433/71101
9. Holmes, P. (1979). A nonlinear oscillator with a strange attractor. *Philosophical Transactions of the Royal Society of London A*, 292(1394), 419–448. https://doi.org/10.1098/rsta.1979.0068
10. Moon, F. C., & Holmes, P. J. (1979). A magnetoelastic strange attractor. *Journal of Sound and Vibration*, 65(2), 275–296. https://doi.org/10.1016/0022-460X(79)90520-0
11. Mel'nikov, V. K. (1963). On the stability of a center for time-periodic perturbations. *Trudy Moskovskogo Matematicheskogo Obshchestva*, 12, 3–52. English translation: *Transactions of the Moscow Mathematical Society*, 12, 1–56. https://www.mathnet.ru/eng/mmo137
12. Guckenheimer, J., & Holmes, P. (1983). *Nonlinear Oscillations, Dynamical Systems, and Bifurcations of Vector Fields* (§4.5). Springer. https://doi.org/10.1007/978-1-4612-1140-2
13. Moon, F. C., & Li, G.-X. (1985). Fractal basin boundaries and homoclinic orbits for periodic motion in a two-well potential. *Physical Review Letters*, 55(14), 1439–1442. https://doi.org/10.1103/PhysRevLett.55.1439
14. Tam, J. I., & Holmes, P. (2014). Revisiting a magneto-elastic strange attractor. *Journal of Sound and Vibration*, 333(6), 1767–1780. https://doi.org/10.1016/j.jsv.2013.11.022
15. Brunsden, V., & Holmes, P. (1987). Power spectra of strange attractors near homoclinic orbits. *Physical Review Letters*, 58(17), 1699–1702. https://doi.org/10.1103/PhysRevLett.58.1699
16. Ueda, Y. (2010). At the very instant when the author came across an inexperienced behavior. *Proceedings of the 3rd International Conference on Nonlinear Dynamics (ND-KhPI2010)*, Kharkov, 213–218. https://www.kpi.kharkov.ua/archive/Conferences/nonlinear%20dynamics/2010/AT%20THE%20VERY%20INSTANT%20WHEN%20THE%20AUTHOR%20CAME%20ACROSS%20AN%20INEXPERIENCED%20BEHAVIOR.pdf
17. van der Pol, B., & van der Mark, J. (1927). Frequency demultiplication. *Nature*, 120(3019), 363–364. https://doi.org/10.1038/120363a0
18. Kennedy, M. P., & Chua, L. O. (1986). Van der Pol and chaos. *IEEE Transactions on Circuits and Systems*, 33(10), 974–980. https://doi.org/10.1109/TCS.1986.1085855
19. Fletcher, N. H. (1985). Nonlinear frequency shifts in quasispherical-cap shells: Pitch glide in Chinese gongs. *Journal of the Acoustical Society of America*, 78(6), 2069–2073. https://doi.org/10.1121/1.392664
20. Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. arXiv:2110.05266. Code: https://github.com/GilpinLab/dysts
21. Wikipedia contributors. Duffing equation. *Wikipedia*. https://en.wikipedia.org/wiki/Duffing_equation (citado solo por la notación habitual de los coeficientes)
22. Kennedy, M. P., & Chua, L. O. (1985). *Van der Pol and chaos* (Memorandum No. UCB/ERL 85/97). Electronics Research Laboratory, University of California, Berkeley. https://www2.eecs.berkeley.edu/Pubs/TechRpts/1985/ERL-85-97.pdf

## Fuentes

La historia y las atribuciones de esta página se comprobaron en diciembre de 2026 con las obras siguientes. La nota tras cada una dice qué pudimos leer.

- Hamel (1921). Georg Duffing, Ingenieur: Erzwungene Schwingungen bei veränderlicher Eigenfrequenz und ihre technische Bedeutung. Sammlung Vieweg. Heft 41/42, Braunschweig 1918. VI+134 S. [Review]. *ZAMM – Zeitschrift für Angewandte Mathematik und Mechanik*, 1(1), 72–73. https://doi.org/10.1002/zamm.19210010109 (ficha de catálogo)
- Rimrott, F. P. J. (1994). Georg Duffing (1861–1944). *Technische Mechanik*, 14(1), 77–82. https://journals.ub.ovgu.de/index.php/techmech/article/view/1285 (texto completo)
- Nolte, D. D. (2019, updated 2023). Georg Duffing’s Equation. *Galileo Unbound* (blog). https://galileo-unbound.blog/2019/03/20/georg-duffing-and-his-equation/ (texto completo)
- Ueda, Y. (2010). At the very instant when the author came across an inexperienced behavior. *Proceedings of the 3rd International Conference on Nonlinear Dynamics (ND-KhPI2010)*, Kharkov, 213–218. https://www.kpi.kharkov.ua/archive/Conferences/nonlinear%20dynamics/2010/AT%20THE%20VERY%20INSTANT%20WHEN%20THE%20AUTHOR%20CAME%20ACROSS%20AN%20INEXPERIENCED%20BEHAVIOR.pdf (texto completo)
- Ueda, Y. (1992). *The Road to Chaos*. Santa Cruz: Aerial Press. https://repository.kulib.kyoto-u.ac.jp/dspace/handle/2433/71101 (fragmento)
- Ueda, Y. (1979). Randomly transitional phenomena in the system governed by Duffing's equation. *Journal of Statistical Physics*, 20(2), 181–196. https://doi.org/10.1007/BF01011512 (ficha de catálogo)
- Ueda, Y. (1980). Explosion of strange attractors exhibited by Duffing's equation. *Annals of the New York Academy of Sciences*, 357, 422–434. https://doi.org/10.1111/j.1749-6632.1980.tb29708.x (ficha de catálogo)
- Holmes, P. (1979). A nonlinear oscillator with a strange attractor. *Philosophical Transactions of the Royal Society of London A*, 292(1394), 419–448. https://doi.org/10.1098/rsta.1979.0068 (resumen)
- Moon, F. C., & Holmes, P. J. (1979). A magnetoelastic strange attractor. *Journal of Sound and Vibration*, 65(2), 275–296. https://doi.org/10.1016/0022-460X(79)90520-0 (ficha de catálogo)
- Mel'nikov, V. K. (1963). On the stability of a center for time-periodic perturbations. *Trudy Moskovskogo Matematicheskogo Obshchestva*, 12, 3–52. https://www.mathnet.ru/eng/mmo137 (ficha de catálogo)
- Moon, F. C., & Li, G.-X. (1985). Fractal basin boundaries and homoclinic orbits for periodic motion in a two-well potential. *Physical Review Letters*, 55(14), 1439–1442. https://doi.org/10.1103/PhysRevLett.55.1439 (resumen)
- Tam, J. I., & Holmes, P. (2014). Revisiting a magneto-elastic strange attractor. *Journal of Sound and Vibration*, 333(6), 1767–1780. https://doi.org/10.1016/j.jsv.2013.11.022 (texto completo)
- Brunsden, V., & Holmes, P. (1987). Power spectra of strange attractors near homoclinic orbits. *Physical Review Letters*, 58(17), 1699–1702. https://doi.org/10.1103/PhysRevLett.58.1699 (resumen)
- van der Pol, B., & van der Mark, J. (1927). Frequency demultiplication. *Nature*, 120(3019), 363–364. https://doi.org/10.1038/120363a0 (fragmento)
- Kennedy, M. P., & Chua, L. O. (1985). *Van der Pol and chaos* (Memorandum No. UCB/ERL 85/97). Electronics Research Laboratory, University of California, Berkeley. https://www2.eecs.berkeley.edu/Pubs/TechRpts/1985/ERL-85-97.pdf (texto completo)
- Kennedy, M. P., & Chua, L. O. (1986). Van der Pol and chaos. *IEEE Transactions on Circuits and Systems*, 33(10), 974–980. https://doi.org/10.1109/TCS.1986.1085855 (ficha de catálogo)
- Fletcher, N. H. (1985). Nonlinear frequency shifts in quasispherical-cap shells: Pitch glide in Chinese gongs. *Journal of the Acoustical Society of America*, 78(6), 2069–2073. https://doi.org/10.1121/1.392664 (resumen)
- Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. https://github.com/GilpinLab/dysts (fragmento)
