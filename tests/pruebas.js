/* Pruebas del cálculo. node tests/pruebas.js */
"use strict";
const N = require("../js/nucleo.js"), S = require("../js/strain.js"), D = require("../js/datos.js"), REF = require("./referencias.json");
const G = Math.PI / 180;
let ok = 0, mal = 0;
function prueba(nombre, cond, detalle) { if (cond) ok++; else { mal++; console.log("  FALLA", nombre, detalle === undefined ? "" : detalle); } }
function cerca(nombre, a, b, tol) { prueba(nombre, Math.abs(a - b) <= tol, a + " vs " + b); }
function difAz(a, b) { return Math.abs(((a - b) % 180 + 270) % 180 - 90); }
function azar(semilla) { let s = semilla >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function normal(r) { return () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); }
const SOAM = D.pub.omegas.SOAM.map(x => x * N.MAS), NAZC = D.pub.omegas.NAZC.map(x => x * N.MAS);
const R = N.enMarco(D.tamay, { omega: SOAM }), por = {}; R.forEach(s => por[s.id] = s);

console.log("1. Tabla de velocidades");
prueba("111 estaciones", D.tamay.length === 111); prueba("sin repetidas", Object.keys(por).length === 111);
{
  const p = N.ajustarPolo(D.tamay.map(s => ({ lon: s.lon, lat: s.lat, ve: s.ve - s.vre, vn: s.vn - s.vrn, se: 0.041, sn: 0.041 })));
  D.pub.omegas.SOAM.forEach((w, i) => {
    // Tolerancia: 3σ del ajuste (redondeo a 0.1 mm/año) más el redondeo del polo publicado.
    const tol = 3 * Math.sqrt(p.C[i][i]) / N.MAS + 0.0005; prueba("la tolerancia es estrecha", tol < 0.015, tol);
    cerca("polo implícito en la tabla = SOAM ITRF2008, eje " + "XYZ"[i], p.omega[i] / N.MAS, w, tol);
  });
  let m = 0; R.forEach(s => m = Math.max(m, Math.abs(s.ve - s.vre), Math.abs(s.vn - s.vrn)));
  prueba("columnas residuales reproducidas (máx < 0.11 mm/año)", m < 0.11, m); console.log("   diferencia máxima con las columnas residuales:", m.toFixed(3), "mm/año");
  const t = D.pub.texto_tamay.v;
  Object.keys(t).forEach(k => { const s = D.tamay.find(x => x.id === k); cerca("magnitud escrita en el texto, " + k, Math.hypot(s.vre, s.vrn), t[k], 0.1); });
}

console.log("2. Polos y marcos");
{
  const f = (k, lo, la) => { const v = N.velRigida(N.poloAOmega.apply(null, D.pub.polos[k].polo), lo, la); return N.modulo({ ve: v[0], vn: v[1], se: 1, sn: 1 }); };
  const naw = f("NAW", -78.5, 0), pfw = f("PFW", -79, -5);
  cerca("NAW: 8.4 mm/año (Jarrin et al., 2023, texto)", naw.m, 8.4, 0.1); cerca("NAW: N68°E", naw.az, 68, 1);
  cerca("PFW: 4.2 ± 0.3 mm/año", pfw.m, 4.2, 0.3); cerca("PFW: N125°E", pfw.az, 125, 3);
  const w = N.poloAOmega(-83.4, 15.2, 0.287), p = N.omegaAPolo(w); cerca("polo ida y vuelta lon", p.lon, -83.4, 1e-9); cerca("lat", p.lat, 15.2, 1e-9); cerca("tasa", p.tasa, 0.287, 1e-12);
  const est = R.slice(0, 30).map(s => { const v = N.velRigida(w, s.lon, s.lat); return { lon: s.lon, lat: s.lat, ve: v[0], vn: v[1], se: 1, sn: 0.5 }; }), a = N.ajustarPolo(est);
  cerca("ajuste recupera el polo", a.polo.tasa, 0.287, 1e-6); prueba("residuo nulo", a.rms < 1e-6);
  cerca("velocidad en el ecuador = ωa", N.velRigida([0, 0, N.GMA], -78, 0)[0], 6378137 * N.GMA * 1000, 1e-6);
  // Error del polo ajustado: propagación contra simulación.
  const r = normal(azar(3)), X = []; for (let k = 0; k < 3000; k++) { const q = N.ajustarPolo(est.map(s => Object.assign({}, s, { ve: s.ve + r() * s.se, vn: s.vn + r() * s.sn }))); X.push(N.velRigida(q.omega, -79, -1)); }
  const m = N.enMarco([{ lon: -79, lat: -1, ve: 0, vn: 0, se: 0, sn: 0 }], { omega: a.omega, C: a.C })[0];
  [0, 1].forEach(i => { const u = X.map(x => x[i]), me = u.reduce((s, x) => s + x) / u.length, sd = Math.sqrt(u.reduce((s, x) => s + (x - me) ** 2, 0) / u.length); cerca("σ del marco ajustado " + "EN"[i], [m.se, m.sn][i] / sd, 1, 0.06); });
}

