"""
Concesiones mineras sobre áreas protegidas → frontend/data/naturaleza/mineria_catastro_anp.json

Cruza el catastro minero del INGEMMET (GEOCATMIN) con los límites de las áreas protegidas que el sitio ya tiene
(anp_poligonos.json, del SERNANP, simplificados a unos 220 m).

Del catastro sólo se piden el identificador, el estado y la geometría: nunca el titular ni el nombre de la concesión.
Se publican conteos y hectáreas por área protegida, sin nombres.

Una concesión cuenta como superpuesta si al menos la cuarta parte de ella, o 100 hectáreas, cae dentro del área: menos que
eso puede ser el borde simplificado. Una concesión sobre un área protegida no es por sí sola una falta: puede ser anterior
a la creación del área, y la categoría del área decide qué se permite.

    python frontend/scripts/naturaleza/mineria_catastro_anp.py
"""
import json
import math
import subprocess
import time
from urllib.parse import urlencode

from shapely.geometry import Polygon, shape
from shapely.ops import unary_union

from comun import AGENTE, DATOS, escribir, hoy

CAPA = "https://geocatmin.ingemmet.gob.pe/arcgis/rest/services/SERV_CATASTRO_MINERO_WGS84/MapServer/0"
VIGENTES = "LEYENDA IN ('TITULADO','TRAMITE')"


def arcgis(params: dict) -> dict:
    """Con curl y no con requests: el servidor no envía su certificado intermedio y curl lo completa sin dejar de verificar."""
    datos = urlencode({**params, "f": params.get("f", "json")})
    for intento in range(3):
        r = subprocess.run(["curl", "-s", "--fail", "-m", "180", "-A", AGENTE, "-X", "POST", "-d", datos, f"{CAPA}/query"], capture_output=True, check=False)
        if r.returncode == 0:
            d = json.loads(r.stdout.decode("utf-8"))
            if "error" not in d:
                return d
        time.sleep(4 * (intento + 1))
    raise SystemExit("INGEMMET no respondió")


def hectareas(g) -> float:
    """El área en hectáreas de una forma en grados, con la escala de su latitud (suficiente para áreas de este tamaño)."""
    if g.is_empty:
        return 0.0
    return g.area * 111.32 * 110.57 * math.cos(math.radians(g.centroid.y)) * 100


def main() -> None:
    anp = json.loads((DATOS / "anp.json").read_text(encoding="utf-8"))
    limites = json.loads((DATOS / "anp_poligonos.json").read_text(encoding="utf-8"))["areas"]
    salida = []
    vistas: dict[int, tuple[str, object]] = {}
    for a in anp["areas"]:
        pols = [Polygon(list(zip(r[0][0::2], r[0][1::2]))) for r in limites.get(a["codigo"], []) if len(r[0]) >= 8]
        if not pols:
            continue
        area = unary_union([p.buffer(0) for p in pols])
        o, s, e, n = area.bounds
        ids = arcgis({"where": VIGENTES, "geometry": f"{o},{s},{e},{n}", "geometryType": "esriGeometryEnvelope", "inSR": 4326, "spatialRel": "esriSpatialRelIntersects", "returnIdsOnly": "true"}).get("objectIds") or []
        faltan = [i for i in ids if i not in vistas]
        for k in range(0, len(faltan), 150):
            d = arcgis({"objectIds": ",".join(map(str, faltan[k:k + 150])), "outFields": "OBJECTID,LEYENDA", "returnGeometry": "true", "outSR": 4326, "geometryPrecision": 4, "f": "geojson"})
            for f in d.get("features", []):
                if f.get("geometry"):
                    vistas[f["properties"]["OBJECTID"]] = (str(f["properties"].get("LEYENDA") or "").upper(), shape(f["geometry"]).buffer(0))
            time.sleep(0.3)
        tit, tra, partes = 0, 0, []
        for i in ids:
            if i not in vistas:
                continue
            estado, g = vistas[i]
            if not g.intersects(area):
                continue
            parte = g.intersection(area)
            ha = hectareas(parte)
            if ha < 100 and (g.area == 0 or parte.area / g.area < 0.25):
                continue
            partes.append(parte)
            if estado == "TITULADO":
                tit += 1
            else:
                tra += 1
        if tit + tra:
            cubierto = hectareas(unary_union(partes))
            total = hectareas(area)
            salida.append({"codigo": a["codigo"], "nombre": a["nombre"], "categoria": a.get("categoria"), "tituladas": tit, "en_tramite": tra, "ha": round(cubierto), "pct": round(100 * cubierto / total, 1) if total else 0})
        print(a["codigo"], a["nombre"], len(ids), tit, tra, flush=True)
        time.sleep(0.3)
    if len(vistas) < 50:
        raise SystemExit("casi no hubo concesiones cerca de áreas protegidas: algo falló, no se escribe")
    salida.sort(key=lambda x: -x["ha"])
    escribir("mineria_catastro_anp", {
        "consultado": hoy(),
        "fuente": {"nombre": "INGEMMET, catastro minero (GEOCATMIN), cruzado con los límites del SERNANP", "url": "https://geocatmin.ingemmet.gob.pe/geocatmin/"},
        "nota": "Concesiones tituladas y petitorios en trámite que caen dentro de cada área protegida. Cuenta una concesión si al menos la cuarta parte de ella, o 100 hectáreas, está dentro. No incluye las zonas de amortiguamiento. Una concesión sobre un área no es por sí sola una falta: puede ser anterior a la creación del área, y su categoría decide qué se permite. Sin nombres de titulares.",
        "totales": {"areas": len(salida), "tituladas": sum(x["tituladas"] for x in salida), "en_tramite": sum(x["en_tramite"] for x in salida), "ha": sum(x["ha"] for x in salida)},
        "areas": salida,
    })
    print(len(salida), "áreas con concesiones;", [(x["nombre"], x["tituladas"], x["en_tramite"], x["ha"], x["pct"]) for x in salida[:10]])


if __name__ == "__main__":
    main()
