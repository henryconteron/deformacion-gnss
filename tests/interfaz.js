/* Prueba de la página en Chrome con Puppeteer.
     npm i puppeteer   (en otra carpeta)
     NODE_PATH=esa/node_modules node tests/interfaz.js */
"use strict";
const pp = require("puppeteer"), http = require("http"), fs = require("fs"), path = require("path"), os = require("os");
const raiz = path.join(__dirname, ".."), TIPO = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
let ok = 0, mal = 0; const bien = (c, m, d) => { if (c) ok++; else { mal++; console.log("  FALLA", m, d === undefined ? "" : d); } };
const espera = t => new Promise(r => setTimeout(r, t));
(async () => {
  const sv = http.createServer((q, r) => { const a = path.join(raiz, path.normalize(decodeURIComponent(q.url.split("?")[0])).replace(/^\/$/, "/index.html")); fs.readFile(a, (e, d) => { r.writeHead(e ? 404 : 200, { "Content-Type": TIPO[path.extname(a)] || "application/octet-stream" }); r.end(e ? "" : d); }); }).listen(0, "127.0.0.1");
  await espera(100); const url = "http://127.0.0.1:" + sv.address().port + "/";
  const b = await pp.launch({ args: ["--no-sandbox"] }), desc = fs.mkdtempSync(path.join(os.tmpdir(), "gnss-"));
  for (const [an, al, movil] of [[1360, 900, false], [390, 800, true]]) {
    const cx = await b.createBrowserContext(), g = await cx.newPage(), er = []; await g.setViewport({ width: an, height: al, isMobile: movil, hasTouch: movil });
    g.on("pageerror", e => er.push(e.message)); const ab = async h => { await g.goto("about:blank"); await g.goto(url + (h || "")); await espera(500); };
    const cdp = await g.createCDPSession(); await cdp.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: desc, browserContextId: cx.id });
    const txt = s => g.$eval(s, e => e.textContent), clic = async s => { await g.$eval(s, e => e.click()); await espera(350); }, elegir = async (s, v) => { await g.select(s, v); await espera(350); };
    const poner = async (s, v) => { await g.$eval(s, (e, x) => { e.value = x; e.dispatchEvent(new Event("input", { bubbles: true })); }, v); await espera(400); };
    await ab();
    bien((await txt("#v-cifras")).includes("82"), "82 estaciones en uso", await txt("#v-cifras")); bien((await txt("#v-tabla")).includes("ISPT"), "tabla");
    for (const m of ["igs", "NAW", "UIOL", "EPSUB", "PFW", "nazca", "polo"]) { await elegir("#v-marco", m); bien(!/NaN|undefined/.test(await txt("#velocidades")), "marco " + m); }
    await elegir("#v-marco", "ajuste"); bien((await txt("#v-avisos")).includes("al menos 2"), "pide estaciones"); await clic("#v-oriente"); bien(/Residuo RMS/.test(await txt("#v-cifras")), "ajusta el bloque Oriente");
    await clic("#v-chips [data-id=LORO]"); bien(!(await txt("#v-chips")).includes("LORO"), "quita una estación");
    await elegir("#v-marco", "soam"); await clic("[data-panel=strain]");
    bien((await txt("#s-cifras")).includes("41.5") && (await txt("#s-comp")).includes("−60.8"), "Cosanga y su valor publicado", await txt("#s-cifras"));
    await elegir("#s-zona", "1"); bien((await txt("#s-avisos")).includes("PSTO"), "Chingual avisa"); await elegir("#s-zona", "4"); bien((await txt("#s-cifras")).includes("33.8"), "Puná");
    bien(/dextral|sinestral/.test(await txt("#s-falla")), "tensor sobre una falla"); await elegir("#s-pesos", "sigma"); bien((await txt("#s-cifras")).includes("28.3"), "pesos por σ");
    await clic("#s-limpiar"); bien((await txt("#s-avisos")).includes("al menos 3"), "grupo vacío");
    await clic("[data-modo=tri]"); bien((await txt("#s-cifras")).includes("107"), "107 triángulos", await txt("#s-cifras")); bien(await g.$$eval("#mapa path", p => p.length) > 300, "triángulos dibujados");
    await poner("#t-lado", "20"); bien(!/NaN/.test(await txt("#strain")), "sin triángulos no falla"); await poner("#t-lado", "200");
    await clic("[data-modo=campo]"); await espera(900); for (const c of ["dil", "cort", "rot", "D", "inv2"]) { await elegir("#s-capa", c); await espera(500); bien(await g.$(".leaflet-campo-pane img") !== null && !/NaN/.test(await txt("#leyenda")), "capa " + c); }
    await g.$eval("#mapa", e => e.scrollIntoView()); const r = await g.$eval("#mapa", e => { const q = e.getBoundingClientRect(); return [q.x + q.width * 0.45, q.y + q.height * 0.45]; }); await g.mouse.click(r[0], r[1]); await espera(500); bien(/nstrain/.test(await txt(".leaflet-popup-content")), "tensor al tocar el mapa");
    for (const i of ["#i-csv", "#i-strain", "#i-geojson"]) { await clic(i); await espera(500); }
    const lee = n => fs.readFileSync(path.join(desc, n), "utf8"); bien(lee("velocidades.csv").trim().split("\n").length === 113, "CSV de velocidades"); bien(lee("strain.csv").split("\n").length > 1000 && !/NaN/.test(lee("strain.csv")), "CSV de strain"); bien(JSON.parse(lee("deformacion.geojson")).features.length > 1000, "GeoJSON");
    fs.readdirSync(desc).forEach(n => fs.unlinkSync(path.join(desc, n)));
    await clic("[data-panel=perfil]"); bien(/dextral|sinestral/.test(await txt("#f-cifras")) && (await txt("#f-graf")).includes("CAPA"), "perfil 1"); await elegir("#f-ejemplo", "2"); bien(!(await txt("#f-graf")).includes("CAPA"), "perfil 2");
    await clic("#f-trazar"); await g.$eval("#mapa", e => e.scrollIntoView()); await espera(200);
    const c = await g.$eval("#mapa", e => { const q = e.getBoundingClientRect(); return [q.x, q.y, q.width, q.height]; }); await g.mouse.click(c[0] + c[2] * 0.2, c[1] + c[3] * 0.4); await espera(450); await g.mouse.click(c[0] + c[2] * 0.72, c[1] + c[3] * 0.42); await espera(500);
    bien(await g.$eval("#f-ejemplo", e => e.value) === "" && /km, azimut/.test(await txt("#f-cifras")), "perfil trazado en el mapa", await txt("#perfil .cifras"));
    await poner("#f-corte", "0"); bien((await txt("#f-avisos")).includes("sin estaciones"), "corte en el extremo");
    await clic("[data-panel=validacion]"); bien(await g.$$eval("#val .pasa", p => p.length) === 11 && await g.$$eval("#val .nopasa", p => p.length) === 0, "validación: 11 coincidencias", await g.$$eval("#val .pasa,#val .nopasa", p => p.map(x => x.textContent)));
    await clic("[data-panel=metodologia]"); bien(await g.$$eval("#metodo .katex", p => p.length) > 25 && await g.$$eval("#metodo .katex-error", p => p.length) === 0, "ecuaciones");
    await clic("[data-panel=velocidades]"); await poner("#d-texto", "A -70 40 1 2 0.1 0.1\nB x 41 1 2 0.1 0.1"); await clic("#d-usar"); bien((await txt("#d-error")).includes("línea 2"), "datos malos", await txt("#d-error"));
    await poner("#d-texto", "<b>A</b>, -70, 40, 1, 2, 0.1, 0.1\nB -69 40 2 2 0.1 0.1\nC -69.5 41 1 3 0.2 0.1\nD -70 41 1 2.5 0.2 0.1"); await clic("#d-usar"); bien((await txt("#v-tabla")).includes("<b>A</b>"), "datos propios, sin inyectar HTML"); await clic("[data-panel=strain]"); await clic("[data-modo=tri]"); bien((await txt("#s-cifras")).includes("Triángulos2"), "triángulos propios", await txt("#s-cifras")); await clic("[data-modo=campo]"); bien(!/NaN/.test(await txt("#strain")), "campo con pocas estaciones");
    await ab(); bien((await txt("#m-nota")).includes("tus velocidades"), "recuerda los datos"); await clic("#i-borrar"); bien((await txt("#v-cifras")).includes("82"), "volver al inicio");
    await ab("#v=" + encodeURIComponent(JSON.stringify({ tab: "strain", modo: "grupo", zona: "6", pesos: "iguales" }))); bien((await txt("#s-cifras")).includes("4.2"), "enlace compartido");
    await ab("#v=" + encodeURIComponent(JSON.stringify({ tab: "x", marco: "<img>", Wt: 1e9, propios: [{ id: 5 }, 1, 2], perfil: [[1], 2], polo: ["a"] }))); bien((await g.$$eval("#v-cifras,#s-cifras", p => p.map(x => x.textContent).join(""))).length > 0, "enlace dañado no rompe la página"); await ab("#v=%7Bmal"); 
    bien(await g.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "sin desborde horizontal a " + an + " px"); bien(er.length === 0, "sin errores de JavaScript", er); await cx.close();
  }
  await b.close(); sv.close(); console.log(ok + " pruebas de interfaz bien, " + mal + " mal"); process.exit(mal ? 1 : 0);
})();