console.log("3. Casos de solución conocida");
{
  // Giro rígido en varias latitudes: deformación nula y giro = ω · vertical.
  [[-78.5, -1], [-78, 45], [20, 65], [178, -40]].forEach(c => {
    const w = N.poloAOmega(30, 50, 0.8), g = [[-1, -1], [1.2, -0.7], [0.3, 1.1], [-0.6, 0.8], [0, 0]].map(d => { const lo = c[0] + d[0] / Math.cos(c[1] * G), la = c[1] + d[1], v = N.velRigida(w, lo, la); return { lon: lo, lat: la, ve: v[0], vn: v[1], se: 1, sn: 1 }; });
    const o = S.ajustar(g); prueba("giro rígido sin deformación, lat " + c[1], Math.max(Math.abs(o.e1), Math.abs(o.e2)) < 0.1, [o.e1, o.e2]);   // queda la curvatura, de segundo orden
    cerca("giro vertical, lat " + c[1], o.rot, N.dot(w, N.base(o.lon, o.lat).u) * 1e9, 0.02);
  });
  // Gradientes uniformes en el plano tangente.
  const casos = [["acortamiento E–O", -50, 0, 0, 0, { e1: 0, e2: -50, az2: 90 }], ["extensión N", 0, 0, 0, 30, { e1: 30, e2: 0, az1: 0 }],
    ["cizalla simple dextral de rumbo N", 0, 0, -80, 0, { e1: 40, e2: -40, az2: 45, rot: -40 }], ["dilatación", 20, 0, 0, 20, { e1: 20, e2: 20 }]];
  const pts = [[-79.2, -1.9], [-78.1, -1.7], [-78.6, -0.4], [-77.7, -0.6], [-79.5, -0.8]], T = N.Tangente(-78.5, -1);
  const campo = (exx, exy, eyx, eyy) => pts.map(p => { const q = T.pos(p[0], p[1]), v = [(exx * q[0] + exy * q[1]) / 1000, (eyx * q[0] + eyy * q[1]) / 1000]; const b = N.base(p[0], p[1]), b0 = N.base(-78.5, -1), V = [0, 1, 2].map(i => v[0] * b0.e[i] + v[1] * b0.n[i]); return { lon: p[0], lat: p[1], ve: N.dot(V, b.e), vn: N.dot(V, b.n), se: 1, sn: 1 }; });
  casos.forEach(c => ["sigma", "iguales"].forEach(ps => {
    // En la cizalla dextral de rumbo N el bloque oriental va al sur (dvN/dx < 0) y el acortamiento es NE–SO.
    const o = S.ajustar(campo(c[1], c[2], c[3], c[4]), { pesos: ps }), e = c[5];
    ["e1", "e2", "rot"].forEach(k => { if (k in e) cerca(c[0] + " " + k, o[k], e[k], 0.02); });
    ["az1", "az2"].forEach(k => { if (k in e) prueba(c[0] + " " + k, difAz(o[k], e[k]) < 0.05, o[k]); });
    prueba(c[0] + " residuo", o.rms < 1e-3, o.rms);
  }));
  const d = S.ajustar(campo(0, 0, -80, 0)); cerca("dextral sobre rumbo N", S.sobreRumbo(d, 0).dextral, 40, 0.02); cerca("normal sobre rumbo N", S.sobreRumbo(d, 0).normal, 0, 0.02); cerca("sinestral sobre rumbo E", S.sobreRumbo(d, 90).dextral, -40, 0.02);
  // Invariantes por el círculo de Mohr.
  const r = azar(1); for (let k = 0; k < 40; k++) {
    const e1 = r() * 200 - 100, e2 = e1 - r() * 150, az = r() * 180, s = Math.sin(az * G), c = Math.cos(az * G);
    const i = S.invariantes(e1 * s * s + e2 * c * c, e1 * c * c + e2 * s * s, (e1 - e2) * s * c);
    prueba("tensor al azar " + k, Math.abs(i.e1 - e1) < 1e-9 && Math.abs(i.e2 - e2) < 1e-9 && difAz(i.az1, az) < 1e-5 && Math.abs(i.inv2 - Math.hypot(e1, e2)) < 1e-9);
  }
  // Campo variable en la esfera: gradiente numérico de la fórmula esférica contra una red de 10 km.
  const vE = (lo, la) => 12 * Math.sin(1.1 * lo * G * 20) * Math.cos(la * G * 15), vN = (lo, la) => 9 * Math.cos(0.8 * lo * G * 20 + 1) * Math.sin(la * G * 12 + 0.4);
  [[-78.5, -1], [-79.7, 0.8], [-100, 40], [15, 62]].forEach(c => {
    const Re = 6371.0088, h = 1e-4, la = c[1] * G, dl = f => (f(c[0] + h, c[1]) - f(c[0] - h, c[1])) / (2 * h * G), dp = f => (f(c[0], c[1] + h) - f(c[0], c[1] - h)) / (2 * h * G);
    const s2 = Math.sin(la) ** 2, a = 6378.137, e2 = 0.00669437999014, W = 1 - e2 * s2, Nn = a / Math.sqrt(W), M = a * (1 - e2) / W ** 1.5;
    const ee = (dl(vE) / Math.cos(la) - vN(c[0], c[1]) * Math.tan(la)) / Nn * 1000, nn = dp(vN) / M * 1000, en = (dp(vE) / M + (dl(vN) / Math.cos(la) + vE(c[0], c[1]) * Math.tan(la)) / Nn) / 2 * 1000;
    const g = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(d => { const lo = c[0] + d[0] * 0.01 / Math.cos(la), l2 = c[1] + d[1] * 0.01; return { lon: lo, lat: l2, ve: vE(lo, l2), vn: vN(lo, l2), se: 1, sn: 1 }; });
    const o = S.ajustar(g); cerca("fórmula esférica ee " + c, o.ee, ee, 0.5); cerca("nn " + c, o.nn, nn, 0.5); cerca("en " + c, o.en, en, 0.5);

  });
}

