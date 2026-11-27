"""
Las áreas naturales protegidas del Perú, con la deforestación y la minería ilegal que SERNANP registra dentro de ellas
→ frontend/data/naturaleza/anp.json (Gobserva Naturaleza).

SERNANP publica sus capas en ArcGIS (geoservicios.sernanp.gob.pe/arcgis/rest/services/servicios_ogc), abiertas y sin
clave:

  peru_sernanp_0102  las áreas establecidas: 0 de administración nacional (definitivas), 1 zonas reservadas
                     (transitorias), 2 de conservación regional, 3 de conservación privada. Un área puede venir en
                     varios polígonos con el mismo código: se juntan y se suman sus hectáreas legales.
  peru_sernanp_0304  el monitoreo de la cobertura: 0 la deforestación del año en curso (un polígono por hallazgo, con su
                     fecha de imagen y su causa), 1 la acumulada desde 2001 (un año por polígono). Cada polígono ya trae
                     el código del área (anp_codi) y su superficie en hectáreas (md_sup): las cifras salen de las
                     estadísticas del servidor, que suma por área y por año.
  peru_sernanp_0201  vigilancia y control: 1 los sitios de minería ilegal (polígonos sin código de área: se ubican por
                     el punto interior de cada uno dentro de los polígonos de las áreas).

El Sistema de Islas, Islotes y Puntas Guaneras (RN13.01 a RN13.33) es una sola reserva nacional: sale como un área.
El monitoreo de la deforestación cubre las áreas de administración nacional de la Amazonía y algunas zonas reservadas;
las regionales y privadas no tienen ese dato en SERNANP.

    python frontend/scripts/naturaleza/anp.py

Privacidad: no se guarda el titular de un área de conservación privada (suele ser una persona natural) ni el usuario
de SERNANP que registró cada hallazgo (md_editor).
"""
import re
import sys
from collections import defaultdict
from pathlib import Path

from shapely.geometry import shape
from shapely.ops import unary_union
from shapely.strtree import STRtree

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import (Departamentos, arcgis, arcgis_estadistica, arcgis_todo, escribir, espacios, fecha_ms,  # noqa: E402
                   hoy, limpio, slug)

SERVICIOS = "https://geoservicios.sernanp.gob.pe/arcgis/rest/services/servicios_ogc"
AREAS = f"{SERVICIOS}/peru_sernanp_0102/MapServer"
COBERTURA = f"{SERVICIOS}/peru_sernanp_0304/MapServer"
CONTROL = f"{SERVICIOS}/peru_sernanp_0201/MapServer"

# capa de 0102 → (ámbito, prefijo de sus campos, categoría cuando la capa no la trae)
CAPAS = {
    0: ("nacional", "anp", None),
    1: ("zona_reservada", "zr", "Zona Reservada"),
    2: ("regional", "acr", "Área de Conservación Regional"),
    3: ("privada", "acp", "Área de Conservación Privada"),
}
ORDEN_AMBITO = {"nacional": 0, "zona_reservada": 1, "regional": 2, "privada": 3}
GUANERAS = "Reserva Nacional Sistema de Islas, Islotes y Puntas Guaneras"
SIMPLIFICAR = 0.0005  # grados (unos 55 m): basta para ubicar puntos y departamentos


def codigo_sernanp(c: str) -> str:
    """El código con que SERNANP agrupa: las 22 partes de la reserva guanera (RN13.xx) son una sola área, RN13."""
    c = espacios(c).upper()
    return "RN13" if c.startswith("RN13") else c


def categoria(t: str) -> str:
    t = espacios(t)
    return {"Reserva Paisajistica": "Reserva Paisajística"}.get(t, t)


def nombre_completo(cat: str, nombre: str, ambito: str) -> str:
    """«Parque Nacional» + «del Manu». Las regionales y privadas se nombran solas («Tres Cañones»)."""
    nombre = espacios(nombre)
    if ambito in ("regional", "privada"):
        return nombre
    if nombre.lower().startswith(cat.lower()):
        return nombre
    return f"{cat} {nombre}"


