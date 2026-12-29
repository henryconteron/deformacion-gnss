/* Tasa de deformación horizontal a partir de velocidades GNSS:
   - gradiente constante por mínimos cuadrados (grupo de estaciones o triángulo),
   - triangulación de Delaunay,
   - campo interpolado con pesos gaussianos y suavizado variable (Shen et al., 2015).
   Posiciones en km y velocidades en mm/año: el gradiente sale en 1e-6/año;
   todo se entrega en nanostrain/año (1e-9/año). Extensión positiva. */
(function (root) {
  "use strict";
  var N = root.NUCLEO || (typeof require !== "undefined" ? require("./nucleo.js") : null);
  var G = Math.PI / 180;

  /* Ejes e invariantes de un tensor horizontal (ee, nn, en). */
  function invariantes(ee, nn, en) {
    var c = (ee + nn) / 2, R = Math.hypot((ee - nn) / 2, en);
    var a = 0.5 * Math.atan2(2 * en, ee - nn) / G;          // desde el Este, antihorario
    var az1 = ((90 - a) % 180 + 180) % 180;
    return { e1: c + R, e2: c - R, az1: az1, az2: (az1 + 90) % 180, dil: ee + nn, cort: R, inv2: Math.sqrt(ee * ee + nn * nn + 2 * en * en) };
  }
  /* Resultado completo a partir de m = [vE0, dE/dx, dE/dy, vN0, dN/dx, dN/dy] y su covarianza. */
  function completar(m, C) {
    var K = 1000;                                            // 1e-6 → 1e-9
    var ee = m[1] * K, nn = m[5] * K, en = (m[2] + m[4]) / 2 * K, rot = (m[4] - m[2]) / 2 * K;
    var o = invariantes(ee, nn, en); o.ee = ee; o.nn = nn; o.en = en; o.rot = rot; o.v0 = [m[0], m[3]];
    o.rotGma = rot * 1e-9 / G * 1e6;                          // °/Ma, antihoraria positiva
    var q = function (g) { var s = 0; for (var i = 0; i < 6; i++) if (g[i]) for (var j = 0; j < 6; j++) if (g[j]) s += g[i] * C[i][j] * g[j]; return Math.sqrt(Math.max(0, s)) * K; };
    var gee = [0, 1, 0, 0, 0, 0], gnn = [0, 0, 0, 0, 0, 1], gen = [0, 0, 0.5, 0, 0.5, 0];
    var comb = function (a, b, c) { return gee.map(function (_, i) { return a * gee[i] + b * gnn[i] + c * gen[i]; }); };
    var R = o.cort, cd = R ? (ee - nn) / 2 / R : 1, sd = R ? en / R : 0;   // cos 2α, sen 2α
    o.s = { ee: q(gee), nn: q(gnn), en: q(gen), rot: q([0, 0, -0.5, 0, 0.5, 0]), dil: q(comb(1, 1, 0)),
      e1: q(comb(0.5 + cd / 2, 0.5 - cd / 2, sd)), e2: q(comb(0.5 - cd / 2, 0.5 + cd / 2, -sd)), cort: q(comb(cd / 2, -cd / 2, sd)) };
    o.s.az = R ? Math.min(90, q(comb(-sd / 2, sd / 2, cd)) / (2 * R) / G) : 90;
    o.s.inv2 = o.inv2 ? q(comb(ee / o.inv2, nn / o.inv2, 2 * en / o.inv2)) : 0;
    o.C = C;
    return o;
  }

  /* Gradiente constante sobre un grupo de estaciones (mínimo 3 no alineadas).
     op.pesos: "sigma" (1/σ²) o "iguales". op.centro: [lon, lat] opcional.
     op.peso: función(i) que multiplica el peso (Shen et al.).
     Errores: con "iguales" la varianza sale de los residuos; con "sigma" se usa
     la formal y se multiplica por χ²/gl si es mayor que 1 (op.escalar !== false). */
  function ajustar(est, op) {
    op = op || {};
    var n = est.length; if (n < 3) return null;
    var lon0, lat0;
    if (op.centro) { lon0 = op.centro[0]; lat0 = op.centro[1]; }
    else { lon0 = lat0 = 0; est.forEach(function (s) { lon0 += s.lon / n; lat0 += s.lat / n; }); }
    var T = N.Tangente(lon0, lat0), X = [], y = [], w = [], ig = op.pesos === "iguales";
    est.forEach(function (s, i) {
      var p = T.pos(s.lon, s.lat), v = T.vel(s), k = op.peso ? op.peso(i) : 1;
      X.push([1, p[0], p[1], 0, 0, 0], [0, 0, 0, 1, p[0], p[1]]); y.push(v[0], v[1]);
      w.push(ig ? k : k / (s.se * s.se), ig ? k : k / (s.sn * s.sn));
    });
    var r = N.minCuad(X, y, w); if (!r) return null;
    var c2 = r.gl > 0 ? r.chi2 / r.gl : NaN, f = 1;
    if (ig) {
      if (r.gl > 0) f = c2;
      else {                                                  // solución exacta: propaga las σ publicadas
        var w2 = []; est.forEach(function (s) { w2.push(1 / (s.se * s.se), 1 / (s.sn * s.sn)); });
        r.C = N.minCuad(X, y, w2).C;
      }
    } else if (op.escalar !== false && c2 > 1) f = c2;
    var o = completar(r.x, r.C.map(function (a) { return a.map(function (v) { return v * f; }); }));
    o.lon = lon0; o.lat = lat0; o.n = n; o.gl = r.gl; o.chi2r = ig ? NaN : c2; o.res = r.res;
    o.rms = Math.sqrt(r.res.reduce(function (s, e) { return s + e * e; }, 0) / r.res.length);
    return o;
  }
  /* Tensor resuelto sobre un plano vertical de rumbo dado: cortante dextral
     (tensorial, positivo dextral) y deformación normal (positiva extensión). */
  function sobreRumbo(o, rumbo) {
    var s = Math.sin(rumbo * G), c = Math.cos(rumbo * G);     // t = (s, c), n = (c, −s)
    return { dextral: -(o.ee * s * c - o.en * s * s + o.en * c * c - o.nn * s * c), normal: o.ee * c * c - 2 * o.en * s * c + o.nn * s * s };
  }

  /* Une estaciones más cercanas que d km (media ponderada), para no formar triángulos diminutos. */
  function agrupar(est, d) {
    var libres = est.slice().sort(function (a, b) { return a.se * a.sn - b.se * b.sn; }), out = [];
    while (libres.length) {
      var s0 = libres.shift(), T = N.Tangente(s0.lon, s0.lat), g = [s0];
      libres = libres.filter(function (s) { var p = T.pos(s.lon, s.lat); if (Math.hypot(p[0], p[1]) < d) { g.push(s); return false; } return true; });
      if (g.length === 1) { out.push(s0); continue; }
      var a = { id: g.map(function (s) { return s.id; }).join("+"), lon: 0, lat: 0, ve: 0, vn: 0 }, we = 0, wn = 0, wp = 0;
      g.forEach(function (s) {
        var e = 1 / (s.se * s.se), n = 1 / (s.sn * s.sn), p = e + n;
        a.ve += e * s.ve; a.vn += n * s.vn; a.lon += p * s.lon; a.lat += p * s.lat; we += e; wn += n; wp += p;
      });
      a.ve /= we; a.vn /= wn; a.lon /= wp; a.lat /= wp; a.se = 1 / Math.sqrt(we); a.sn = 1 / Math.sqrt(wn);
      out.push(a);
    }
    return out;
  }
  /* Delaunay por inserción (Bowyer–Watson). pts: [[x, y]]. Devuelve ternas de índices. */
  function delaunay(pts) {
    var n = pts.length; if (n < 3) return [];
    var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
    var cx = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2, cy = (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2;
    var L = Math.max(Math.max.apply(null, xs) - Math.min.apply(null, xs), Math.max.apply(null, ys) - Math.min.apply(null, ys), 1) * 1e4;
    var P = pts.concat([[cx - L, cy - L], [cx + L, cy - L], [cx, cy + L]]);
    function circ(a, b, c) {
      var A = P[a], bx = P[b][0] - A[0], by = P[b][1] - A[1], ex = P[c][0] - A[0], ey = P[c][1] - A[1], d = 2 * (bx * ey - by * ex);
      var b2 = bx * bx + by * by, e2 = ex * ex + ey * ey, ux = (ey * b2 - by * e2) / d, uy = (bx * e2 - ex * b2) / d;
      return { v: [a, b, c], x: A[0] + ux, y: A[1] + uy, r2: ux * ux + uy * uy };
    }
    var T = [circ(n, n + 1, n + 2)];
    for (var i = 0; i < n; i++) {
      var ar = {}, q = P[i];
      T = T.filter(function (t) {
        var dx = q[0] - t.x, dy = q[1] - t.y;
        if (dx * dx + dy * dy >= t.r2 * (1 - 1e-12)) return true;
        [[0, 1], [1, 2], [2, 0]].forEach(function (k) {
          var a = Math.min(t.v[k[0]], t.v[k[1]]), b = Math.max(t.v[k[0]], t.v[k[1]]), c = a + "_" + b; ar[c] = ar[c] ? null : [a, b];
        });
        return false;
      });
      for (var c in ar) if (ar[c]) T.push(circ(ar[c][0], ar[c][1], i));
    }
    return T.filter(function (t) { return t.v.every(function (v) { return v < n; }); }).map(function (t) { return t.v.slice().sort(function (a, b) { return a - b; }); });
  }
  function angMin(p) {
    var l = [0, 1, 2].map(function (i) { var a = p[(i + 1) % 3], b = p[(i + 2) % 3]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }), m = 180;
    for (var i = 0; i < 3; i++) { var a = l[i], b = l[(i + 1) % 3], c = l[(i + 2) % 3]; m = Math.min(m, Math.acos(Math.max(-1, Math.min(1, (b * b + c * c - a * a) / (2 * b * c)))) / G); }
    return m;
  }
  /* Tensor de cada triángulo. op: {unir (km), angMin (°), ladoMax (km)}. */
  function triangulos(est, op) {
    op = op || {};
    var S = op.unir ? agrupar(est, op.unir) : est; if (S.length < 3) return [];
    var lo = 0, la = 0; S.forEach(function (s) { lo += s.lon / S.length; la += s.lat / S.length; });
    var T = N.Tangente(lo, la), P = S.map(function (s) { return T.pos(s.lon, s.lat); }), out = [];
    delaunay(P).forEach(function (t) {
      var p = t.map(function (i) { return P[i]; }), a = angMin(p);
      if (a < (op.angMin || 0)) return;
      var lado = Math.max(Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]), Math.hypot(p[1][0] - p[2][0], p[1][1] - p[2][1]), Math.hypot(p[0][0] - p[2][0], p[0][1] - p[2][1]));
      if (op.ladoMax && lado > op.ladoMax) return;
      var o = ajustar(t.map(function (i) { return S[i]; })); if (!o) return;
      o.est = t.map(function (i) { return S[i]; }); o.angMin = a; o.ladoMax = lado;
      o.area = Math.abs((p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1])) / 2;
      out.push(o);
    });
    return out;
  }

  /* Pesos de Shen et al. (2015) en un punto: distancia gaussiana
     L = exp(−r²/D²) (se descartan las estaciones con L < 0.01) por peso azimutal
     Z = n·θ/4π, donde θ es el ángulo entre las dos estaciones vecinas en azimut. */
  function pesosShen(P, D) {
    var sel = [];
    for (var i = 0; i < P.length; i++) { var L = Math.exp(-P[i].r2 / (D * D)); if (L >= 0.01) sel.push({ i: P[i].i, a: P[i].a, L: L }); }
    var n = sel.length, W = 0; if (!n) return { sel: sel, W: 0 };
    if (n === 1) { sel[0].G = sel[0].L; return { sel: sel, W: sel[0].L }; }
    for (var k = 0; k < n; k++) {                              // P ya viene ordenado por azimut
      var z = k ? sel[k].a - sel[k - 1].a : sel[0].a - sel[n - 1].a + 2 * Math.PI;
      var s = k < n - 1 ? sel[k + 1].a - sel[k].a : sel[0].a - sel[n - 1].a + 2 * Math.PI;
      sel[k].G = sel[k].L * n * (z + s) / (4 * Math.PI); W += sel[k].G;
    }
    return { sel: sel, W: W };
  }
  /* Tensor interpolado en (lon, lat). op: {Wt (24), Dmin, Dmax (km)}. D se
     elige por bisección para que la suma de pesos sea Wt. */
  function interpolar(est, lon, lat, op) {
    op = op || {};
    var Wt = op.Wt || 24, a = op.Dmin || 1, b = op.Dmax || 300, T = N.Tangente(lon, lat);
    var P = est.map(function (s, i) { var p = T.pos(s.lon, s.lat); return { i: i, r2: p[0] * p[0] + p[1] * p[1], a: Math.atan2(p[1], p[0]) }; })
      .sort(function (p, q) { return p.a - q.a; });
    if (pesosShen(P, b).W < Wt) return null;
    if (pesosShen(P, a).W < Wt) for (var k = 0; k < 40 && b - a > 0.02; k++) { var m = (a + b) / 2; if (pesosShen(P, m).W < Wt) a = m; else b = m; }
    else b = a;
    var q = pesosShen(P, b), sel = q.sel; if (sel.length < 3) return null;
    var o = ajustar(sel.map(function (s) { return est[s.i]; }), { centro: [lon, lat], peso: function (i) { return sel[i].G; }, escalar: false });
    if (o) { o.D = b; o.W = q.W; }
    return o;
  }
  var api = { invariantes: invariantes, ajustar: ajustar, sobreRumbo: sobreRumbo, agrupar: agrupar, delaunay: delaunay, triangulos: triangulos, interpolar: interpolar, angMin: angMin };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.STRAIN = api;
})(this);