console.log("4. Contra ObsPy, NumPy y SciPy");
{
  let mo = 0, mw = 0, ms = 0;
  REF.grupos.forEach((g, k) => {
    const e = g.est.map(i => { const s = D.tamay.find(x => x.id === i); return { lon: s.lon, lat: s.lat, ve: s.vre, vn: s.vrn, se: s.se, sn: s.sn }; });
    const a = S.ajustar(e, { pesos: "iguales" }), b = S.ajustar(e, { escalar: false }), esc = Math.max(1, a.inv2, b.inv2);
    const da = Math.max(Math.abs(a.ee - g.obspy[0]), Math.abs(a.nn - g.obspy[1]), Math.abs(a.en - g.obspy[2]), Math.abs(a.rot - g.obspy[3])) / esc;
    const db = Math.max(Math.abs(b.ee - g.pesos[0]), Math.abs(b.nn - g.pesos[1]), Math.abs(b.en - g.pesos[2]), Math.abs(b.rot - g.pesos[3])) / esc;
    const ds = Math.max(Math.abs(b.s.ee / g.sigma[0] - 1), Math.abs(b.s.nn / g.sigma[1] - 1), Math.abs(b.s.en / g.sigma[2] - 1), Math.abs(b.s.rot / g.sigma[3] - 1));
    mo = Math.max(mo, da); mw = Math.max(mw, db); ms = Math.max(ms, ds);
    prueba("grupo " + k + " contra ObsPy", da < 0.005, da); prueba("grupo " + k + " contra NumPy", db < 0.005, db); prueba("grupo " + k + " sigma", ds < 0.005, ds);
    if (g.est.length > 3) prueba("grupo " + k + " χ²", Math.abs(b.chi2r * b.gl / g.chi2 - 1) < 0.02, [b.chi2r * b.gl, g.chi2]);
  });
  console.log("   diferencia relativa máxima: ObsPy", mo.toExponential(1), "· NumPy", mw.toExponential(1), "· σ", ms.toExponential(1));
  ["delaunay", "delaunay2"].forEach(k => {
    const t = S.delaunay(REF[k].xy).map(x => x.join("_")).sort(), u = REF[k].tri.map(x => x.join("_")).sort(), f = u.filter(x => !t.includes(x)).length + t.filter(x => !u.includes(x)).length;
    prueba(k + " igual a Qhull", f === 0, f + " triángulos distintos de " + u.length);
  });
}

