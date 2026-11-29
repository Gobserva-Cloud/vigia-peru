"""
Concesiones forestales → frontend/data/naturaleza/concesiones.json

Fuente: SERFOR, servicio abierto de su geoportal (ArcGIS REST, sin clave):
  Servicios_OGC/Modalidad_Acceso/MapServer/6   Concesiones_Forestales

El tipo de concesión sale de la leyenda del propio servicio (campo TIPCON). El servicio no publica el significado de sus
otros códigos (situación, estado), así que no se usan. Esta versión de la capa no trae titular: no hay nombres de personas
ni de empresas, sólo el código del contrato. El campo de observaciones no se guarda.

De cada concesión se calcula lo que el sitio ya sabe que cae adentro: comunidades con su centro dentro, áreas protegidas
que se superponen y focos de calor de 7 días. Una concesión es un derecho otorgado por el Estado: el cruce dice dónde
coinciden, no que haya una falta.

    python frontend/scripts/naturaleza/concesiones.py
"""
import json

from shapely.geometry import Point, Polygon, shape
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely.strtree import STRtree

from comun import DATOS, DEPARTAMENTOS, arcgis, escribir, fecha_ms, hoy

CAPA = "https://geo.serfor.gob.pe/geoservicios/rest/services/Servicios_OGC/Modalidad_Acceso/MapServer/6"

# La leyenda del servicio. La clave corta es la que viaja al mapa.
TIPOS = {
    80204: ("m", "Fines maderables"),
    80203: ("p", "Productos diferentes a la madera"),
    80201: ("c", "Conservación"),
    80202: ("e", "Ecoturismo"),
    80206: ("r", "Forestación o reforestación"),
    80205: ("l", "Plantaciones forestales"),
}


def anillos(g, tolerancia: float) -> list[list[float]]:
    s = g.simplify(tolerancia, preserve_topology=True)
    salida = []
    for pol in getattr(s, "geoms", [s]):
        if pol.geom_type != "Polygon" or pol.is_empty:
            continue
        plano: list[float] = []
        for x, y, *_ in pol.exterior.coords:
            plano += [round(x, 3), round(y, 3)]
        if len(plano) >= 8:
            salida.append(plano)
    return salida


