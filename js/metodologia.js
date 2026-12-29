/* Pestaña de metodología: ecuaciones (KaTeX), límites y referencias. */
(function (root) {
  "use strict";
  function ec(t) { return "<div class='ecuacion' data-tex='" + t.replace(/'/g, "&#39;") + "'></div>"; }
  function i(t) { return "<span data-texi='" + t.replace(/'/g, "&#39;") + "'></span>"; }
  function doi(d) { return "<a href='https://doi.org/" + d + "'>doi:" + d + "</a>"; }
  var HTML = [
    "<h2>Metodología</h2>",
    "<h3>1. Datos</h3>",
    "<p>Velocidades Este y Norte de 111 sitios en IGS08, época 2011.0, con su error de 1σ: 24 estaciones continuas de la REGME y 87 no permanentes, medidas entre abril de 1995 y enero de 2011 (Tamay et al., 2021, tabla 1). La tabla no trae la correlación entre Este y Norte, así que se toma como cero. Las elipses del mapa son de 95 % (2.45σ).</p>",
    "<p>Al empezar se usan los sitios con σ Este de hasta 2 mm/año. Eso deja fuera TETE (16.6 ± 6.6 mm/año), que los autores consideran un efecto local.</p>",
    "<h3>2. Velocidad respecto de un bloque</h3>",
    "<p>Un bloque rígido gira alrededor de un eje que pasa por el centro de la Tierra. En un sitio de posición " + i("\\mathbf r") + " (elipsoide WGS84) su velocidad es:</p>",
    ec("\\mathbf v_{b} = \\boldsymbol\\omega \\times \\mathbf r, \\qquad \\mathbf v_{rel} = \\mathbf v - \\mathbf v_{b}"),
    "<p>Para Sudamérica se usa " + i("\\boldsymbol\\omega = (-0.243,\\,-0.311,\\,-0.154)") + " mas/año, del modelo ITRF2008 (Altamimi et al., 2012); para Nazca, " + i("(-0.330,\\,-1.551,\\,1.625)") + ". Los polos de los bloques ecuatorianos están dados respecto de Sudamérica (Jarrin et al., 2023) y se suman al de Sudamérica. El error de los polos publicados no se agrega a las estaciones.</p>",
    "<p>Si defines el bloque con tus estaciones, " + i("\\boldsymbol\\omega") + " sale por mínimos cuadrados con pesos " + i("1/\\sigma^2") + ". Su covarianza se multiplica por " + i("\\chi^2/\\nu") + " cuando es mayor que 1 y se suma al error de cada velocidad.</p>",
    "<h3>3. Tensor de tasa de deformación</h3>",
    "<p>En un grupo de estaciones se supone que la velocidad cambia de manera lineal con la posición:</p>",
    ec("v_E = a + \\frac{\\partial v_E}{\\partial x}x + \\frac{\\partial v_E}{\\partial y}y, \\qquad v_N = b + \\frac{\\partial v_N}{\\partial x}x + \\frac{\\partial v_N}{\\partial y}y"),
    "<p>Los seis parámetros salen por mínimos cuadrados, el enfoque de Feigl et al. (1990) y Shen et al. (2015). Posiciones y velocidades se llevan antes al plano tangente en el centro del grupo, como vectores en tres dimensiones. Así el giro de un bloque no aparece como deformación. La parte simétrica del gradiente es la deformación y la antisimétrica, el giro:</p>",
    ec("\\dot\\varepsilon_{EE} = \\frac{\\partial v_E}{\\partial x},\\quad \\dot\\varepsilon_{NN} = \\frac{\\partial v_N}{\\partial y},\\quad \\dot\\varepsilon_{EN} = \\tfrac12\\!\\left(\\frac{\\partial v_E}{\\partial y} + \\frac{\\partial v_N}{\\partial x}\\right),\\quad \\dot\\omega = \\tfrac12\\!\\left(\\frac{\\partial v_N}{\\partial x} - \\frac{\\partial v_E}{\\partial y}\\right)"),
    "<p>Extensión y giro antihorario son positivos. Los ejes principales y las magnitudes derivadas:</p>",
    ec("\\dot e_{1,2} = \\frac{\\dot\\varepsilon_{EE}+\\dot\\varepsilon_{NN}}{2} \\pm R, \\qquad R = \\sqrt{\\left(\\frac{\\dot\\varepsilon_{EE}-\\dot\\varepsilon_{NN}}{2}\\right)^{2} + \\dot\\varepsilon_{EN}^{2}}"),
    ec("\\text{dilatación} = \\dot e_1 + \\dot e_2, \\qquad \\text{cortante máximo} = \\frac{\\dot e_1 - \\dot e_2}{2}, \\qquad I = \\sqrt{\\dot\\varepsilon_{EE}^2 + \\dot\\varepsilon_{NN}^2 + 2\\dot\\varepsilon_{EN}^2}"),
    "<p>El cortante es tensorial: el de ingeniería es el doble. " + i("I") + " es el segundo invariante como lo define Kreemer et al. (2014). La dilatación es solo horizontal. Sobre una falla vertical de rumbo " + i("\\phi") + ", con " + i("\\mathbf t = (\\sin\\phi, \\cos\\phi)") + " y " + i("\\mathbf n = (\\cos\\phi, -\\sin\\phi)") + ", el cortante dextral es " + i("-\\mathbf t^T\\dot{\\boldsymbol\\varepsilon}\\,\\mathbf n") + " y la componente normal, " + i("\\mathbf n^T\\dot{\\boldsymbol\\varepsilon}\\,\\mathbf n") + ".</p>",
    "<h3>4. Incertidumbre</h3>",
    "<ul><li><b>Pesos iguales:</b> el error sale de la dispersión de los residuos. Es la opción inicial, porque las σ publicadas son mucho menores que lo que las velocidades se apartan de un gradiente uniforme.</li><li><b>Pesos 1/σ²:</b> se usa la covarianza formal, multiplicada por " + i("\\chi^2/\\nu") + " si es mayor que 1.</li><li><b>Tres estaciones:</b> la solución es exacta y solo se propagan las σ publicadas. Puede parecer más precisa de lo que es.</li></ul>",
    "<p>Los errores de " + i("\\dot e_1") + ", " + i("\\dot e_2") + ", azimut e invariantes salen por propagación lineal de la covarianza completa. Cuando " + i("\\dot e_1 \\approx \\dot e_2") + " el azimut no está definido.</p>",
    "<h3>5. Triángulos</h3>",
    "<p>Triangulación de Delaunay con un tensor exacto por triángulo. Antes se unen por media ponderada los sitios muy cercanos, porque dos estaciones a pocos kilómetros convierten un error de 1 mm/año en cientos de nstrain/año. Los triángulos muy agudos o muy grandes se descartan.</p>",
    "<h3>6. Campo interpolado</h3>",
    "<p>En cada celda se ajusta el mismo modelo lineal con las estaciones de alrededor (Shen et al., 2015). El peso formal de cada una se multiplica por " + i("G_i = L_i Z_i") + ":</p>",
    ec("L_i = e^{-r_i^2/D^2}, \\qquad Z_i = \\frac{n\\,\\theta_i}{4\\pi}, \\qquad \\sum_i G_i = W_t"),
    "<p>" + i("\\theta_i") + " es el ángulo entre las dos estaciones vecinas en azimut; se descartan las estaciones con " + i("L_i < 0.01") + ". La distancia " + i("D") + " cambia de un lugar a otro hasta que los pesos suman " + i("W_t") + ": donde hay más estaciones, más detalle. Solo se dibuja dentro de la red.</p>",
    "<p>Shen et al. recomiendan " + i("W_t = 24") + " para la red densa de California. Aquí se empieza con 5. Se probó quitar cada estación del Ecuador y predecir su velocidad con las demás: el error cuadrático medio es de 3.0 a 3.3 mm/año con " + i("W_t") + " entre 3 y 10 y sube a 4.0 con 16 o más.</p>",
    "<p>El error que se muestra es el formal. Baja donde el suavizado es mayor, así que no mide si el detalle es real: para eso mira " + i("D") + ".</p>",
    "<h3>7. Perfil</h3>",
    "<p>Las velocidades de la franja se proyectan en las direcciones paralela y perpendicular al perfil. A cada lado del corte se calcula la media con pesos " + i("1/\\sigma^2") + ", con el error ampliado por la dispersión, y se restan las dos.</p>",
    "<h3>8. Límites</h3>",
    "<ul><li><b>Es deformación entre sismos.</b> En la costa domina la carga elástica de la subducción, que se libera en gran parte en los sismos grandes. No equivale a deformación permanente.</li><li><b>No da tasas de deslizamiento de fallas.</b> Para eso hace falta un modelo de bloques con acoplamiento, como el de Jarrin et al. (2023).</li><li><b>Las velocidades terminan en enero de 2011.</b> No incluyen el sismo de Pedernales de 2016 ni lo que vino después.</li><li><b>Solo hay componentes horizontales.</b></li><li><b>Los polos de Jarrin et al. y las velocidades de Tamay et al. vienen de soluciones distintas.</b> Las diferencias de 1 o 2 mm/año entre ambas no deben interpretarse como movimiento.</li></ul>",
    "<h3>Referencias</h3><ul class='referencias'>",
    "<li>Altamimi, Z., Métivier, L. y Collilieux, X. (2012). ITRF2008 plate motion model. <i>J. Geophys. Res.</i>, 117, B07402. " + doi("10.1029/2011JB008930") + "</li>",
    "<li>Feigl, K. L., King, R. W. y Jordan, T. H. (1990). Geodetic measurement of tectonic deformation in the Santa Maria fold and thrust belt, California. <i>J. Geophys. Res.</i>, 95.</li>",
    "<li>Jarrin, P. et al. (2023). Continental block motion in the Northern Andes from GPS measurements. <i>Geophys. J. Int.</i>, 235(2), 1434. <a href='https://academic.oup.com/gji/article/235/2/1434/7240148'>Enlace</a></li>",
    "<li>Kreemer, C., Blewitt, G. y Klein, E. C. (2014). A geodetic plate motion and Global Strain Rate Model. <i>Geochem. Geophys. Geosyst.</i>, 15. " + doi("10.1002/2014GC005407") + "</li>",
    "<li>Marconato, L. et al. (2024). Internal deformation of the North Andean Sliver in Ecuador and southern Colombia observed by InSAR. <i>Geophys. J. Int.</i>, 239(3), 1557. " + doi("10.1093/gji/ggae338") + "</li>",
    "<li>Nocquet, J.-M. et al. (2014). Motion of continental slivers and creeping subduction in the northern Andes. <i>Nature Geoscience</i>, 7, 287. " + doi("10.1038/ngeo2099") + "</li>",
    "<li>Savage, J. C. y Burford, R. O. (1973). Geodetic determination of relative plate motion in central California. <i>J. Geophys. Res.</i>, 78, 832–845. " + doi("10.1029/JB078i005p00832") + "</li>",
    "<li>Shen, Z.-K., Wang, M., Zeng, Y. y Wang, F. (2015). Optimal interpolation of spatially discretized geodetic data. <i>Bull. Seismol. Soc. Am.</i>, 105(4). " + doi("10.1785/0120140247") + "</li>",
    "<li>Staller, A. et al. (2018). Crustal motion and deformation in Ecuador from cGNSS time series. <i>J. South Am. Earth Sci.</i>, 86, 94–109. " + doi("10.1016/j.jsames.2018.05.014") + "</li>",
    "<li>Styron, R. y Pagani, M. (2020). The GEM Global Active Faults Database. <i>Earthquake Spectra</i>, 36. " + doi("10.1177/8755293020944182") + " Las trazas del mapa.</li>",
    "<li>Tamay, J. et al. (2021). GNSS constraints to active tectonic deformations of the South American continental margin in Ecuador. <i>Sensors</i>, 21(12), 4003. " + doi("10.3390/s21124003") + "</li>",
    "<li>Vaca, S., Vallée, M., Nocquet, J.-M. y Alvarado, A. (2019). Active deformation in Ecuador enlightened by a new waveform-based catalog of earthquake focal mechanisms. <i>J. South Am. Earth Sci.</i>, 449–461. " + doi("10.1016/j.jsames.2019.05.017") + "</li>",
    "</ul>"].join("");
  function pintar(c) {
    c.innerHTML = HTML; if (!root.katex) return;
    c.querySelectorAll("[data-tex]").forEach(function (e) { root.katex.render(e.getAttribute("data-tex"), e, { displayMode: true, throwOnError: false }); });
    c.querySelectorAll("[data-texi]").forEach(function (e) { root.katex.render(e.getAttribute("data-texi"), e, { displayMode: false, throwOnError: false }); });
  }
  root.METODOLOGIA = { pintar: pintar };
})(this);