console.log("5. Incertidumbre por simulación");
{
  const g = ["AHUA", "ELCH", "HUAC", "LATA", "PAPA", "PUYO", "RIOP"].map(k => por[k]), o = S.ajustar(g, { escalar: false }), T = N.Tangente(o.lon, o.lat);
  // Campo sin error = el ajustado; se le suma ruido con las σ publicadas.
  const lim = g.map((s, i) => Object.assign({}, s, { ve: s.ve - o.res[2 * i], vn: s.vn - o.res[2 * i + 1] })), r = normal(azar(11)), v = { ee: [], en: [], e1: [], e2: [], dil: [], cort: [], rot: [], inv2: [], az: [] };
  let dentro = 0, chi = 0; const n = 4000;
  for (let k = 0; k < n; k++) {
    const q = S.ajustar(lim.map(s => Object.assign({}, s, { ve: s.ve + r() * s.se, vn: s.vn + r() * s.sn })), { escalar: false });
    for (const c in v) v[c].push(c === "az" ? ((q.az2 - o.az2 + 270) % 180) - 90 : q[c]);
    if (Math.abs(q.e2 - o.e2) < q.s.e2) dentro++; chi += q.chi2r / n;
  }
  for (const c in v) { const m = v[c].reduce((s, x) => s + x) / n, sd = Math.sqrt(v[c].reduce((s, x) => s + (x - m) ** 2, 0) / n); cerca("σ de " + c, o.s[c] / sd, 1, 0.06); }
  cerca("cobertura de ±1σ", dentro / n, 0.683, 0.03); cerca("χ²/gl medio", chi, 1, 0.03);
}

