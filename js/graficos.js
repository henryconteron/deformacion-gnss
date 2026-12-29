/* Gráficos SVG sin dependencias (mismo estilo que las otras herramientas).
   Los colores vienen de clases CSS, así que respetan el modo claro y oscuro. */
(function (root) {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var ANCHO = 680;
  var M = { izq: 64, der: 18, arr: 16, aba: 46 };

  function el(tag, attrs, padre, texto) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (texto !== undefined) e.textContent = texto;
    if (padre) padre.appendChild(e);
    return e;
  }
  function lienzo(cont, titulo, alto) {
    cont.innerHTML = "";
    var svg = el("svg", { viewBox: "0 0 " + ANCHO + " " + alto, role: "img", class: "grafico", preserveAspectRatio: "xMidYMid meet" }, cont);
    if (titulo) el("title", {}, svg, titulo);
    return { svg: svg, x0: M.izq, x1: ANCHO - M.der, y0: alto - M.aba, y1: M.arr, alto: alto };
  }
  function lineal(d0, d1, r0, r1) { return function (v) { return r0 + (v - d0) / (d1 - d0) * (r1 - r0); }; }
  function pasoBonito(rango, n) {
    var bruto = rango / n, mag = Math.pow(10, Math.floor(Math.log10(bruto))), r = bruto / mag;
    return (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag;
  }
  function marcas(d0, d1, n) {
    var p = pasoBonito(d1 - d0, n || 6), out = [];
    for (var v = Math.ceil(d0 / p) * p; v <= d1 + p * 1e-9; v += p) out.push(Math.abs(v) < p * 1e-9 ? 0 : v);
    return out;
  }
  function fmt(v) {
    var a = Math.abs(v);
    if (a === 0) return "0";
    if (a >= 1e4 || a < 1e-3) return v.toExponential(0).replace("e+", "e");
    if (a >= 1) return String(+v.toFixed(2));
    return String(+v.toPrecision(2));
  }
  function extremos(vals, margen) {
    var v = vals.filter(isFinite);
    var lo = Math.min.apply(null, v), hi = Math.max.apply(null, v);
    if (hi === lo) { lo -= 0.5; hi += 0.5; }
    var m = (hi - lo) * (margen === undefined ? 0.08 : margen);
    return [lo - m, hi + m];
  }
  function ejes(L, sx, sy, ex, ey, etqX, etqY) {
    var g = el("g", {}, L.svg);
    marcas(ex[0], ex[1], 8).forEach(function (v) {
      var x = sx(v);
      el("line", { x1: x, x2: x, y1: L.y0, y2: L.y1, class: "rejilla" }, g);
      el("text", { x: x, y: L.y0 + 16, "text-anchor": "middle", class: "etiqueta" }, g, fmt(v));
    });
    marcas(ey[0], ey[1], 6).forEach(function (v) {
      var y = sy(v);
      el("line", { x1: L.x0, x2: L.x1, y1: y, y2: y, class: "rejilla" }, g);
      el("text", { x: L.x0 - 6, y: y + 4, "text-anchor": "end", class: "etiqueta" }, g, fmt(v));
    });
    el("rect", { x: L.x0, y: L.y1, width: L.x1 - L.x0, height: L.y0 - L.y1, class: "marco", fill: "none" }, g);
    if (etqX) el("text", { x: (L.x0 + L.x1) / 2, y: L.alto - 8, "text-anchor": "middle", class: "etiqueta" }, g, etqX);
    if (etqY) el("text", { x: 14, y: (L.y0 + L.y1) / 2, transform: "rotate(-90 14 " + (L.y0 + L.y1) / 2 + ")", "text-anchor": "middle", class: "etiqueta" }, g, etqY);
  }
  function linea(L, xs, ys, sx, sy, clase) {
    var d = "";
    for (var i = 0; i < xs.length; i++) if (isFinite(ys[i])) d += (d ? "L" : "M") + sx(xs[i]).toFixed(1) + "," + sy(ys[i]).toFixed(1);
    return el("path", { d: d, class: "linea " + clase, fill: "none" }, L.svg);
  }
  function leyenda(L, items) {
    var g = el("g", {}, L.svg), x = L.x0 + 10, y = L.y1 + 8, alto = items.length * 18 + 8;
    el("rect", { x: x - 4, y: y - 2, width: 215, height: alto, rx: 6, class: "fondo-leyenda" }, g);
    items.forEach(function (it, i) {
      var yy = y + 12 + i * 18;
      el("line", { x1: x + 2, x2: x + 26, y1: yy - 4, y2: yy - 4, class: "linea " + it.clase }, g);
      el("text", { x: x + 32, y: yy, class: "etiqueta" }, g, it.texto);
    });
  }

  /* Perfil GNSS. P: [{d, par, perp, spar, sperp, id}], corte (km), medias {par:[A,B], perp:[A,B]} o null. */
  function perfil(cont, P, largo, corte, medias, cual) {
    var L = lienzo(cont, "Velocidad a lo largo del perfil", 340);
    var comp = [["par", "spar", "s-par"], ["perp", "sperp", "s-perp"]].filter(function (c) { return cual === "ambas" || cual === c[0]; });
    var v = [0]; comp.forEach(function (c) { P.forEach(function (p) { v.push(p[c[0]] - p[c[1]], p[c[0]] + p[c[1]]); }); });
    var ey = extremos(v), sx = lineal(0, largo, L.x0, L.x1), sy = lineal(ey[0], ey[1], L.y0, L.y1);
    ejes(L, sx, sy, [0, largo], ey, "Distancia desde A (km)", "Velocidad (mm/año)");
    el("line", { x1: L.x0, x2: L.x1, y1: sy(0), y2: sy(0), class: "guia" }, L.svg);
    el("line", { x1: sx(corte), x2: sx(corte), y1: L.y0, y2: L.y1, class: "corte" }, L.svg);
    var puestos = [];
    comp.forEach(function (c, k) {
      var g = el("g", { class: c[2] }, L.svg);
      if (medias && medias[c[0]]) medias[c[0]].forEach(function (m) {
        el("rect", { x: sx(m.d0), width: Math.max(1, sx(m.d1) - sx(m.d0)), y: sy(m.v + m.s), height: Math.max(1, sy(m.v - m.s) - sy(m.v + m.s)), class: "banda" }, g);
        el("line", { x1: sx(m.d0), x2: sx(m.d1), y1: sy(m.v), y2: sy(m.v), class: "linea" }, g);
      });
      P.forEach(function (p) {
        var x = sx(p.d) + (comp.length > 1 ? (k ? 2 : -2) : 0), y = sy(p[c[0]]), q = el("g", {}, g);
        el("line", { x1: x, x2: x, y1: sy(p[c[0]] - p[c[1]]), y2: sy(p[c[0]] + p[c[1]]), class: "bigote" }, q);
        if (k) el("rect", { x: x - 3.5, y: y - 3.5, width: 7, height: 7, class: "punto" }, q); else el("circle", { cx: x, cy: y, r: 4, class: "punto" }, q);
        el("title", {}, q, p.id + ": " + p[c[0]].toFixed(1) + " ± " + p[c[1]].toFixed(1) + " mm/año a " + p.d.toFixed(0) + " km");
        var ty = sy(p[c[0]] + p[c[1]]) - 5;
        if (k === 0 && !puestos.some(function (q2) { return Math.abs(q2[0] - x) < 34 && Math.abs(q2[1] - ty) < 12; })) { puestos.push([x, ty]); el("text", { x: x, y: ty, "text-anchor": "middle", class: "marca" }, g, p.id); }
      });
    });
  }
  /* Publicado contra calculado, con barras de ±1σ. F: [{nombre, a, sa, b, sb}] */
  function comparar(cont, F, etq) {
    var alto = 60 + F.length * 34, L = lienzo(cont, "Publicado contra calculado", alto); L.x0 = 150;
    var v = [0]; F.forEach(function (f) { v.push(f.a - f.sa, f.a + f.sa, f.b - f.sb, f.b + f.sb); });
    var ex = extremos(v), sx = lineal(ex[0], ex[1], L.x0, L.x1), g = el("g", {}, L.svg);
    marcas(ex[0], ex[1], 8).forEach(function (m) { el("line", { x1: sx(m), x2: sx(m), y1: L.y0, y2: L.y1, class: "rejilla" }, g); el("text", { x: sx(m), y: L.y0 + 16, "text-anchor": "middle", class: "etiqueta" }, g, fmt(m)); });
    el("line", { x1: sx(0), x2: sx(0), y1: L.y0, y2: L.y1, class: "guia" }, g);
    el("text", { x: (L.x0 + L.x1) / 2, y: alto - 8, "text-anchor": "middle", class: "etiqueta" }, g, etq);
    F.forEach(function (f, i) {
      var y = L.y1 + 16 + i * 34; el("text", { x: L.x0 - 10, y: y + 4, "text-anchor": "end", class: "etiqueta" }, L.svg, f.nombre);
      [["a", "sa", "s-perp", -6], ["b", "sb", "s-par", 6]].forEach(function (c) {
        var q = el("g", { class: c[2] }, L.svg);
        el("line", { x1: sx(f[c[0]] - f[c[1]]), x2: sx(f[c[0]] + f[c[1]]), y1: y + c[3], y2: y + c[3], class: "bigote" }, q);
        if (c[0] === "a") el("rect", { x: sx(f.a) - 4, y: y + c[3] - 4, width: 8, height: 8, class: "punto" }, q); else el("circle", { cx: sx(f.b), cy: y + c[3], r: 4.5, class: "punto" }, q);
        el("title", {}, q, f.nombre + ": " + f[c[0]].toFixed(1) + " ± " + f[c[1]].toFixed(1));
      });
    });
  }
  root.Graficos = { perfil: perfil, comparar: comparar };
})(this);