def main() -> None:
    territorios = json.loads((DATOS / "territorios.json").read_text(encoding="utf-8"))
    anp = json.loads((DATOS / "anp.json").read_text(encoding="utf-8"))
    limites = json.loads((DATOS / "anp_poligonos.json").read_text(encoding="utf-8"))["areas"]
    incendios = json.loads((DATOS / "incendios.json").read_text(encoding="utf-8"))
    comunidades = [Point(c[6], c[7]) for c in territorios["comunidades"]]
    arbol_com = STRtree(comunidades)
    focos = [Point(f["lon"], f["lat"]) for f in incendios["focos_7d"]]
    arbol_focos = STRtree(focos)
    areas = []
    for a in anp["areas"]:
        pols = [Polygon(list(zip(r[0][0::2], r[0][1::2]))) for r in limites.get(a["codigo"], []) if len(r[0]) >= 8]
        if pols:
            areas.append((a["codigo"], a["nombre"], unary_union([p.buffer(0) for p in pols])))
    arbol_areas = STRtree([g for _, _, g in areas])

    d = arcgis(f"{CAPA}/query", {"where": "1=1", "outFields": "OBJECTID,TIPCON,CONTRA,SUPSIG,NOMDEP,FECINI,FECTER", "returnGeometry": "true", "outSR": 4326, "geometryPrecision": 4, "f": "geojson"})
    if d.get("exceededTransferLimit") or d.get("properties", {}).get("exceededTransferLimit"):
        raise SystemExit("SERFOR cortó la respuesta: no se escribe")
    filas = []
    sin_tipo = 0
    for f in d.get("features", []):
        p = f["properties"]
        if not f.get("geometry") or p.get("TIPCON") not in TIPOS:
            sin_tipo += 1
            continue
        g = shape(f["geometry"]).buffer(0)
        if g.is_empty:
            continue
        dentro = prep(g)
        cruzadas = []
        for k in arbol_areas.query(g):
            parte = areas[k][2].intersection(g).area
            # Desde el 1 % de la concesión o del área: menos que eso suele ser un borde mal calzado.
            if parte > 0.01 * min(g.area, areas[k][2].area):
                cruzadas.append(areas[k][0])
        c = g.representative_point()
        dep = str(p.get("NOMDEP") or "").zfill(2)
        ini, fin = fecha_ms(p.get("FECINI")), fecha_ms(p.get("FECTER"))
        filas.append([
            p["OBJECTID"],
            TIPOS[p["TIPCON"]][0],
            " ".join(str(p.get("CONTRA") or "").split()) or None,
            dep if dep in DEPARTAMENTOS else None,
            round(float(p.get("SUPSIG") or 0)),
            int(ini[:4]) if ini else None,
            int(fin[:4]) if fin else None,
            round(c.x, 3),
            round(c.y, 3),
            sum(1 for k in arbol_com.query(g) if dentro.contains(comunidades[k])),
            cruzadas,
            sum(1 for k in arbol_focos.query(g) if dentro.contains(focos[k])),
            anillos(g, 0.002),
        ])
    if len(filas) < 1000:
        raise SystemExit(f"sólo {len(filas)} concesiones: no se escribe")
    filas.sort(key=lambda x: -x[4])

    por_tipo = []
    for clave, nombre in TIPOS.values():
        m = [x for x in filas if x[1] == clave]
        por_tipo.append({"clave": clave, "nombre": nombre, "n": len(m), "ha": sum(x[4] for x in m), "con_areas": sum(1 for x in m if x[10]), "con_comunidades": sum(1 for x in m if x[9])})
    por_tipo.sort(key=lambda x: -x["ha"])
    por_region = []
    for cod, nombre in DEPARTAMENTOS.items():
        m = [x for x in filas if x[3] == cod]
        if m:
            por_region.append({"codigo": cod, "nombre": nombre, "n": len(m), "ha": sum(x[4] for x in m), "maderables": sum(1 for x in m if x[1] == "m"), "conservacion": sum(1 for x in m if x[1] == "c")})
    por_region.sort(key=lambda x: -x["ha"])
    nombres = {c: n for c, n, _ in areas}
    areas_tocadas: dict[str, int] = {}
    for x in filas:
        for c in x[10]:
            areas_tocadas[c] = areas_tocadas.get(c, 0) + 1

    ruta = escribir("concesiones", {
        "consultado": hoy(),
        "fuente": {"nombre": "SERFOR, geoportal: concesiones forestales", "url": "https://geo.serfor.gob.pe/geoserfor/"},
        "nota": "Una concesión es un derecho que el Estado da sobre un bosque público, para sacar madera u otros productos, para conservarlo o para turismo. El registro no publica aquí al titular. El cruce cuenta las comunidades cuyo centro cae adentro y las áreas protegidas que se superponen; dice dónde coinciden, no que haya una falta.",
        "campos": ["id", "tipo", "contrato", "departamento", "ha", "inicio", "fin", "lon", "lat", "comunidades", "areas", "focos", "anillos"],
        "totales": {
            "n": len(filas),
            "ha": sum(x[4] for x in filas),
            "con_areas": sum(1 for x in filas if x[10]),
            "con_comunidades": sum(1 for x in filas if x[9]),
            "comunidades": sum(x[9] for x in filas),
            "con_focos": sum(1 for x in filas if x[11]),
            "sin_tipo": sin_tipo,
        },
        "por_tipo": por_tipo,
        "por_region": por_region,
        "areas": [{"codigo": c, "nombre": nombres[c], "n": n} for c, n in sorted(areas_tocadas.items(), key=lambda kv: -kv[1])],
        "concesiones": filas,
    })
    print(ruta, len(filas), "concesiones;", sin_tipo, "sin tipo;", [(t["nombre"], t["n"], t["ha"], t["con_areas"], t["con_comunidades"]) for t in por_tipo])
    print("regiones:", [(r["nombre"], r["n"], r["ha"]) for r in por_region[:6]], "áreas:", [(a["nombre"], a["n"]) for a in ruta and sorted(({"nombre": nombres[c], "n": n} for c, n in areas_tocadas.items()), key=lambda a: -a["n"])[:8]])


if __name__ == "__main__":
    main()
