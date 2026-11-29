"""
Convenios de conservación con comunidades → frontend/data/naturaleza/convenios.json

Fuente: Programa Nacional de Conservación de Bosques (MINAM), servicio abierto de Geobosques (ArcGIS REST, sin clave):
  Interoperabilidad/mecanismo_tdc/MapServer/1   Comunidades TDC

Son las comunidades nativas y campesinas que firmaron un convenio de Transferencias Directas Condicionadas: el Estado les
paga por hectárea de bosque que se comprometen a conservar. La capa trae el estado de cada convenio tal como lo publica el
Programa. Sólo nombres de comunidades (colectivos), nunca de personas.

    python frontend/scripts/naturaleza/convenios.py
"""
from collections import Counter

from shapely.geometry import shape

from comun import DEPARTAMENTOS, arcgis, escribir, fecha_ms, hoy

CAPA = "https://gis.bosques.gob.pe/server/rest/services/Interoperabilidad/mecanismo_tdc/MapServer/1"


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


def titulo(t: str) -> str:
    """El nombre viene en mayúsculas: se pasa a tipo título, con las partículas en minúscula."""
    chicas = {"de", "del", "la", "las", "los", "y", "el"}
    p = " ".join(str(t or "").split()).lower().split(" ")
    return " ".join(x if (i and x in chicas) else x.capitalize() for i, x in enumerate(p))


def main() -> None:
    d = arcgis(f"{CAPA}/query", {"where": "1=1", "outFields": "comunidad,categoria,iddist_sig,fecha_afil,area_compr,vig_conv,estado_con", "returnGeometry": "true", "outSR": 4326, "geometryPrecision": 4, "f": "geojson"})
    if d.get("exceededTransferLimit") or d.get("properties", {}).get("exceededTransferLimit"):
        raise SystemExit("la respuesta vino cortada: no se escribe")
    filas = []
    for f in d.get("features", []):
        p = f["properties"]
        if not f.get("geometry"):
            continue
        g = shape(f["geometry"]).buffer(0)
        if g.is_empty:
            continue
        c = g.representative_point()
        ubigeo = str(p.get("iddist_sig") or "").strip()
        ubigeo = ubigeo if len(ubigeo) == 6 and ubigeo.isdigit() and ubigeo[:2] in DEPARTAMENTOS else None
        afil = fecha_ms(p.get("fecha_afil"))
        estado = " ".join(str(p.get("estado_con") or "").split()) or "Sin estado"
        filas.append([
            titulo(p.get("comunidad")),
            "c" if "CAMPESINA" in str(p.get("categoria") or "").upper() else "n",
            ubigeo,
            int(afil[:4]) if afil else None,
            round(float(p.get("area_compr") or 0)),
            1 if str(p.get("vig_conv") or "").strip().lower() == "convenio vigente" else 0,
            estado,
            round(c.x, 3),
            round(c.y, 3),
            anillos(g, 0.003),
        ])
    if len(filas) < 200:
        raise SystemExit(f"sólo {len(filas)} convenios: no se escribe")
    filas.sort(key=lambda x: (-x[5], -x[4]))
    estados = Counter(x[6] for x in filas)
    por_region = []
    for cod, nombre in DEPARTAMENTOS.items():
        m = [x for x in filas if x[2] and x[2][:2] == cod]
        if m:
            por_region.append({"codigo": cod, "nombre": nombre, "n": len(m), "vigentes": sum(x[5] for x in m), "ha_vigentes": sum(x[4] for x in m if x[5])})
    por_region.sort(key=lambda x: -x["n"])
    ruta = escribir("convenios", {
        "consultado": hoy(),
        "fuente": {"nombre": "Programa Nacional de Conservación de Bosques (MINAM), Geobosques", "url": "https://geobosques.minam.gob.pe/"},
        "nota": "Comunidades que firmaron un convenio de Transferencias Directas Condicionadas: el Estado paga por hectárea de bosque que la comunidad se compromete a conservar. El estado de cada convenio es el que publica el Programa. Sólo nombres de comunidades.",
        "campos": ["comunidad", "tipo", "ubigeo", "anio_afiliacion", "ha_comprometidas", "vigente", "estado", "lon", "lat", "anillos"],
        "totales": {"n": len(filas), "vigentes": sum(x[5] for x in filas), "ha_vigentes": sum(x[4] for x in filas if x[5]), "ha_todas": sum(x[4] for x in filas)},
        "estados": [{"estado": e, "n": n} for e, n in estados.most_common()],
        "por_region": por_region,
        "convenios": filas,
    })
    print(ruta, len(filas), estados.most_common(), [(r["nombre"], r["n"], r["vigentes"]) for r in por_region])


if __name__ == "__main__":
    main()