def leer_areas(deps: Departamentos) -> dict[str, dict]:
    areas: dict[str, dict] = {}
    geoms: dict[str, list] = defaultdict(list)
    vistos = set()
    for capa, (ambito, pre, cat_fija) in CAPAS.items():
        filas = arcgis_todo(f"{AREAS}/{capa}", maxAllowableOffset=SIMPLIFICAR, geometryPrecision=5)
        print(f"capa {capa} ({ambito}): {len(filas)} polígonos")
        for f in filas:
            p = f["properties"]
            cod = codigo_sernanp(p[f"{pre}_codi"])
            g = shape(f["geometry"]).buffer(0) if f.get("geometry") else None
            # Algunos polígonos vienen repetidos tal cual (mismo código, misma superficie, misma forma): van una vez.
            huella = (cod, p.get(f"{pre}_suleg") or p.get("anp_suleg"), g.wkb_hex[:200] if g else None)
            if huella in vistos:
                continue
            vistos.add(huella)
            cat = cat_fija or categoria(p.get("anp_cate"))
            if cod not in areas:
                nombre = GUANERAS if cod == "RN13" else nombre_completo(cat, p[f"{pre}_nomb"], ambito)
                areas[cod] = {
                    "codigo": slug(cod),
                    "codigo_sernanp": cod,
                    "nombre": nombre,
                    "categoria": cat,
                    "ambito": ambito,
                    "hectareas": 0.0,
                    "norma": espacios(p.get(f"{pre}_balec")) or None,
                    "fecha_norma": fecha_ms(p.get(f"{pre}_felec")),
                }
                if ambito == "privada":
                    # Las áreas privadas se reconocen por un plazo: hasta cuándo vale el reconocimiento.
                    areas[cod]["vigente_hasta"] = espacios(p.get("acp_fecad")) or None
            a = areas[cod]
            a["hectareas"] += float(p.get(f"{pre}_suleg") or p.get("anp_suleg") or 0)
            if g is not None and not g.is_empty:
                geoms[cod].append(g)
    for cod, a in areas.items():
        g = unary_union(geoms[cod]) if geoms[cod] else None
        a["_geom"] = g
        if g is None:
            continue
        centro = g.centroid if g.contains(g.centroid) else g.representative_point()
        a["centro"] = [round(centro.x, 4), round(centro.y, 4)]
        w, s, e, n = g.bounds
        a["bbox"] = [round(w, 4), round(s, 4), round(e, 4), round(n, 4)]
        a["departamentos"] = [deps.nombre(c) for c in deps.de_area(g)]
        a["hectareas"] = round(a["hectareas"], 2)
    return areas


def leer_deforestacion() -> tuple[dict, dict, dict, list, str]:
    """Por área: los hallazgos del año en curso (capa 0) y las hectáreas por año desde 2001 (capa 1)."""
    stats = [("count", "objectid", "n"), ("sum", "md_sup", "ha"), ("max", "md_fecimg", "ultima")]
    anio_actual = arcgis_estadistica(f"{COBERTURA}/0", stats, "anp_codi")
    por_anio = arcgis_estadistica(f"{COBERTURA}/1", stats, "anp_codi,md_anno")
    causas_fila = arcgis_estadistica(f"{COBERTURA}/0", stats[:2], "md_causa")
    # El año de la capa 0 (la del año en curso) sale de su propia fecha más reciente.
    hasta = fecha_ms(max(f["ultima"] for f in anio_actual if f["ultima"]))
    anio = int(hasta[:4])

    actual = {codigo_sernanp(f["anp_codi"]): f for f in anio_actual if f["anp_codi"]}
    anios: dict[str, dict] = defaultdict(dict)
    ultima_hist: dict[str, int] = {}
    for f in por_anio:
        if not f["anp_codi"] or not f["md_anno"]:
            continue
        cod = codigo_sernanp(f["anp_codi"])
        anios[cod][str(f["md_anno"])] = anios[cod].get(str(f["md_anno"]), 0) + f["ha"]
        ultima_hist[cod] = max(ultima_hist.get(cod, 0), f["ultima"] or 0)
    for cod, f in actual.items():
        anios[cod][str(anio)] = anios[cod].get(str(anio), 0) + f["ha"]

    # Los nombres de las causas, del dominio de la capa.
    info = arcgis(f"{COBERTURA}/0", {})
    nombres_causa = {}
    for campo in info["fields"]:
        if campo["name"] == "md_causa" and campo.get("domain"):
            nombres_causa = {v["code"]: v["name"] for v in campo["domain"]["codedValues"]}
    causas = sorted(({"causa": nombres_causa.get(f["md_causa"], "Sin clasificar"), "poligonos": int(f["n"]),
                      "ha": round(f["ha"], 2)} for f in causas_fila), key=lambda x: -x["ha"])
    return actual, anios, ultima_hist, causas, hasta


def lugar(t) -> str | None:
    """La referencia de lugar del sitio, sin el nombre de las concesiones mineras vecinas («Frente a la Concesión X»):
    algunas llevan nombre de persona."""
    t = re.sub(r"(Concesi[oó]n)\s+[^,;/()]+", r"\1 minera", espacios(t), flags=re.I)
    return t or None


