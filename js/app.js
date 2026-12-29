/* Interfaz: mapa, marcos de referencia, strain, perfil y exportación. */
(function () {
  "use strict";
  var N = NUCLEO, S = STRAIN, C = COLORES, D = DATOS;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { return String(t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var f = function (v, n) { return isFinite(v) ? v.toFixed(n === undefined ? 1 : n).replace(/^-(?=[0.]*$)/, "").replace("-", "−") : "–"; };
  var AZUL = "#214c8c", ROJO = "#bd3a2b", CLAVE = "deformacion-gnss-1";
  var OM = { soam: D.pub.omegas.SOAM.map(function (x) { return x * N.MAS; }), nazca: D.pub.omegas.NAZC.map(function (x) { return x * N.MAS; }), igs: [0, 0, 0] };
  var ORIENTE = ["AHUA", "AU14", "AUCA", "CNJO", "HENO", "LORO", "LUMD", "MONT"];
  var INICIO = { tab: "velocidades", marco: "soam", bloque: [], polo: [-83.4, 15.2, 0.287], polorel: "soam", smax: 2, escala: 3.5, fuera: [],
    modo: "grupo", zona: "2", grupo: null, pesos: "iguales", capa: "inv2", unir: 10, ang: 15, lado: 200, Wt: 5, Dmax: 120, rumbo: 30,
    perfil: null, ejemplo: "1", ancho: 100, comp: "ambas", vent: 400, corte: 0.5, propios: null };
  var E = JSON.parse(JSON.stringify(INICIO));
  // Lo que llega por enlace o del navegador se revisa campo por campo.
  var LIM = { smax: [0.3, 20], escala: [1, 10], unir: [0, 60], ang: [0, 40], lado: [20, 600], Wt: [3, 32], Dmax: [30, 300], rumbo: [0, 180], ancho: [5, 500], vent: [10, 800], corte: [0, 1] };
  function num(v, m) { return typeof v === "number" && isFinite(v) && Math.abs(v) <= m; }
  function ids(a) { return Array.isArray(a) && a.length < 2000 && a.every(function (x) { return typeof x === "string" && x.length <= 16; }); }
  function valido(k, v) {
    if (LIM[k]) return num(v, 1e4) && v >= LIM[k][0] && v <= LIM[k][1];
    if (k === "bloque" || k === "fuera") return ids(v);
    if (k === "grupo") return v === null || ids(v);
    if (k === "polo") return Array.isArray(v) && v.length === 3 && num(v[0], 360) && num(v[1], 90) && num(v[2], 20);
    if (k === "perfil") return v === null || (Array.isArray(v) && v.length === 2 && v.every(function (q) { return Array.isArray(q) && q.length === 2 && num(q[0], 540) && num(q[1], 89); }) && Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1]) > 0.02);
    if (k === "propios") return v === null || (Array.isArray(v) && v.length >= 3 && v.length < 2000 && v.every(function (s) { return s && typeof s.id === "string" && s.id.length <= 16 && num(s.lon, 360) && num(s.lat, 89) && num(s.ve, 1e4) && num(s.vn, 1e4) && num(s.se, 1e4) && num(s.sn, 1e4) && s.se > 0 && s.sn > 0; }));
    if (typeof v !== "string") return false;
    var op = { marco: "v-marco", polorel: "p-rel", pesos: "s-pesos", capa: "s-capa", comp: "f-comp", ejemplo: "f-ejemplo" }[k];
    if (op) return Array.prototype.some.call($(op).options, function (o) { return o.value === v; });
    if (k === "zona") return v === "" || D.pub.vaca2019.zonas.some(function (z) { return String(z.id) === v; });
    if (k === "modo") return ["grupo", "tri", "campo"].indexOf(v) >= 0;
    return k === "tab" && ["velocidades", "strain", "perfil", "validacion", "metodologia"].indexOf(v) >= 0;
  }
  function mezclar(o) { if (o && typeof o === "object") for (var k in INICIO) if (o[k] !== undefined && valido(k, o[k])) E[k] = o[k]; }
  try { mezclar(JSON.parse(localStorage.getItem(CLAVE) || "null")); } catch (e) { /* sin almacenamiento */ }
  try { if (location.hash.indexOf("#v=") === 0) mezclar(JSON.parse(decodeURIComponent(location.hash.slice(3)))); } catch (e) { /* enlace dañado: se ignora */ }
  function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(E)); } catch (e) { /* sin almacenamiento */ } }
  function nota(t) { var n = $("i-nota"); n.textContent = t; n.classList.remove("oculta"); clearTimeout(nota.t); nota.t = setTimeout(function () { n.classList.add("oculta"); }, 4500); }
  function cifra(t, v, u, s, clase) { return "<div class='cifra " + (clase || "") + "'><span>" + t + "</span><b>" + v + " <small>" + (s !== undefined ? "± " + s + " " : "") + (u || "") + "</small></b></div>"; }
  function aviso(t) { return "<p class='aviso'>" + t + "</p>"; }

  // ------------------------------------------------------------ datos y marcos
  function base() { return E.propios || D.tamay; }                       // en ITRF2008 / IGS08
  function buenas(L) { return L.filter(function (s) { return s.se <= E.smax && E.fuera.indexOf(s.id) < 0; }); }
  function marco() {
    if (E.marco === "soam") return { omega: OM.soam, nombre: "Sudamérica estable" };
    if (E.marco === "nazca") return { omega: OM.nazca, nombre: "placa de Nazca" };
    if (E.marco === "igs") return { omega: OM.igs, nombre: "marco global IGS08" };
    if (E.marco === "polo") {
      var w = N.poloAOmega(E.polo[0], E.polo[1], E.polo[2]), r = OM[E.polorel];
      return { omega: w.map(function (x, i) { return x + r[i]; }), nombre: "tu polo de Euler" };
    }
    if (E.marco === "ajuste") {
      var a = N.ajustarPolo(base().filter(function (s) { return E.bloque.indexOf(s.id) >= 0; }));
      return a ? { omega: a.omega, C: a.C, ajuste: a, nombre: "tu bloque" } : { omega: OM.soam, nombre: "Sudamérica estable", falta: true };
    }
    var p = D.pub.polos[E.marco], q = N.poloAOmega.apply(null, p.polo);
    return { omega: q.map(function (x, i) { return x + OM.soam[i]; }), nombre: "bloque " + p.nombre, jarrin: p };
  }
  var M, V, VS;                                                           // marco, velocidades con y sin error del marco
  function preparar() { M = marco(); V = N.enMarco(base(), M); VS = N.enMarco(base(), { omega: M.omega }); }

  // ------------------------------------------------------------ mapa
  var mapa, cEst, cStrain, cPerfil, cFallas, imagen, trazo = null, CAMPO = null, TRI = null, GRUPO = null;
  function iniciarMapa() {
    mapa = L.map("mapa", { zoomSnap: 0.25 }).fitBounds([[-4.8, -81.3], [1.5, -75.6]]);
    var bases = {
      "Relieve (Esri)": L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Shaded_Relief/MapServer/tile/{z}/{y}/{x}", { maxZoom: 13, attribution: "Relieve &copy; Esri" }),
      "OpenStreetMap": L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; colaboradores de OpenStreetMap" }),
      "Topográfico (OpenTopoMap)": L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", { maxZoom: 17, attribution: "Mapa &copy; OpenTopoMap (CC-BY-SA), datos &copy; OpenStreetMap" })
    };
    bases["Relieve (Esri)"].addTo(mapa);
    mapa.createPane("campo"); mapa.getPane("campo").style.zIndex = 350; mapa.getPane("campo").style.pointerEvents = "none";
    cFallas = L.geoJSON(D.fallas, { interactive: false, style: { color: "#5b4636", weight: 1.2, opacity: 0.55 }, attribution: "Fallas: GEM (CC BY-SA 4.0)" }).addTo(mapa);
    cStrain = L.layerGroup().addTo(mapa); cPerfil = L.layerGroup().addTo(mapa); cEst = L.layerGroup().addTo(mapa);
    L.control.layers(bases, { "Fallas GEM": cFallas, "Velocidades": cEst, "Strain": cStrain }, { collapsed: true }).addTo(mapa);
    L.control.scale({ imperial: false }).addTo(mapa);
    mapa.on("click", clicMapa);
  }
  function mover(lon, lat, e, n) { return [lat + n / 110.574, lon + e / (111.32 * Math.cos(lat * Math.PI / 180))]; }
  function flecha(capa, s, color, grosor, op) {
    var k = E.escala, e = s.ve * k, n = s.vn * k, m = Math.hypot(e, n), p0 = [s.lat, s.lon], p1 = mover(s.lon, s.lat, e, n);
    if (op.elipse) {
      var q = 2.4477, pts = []; for (var i = 0; i < 36; i++) { var a = i / 18 * Math.PI; pts.push(mover(s.lon, s.lat, e + q * s.se * k * Math.cos(a), n + q * s.sn * k * Math.sin(a))); }
      capa.addLayer(L.polygon(pts, { color: color, weight: 0.8, opacity: 0.6 * op.o, fillColor: color, fillOpacity: 0.07 * op.o, interactive: false }));
    }
    capa.addLayer(L.polyline([p0, p1], { color: color, weight: grosor, opacity: op.o, interactive: false }));
    if (m > 0) {
      var h = Math.min(6, m * 0.4), ux = e / m, uy = n / m;
      capa.addLayer(L.polygon([p1, mover(s.lon, s.lat, e - h * (ux + 0.45 * uy), n - h * (uy - 0.45 * ux)), mover(s.lon, s.lat, e - h * (ux - 0.45 * uy), n - h * (uy + 0.45 * ux))], { color: color, weight: 1, opacity: op.o, fillColor: color, fillOpacity: op.o, interactive: false }));
    }
  }
  function elegidas() {
    if (E.tab === "strain" && E.modo === "grupo") return idsGrupo();
    if (E.tab === "velocidades" && E.marco === "ajuste") return E.bloque;
    return null;
  }
  function pintarEstaciones() {
    cEst.clearLayers(); var sel = elegidas();
    V.forEach(function (s) {
      var usa = s.se <= E.smax && E.fuera.indexOf(s.id) < 0, es = sel && sel.indexOf(s.id) >= 0;
      if (!usa && !es) { cEst.addLayer(punto(s, "#8a8f96", 3)); return; }
      var tenue = E.tab === "strain" && !es ? 0.45 : 0.95;
      flecha(cEst, s, es ? "#9a4a17" : "#1f2328", es ? 2.6 : 1.8, { elipse: E.tab === "velocidades", o: tenue });
      cEst.addLayer(punto(s, es ? "#9a4a17" : "#1f2328", es ? 5.5 : 3.5));
    });
  }
  function punto(s, color, r) {
    var m = N.modulo(s), p = L.circleMarker([s.lat, s.lon], { radius: r, color: "#fff", weight: 1, fillColor: color, fillOpacity: 1, bubblingMouseEvents: false });
    p.bindTooltip("<b>" + esc(s.id) + "</b><br>" + f(m.m) + " ± " + f(m.sm) + " mm/año hacia " + f(m.az, 0) + "°<br>E " + f(s.ve) + " ± " + f(s.se) + ", N " + f(s.vn) + " ± " + f(s.sn));
    p.on("click", function (e) { if (trazo || (E.tab === "strain" && E.modo === "campo")) clicMapa(e); else tocar(s.id); });
    return p;
  }
  function alternar(lista, id) { var i = lista.indexOf(id); if (i < 0) lista.push(id); else lista.splice(i, 1); }
  function tocar(id) {
    if (trazo) return;
    if (E.tab === "strain" && E.modo === "grupo") { var g = idsGrupo().slice(); alternar(g, id); E.grupo = g; E.zona = ""; }
    else if (E.tab === "velocidades" && E.marco === "ajuste") alternar(E.bloque, id);
    else return;
    todo();
  }
  function clicMapa(e) {
    if (trazo) {
      trazo.push([+e.latlng.lng.toFixed(4), +e.latlng.lat.toFixed(4)]);
      cPerfil.addLayer(L.circleMarker(e.latlng, { radius: 5, color: "#9a4a17", fillOpacity: 1 }));
      if (trazo.length === 2) {
        var T = N.Tangente(trazo[0][0], trazo[0][1]).pos(trazo[1][0], trazo[1][1]);
        if (Math.hypot(T[0], T[1]) < 5) nota("A y B están demasiado cerca."); else { E.perfil = trazo; E.ejemplo = ""; }
        trazo = null; $("f-trazar").classList.remove("modo-activo"); $("mapa").style.cursor = ""; todo();
      }
      return;
    }
    if (E.tab === "strain" && E.modo === "campo") {
      var o = S.interpolar(buenas(VS), e.latlng.lng, e.latlng.lat, { Wt: E.Wt, Dmax: 300 });
      L.popup().setLatLng(e.latlng).setContent(o ? "<b>" + f(e.latlng.lat, 2) + "°, " + f(e.latlng.lng, 2) + "°</b><br>e₁ " + f(o.e1) + " ± " + f(o.s.e1) + "<br>e₂ " + f(o.e2) + " ± " + f(o.s.e2) + "<br>Acortamiento máximo hacia " + f(o.az2, 0) + "° ± " + f(o.s.az, 0) + "°<br>Dilatación " + f(o.dil) + " ± " + f(o.s.dil) + "<br><small>nstrain/año · D = " + f(o.D, 0) + " km, " + o.n + " estaciones" + (o.D > E.Dmax ? " · fuera del límite de D" : "") + "</small>" : "Sin estaciones suficientes aquí.").openOn(mapa);
    }
  }

  // ------------------------------------------------------------ strain
  function idsGrupo() {
    if (E.grupo) return E.grupo;
    var z = D.pub.vaca2019.zonas.filter(function (q) { return String(q.id) === E.zona; })[0]; if (!z) return [];
    var hay = {}; base().forEach(function (s) { hay[s.id] = 1; });
    return z.est.map(function (i) { return D.pub.sustituciones[i] || i; }).filter(function (i) { return hay[i]; });
  }
  function ejesTensor(o, k, grosor) {
    [[o.e1, o.az1], [o.e2, o.az2]].forEach(function (x) {
      var a = x[1] * Math.PI / 180, l = Math.min(70, Math.abs(x[0]) * k), col = x[0] >= 0 ? ROJO : AZUL;
      if (l < 0.5) return;
      [1, -1].forEach(function (g) {
        var ux = g * Math.sin(a), uy = g * Math.cos(a), p = mover(o.lon, o.lat, ux * l, uy * l), h = Math.min(grosor > 2.5 ? 11 : 5, l * 0.45);
        cStrain.addLayer(L.polyline([[o.lat, o.lon], p], { color: col, weight: grosor, interactive: false }));
        // Extensión: punta hacia afuera. Acortamiento: punta hacia adentro, en el extremo.
        var b = x[0] >= 0 ? l : l - h, c = x[0] >= 0 ? l - h : l;
        cStrain.addLayer(L.polygon([mover(o.lon, o.lat, ux * b, uy * b), mover(o.lon, o.lat, ux * c + uy * h * 0.5, uy * c - ux * h * 0.5), mover(o.lon, o.lat, ux * c - uy * h * 0.5, uy * c + ux * h * 0.5)], { color: col, weight: 1, fillColor: col, fillOpacity: 1, interactive: false }));
      });
    });
  }
  var CAPAS = { inv2: ["Segundo invariante", "nstrain/año", "sec"], dil: ["Dilatación", "nstrain/año", "div"], cort: ["Cortante máximo", "nstrain/año", "sec"], rot: ["Giro (antihorario +)", "°/Ma", "div"], D: ["Distancia de suavizado D", "km", "sec"] };
  function valor(o) { return E.capa === "rot" ? o.rotGma : o[E.capa]; }
  function escalaDe(vals) {
    var c = CAPAS[E.capa], a = vals.filter(isFinite).map(Math.abs).sort(function (p, q) { return p - q; }), m = a.length ? a[Math.floor(0.97 * (a.length - 1))] : 1;
    return C.escala(c[2], c[2] === "div" ? -m : (E.capa === "D" ? a[0] || 0 : 0), m || 1);
  }
  function rgb(c) { return "rgb(" + c.map(Math.round).join(",") + ")"; }
  function barra(es) { return "<b>" + CAPAS[E.capa][0] + "</b><div><div class='barra-color' style='background:" + es.css + "'></div><div class='barra-color-etq'><span>" + f(es.vmin, 0) + "</span><span>" + CAPAS[E.capa][1] + "</span><span>≥ " + f(es.vmax, 0) + "</span></div></div>"; }
  function dentroDe(tris, lon, lat) {
    return tris.some(function (t) { var s = [0, 1, 2].map(function (i) { var a = t[i], b = t[(i + 1) % 3]; return (b.lon - a.lon) * (lat - a.lat) - (b.lat - a.lat) * (lon - a.lon); }); return (s[0] >= 0 && s[1] >= 0 && s[2] >= 0) || (s[0] <= 0 && s[1] <= 0 && s[2] <= 0); });
  }
  function calcularCampo() {
    var B = buenas(VS); if (B.length < 5) return null;
    var lo = B.map(function (s) { return s.lon; }), la = B.map(function (s) { return s.lat; });
    var x0 = Math.min.apply(null, lo), x1 = Math.max.apply(null, lo), y0 = Math.min.apply(null, la), y1 = Math.max.apply(null, la);
    var paso = Math.max(x1 - x0, y1 - y0) / 70, my = function (l) { return Math.log(Math.tan(Math.PI / 4 + l * Math.PI / 360)); };
    var nx = Math.max(2, Math.ceil((x1 - x0) / paso)), ny = Math.max(2, Math.ceil((y1 - y0) / paso)), P = B.map(function (s) { return [s.lon, s.lat]; });
    var tris = S.delaunay(P).map(function (t) { return t.map(function (i) { return B[i]; }); }), celdas = [];
    for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) {
      var lon = x0 + (i + 0.5) / nx * (x1 - x0), lat = (2 * Math.atan(Math.exp(my(y1) + (j + 0.5) / ny * (my(y0) - my(y1)))) - Math.PI / 2) * 180 / Math.PI;
      celdas.push(dentroDe(tris, lon, lat) ? S.interpolar(B, lon, lat, { Wt: E.Wt, Dmax: E.Dmax }) : null);
    }
    return { nx: nx, ny: ny, celdas: celdas, lim: [[y0, x0], [y1, x1]] };
  }
  function pintarStrain() {
    cStrain.clearLayers(); if (imagen) { mapa.removeLayer(imagen); imagen = null; }
    var h = "", ley = $("leyenda");
    if (E.tab === "strain") {
      if (E.modo === "grupo") {
        if (GRUPO) { ejesTensor(GRUPO, 45 / Math.max(Math.abs(GRUPO.e1), Math.abs(GRUPO.e2)), 3.2); }
        h = "<b>Ejes de deformación</b>";
      } else if (E.modo === "tri" && TRI.length) {
        var es = escalaDe(TRI.map(valor)), med = TRI.map(function (o) { return Math.max(Math.abs(o.e1), Math.abs(o.e2)); }).sort(function (a, b) { return a - b; })[Math.floor(TRI.length * 0.8)];
        TRI.forEach(function (o) {
          var p = L.polygon(o.est.map(function (s) { return [s.lat, s.lon]; }), { color: "#5b4636", weight: 0.7, fillColor: rgb(es.f(valor(o))), fillOpacity: 0.62, bubblingMouseEvents: false });
          p.bindTooltip("<b>" + o.est.map(function (s) { return esc(s.id); }).join(" · ") + "</b><br>e₁ " + f(o.e1) + " ± " + f(o.s.e1) + ", e₂ " + f(o.e2) + " ± " + f(o.s.e2) + "<br>acortamiento hacia " + f(o.az2, 0) + "° ± " + f(o.s.az, 0) + "°", { sticky: true });
          cStrain.addLayer(p);
        });
        TRI.forEach(function (o) { ejesTensor(o, 18 / med, 2); });
        h = barra(es);
      } else if (E.modo === "campo" && CAMPO) {
        var v = CAMPO.celdas.map(function (o) { return o ? valor(o) : NaN; }), e2 = escalaDe(v), cv = document.createElement("canvas"); cv.width = CAMPO.nx; cv.height = CAMPO.ny;
        var ctx = cv.getContext("2d");
        if (ctx) {
          var im = ctx.createImageData(CAMPO.nx, CAMPO.ny);
          v.forEach(function (x, k) { if (!isFinite(x)) return; var c = e2.f(x); im.data[4 * k] = c[0]; im.data[4 * k + 1] = c[1]; im.data[4 * k + 2] = c[2]; im.data[4 * k + 3] = 185; });
          ctx.putImageData(im, 0, 0); imagen = L.imageOverlay(cv.toDataURL(), CAMPO.lim, { pane: "campo" }).addTo(mapa);
        }
        var ms = CAMPO.celdas.filter(Boolean).map(function (o) { return Math.max(Math.abs(o.e1), Math.abs(o.e2)); }).sort(function (a, b) { return a - b; }), k = 22 / (ms[Math.floor(ms.length * 0.9)] || 1);
        for (var j = 3; j < CAMPO.ny; j += 6) for (var i = 3; i < CAMPO.nx; i += 6) { var o = CAMPO.celdas[j * CAMPO.nx + i]; if (o) ejesTensor(o, k, 1.6); }
        h = barra(e2);
      }
      h += "<div><span style='color:" + ROJO + "'>◀▶</span> extensión <span style='color:" + AZUL + "'>▶◀</span> acortamiento</div>";
    }
    var px = 40; try { var a = mapa.latLngToContainerPoint([-1.5, -79]), b = mapa.latLngToContainerPoint(mover(-79, -1.5, 10 * E.escala, 0)); px = Math.max(4, Math.abs(b.x - a.x)); } catch (e) { /* mapa sin tamaño */ }
    h += "<div class='flecha-leyenda'><svg width='" + px.toFixed(0) + "' height='10'><path d='M0 5H" + (px - 6).toFixed(0) + "M" + (px - 7).toFixed(0) + " 1L" + (px - 1).toFixed(0) + " 5L" + (px - 7).toFixed(0) + " 9Z' stroke='currentColor' stroke-width='2' fill='currentColor'/></svg><span>10 mm/año</span></div>";
    ley.innerHTML = h;
  }
  function filaT(n, v, s, u) { return "<tr><td>" + n + "</td><td class='num'>" + f(v) + "</td><td class='num'>" + f(s) + "</td><td>" + u + "</td></tr>"; }
  function difAz(a, b) { return Math.abs(((a - b) % 180 + 270) % 180 - 90); }
  function calcularStrain() {
    GRUPO = TRI = CAMPO = null;
    if (E.modo === "grupo") { var g = idsGrupo(); GRUPO = S.ajustar(VS.filter(function (s) { return g.indexOf(s.id) >= 0; }), { pesos: E.pesos }); }
    else if (E.modo === "tri") TRI = S.triangulos(buenas(VS), { unir: E.unir, angMin: E.ang, ladoMax: E.lado });
    else CAMPO = calcularCampo();
  }
  function panelStrain() {
    ["grupo", "tri", "campo"].forEach(function (m) { $("b-" + m).classList.toggle("oculto", E.modo !== m); });
    Array.prototype.forEach.call($("s-modos").children, function (b) { b.classList.toggle("activa", b.getAttribute("data-modo") === E.modo); });
    $("b-capa").classList.toggle("oculto", E.modo === "grupo");
    $("s-capa").querySelector("[value=D]").disabled = E.modo !== "campo";
    var cf = "", av = "", co = "", de = "", fa = "";
    if (E.modo === "grupo") {
      var ids = idsGrupo(), o = GRUPO; chips("s-chips", ids);
      $("s-titulo").textContent = "Resultado del grupo";
      if (!o) av = aviso(ids.length < 3 ? "Faltan estaciones: se necesitan al menos 3 y hay " + ids.length + "." : "Las estaciones están casi en línea y no resuelven el tensor.");
      else {
        cf = cifra("Extensión máxima e₁", f(o.e1), "nstrain/año", f(o.s.e1), "destacada") + cifra("Extensión mínima e₂", f(o.e2), "nstrain/año", f(o.s.e2), "destacada") + cifra("Azimut del acortamiento (e₂)", f(o.az2, 0) + "°", "", f(o.s.az, 0) + "°") + cifra("Dilatación", f(o.dil), "nstrain/año", f(o.s.dil)) + cifra("Cortante máximo", f(o.cort), "nstrain/año", f(o.s.cort)) + cifra("Giro", f(o.rotGma, 2), "°/Ma", f(o.s.rot * 1e-9 * 180 / Math.PI * 1e6, 2));
        if (o.gl === 0) av += aviso("Con 3 estaciones la solución es exacta: no hay residuos que digan si la deformación es uniforme. El error sale solo de las σ publicadas.");
        else if (E.pesos === "sigma" && o.chi2r > 4) av += aviso("χ²/gl = " + f(o.chi2r) + ": las velocidades se apartan de un gradiente uniforme mucho más que sus σ. El error ya está ampliado por ese factor.");
        if (Math.abs(o.e1 - o.e2) < 2 * Math.hypot(o.s.e1, o.s.e2)) av += aviso("e₁ y e₂ no se distinguen bien entre sí, así que el azimut es poco confiable.");
        de = "<div class='tabla'><table><thead><tr><th>Componente</th><th class='num'>Valor</th><th class='num'>1σ</th><th></th></tr></thead><tbody>" + filaT("ε Este–Este", o.ee, o.s.ee, "nstrain/año") + filaT("ε Norte–Norte", o.nn, o.s.nn, "nstrain/año") + filaT("ε Este–Norte (tensorial)", o.en, o.s.en, "nstrain/año") + filaT("Segundo invariante", o.inv2, o.s.inv2, "nstrain/año") + "<tr><td>Residuo RMS</td><td class='num'>" + f(o.rms, 2) + "</td><td></td><td>mm/año, " + o.n + " estaciones</td></tr></tbody></table></div>";
        var z = !E.grupo && D.pub.vaca2019.zonas.filter(function (q) { return String(q.id) === E.zona; })[0];
        if (z) {
          var fal = z.est.filter(function (i) { return ids.indexOf(D.pub.sustituciones[i] || i) < 0; }), sus = z.est.filter(function (i) { return D.pub.sustituciones[i] && ids.indexOf(D.pub.sustituciones[i]) >= 0; });
          co = "<h3>Contra Vaca et al. (2019)</h3><div class='tabla'><table><thead><tr><th></th><th class='num'>Publicado</th><th class='num'>Calculado</th></tr></thead><tbody><tr><td>e₁</td><td class='num'>" + f(z.e1) + (z.s1 ? " ± " + f(z.s1) : "") + "</td><td class='num'>" + f(o.e1) + " ± " + f(o.s.e1) + "</td></tr><tr><td>e₂</td><td class='num'>" + f(z.e2) + (z.s2 ? " ± " + f(z.s2) : "") + "</td><td class='num'>" + f(o.e2) + " ± " + f(o.s.e2) + "</td></tr><tr><td>Azimut de e₂</td><td class='num'>" + f(z.th, 0) + "°</td><td class='num'>" + f(o.az2, 0) + "°</td></tr></tbody></table></div><p class='nota'>" +
            (fal.length ? "Faltan en la tabla de velocidades: " + fal.join(", ") + ". " : "") + (sus.length ? "PUYX no está en la tabla y se usa PUYO, el sitio de Puyo. " : "") + "Las velocidades de Vaca et al. vienen de otra solución (Nocquet et al., 2014).</p>";
        }
      }
      if (E.zona === "1" && !E.grupo) av = aviso("Chingual no se puede calcular: usa tres estaciones y falta PSTO (Pasto), que no está en la tabla.");
      fa = o ? tablaFalla([o]) : "";
    } else {
      var L0 = E.modo === "tri" ? TRI : CAMPO ? CAMPO.celdas.filter(Boolean) : []; $("s-titulo").textContent = E.modo === "tri" ? "Resultado de los triángulos" : "Resultado del campo";
      if (!L0.length) av = aviso("No queda ningún valor con estos límites. Sube el lado máximo, D o la σ permitida.");
      else {
        var med = function (k) { var a = L0.map(function (x) { return k(x); }).sort(function (p, q) { return p - q; }); return a[a.length >> 1]; };
        var mx = L0.reduce(function (a, b) { return b.inv2 > a.inv2 ? b : a; });
        cf = cifra(E.modo === "tri" ? "Triángulos" : "Celdas con valor", L0.length) + cifra("Segundo invariante, mediana", f(med(function (x) { return x.inv2; })), "nstrain/año") + cifra("Valor mayor", f(mx.inv2, 0), "nstrain/año", f(mx.s.inv2, 0)) + cifra("Dónde está el valor mayor", f(Math.abs(mx.lat), 1) + "°" + (mx.lat < 0 ? "S" : "N") + " " + f(Math.abs(mx.lon), 1) + "°" + (mx.lon < 0 ? "O" : "E")) + (E.modo === "campo" ? cifra("D, mediana", f(med(function (x) { return x.D; }), 0), "km") : cifra("Error de e₂, mediana", f(med(function (x) { return x.s.e2; })), "nstrain/año"));
        if (E.modo === "tri") de = "<p class='nota'>" + L0.filter(function (x) { return x.inv2 > 2 * x.s.inv2; }).length + " de " + L0.length + " triángulos superan 2σ. Los demás no muestran deformación distinguible del error.</p>";
        else de = "<p class='nota'>Toca el mapa para ver el tensor en un punto. Lo que mide menos que D queda promediado: una zona de cizalla angosta sale más ancha y más débil de lo que es.</p>";
      }
      fa = "<p class='nota'>Disponible con un grupo de estaciones.</p>";
    }
    $("s-cifras").innerHTML = cf; $("s-avisos").innerHTML = av; $("s-comp").innerHTML = co; $("s-detalle").innerHTML = de; $("s-falla").innerHTML = fa;
  }
  function tablaFalla(a) { var r = S.sobreRumbo(a[0], E.rumbo); return "<p>Sobre un plano de rumbo " + f(E.rumbo, 0) + "° el cortante es <b>" + f(Math.abs(r.dextral)) + " nstrain/año " + (r.dextral >= 0 ? "dextral" : "sinestral") + "</b> y la componente perpendicular, <b>" + f(Math.abs(r.normal)) + " de " + (r.normal >= 0 ? "extensión" : "acortamiento") + "</b>.</p>"; }
  function chips(id, ids) {
    $(id).innerHTML = ids.length ? ids.map(function (i) { return "<button type='button' class='activa' data-id='" + esc(i) + "' aria-label='Quitar " + esc(i) + "'>" + esc(i) + " ×</button>"; }).join("") : "<span class='nota'>Ninguna todavía.</span>";
  }
  ["s-chips", "v-chips"].forEach(function (c) { $(c).addEventListener("click", function (e) { var b = e.target.closest("[data-id]"); if (b) tocar(b.getAttribute("data-id")); }); });

  // ------------------------------------------------------------ velocidades
  function panelVelocidades() {
    $("v-ajuste").classList.toggle("oculto", E.marco !== "ajuste"); $("v-polo").classList.toggle("oculto", E.marco !== "polo"); chips("v-chips", E.bloque);
    var h = "", a = "", p;
    if (M.ajuste) {
      var j = M.ajuste; p = N.omegaAPolo(j.omega.map(function (x, i) { return x - OM.soam[i]; }));
      h = cifra("Polo respecto de Sudamérica", f(p.lat, 1) + "°, " + f(p.lon, 1) + "°") + cifra("Rotación antihoraria", f(p.tasa, 3), "°/Ma") + cifra("Residuo RMS del bloque", f(j.rms, 2), "mm/año") + cifra("χ²/gl", f(j.chi2r, 1));
      if (j.chi2r > 4) a = aviso("Estas estaciones no se mueven como un solo bloque rígido dentro de sus errores.");
    } else if (M.falta) a = aviso("Elige al menos 2 estaciones. Mientras tanto se muestra Sudamérica estable.");
    else if (M.jarrin) a = "<p class='nota'>Polo publicado respecto de Sudamérica: " + f(M.jarrin.polo[1], 2) + "°, " + f(M.jarrin.polo[0], 2) + "°, " + f(M.jarrin.polo[2], 3) + " ± " + f(M.jarrin.s, 3) + " °/Ma. Su error no se suma a las estaciones.</p>";
    var B = buenas(V), mm = B.map(function (s) { return N.modulo(s); });
    if (B.length) { var i = mm.reduce(function (q, x, k) { return x.m > mm[q].m ? k : q; }, 0); h += cifra("Estaciones en uso", B.length + " <small>de " + V.length + "</small>") + cifra("Velocidad mayor, " + esc(B[i].id), f(mm[i].m), "mm/año", f(mm[i].sm)); }
    $("v-cifras").innerHTML = h; $("v-avisos").innerHTML = a;
    $("v-filtro").textContent = V.length - B.length ? "Quedan fuera " + (V.length - B.length) + " estaciones con σ mayor (puntos grises)." : "";
    $("v-tabla").innerHTML = "<table><thead><tr><th>Sitio</th><th class='num'>vE ± 1σ</th><th class='num'>vN ± 1σ</th><th class='num'>Módulo</th><th class='num'>Azimut</th></tr></thead><tbody>" + V.map(function (s) { var m = N.modulo(s), u = s.se <= E.smax; return "<tr" + (u ? "" : " class='nocomp'") + "><td>" + esc(s.id) + "</td><td class='num'>" + f(s.ve) + " ± " + f(s.se) + "</td><td class='num'>" + f(s.vn) + " ± " + f(s.sn) + "</td><td class='num'>" + f(m.m) + "</td><td class='num'>" + f(m.az, 0) + "°</td></tr>"; }).join("") + "</tbody></table>";
  }

  // ------------------------------------------------------------ perfil
  var EJ = { 1: [[-80.75, -0.42], [-76.2, -1.35]], 2: [[-80.75, -1.35], [-76.7, -2.25]] };
  function extremosPerfil() { return E.ejemplo && EJ[E.ejemplo] ? EJ[E.ejemplo] : E.perfil || EJ[1]; }
  var PERF = null;
  function calcularPerfil() {
    var q = extremosPerfil(), lon = (q[0][0] + q[1][0]) / 2, lat = (q[0][1] + q[1][1]) / 2, T = N.Tangente(lon, lat), a = T.pos(q[0][0], q[0][1]), b = T.pos(q[1][0], q[1][1]);
    var lg = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / lg, uy = (b[1] - a[1]) / lg, P = [];
    buenas(VS).forEach(function (s) {
      var p = T.pos(s.lon, s.lat), d = (p[0] - a[0]) * ux + (p[1] - a[1]) * uy, l = -(p[0] - a[0]) * uy + (p[1] - a[1]) * ux;
      if (d < 0 || d > lg || Math.abs(l) > E.ancho / 2) return;
      var v = T.vel(s);
      P.push({ id: s.id, d: d, par: v[0] * ux + v[1] * uy, perp: -v[0] * uy + v[1] * ux, spar: Math.hypot(s.se * ux, s.sn * uy), sperp: Math.hypot(s.se * uy, s.sn * ux) });
    });
    P.sort(function (x, y) { return x.d - y.d; });
    var c = E.corte * lg, med = {}, dif = {};
    ["par", "perp"].forEach(function (k) {
      var lado = [P.filter(function (p) { return p.d < c && c - p.d <= E.vent; }), P.filter(function (p) { return p.d >= c && p.d - c <= E.vent; })].map(function (G) {
        if (!G.length) return null;
        var w = 0, m = 0; G.forEach(function (p) { var q2 = 1 / (p["s" + k] * p["s" + k]); w += q2; m += q2 * p[k]; }); m /= w;
        var x2 = G.reduce(function (s, p) { return s + Math.pow((p[k] - m) / p["s" + k], 2); }, 0), r = G.length > 1 ? x2 / (G.length - 1) : 1;
        return { v: m, s: Math.sqrt(Math.max(1, r) / w), n: G.length, d0: G[0].d, d1: G[G.length - 1].d };
      });
      if (lado[0] && lado[1]) { med[k] = lado; dif[k] = { v: lado[0].v - lado[1].v, s: Math.hypot(lado[0].s, lado[1].s) }; }
    });
    PERF = { P: P, lg: lg, c: c, med: med, dif: dif, q: q, az: (Math.atan2(ux, uy) * 180 / Math.PI + 360) % 360, T: T, a: a, u: [ux, uy] };
  }
  function panelPerfil() {
    var p = PERF, h = "", a = "";
    if (!p.P.length) { $("f-graf").innerHTML = ""; $("f-cifras").innerHTML = ""; $("f-avisos").innerHTML = aviso("No hay estaciones en la franja. Hazla más ancha."); return; }
    Graficos.perfil($("f-graf"), p.P, p.lg, p.c, p.med, E.comp);
    if (p.dif.perp) {
      var s = p.dif.perp, r = p.dif.par;
      h = cifra("Movimiento de rumbo entre los dos lados", f(Math.abs(s.v)) + (s.v >= 0 ? " dextral" : " sinestral"), "mm/año", f(s.s), "destacada") + cifra(r.v >= 0 ? "Acortamiento entre los dos lados" : "Alejamiento entre los dos lados", f(Math.abs(r.v)), "mm/año", f(r.s), "destacada") + cifra("Estaciones a cada lado", p.med.par[0].n + " y " + p.med.par[1].n) + cifra("Perfil", f(p.lg, 0), "km, azimut " + f(p.az, 0) + "°");
      a = "<p class='nota'>El movimiento de rumbo es el que tendría una falla vertical perpendicular al perfil. Es la diferencia entre los promedios de cada lado, no una tasa de deslizamiento: cerca de la costa domina la carga elástica de la subducción.</p>";
    } else a = aviso("El corte deja un lado sin estaciones.");
    $("f-cifras").innerHTML = h; $("f-avisos").innerHTML = a;
  }
  function pintarPerfil() {
    cPerfil.clearLayers(); if (E.tab !== "perfil" || !PERF) return;
    var p = PERF, u = p.u, w = E.ancho / 2, lo = (p.q[0][0] + p.q[1][0]) / 2, la = (p.q[0][1] + p.q[1][1]) / 2;
    var g = function (d, l) { return mover(lo, la, p.a[0] + u[0] * d - u[1] * l, p.a[1] + u[1] * d + u[0] * l); };
    cPerfil.addLayer(L.polygon([g(0, w), g(p.lg, w), g(p.lg, -w), g(0, -w)], { color: "#9a4a17", weight: 1, dashArray: "5 4", fillColor: "#9a4a17", fillOpacity: 0.07, interactive: false }));
    cPerfil.addLayer(L.polyline([g(0, 0), g(p.lg, 0)], { color: "#9a4a17", weight: 2, interactive: false }));
    cPerfil.addLayer(L.polyline([g(p.c, w), g(p.c, -w)], { color: "#9a4a17", weight: 3, dashArray: "6 5", interactive: false }));
    ["A", "B"].forEach(function (t, i) { cPerfil.addLayer(L.marker(g(i * p.lg, 0), { interactive: false, icon: L.divIcon({ className: "", html: "<b style='background:#9a4a17;color:#fff;border-radius:50%;display:inline-block;width:20px;height:20px;line-height:20px;text-align:center'>" + t + "</b>", iconSize: [20, 20] }) })); });
  }

  // ------------------------------------------------------------ ciclo
  function todo() {
    preparar(); llenar();
    if (E.tab === "velocidades") panelVelocidades();
    if (E.tab === "strain") { calcularStrain(); panelStrain(); }
    if (E.tab === "perfil") { calcularPerfil(); panelPerfil(); }
    if (E.tab === "validacion") VALIDACION.pintar($("val"));
    pintarStrain(); pintarPerfil(); pintarEstaciones(); guardar();
    $("m-nota").textContent = E.propios ? "Usando tus velocidades (" + E.propios.length + " estaciones)." : "Velocidades de Tamay et al. (2021), respecto de: " + M.nombre + ".";
  }
  var CAMPOS = [["v-marco", "marco"], ["v-smax", "smax", 0.3, 20], ["v-esc", "escala", 1, 10], ["p-rel", "polorel"], ["s-pesos", "pesos"], ["s-capa", "capa"], ["t-unir", "unir", 0, 60], ["t-ang", "ang", 0, 40], ["t-lado", "lado", 20, 600], ["c-wt", "Wt", 3, 32], ["c-dmax", "Dmax", 30, 300], ["s-rumbo", "rumbo", 0, 180], ["f-ancho", "ancho", 5, 500], ["f-comp", "comp"], ["f-vent", "vent", 10, 800], ["f-corte", "corte", 0, 1], ["f-ejemplo", "ejemplo"]];
  function llenar() {
    CAMPOS.forEach(function (c) { var e = $(c[0]); if (document.activeElement !== e || e.type === "range" || e.tagName === "SELECT") e.value = E[c[1]]; });
    ["p-lon", "p-lat", "p-tasa"].forEach(function (i, k) { if (document.activeElement !== $(i)) $(i).value = E.polo[k]; });
    $("s-zona").value = E.grupo ? "" : E.zona;
  }
  CAMPOS.forEach(function (c) {
    $(c[0]).addEventListener($(c[0]).tagName === "SELECT" ? "change" : "input", function (ev) {
      var v = ev.target.value; if (c.length > 2) { v = parseFloat(v); if (!isFinite(v) || v < c[2] || v > c[3]) return; }
      E[c[1]] = v; if (c[1] === "corte" || c[1] === "escala") todo(); else { clearTimeout(todo.t); todo.t = setTimeout(todo, c.length > 2 ? 200 : 0); }
    });
  });
  ["p-lon", "p-lat", "p-tasa"].forEach(function (i, k) { $(i).addEventListener("input", function (ev) { var v = parseFloat(ev.target.value), m = [360, 90, 20][k]; if (isFinite(v) && Math.abs(v) <= m) { E.polo[k] = v; todo(); } }); });
  $("s-zona").innerHTML = "<option value=''>Mi grupo</option>" + D.pub.vaca2019.zonas.map(function (z) { return "<option value='" + z.id + "'>" + esc(z.nombre) + "</option>"; }).join("");
  $("s-zona").addEventListener("change", function (e) { if (e.target.value) { E.zona = e.target.value; E.grupo = null; } else { E.grupo = idsGrupo().slice(); E.zona = ""; } todo(); });
  $("s-limpiar").addEventListener("click", function () { E.grupo = []; E.zona = ""; todo(); });
  $("v-limpiar").addEventListener("click", function () { E.bloque = []; todo(); });
  $("v-oriente").addEventListener("click", function () { E.bloque = ORIENTE.filter(function (i) { return base().some(function (s) { return s.id === i; }); }); if (!E.bloque.length) nota("Tus datos no tienen esas estaciones."); todo(); });
  $("s-modos").addEventListener("click", function (e) { var m = e.target.getAttribute("data-modo"); if (m) { E.modo = m; if (m !== "campo" && E.capa === "D") E.capa = "inv2"; todo(); } });
  $("f-trazar").addEventListener("click", function () { trazo = trazo ? null : []; $("f-trazar").classList.toggle("modo-activo", !!trazo); $("mapa").style.cursor = trazo ? "crosshair" : ""; if (trazo) { $("mapa").scrollIntoView({ block: "nearest" }); nota("Toca el punto A y luego el B en el mapa."); } });
  function abrir(t) {
    E.tab = t; if (trazo) { trazo = null; $("f-trazar").classList.remove("modo-activo"); $("mapa").style.cursor = ""; }
    Array.prototype.forEach.call(document.querySelectorAll(".pestanas button"), function (b) { var s = b.getAttribute("data-panel") === t; b.classList.toggle("activa", s); b.setAttribute("aria-selected", s); });
    Array.prototype.forEach.call(document.querySelectorAll(".panel"), function (p) { p.classList.toggle("activo", p.id === t); });
    var sin = t === "validacion" || t === "metodologia"; document.body.classList.toggle("sin-mapa", sin); if (!sin) mapa.invalidateSize(); mapa.closePopup();
    todo();
  }
  document.querySelector(".pestanas").addEventListener("click", function (e) { var t = e.target.getAttribute("data-panel"); if (t) { abrir(t); window.scrollTo(0, 0); } });

  // ------------------------------------------------------------ datos propios
  $("d-usar").addEventListener("click", function () {
    var out = [], mal = [], vis = {};
    $("d-texto").value.split(/\n/).forEach(function (l, i) {
      l = l.trim(); if (!l || l.charAt(0) === "#") return;
      var c = l.split(/[\s,;]+/), v = c.slice(1, 7).map(Number);
      if (c.length < 7 || !v.every(isFinite) || Math.abs(v[0]) > 360 || Math.abs(v[1]) > 89 || v[4] <= 0 || v[5] <= 0 || vis["_" + c[0]]) { mal.push(i + 1); return; }
      vis["_" + c[0]] = 1; out.push({ id: c[0].slice(0, 16), lon: v[0], lat: v[1], ve: v[2], vn: v[3], se: v[4], sn: v[5] });
    });
    if (mal.length || out.length < 3) { $("d-error").innerHTML = "<p class='error'>" + (mal.length ? "Revisa " + (mal.length > 1 ? "las líneas " : "la línea ") + mal.join(", ") + ": código sin repetir, seis números y σ mayores que cero." : "Hacen falta al menos 3 estaciones.") + "</p>"; return; }
    if ($("d-marco").value === "soam") out = N.enMarco(out, { omega: OM.soam.map(function (x) { return -x; }) });
    $("d-error").innerHTML = ""; E.propios = out; E.grupo = []; E.zona = ""; E.bloque = []; E.fuera = []; E.ejemplo = "";
    var lo = out.map(function (s) { return s.lon; }), la = out.map(function (s) { return s.lat; }), b = [[Math.min.apply(null, la), Math.min.apply(null, lo)], [Math.max.apply(null, la), Math.max.apply(null, lo)]], m = (b[0][0] + b[1][0]) / 2;
    E.perfil = [[b[0][1], m], [b[1][1] === b[0][1] ? b[0][1] + 0.5 : b[1][1], m]]; mapa.fitBounds(b, { padding: [30, 30] }); todo(); nota(out.length + " estaciones cargadas.");
  });
  $("d-volver").addEventListener("click", function () { E.propios = null; E.grupo = null; E.zona = "2"; E.ejemplo = "1"; E.bloque = []; mapa.fitBounds([[-4.8, -81.3], [1.5, -75.6]]); todo(); });

  // ------------------------------------------------------------ exportar
  function bajar(nombre, texto, tipo) { var a = document.createElement("a"), u = URL.createObjectURL(new Blob([texto], { type: tipo })); a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 2000); }
  var CIT = "Velocidades de Tamay et al. (2021), Sensors 21, 4003, CC BY 4.0";
  function fuente() { return E.propios ? "Velocidades del usuario" : CIT; }
  function lista() { calcularStrain(); return E.modo === "grupo" ? (GRUPO ? [GRUPO] : []) : E.modo === "tri" ? TRI : CAMPO ? CAMPO.celdas.filter(Boolean) : []; }
  function csvId(i) { i = String(i); if (/^[=+\-@]/.test(i)) i = "'" + i; return /[",\n]/.test(i) ? '"' + i.replace(/"/g, '""') + '"' : i; }
  $("i-csv").addEventListener("click", function () {
    preparar(); bajar("velocidades.csv", "# " + fuente() + ". Respecto de: " + M.nombre + ". mm/año\nestacion,lon,lat,vE,vN,sE,sN,modulo,azimut\n" + V.map(function (s) { var m = N.modulo(s); return [csvId(s.id), s.lon, s.lat, s.ve.toFixed(2), s.vn.toFixed(2), s.se.toFixed(2), s.sn.toFixed(2), m.m.toFixed(2), m.az.toFixed(1)].join(","); }).join("\n") + "\n", "text/csv");
  });
  $("i-strain").addEventListener("click", function () {
    var a = lista(); if (!a.length) { nota("Todavía no hay resultado de strain."); return; }
    bajar("strain.csv", "# " + fuente() + ". nstrain/año, extensión positiva; azimut de e2 desde el norte; giro antihorario respecto de: " + M.nombre + "\nlon,lat,ee,nn,en,e1,s_e1,e2,s_e2,az_e2,s_az,dilatacion,s_dil,cortante,s_cort,inv2,giro_nrad,n,D_km\n" + a.map(function (o) { return [o.lon.toFixed(4), o.lat.toFixed(4)].concat([o.ee, o.nn, o.en, o.e1, o.s.e1, o.e2, o.s.e2, o.az2, o.s.az, o.dil, o.s.dil, o.cort, o.s.cort, o.inv2, o.rot].map(function (x) { return x.toFixed(2); }), [o.n, o.D ? o.D.toFixed(1) : ""]).join(","); }).join("\n") + "\n", "text/csv");
  });
  $("i-geojson").addEventListener("click", function () {
    preparar(); var F = V.map(function (s) { return { type: "Feature", geometry: { type: "Point", coordinates: [s.lon, s.lat] }, properties: { tipo: "velocidad", estacion: s.id, vE: +s.ve.toFixed(2), vN: +s.vn.toFixed(2), sE: +s.se.toFixed(2), sN: +s.sn.toFixed(2) } }; });
    lista().forEach(function (o) { var g = o.est ? { type: "Polygon", coordinates: [o.est.concat([o.est[0]]).map(function (s) { return [s.lon, s.lat]; })] } : { type: "Point", coordinates: [+o.lon.toFixed(4), +o.lat.toFixed(4)] }; F.push({ type: "Feature", geometry: g, properties: { tipo: "strain", e1: +o.e1.toFixed(2), s_e1: +o.s.e1.toFixed(2), e2: +o.e2.toFixed(2), s_e2: +o.s.e2.toFixed(2), az_e2: +o.az2.toFixed(1), dil: +o.dil.toFixed(2), inv2: +o.inv2.toFixed(2) } }); });
    bajar("deformacion.geojson", JSON.stringify({ type: "FeatureCollection", fuente: fuente(), marco: M.nombre, features: F }), "application/geo+json");
  });
  $("i-enlace").addEventListener("click", function () {
    var o = {}; for (var k in E) if (JSON.stringify(E[k]) !== JSON.stringify(INICIO[k])) o[k] = E[k];
    var u = location.href.split("#")[0] + "#v=" + encodeURIComponent(JSON.stringify(o));
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(function () { nota("Enlace copiado."); }, function () { location.hash = u.split("#")[1]; nota("El enlace quedó en la barra de direcciones."); }); else { location.hash = u.split("#")[1]; nota("El enlace quedó en la barra de direcciones."); }
  });
  $("i-borrar").addEventListener("click", function () { E = JSON.parse(JSON.stringify(INICIO)); history.replaceState(null, "", location.pathname + location.search); mapa.fitBounds([[-4.8, -81.3], [1.5, -75.6]]); abrir("velocidades"); });
  document.addEventListener("click", function (e) { var d = document.querySelector(".menu-informe"); if (d.open && (!d.contains(e.target) || e.target.tagName === "BUTTON")) d.open = false; });

  METODOLOGIA.pintar($("metodo"));
  iniciarMapa(); if (E.propios) mapa.fitBounds(E.propios.map(function (s) { return [s.lat, s.lon]; }), { padding: [30, 30] }); mapa.on("zoomend", pintarStrain); preparar();
  abrir(E.tab);
})();
