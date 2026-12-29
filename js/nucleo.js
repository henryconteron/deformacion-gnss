/* Geodesia básica: posiciones en el elipsoide WGS84, vectores Este–Norte,
   velocidad de un bloque rígido (polo de Euler) y ajuste de un polo a un grupo
   de estaciones. Velocidades en mm/año, posiciones en m, rotaciones en rad/año. */
(function (root) {
  "use strict";
  var A = 6378137.0, F = 1 / 298.257223563, E2 = F * (2 - F), G = Math.PI / 180;
  var MAS = G / 3600e3;           // mas → rad
  var GMA = G / 1e6;              // °/Ma → rad/año

  function ecef(lon, lat) {
    var s = Math.sin(lat * G), c = Math.cos(lat * G), N = A / Math.sqrt(1 - E2 * s * s);
    return [N * c * Math.cos(lon * G), N * c * Math.sin(lon * G), N * (1 - E2) * s];
  }
  /* Vectores unitarios Este, Norte y Arriba en coordenadas geocéntricas. */
  function base(lon, lat) {
    var sl = Math.sin(lon * G), cl = Math.cos(lon * G), sp = Math.sin(lat * G), cp = Math.cos(lat * G);
    return { e: [-sl, cl, 0], n: [-sp * cl, -sp * sl, cp], u: [cp * cl, cp * sl, sp] };
  }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cruz(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

  /* Polo de Euler (longitud, latitud en °, tasa en °/Ma, antihoraria positiva) ↔ vector (rad/año). */
  function poloAOmega(lon, lat, tasa) {
    var w = tasa * GMA, c = Math.cos(lat * G);
    return [w * c * Math.cos(lon * G), w * c * Math.sin(lon * G), w * Math.sin(lat * G)];
  }
  function omegaAPolo(w) {
    var m = Math.hypot(w[0], w[1], w[2]);
    return { lon: Math.atan2(w[1], w[0]) / G, lat: m ? Math.asin(w[2] / m) / G : 0, tasa: m / GMA };
  }
  /* Velocidad horizontal [Este, Norte] en mm/año de un punto que gira con omega. */
  function velRigida(w, lon, lat) {
    var v = cruz(w, ecef(lon, lat)), b = base(lon, lat);
    return [dot(v, b.e) * 1000, dot(v, b.n) * 1000];
  }
  /* Filas de diseño de v = ω × r para las componentes E y N (mm/año por rad/año):
     v·e = (ω × r)·e = ω·(r × e). */
  function filasPolo(lon, lat) {
    var r = ecef(lon, lat), b = base(lon, lat);
    return [cruz(r, b.e).map(function (x) { return x * 1000; }), cruz(r, b.n).map(function (x) { return x * 1000; })];
  }

  /* Inversa de una matriz simétrica o general (Gauss–Jordan con pivote). null si es singular. */
  function inversa(M) {
    var n = M.length, a = M.map(function (f, i) {
      var g = f.slice(); for (var j = 0; j < n; j++) g.push(i === j ? 1 : 0); return g;
    });
    for (var c = 0; c < n; c++) {
      var p = c, k;
      for (k = c + 1; k < n; k++) if (Math.abs(a[k][c]) > Math.abs(a[p][c])) p = k;
      if (!(Math.abs(a[p][c]) > 0)) return null;
      var t = a[c]; a[c] = a[p]; a[p] = t;
      var d = a[c][c];
      for (var j = 0; j < 2 * n; j++) a[c][j] /= d;
      for (k = 0; k < n; k++) if (k !== c) { var f = a[k][c]; if (f) for (j = 0; j < 2 * n; j++) a[k][j] -= f * a[c][j]; }
    }
    return a.map(function (f) { return f.slice(n); });
  }
  /* Mínimos cuadrados ponderados: filas X, datos y, pesos w (1/σ²). Escala las
     columnas para que la inversión sea estable. */
  function minCuad(X, y, w) {
    var p = X[0].length, n = X.length, i, j, k, esc = [];
    for (j = 0; j < p; j++) { var m = 0; for (i = 0; i < n; i++) m = Math.max(m, Math.abs(X[i][j])); esc.push(m || 1); }
    var N = [], b = [];
    for (j = 0; j < p; j++) {
      N.push(new Array(p).fill(0)); b.push(0);
      for (i = 0; i < n; i++) {
        var q = w[i] * X[i][j] / esc[j]; b[j] += q * y[i];
        for (k = 0; k < p; k++) N[j][k] += q * X[i][k] / esc[k];
      }
    }
    var C = inversa(N); if (!C) return null;
    // Condición en norma 1: descarta geometrías casi degeneradas.
    var norma = function (M) { return Math.max.apply(null, M.map(function (f) { return f.reduce(function (s, x) { return s + Math.abs(x); }, 0); })); };
    if (!(norma(N) * norma(C) < 1e12)) return null;
    var x = C.map(function (f, r) { return f.reduce(function (s, c, r2) { return s + c * b[r2]; }, 0) / esc[r]; });
    C = C.map(function (f, r) { return f.map(function (c, s) { return c / esc[r] / esc[s]; }); });
    var chi2 = 0, res = [];
    for (i = 0; i < n; i++) {
      var e = y[i]; for (j = 0; j < p; j++) e -= X[i][j] * x[j];
      res.push(e); chi2 += w[i] * e * e;
    }
    return { x: x, C: C, chi2: chi2, gl: n - p, res: res };
  }

  /* Polo de Euler que mejor explica las velocidades de un grupo de estaciones
     (al menos 2). est: [{lon, lat, ve, vn, se, sn}]. La covarianza se
     multiplica por χ²/gl cuando es mayor que 1. */
  function ajustarPolo(est) {
    if (est.length < 2) return null;
    var X = [], y = [], w = [];
    est.forEach(function (s) {
      var f = filasPolo(s.lon, s.lat);
      X.push(f[0], f[1]); y.push(s.ve, s.vn); w.push(1 / (s.se * s.se), 1 / (s.sn * s.sn));
    });
    var r = minCuad(X, y, w); if (!r) return null;
    var c2 = r.gl > 0 ? r.chi2 / r.gl : NaN, k = c2 > 1 ? c2 : 1;
    var p = omegaAPolo(r.x);
    var rms = Math.sqrt(r.res.reduce(function (s, e) { return s + e * e; }, 0) / r.res.length);
    return { omega: r.x, C: r.C.map(function (f) { return f.map(function (v) { return v * k; }); }), chi2r: c2, gl: r.gl, polo: p, rms: rms, n: est.length };
  }
  /* Velocidades de las estaciones respecto de un marco {omega, C?}. Si el marco
     tiene covarianza (polo ajustado) se suma a la de cada estación. */
  function enMarco(est, marco) {
    var w = marco && marco.omega;
    return est.map(function (s) {
      var o = {}; for (var k in s) o[k] = s[k];
      if (!w) return o;
      var v = velRigida(w, s.lon, s.lat);
      o.ve = s.ve - v[0]; o.vn = s.vn - v[1];
      if (marco.C) {
        var f = filasPolo(s.lon, s.lat), q = function (a) { var t = 0; for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) t += a[i] * marco.C[i][j] * a[j]; return t; };
        o.se = Math.sqrt(s.se * s.se + q(f[0])); o.sn = Math.sqrt(s.sn * s.sn + q(f[1]));
      }
      return o;
    });
  }
  /* Módulo, azimut y sus errores por propagación lineal (σE y σN sin correlación). */
  function modulo(s) {
    var m = Math.hypot(s.ve, s.vn), az = (Math.atan2(s.ve, s.vn) / G + 360) % 360;
    return { m: m, az: az, sm: m ? Math.hypot(s.ve * s.se, s.vn * s.sn) / m : Math.max(s.se, s.sn),
             saz: m ? Math.hypot(s.vn * s.se, s.ve * s.sn) / (m * m) / G : 180 };
  }
  /* Plano tangente en (lon0, lat0): posición (km) y velocidad (mm/año) de una
     estación en los ejes Este–Norte de ese punto. Un giro rígido de la Tierra
     sale lineal en estas coordenadas, así que no produce deformación falsa. */
  function Tangente(lon0, lat0) {
    var r0 = ecef(lon0, lat0), b0 = base(lon0, lat0);
    return {
      pos: function (lon, lat) {
        var r = ecef(lon, lat), d = [r[0] - r0[0], r[1] - r0[1], r[2] - r0[2]];
        return [dot(d, b0.e) / 1000, dot(d, b0.n) / 1000];
      },
      vel: function (s) {
        var b = base(s.lon, s.lat), v = [0, 1, 2].map(function (i) { return s.ve * b.e[i] + s.vn * b.n[i]; });
        return [dot(v, b0.e), dot(v, b0.n)];
      }
    };
  }
  var api = { ecef: ecef, base: base, dot: dot, cruz: cruz, poloAOmega: poloAOmega, omegaAPolo: omegaAPolo, velRigida: velRigida,
    ajustarPolo: ajustarPolo, enMarco: enMarco, modulo: modulo, Tangente: Tangente, minCuad: minCuad, inversa: inversa, MAS: MAS, GMA: GMA };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.NUCLEO = api;
})(this);
