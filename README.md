# Deformación GNSS del Ecuador

Herramienta web que toma velocidades GNSS publicadas del Ecuador, las muestra respecto del bloque que elijas y calcula la tasa de deformación horizontal con su incertidumbre.

Página: https://henryconteron.github.io/deformacion-gnss/

## Qué hace

- **Velocidades:** 111 sitios respecto de Sudamérica, del marco global, de Nazca, de los bloques de Jarrin et al. (2023), de un polo tuyo o de un bloque que defines tocando estaciones.
- **Strain:** tensor de un grupo de estaciones, de cada triángulo de Delaunay o de un campo interpolado (Shen et al., 2015), con ejes, dilatación, cortante, giro y errores de 1σ. También lo resuelve sobre una falla del rumbo que des.
- **Perfil:** componentes paralela y perpendicular a una línea, y el movimiento entre los dos lados de un corte.
- **Validación:** la página repite en vivo las comparaciones con valores publicados.
- Acepta tus propias velocidades y descarga CSV y GeoJSON.

## Verificación

```
node tests/pruebas.js
```

383 pruebas (Node 18 o más nuevo):

- **Datos:** el giro de Sudamérica que queda implícito en la tabla es el de ITRF2008, y 60 magnitudes del texto del artículo coinciden a 0.1 mm/año.
- **Casos de solución conocida:** giro rígido, acortamiento, extensión, dilatación, cizalla, un campo variable y una falla bloqueada.
- **Otras librerías:** 40 grupos de estaciones contra ObsPy y NumPy (menos de 0.2 % de diferencia) y la triangulación contra Qhull. `tests/generar_referencias.py` genera esos valores (`pip install numpy scipy obspy pyproj`).
- **Errores:** contra 4000 simulaciones de ruido.
- **Valores publicados del Ecuador:** las cinco zonas de Vaca et al. (2019) que se pueden comparar quedan dentro de 2σ.

`tests/interfaz.js` prueba la página en Chrome con Puppeteer, en tamaño de computadora y de celular.

### Lo que no está validado

- Las zonas Chingual y Quito–Latacunga de Vaca et al. (2019): faltan estaciones en la tabla.
- El mapa interpolado y los triángulos del Ecuador, porque no hay una tabla publicada para compararlos. Están probados con casos sintéticos.
- Los 7.6 y 5.3 mm/año de Staller et al. (2018), que no se pudieron reproducir con los datos disponibles.

La comparación con Vaca et al. no es del todo independiente: usa casi los mismos sitios, con otra solución de velocidades.

## Archivos

```
index.html              página
js/nucleo.js            marcos de referencia, polos y mínimos cuadrados
js/strain.js            tensor, triángulos y campo interpolado
js/app.js               interfaz y mapa
js/validacion.js        pestaña de validación
js/metodologia.js       pestaña de metodología
js/graficos.js, colores.js  gráficos SVG y escalas de color
js/datos.js             datos empaquetados (node tools/empaquetar.js)
data/                   velocidades, valores publicados y fallas
vendor/                 Leaflet (BSD-2) y KaTeX (MIT)
tests/                  pruebas
```

## Datos y licencias

- Código bajo licencia [MIT](LICENSE).
- `data/velocidades_tamay2021.csv`: tabla 1 de Tamay et al. (2021), *Sensors* 21(12), 4003, doi:10.3390/s21124003, bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Se pasó a CSV sin cambiar valores.
- `data/fallas_gem_ecuador.geojson`: GEM Global Active Faults Database (Styron y Pagani, 2020), bajo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), no bajo la licencia MIT. `js/datos.js` incluye una copia.
- `data/publicados.json`: valores sueltos citados para comparar, cada uno con su fuente.
- Mapas base de Esri, OpenStreetMap y OpenTopoMap, con sus atribuciones en el mapa.

## Límites

Es deformación entre sismos y solo horizontal. En la costa domina la carga elástica de la subducción, así que no equivale a deformación permanente ni a tasas de deslizamiento de fallas. Las velocidades terminan en enero de 2011, antes del sismo de Pedernales de 2016.
