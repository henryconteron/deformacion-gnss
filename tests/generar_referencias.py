"""Valores de referencia calculados con librerías ajenas a esta herramienta.

- ObsPy (array_rotation_strain, Spudich y Fletcher): deformación y giro uniformes sin pesos.
- NumPy (lstsq): mínimos cuadrados con pesos 1/sigma^2 y su covarianza.
- SciPy (Delaunay, Qhull): triangulación.
- PROJ (pyproj): coordenadas locales (acimutal equidistante sobre WGS84).

pip install numpy scipy obspy pyproj
python3 tests/generar_referencias.py
"""
import csv, json, os
import numpy as np
from pyproj import Proj
from scipy.spatial import Delaunay
from obspy.signal.array_analysis import array_rotation_strain

AQUI = os.path.dirname(os.path.abspath(__file__))
D = {}
with open(os.path.join(AQUI, "..", "data", "velocidades_tamay2021.csv")) as f:
    for r in csv.DictReader(f):
        D[r["estacion"]] = [float(r[k]) for k in ("lon", "lat", "vrE", "vrN", "sE", "sN")]
pub = json.load(open(os.path.join(AQUI, "..", "data", "publicados.json")))
rng = np.random.default_rng(7)
nombres = sorted(D)

grupos = []
for z in pub["vaca2019"]["zonas"]:
    g = [pub["sustituciones"].get(e, e) for e in z["est"]]
    g = [e for e in g if e in D]
    if len(g) >= 3:
        grupos.append(g)
buenas = [e for e in nombres if D[e][4] <= 3]
while len(grupos) < 40:                      # grupos vecinos al azar
    c = D[buenas[rng.integers(len(buenas))]]
    k = int(rng.integers(3, 13))
    d = sorted(buenas, key=lambda e: (D[e][0] - c[0]) ** 2 + (D[e][1] - c[1]) ** 2)
    g = sorted(d[:k * 2:2])
    A = np.array([D[e][:2] for e in g]); A = A - A.mean(0)
    s = np.linalg.svd(A, compute_uv=False)
    if s[1] > 0.25 * s[0]:
        grupos.append(g)

sal = {"grupos": [], "versiones": {"numpy": np.__version__}}
for g in grupos:
    P = np.array([D[e] for e in g]); n = len(g)
    p = Proj(proj="aeqd", lon_0=P[:, 0].mean(), lat_0=P[:, 1].mean(), ellps="WGS84", units="km")
    x, y = p(P[:, 0], P[:, 1]); x, y = np.array(x), np.array(y)
    xyz = np.c_[x, y, np.zeros(n)]
    # ObsPy resuelve también derivadas verticales con superficie libre; con u3 = 0 las horizontales no cambian.
    o = array_rotation_strain(np.arange(n), np.array([P[:, 2], P[:, 2]]), np.array([P[:, 3], P[:, 3]]),
                              np.zeros((2, n)), 1.73, 1.0, xyz, 1.0)
    e = o["ts_e"][0] * 1000
    A = np.zeros((2 * n, 6)); A[:n, 0] = 1; A[:n, 1] = x; A[:n, 2] = y; A[n:, 3] = 1; A[n:, 4] = x; A[n:, 5] = y
    d = np.r_[P[:, 2], P[:, 3]]; s = np.r_[P[:, 4], P[:, 5]]
    m, *_ = np.linalg.lstsq(A / s[:, None], d / s, rcond=None)
    C = np.linalg.pinv((A / s[:, None]).T @ (A / s[:, None]))
    J = np.array([[0, 1, 0, 0, 0, 0], [0, 0, 0, 0, 0, 1], [0, 0, .5, 0, .5, 0], [0, 0, -.5, 0, .5, 0]])
    chi2 = float((((d - A @ m) / s) ** 2).sum())
    sal["grupos"].append({"est": g, "obspy": [e[0, 0], e[1, 1], e[0, 1], float(o["ts_w3"][0]) * 1000 if "ts_w3" in o else None],
                          "pesos": (J @ m * 1000).tolist(), "sigma": (np.sqrt(np.diag(J @ C @ J.T)) * 1000).tolist(), "chi2": chi2})

P = np.array([D[e][:2] for e in nombres])
p = Proj(proj="aeqd", lon_0=P[:, 0].mean(), lat_0=P[:, 1].mean(), ellps="WGS84", units="km")
xy = np.c_[p(P[:, 0], P[:, 1])]
sal["delaunay"] = {"est": nombres, "xy": xy.tolist(), "tri": sorted(sorted(map(int, t)) for t in Delaunay(xy).simplices)}
q = rng.random((300, 2)) * 100
sal["delaunay2"] = {"xy": q.tolist(), "tri": sorted(sorted(map(int, t)) for t in Delaunay(q).simplices)}
json.dump(sal, open(os.path.join(AQUI, "referencias.json"), "w"), default=float)
print(len(sal["grupos"]), "grupos;", len(sal["delaunay"]["tri"]), "triángulos")