console.log("6. Campo interpolado (Shen et al., 2015)");
{
  const T = N.Tangente(-78.5, -1), red = R.filter(s => s.se <= 2 && s.id !== "TETE").map(s => { const q = T.pos(s.lon, s.lat); return { lon: s.lon, lat: s.lat, ve: -0.04 * q[0] + 0.03 * q[1], vn: -0.01 * q[0] + 0.02 * q[1], se: s.se, sn: s.sn }; });
  [[-78.5, -0.2], [-80, -1], [-79, -3], [-77.8, -0.9]].forEach(p => { const o = S.interpolar(red, p[0], p[1], { Wt: 5 }); cerca("campo uniforme recuperado ee " + p, o.ee, -40, 0.1); cerca("nn " + p, o.nn, 20, 0.1); cerca("en " + p, o.en, 10, 0.1); prueba("suma de pesos " + p, o.W >= 5 && o.W < 5.5, o.W);  });   // la suma da saltos cuando entra una estación
  // Falla de rumbo N bloqueada hasta 15 km (Savage y Burford, 1973) con una red densa: cizalla máxima V/(2πd) (tensorial).
  const V = 10, d = 15, den = []; for (let i = -30; i <= 30; i++) for (let j = -30; j <= 30; j++) { const x = i * 3, y = j * 3, lo = x / 111.32, la = y / 110.574; const q = N.Tangente(0, 0).pos(lo, la); den.push({ lon: lo, lat: la, ve: 0, vn: -V / Math.PI * Math.atan(q[0] / d), se: 0.5, sn: 0.5 }); }
  let o = S.interpolar(den, 0, 0, { Wt: 8 }); const teo = V / (2 * Math.PI * d) * 1000, rc = S.sobreRumbo(o, 0).dextral;
  // El suavizado baja el pico: lo esperado es la regresión 1D con el mismo peso gaussiano sobre la solución exacta.
  let a = 0, b = 0; for (let x = -2.146 * o.D; x <= 2.146 * o.D; x += 0.01) { const w = Math.exp(-x * x / o.D / o.D); a += w * x * V / Math.PI * Math.atan(x / d); b += w * x * x; }
  const esp = a / b / 2 * 1000; cerca("cortante dextral en el centro de una falla bloqueada", rc, esp, 0.03 * teo); prueba("suavizado bajo el pico teórico", rc < teo && rc > 0.9 * teo, [rc, teo]);
  console.log("   falla bloqueada: teórico " + teo.toFixed(1) + ", suavizado esperado " + esp.toFixed(1) + ", calculado " + rc.toFixed(1) + " nstrain/año (D = " + o.D.toFixed(1) + " km)"); cerca("sin deformación normal", S.sobreRumbo(o, 0).normal, 0, 0.1);
  const lejos = S.interpolar(den, 45 / 111.32, 0, { Wt: 8 }); cerca("a 45 km", S.sobreRumbo(lejos, 0).dextral, teo / (1 + 9), 0.6);
  prueba("sin datos suficientes no hay valor", S.interpolar(red.slice(0, 3), -78, 0, { Wt: 5 }) === null);
}

console.log("7. Tasas publicadas para Ecuador (Vaca et al., 2019, tabla S1)");
{
  const sus = D.pub.sustituciones;
  D.pub.vaca2019.zonas.forEach(z => {
    const ids = z.est.map(e => sus[e] || e).filter(e => por[e]); if (ids.length < 3 || ids.length / z.est.length < 0.8) { console.log("   " + z.nombre + ": no comparable, " + ids.length + " de " + z.est.length + " estaciones"); return; }
    const o = S.ajustar(ids.map(e => por[e]), { pesos: "iguales" }), n1 = (o.e1 - z.e1) / Math.hypot(o.s.e1, z.s1), n2 = (o.e2 - z.e2) / Math.hypot(o.s.e2, z.s2);
    console.log("   " + z.nombre + ": e1 " + o.e1.toFixed(1) + " ± " + o.s.e1.toFixed(1) + " (" + z.e1 + "), e2 " + o.e2.toFixed(1) + " ± " + o.s.e2.toFixed(1) + " (" + z.e2 + "), azimut " + o.az2.toFixed(0) + "° (" + z.th + "°)");
    prueba(z.nombre + " e1 dentro de 2σ", Math.abs(n1) < 2, n1); prueba(z.nombre + " e2 dentro de 2σ", Math.abs(n2) < 2, n2); prueba(z.nombre + " azimut a menos de 15°", difAz(o.az2, z.th) < 15, o.az2);
  });
}
{ const c = [0, 1, 2].map(i => NAZC[i] - SOAM[i]), v = N.velRigida(c, -81, 0); cerca("Nazca–Sudamérica en 0°: 55.7 mm/año (Kendrick et al., 2003, citado por Vaca et al.)", Math.hypot(v[0], v[1]), 55.7, 1); console.log("   Nazca–Sudamérica ITRF2008 en 0°, 81°O:", Math.hypot(v[0], v[1]).toFixed(1), "mm/año"); }
console.log("\n" + ok + " pruebas bien, " + mal + " mal"); process.exit(mal ? 1 : 0);
