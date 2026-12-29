/* Genera js/datos.js a partir de data/, para que la página funcione también al
   abrir index.html sin servidor. Uso: node tools/empaquetar.js */
const fs = require("fs"), path = require("path"), d = path.join(__dirname, "..", "data");
const csv = fs.readFileSync(path.join(d, "velocidades_tamay2021.csv"), "utf8").trim().split("\n").slice(1).map(l => {
  const c = l.split(","); return [c[0]].concat(c.slice(1).map(Number));
});
const pub = JSON.parse(fs.readFileSync(path.join(d, "publicados.json"), "utf8"));
const fallas = JSON.parse(fs.readFileSync(path.join(d, "fallas_gem_ecuador.geojson"), "utf8"));
const out = `/* Generado por tools/empaquetar.js desde data/. No editar a mano. */
(function (root) {
  "use strict";
  var D = {
    tamay: ${JSON.stringify(csv)}.map(function (r) { return { id: r[0], lat: r[1], lon: r[2], ve: r[3], vn: r[4], se: r[5], sn: r[6], vre: r[7], vrn: r[8] }; }),
    pub: ${JSON.stringify(pub)},
    fallas: ${JSON.stringify(fallas)}
  };
  if (typeof module !== "undefined" && module.exports) module.exports = D; else root.DATOS = D;
})(this);
`;
fs.writeFileSync(path.join(__dirname, "..", "js", "datos.js"), out);
