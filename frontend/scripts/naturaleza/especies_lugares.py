"""
Dónde y cuándo se ha visto cada especie → frontend/data/naturaleza/especies_lugares.json

iNaturalist (API abierta, sin clave): para cada especie de especies.json, sus observaciones confirmadas («grado de
investigación») en el Perú, hasta 400 (las más recientes). De cada una sólo se guarda el lugar, redondeado a 0,1° (unos
11 km), y el mes; nunca quién la registró. Las especies amenazadas ya llegan con el lugar difuminado por iNaturalist
(«obscured»): se cuenta cuántas, para decirlo en la ficha. Con eso se arma: en qué departamentos, en el rectángulo de qué
áreas protegidas y en qué meses del año se la ve. Un pedido por segundo.

    python frontend/scripts/naturaleza/especies_lugares.py
"""
import json
import time
from collections import Counter
from pathlib import Path

import requests
from shapely.geometry import Point, shape
from shapely.prepared import prep

RAIZ = Path(__file__).resolve().parents[2]
DATOS = RAIZ / "data" / "naturaleza"
S = requests.Session()
S.headers["User-Agent"] = "GobservaNaturaleza/0.1 (https://naturaleza.gobserva.cloud; datos abiertos)"
PERU = 7513
PAGINAS = 2


def pedir(params: dict) -> dict:
    for intento in range(4):
        r = S.get("https://api.inaturalist.org/v2/observations", params=params, timeout=60)
        if r.status_code == 429 or r.status_code >= 500:
            time.sleep(10 * (intento + 1))
            continue
        r.raise_for_status()
        return r.json()
    return {"total_results": 0, "results": []}


def main() -> None:
    esp = json.loads((DATOS / "especies.json").read_text(encoding="utf-8"))
    ids: dict[int, str] = {}
    for g in esp["grupos"]:
        for x in g["especies"]:
            ids[x["id"]] = x["cientifico"]
    for x in esp["amenazadas"] + esp["endemicas"]:
        ids[x["id"]] = x["cientifico"]

    geo = json.loads((RAIZ / "public" / "peru-departments.json").read_text(encoding="utf-8"))
    formas = [(f["properties"]["code"], shape(f["geometry"])) for f in geo["features"]]
    deps = [(c, prep(g)) for c, g in formas]
    areas = json.loads((DATOS / "anp.json").read_text(encoding="utf-8"))["areas"]
    # Las áreas, de la más chica a la más grande: un punto se anota en todas las cajas que lo contienen.
    cajas = sorted(((a["codigo"], a["bbox"]) for a in areas), key=lambda c: (c[1][2] - c[1][0]) * (c[1][3] - c[1][1]))

    destino = DATOS / "especies_lugares.json"
    hecho = json.loads(destino.read_text(encoding="utf-8"))["especies"] if destino.exists() else {}

    def guardar() -> None:
        destino.write_text(json.dumps({"consultado": time.strftime("%Y-%m-%d"), "especies": hecho}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    for k, (taxon, nombre) in enumerate(ids.items()):
        if str(taxon) in hecho:
            continue
        celdas: Counter = Counter()
        por_dep: Counter = Counter()
        por_area: Counter = Counter()
        meses = [0] * 12
        total = leidas = difusas = 0
        for pagina in range(1, PAGINAS + 1):
            j = pedir({"taxon_id": taxon, "place_id": PERU, "quality_grade": "research", "per_page": 200, "page": pagina, "order_by": "observed_on", "fields": "(location:!t,obscured:!t,observed_on:!t)"})
            total = j.get("total_results", total)
            for o in j.get("results", []):
                loc = o.get("location")
                if not loc:
                    continue
                lat, lon = (float(v) for v in loc.split(","))
                leidas += 1
                difusas += 1 if o.get("obscured") else 0
                celdas[(round(lon, 1), round(lat, 1))] += 1
                p = Point(lon, lat)
                for codigo, pol in deps:
                    if pol.contains(p):
                        por_dep[codigo] += 1
                        break
                else:
                    # En una isla o mar adentro (aves y lobos marinos): el departamento más cercano, hasta unos 30 km.
                    d, codigo = min((g.distance(p), c) for c, g in formas)
                    if d <= 0.3:
                        por_dep[codigo] += 1
                # Un lugar difuminado puede caer hasta 20 km de donde fue: no se atribuye a un área protegida.
                if not o.get("obscured"):
                    for codigo, (oe, su, es, no) in cajas:
                        if oe <= lon <= es and su <= lat <= no:
                            por_area[codigo] += 1
                f = o.get("observed_on") or ""
                if len(f) >= 7:
                    meses[int(f[5:7]) - 1] += 1
            time.sleep(1.05)
            if len(j.get("results", [])) < 200:
                break
        hecho[str(taxon)] = {
            "total": total,
            "leidas": leidas,
            "difusas": difusas,
            "celdas": [[lon, lat, n] for (lon, lat), n in celdas.most_common(160)],
            "departamentos": [[c, n] for c, n in por_dep.most_common()],
            "areas": [[c, n] for c, n in por_area.most_common(12)],
            "meses": meses,
        }
        if k % 10 == 0:
            print(k, nombre, total, leidas, len(celdas), flush=True)
            guardar()
    guardar()
    print("especies_lugares.json:", len(hecho), "especies,", destino.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
