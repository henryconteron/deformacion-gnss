/* Pestaña de validación: las comprobaciones se calculan en el navegador al abrirla. */
(function (root) {
  "use strict";
  var N = root.NUCLEO, S = root.STRAIN, D = root.DATOS, hecho = false;
  function f(v, n) { return v.toFixed(n === undefined ? 1 : n).replace("-", "−"); }
  function difAz(a, b) { return Math.abs(((a - b) % 180 + 270) % 180 - 90); }
  function fila(q, pub, calc, ok, fuente) { return "<tr><td>" + q + "</td><td class='num'>" + pub + "</td><td class='num'>" + calc + "</td><td class='" + (ok ? "pasa'>coincide" : "nopasa'>no coincide") + "</td><td>" + fuente + "</td></tr>"; }
  function calcular() {
    var so = D.pub.omegas.SOAM.map(function (x) { return x * N.MAS; }), nz = D.pub.omegas.NAZC.map(function (x) { return x * N.MAS; }), R = N.enMarco(D.tamay, { omega: so }), por = {};
    R.forEach(function (s) { por[s.id] = s; });
    var o = {};
    o.polo = N.ajustarPolo(D.tamay.map(function (s) { return { lon: s.lon, lat: s.lat, ve: s.ve - s.vre, vn: s.vn - s.vrn, se: 0.041, sn: 0.041 }; }));
    o.max = R.reduce(function (m, s) { return Math.max(m, Math.abs(s.ve - s.vre), Math.abs(s.vn - s.vrn)); }, 0);
    var t = D.pub.texto_tamay.v; o.nt = 0; o.mt = 0;
    D.tamay.forEach(function (s) { if (t[s.id] !== undefined) { o.nt++; o.mt = Math.max(o.mt, Math.abs(Math.hypot(s.vre, s.vrn) - t[s.id])); } });
    var v = N.velRigida(N.poloAOmega.apply(null, D.pub.polos.NAW.polo), -78.5, 0); o.naw = N.modulo({ ve: v[0], vn: v[1], se: 1, sn: 1 });
    v = N.velRigida(N.poloAOmega.apply(null, D.pub.polos.PFW.polo), -79, -5); o.pfw = N.modulo({ ve: v[0], vn: v[1], se: 1, sn: 1 });
    v = N.velRigida(nz.map(function (x, i) { return x - so[i]; }), -81, 0); o.nz = Math.hypot(v[0], v[1]);
    o.zonas = D.pub.vaca2019.zonas.map(function (z) {
      var ids = z.est.map(function (e) { return D.pub.sustituciones[e] || e; }).filter(function (e) { return por[e]; }), r = { z: z, n: ids.length };
      if (ids.length < 3 || ids.length / z.est.length < 0.8) return r;
      var q = S.ajustar(ids.map(function (e) { return por[e]; }), { pesos: "iguales" }); r.q = q;
      r.ok = Math.abs(q.e1 - z.e1) < 2 * Math.hypot(q.s.e1, z.s1) && Math.abs(q.e2 - z.e2) < 2 * Math.hypot(q.s.e2, z.s2) && difAz(q.az2, z.th) < 2 * Math.hypot(q.s.az, z.sth);
      return r;
    });
    return o;
  }
  function pintar(c) {
    if (hecho) return; hecho = true;
    var o = calcular(), w = o.polo.omega.map(function (x) { return f(x / N.MAS, 3); }), Z = o.zonas.filter(function (r) { return r.q; });
    c.innerHTML =
      "<div class='tarjeta'><h2>1. La tabla de velocidades</h2><p>Las 111 filas se compararon con dos copias del artículo. Además, la diferencia entre sus columnas absolutas y residuales tiene que ser el giro rígido de Sudamérica, y eso delataría un número mal copiado en esas columnas o en las coordenadas.</p><div class='tabla'><table><thead><tr><th>Qué</th><th class='num'>Publicado</th><th class='num'>Calculado aquí</th><th></th><th>Fuente</th></tr></thead><tbody>" +
      fila("Giro de Sudamérica que esconde la tabla, ejes X, Y, Z (mas/año)", D.pub.omegas.SOAM.map(function (x) { return f(x, 3); }).join(", "), w.join(", "), Math.abs(o.polo.omega[0] / N.MAS + 0.243) < 0.005 && Math.abs(o.polo.omega[1] / N.MAS + 0.311) < 0.013 && Math.abs(o.polo.omega[2] / N.MAS + 0.154) < 0.005, "Altamimi et al. (2012)") +
      fila("Velocidades residuales de los 111 sitios", "tabla 1", "máx. " + f(o.max, 2) + " mm/año de diferencia", o.max < 0.11, "Tamay et al. (2021)") +
      fila("Magnitudes escritas en el texto", o.nt + " sitios", "máx. " + f(o.mt, 2) + " mm/año de diferencia", o.mt <= 0.1, "Tamay et al. (2021)") +
      "</tbody></table></div><p class='nota'>La tabla está redondeada a 0.1 mm/año, así que 0.1 es la mejor coincidencia posible.</p></div>" +
      "<div class='tarjeta'><h2>2. Movimiento de bloques</h2><div class='tabla'><table><thead><tr><th>Qué</th><th class='num'>Publicado</th><th class='num'>Calculado aquí</th><th></th><th>Fuente</th></tr></thead><tbody>" +
      fila("Norte de los Andes Oeste respecto de Sudamérica", "8.4 ± 0.1 mm/año, N68°E", f(o.naw.m) + " mm/año, N" + f(o.naw.az, 0) + "°E", Math.abs(o.naw.m - 8.4) <= 0.1 && Math.abs(o.naw.az - 68) <= 1, "Jarrin et al. (2023)") +
      fila("Antearco peruano Oeste respecto de Sudamérica", "4.2 ± 0.3 mm/año, N125°E", f(o.pfw.m) + " mm/año, N" + f(o.pfw.az, 0) + "°E", Math.abs(o.pfw.m - 4.2) <= 0.3, "Jarrin et al. (2023)") +
      fila("Nazca respecto de Sudamérica en 0°", "55.7 mm/año", f(o.nz) + " mm/año", Math.abs(o.nz - 55.7) < 1, "Kendrick et al. (2003), citado por Vaca et al. (2019)") +
      "</tbody></table></div><p class='nota'>Prueba la conversión de polos a velocidades. En las dos primeras filas el polo también es el publicado, evaluado en 0°, 78.5°O y en 5°S, 79°O. La tercera usa los polos ITRF2008, otro modelo que el citado.</p></div>" +
      "<div class='tarjeta'><h2>3. Tasas de deformación del Ecuador</h2><p>Vaca et al. (2019) publicaron el tensor de siete zonas y las estaciones que usaron en cada una. Aquí se calculan las mismas zonas con las velocidades de Tamay et al. (2021), sin ajustar nada para que coincidan.</p><p><i class='clave perp'></i>Publicado <i class='clave par'></i>Calculado aquí, con barras de ±1σ</p><h3>Extensión máxima e₁</h3><div class='grafico-cont' id='val-e1'></div><h3>Extensión mínima e₂ (negativa: acortamiento)</h3><div class='grafico-cont' id='val-e2'></div>" +
      "<div class='tabla'><table><thead><tr><th>Zona</th><th class='num'>Sitios</th><th class='num'>e₁ publ.</th><th class='num'>e₁ calc.</th><th class='num'>e₂ publ.</th><th class='num'>e₂ calc.</th><th class='num'>Azimut publ.</th><th class='num'>Azimut calc.</th><th></th></tr></thead><tbody>" +
      o.zonas.map(function (r) {
        var z = r.z, q = r.q, p = function (v, s) { return f(v) + (s ? " ± " + f(s) : ""); };
        return "<tr><td>" + z.nombre + "</td><td class='num'>" + r.n + "/" + z.est.length + "</td><td class='num'>" + p(z.e1, z.s1) + "</td><td class='num'>" + (q ? p(q.e1, q.s.e1) : "–") + "</td><td class='num'>" + p(z.e2, z.s2) + "</td><td class='num'>" + (q ? p(q.e2, q.s.e2) : "–") + "</td><td class='num'>" + f(z.th, 0) + "°</td><td class='num'>" + (q ? f(q.az2, 0) + "° ± " + f(q.s.az, 0) + "°" : "–") + "</td><td class='" + (q ? (r.ok ? "pasa'>dentro de 2σ" : "nopasa'>fuera de 2σ") : "nocomp'>faltan sitios") + "</td></tr>";
      }).join("") + "</tbody></table></div>" +
      "<p><b>Cuánto prueba esto.</b> Muestra que el método y los signos están bien y que dos soluciones GNSS distintas dan una deformación parecida. No es una prueba independiente del todo: los sitios son casi los mismos y parte de las mediciones puede ser compartida. Los errores calculados son grandes (de 7 a 21 nstrain/año), así que coincidir dentro de 2σ es una exigencia moderada.</p><p class='nota'>Unidades: nstrain/año. En Cosanga y Napo, el sitio PUYX se reemplazó por PUYO. En Puná falta TU01 y en Napo falta LIMO. En Chingual falta PSTO y en Quito–Latacunga faltan CULA y HSPR.</p></div>" +
      "<div class='tarjeta'><h2>4. Casos de solución conocida</h2><p>Se ejecutan con <code>node tests/pruebas.js</code>:</p><ul><li>Un bloque que solo gira da menos de 0.1 nstrain/año en cuatro latitudes, de 40°S a 65°N.</li><li>Acortamiento, extensión, dilatación y cizalla dextral uniformes se recuperan con su magnitud, azimut y sentido.</li><li>Un campo variable coincide con las derivadas en coordenadas elipsoidales a menos de 0.5 nstrain/año.</li><li>40 grupos de estaciones coinciden con ObsPy (sin pesos) y NumPy (con pesos) a menos de 0.2 %, y la triangulación es idéntica a la de Qhull.</li><li>Los errores 1σ coinciden a menos de 6 % con 4000 simulaciones de ruido.</li><li>En una falla de rumbo bloqueada (Savage y Burford, 1973), el campo interpolado da el valor que predice su suavizado, 6 % bajo el máximo real.</li></ul></div>" +
      "<div class='tarjeta'><h2>5. Lo que no está validado</h2><ul><li><b>Zonas Chingual y Quito–Latacunga:</b> faltan estaciones en la tabla.</li><li><b>Mapa interpolado y triángulos del Ecuador:</b> están probados con casos sintéticos, pero no hay una tabla publicada del Ecuador contra la cual compararlos.</li><li><b>Los 7.6 ± 0.5 y 5.3 ± 0.4 mm/año de Staller et al. (2018):</b> no se pudieron reproducir. El primero es una diferencia entre ESMR y AUCA tras quitar el giro de cada bloque; ESMR no está en la tabla de Tamay y en lo que se pudo leer no figura el azimut de ese perfil. Del segundo no se encontró qué estaciones usa.</li><li><b>Escalas menores que la separación entre estaciones:</b> con InSAR, Marconato et al. (2024) ven franjas angostas de unos 300 nstrain/año que esta red no puede resolver.</li><li><b>Las velocidades mismas:</b> se toman como publicadas. El artículo no dice cómo trató los sismos ocurridos entre 1995 y 2011.</li></ul></div>";
    root.Graficos.comparar(document.getElementById("val-e1"), Z.map(function (r) { return { nombre: r.z.nombre, a: r.z.e1, sa: r.z.s1, b: r.q.e1, sb: r.q.s.e1 }; }), "e₁ (nstrain/año)");
    root.Graficos.comparar(document.getElementById("val-e2"), Z.map(function (r) { return { nombre: r.z.nombre, a: r.z.e2, sa: r.z.s2, b: r.q.e2, sb: r.q.s.e2 }; }), "e₂ (nstrain/año)");
  }
  root.VALIDACION = { pintar: pintar, calcular: calcular };
})(this);
