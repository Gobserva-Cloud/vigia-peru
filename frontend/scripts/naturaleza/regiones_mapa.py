"""
El mapa de departamentos de las fichas por región → frontend/data/naturaleza/regiones_mapa.json

Cada departamento (public/peru-departments.json) como un camino SVG simplificado, en la misma proyección que la silueta del
país (silueta.json: oeste, norte y escala), con su centro para la etiqueta.

    python frontend/scripts/naturaleza/regiones_mapa.py
"""
import json
from pathlib import Path

from shapely.geometry import shape

RAIZ = Path(__file__).resolve().parents[2]
DATOS = RAIZ / "data" / "naturaleza"


def main() -> None:
    sil = json.loads((DATOS / "silueta.json").read_text(encoding="utf-8"))
    o, n, e = sil["oeste"], sil["norte"], sil["escala"]
    geo = json.loads((RAIZ / "public" / "peru-departments.json").read_text(encoding="utf-8"))
    salida = {}
    for f in geo["features"]:
        g = shape(f["geometry"]).simplify(0.035)
        partes = []
        for pol in getattr(g, "geoms", [g]):
            if pol.area < 0.01:
                continue
            partes.append("M" + " L".join(f"{(x - o) * e:.1f} {(n - y) * e:.1f}" for x, y in pol.exterior.coords) + "Z")
        c = g.representative_point()
        b = g.bounds
        salida[f["properties"]["code"]] = {"camino": " ".join(partes), "centro": [round((c.x - o) * e, 1), round((n - c.y) * e, 1)], "caja": [round(v, 3) for v in b]}
    (DATOS / "regiones_mapa.json").write_text(json.dumps({"ancho": sil["ancho"], "alto": sil["alto"], "regiones": salida}, separators=(",", ":")), encoding="utf-8")
    print("regiones_mapa.json:", len(salida), "departamentos,", (DATOS / "regiones_mapa.json").stat().st_size, "bytes")


if __name__ == "__main__":
    main()