def leer_mineria(areas: dict[str, dict]) -> tuple[list[dict], dict[str, int]]:
    filas = arcgis_todo(f"{CONTROL}/1", campos="objectid,idtipact,ubiref,estado", geometryPrecision=5)
    print(f"minería ilegal: {len(filas)} sitios")
    cods = [c for c, a in areas.items() if a.get("_geom") is not None]
    # Primero las de administración nacional y las zonas reservadas (si un sitio cae en una nacional y en una privada
    # superpuesta, cuenta para la nacional).
    cods.sort(key=lambda c: ORDEN_AMBITO[areas[c]["ambito"]])
    formas = [areas[c]["_geom"] for c in cods]
    arbol = STRtree(formas)
    sitios, por_area = [], defaultdict(int)
    for f in filas:
        if not f.get("geometry"):
            continue
        p = f["properties"]
        punto = shape(f["geometry"]).representative_point()
        dentro = sorted((k for k in arbol.query(punto) if formas[k].contains(punto)))
        cod = cods[dentro[0]] if dentro else None
        if cod:
            por_area[cod] += 1
        sitios.append(limpio({
            "lon": round(punto.x, 4), "lat": round(punto.y, 4),
            "area": areas[cod]["codigo"] if cod else None,
            "tipo": espacios(p.get("idtipact")) or None,
            "estado": espacios(p.get("estado")) or None,
            "lugar": lugar(p.get("ubiref")),
        }))
    return sitios, por_area


def main():
    deps = Departamentos()
    areas = leer_areas(deps)
    actual, anios, ultima_hist, causas, hasta = leer_deforestacion()
    sitios, mineria = leer_mineria(areas)
    anio = hasta[:4]

    sin_area = [c for c in set(anios) | set(actual) if c not in areas]
    if sin_area:
        print("deforestación de códigos que ya no están entre las áreas:", sorted(sin_area))

    for cod, a in areas.items():
        f = actual.get(cod)
        serie = anios.get(cod)
        if f or serie:
            ultima = (f or {}).get("ultima") or ultima_hist.get(cod)
            a["deforestacion"] = {
                "anio": int(anio),
                "poligonos": int(f["n"]) if f else 0,
                "ha": round(f["ha"], 2) if f else 0,
                "ha_desde_2001": round(sum(serie.values()), 2) if serie else 0,
                "por_anio": {k: round(v, 2) for k, v in sorted((serie or {}).items())},
                "ultima_fecha": fecha_ms(ultima),
            }
        if mineria.get(cod):
            a["mineria_ilegal"] = mineria[cod]

    salida = []
    for a in sorted(areas.values(), key=lambda x: (ORDEN_AMBITO[x["ambito"]], x["categoria"], x["nombre"])):
        a.pop("_geom", None)
        salida.append(limpio(a))

    por_ambito = defaultdict(lambda: {"areas": 0, "hectareas": 0.0})
    for a in salida:
        por_ambito[a["ambito"]]["areas"] += 1
        por_ambito[a["ambito"]]["hectareas"] += a.get("hectareas", 0)
    serie_total: dict[str, float] = defaultdict(float)
    for cod, serie in anios.items():
        for k, v in serie.items():
            serie_total[k] += v
    totales = {
        "areas": len(salida),
        "por_ambito": {k: {"areas": v["areas"], "hectareas": round(v["hectareas"], 2)} for k, v in por_ambito.items()},
        "deforestacion": {
            "anio": int(anio),
            "poligonos": sum(int(f["n"]) for f in actual.values()),
            "ha": round(sum(f["ha"] for f in actual.values()), 2),
            "areas_con_hallazgos": len(actual),
            "areas_monitoreadas": len(anios),
            "hasta": hasta,
            "por_causa": causas,
            "por_anio": {k: round(v, 2) for k, v in sorted(serie_total.items())},
        },
        "mineria_ilegal": {
            "sitios": len(sitios),
            "dentro_de_anp": sum(mineria.values()),
            "por_estado": dict(sorted(_contar(s.get("estado") for s in sitios).items(), key=lambda x: -x[1])),
            "por_tipo": dict(sorted(_contar(s.get("tipo") for s in sitios).items(), key=lambda x: -x[1])),
        },
    }
    escribir("anp", {
        "actualizado": hasta,
        "consultado": hoy(),
        "fuente": {"nombre": "Servicio Nacional de Áreas Naturales Protegidas por el Estado (SERNANP), geoservicios",
                   "url": "https://geoservicios.sernanp.gob.pe/arcgis/rest/services/servicios_ogc"},
        "nota": ("Hectáreas: la superficie legal de cada área. Deforestación: monitoreo de SERNANP con imágenes de satélite "
                 f"(polígonos y hectáreas de {anio} hasta el {hasta}; por año desde 2001). Minería ilegal: sitios "
                 "registrados por SERNANP, ubicados dentro de un área por su posición."),
        "areas": salida,
        "mineria_ilegal": sitios,
        "totales": totales,
    })
    print(f"{len(salida)} áreas; deforestación {anio}: {totales['deforestacion']['poligonos']} polígonos, "
          f"{totales['deforestacion']['ha']} ha hasta el {hasta}; minería ilegal: {len(sitios)} sitios, "
          f"{totales['mineria_ilegal']['dentro_de_anp']} dentro de un área")


def _contar(valores) -> dict:
    c: dict = defaultdict(int)
    for v in valores:
        c[v or "Sin dato"] += 1
    return dict(c)


if __name__ == "__main__":
    main()
