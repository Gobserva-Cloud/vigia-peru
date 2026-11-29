"""
Barcos de pesca en el mar del Perú y justo afuera → frontend/data/naturaleza/mar_barcos.json

Fuente: Global Fishing Watch, API v3 (4wings/report). Licencia CC BY-NC 4.0: sólo uso no comercial, con la atribución
«Powered by Global Fishing Watch». La API pide una clave, que se lee de la variable de entorno GFW_TOKEN (está en
~/.simplia/secretos.env). La clave NUNCA va en el sitio ni en el repositorio: este script corre a mano o en una tarea
programada y deja sólo totales en el JSON.

Qué se guarda (sólo totales por bandera, año y mes; ningún barco con nombre):

  dentro   Horas de pesca aparente (AIS) dentro de las 200 millas, por bandera y año.
  franja   Lo mismo en la franja de alta mar pegada al límite (hasta FRANJA_GRADOS, unas 90 millas mar adentro), sin las
           aguas de Ecuador ni de Chile. Pescar ahí es legal: son aguas internacionales.
  radar    Detecciones por radar (Sentinel-1) de barcos que no transmitían su posición, dentro y en la franja.

Límites que la página debe decir: la «pesca aparente» la estima un modelo a partir del movimiento del barco; un barco
puede apagar su AIS; la mayor parte de la flota peruana usa otro sistema (SISESAT) y aquí se ve poco.

    set -a; . ~/.simplia/secretos.env; set +a
    python frontend/scripts/naturaleza/mar_barcos.py
"""
import os
import time
from collections import defaultdict
from datetime import date

import requests
from shapely.geometry import box, mapping, shape
from shapely.ops import unary_union

from comun import AGENTE, escribir, hoy, pedir

API = "https://gateway.api.globalfishingwatch.org/v3/4wings/report"
EEZ = "https://geo.vliz.be/geoserver/MarineRegions/wfs"
ESFUERZO = "public-global-fishing-effort:latest"
RADAR = "public-global-sar-presence:latest"
FRANJA_GRADOS = 1.5
PRIMER_ANIO = 2020


def zonas() -> tuple[dict, dict]:
    """El polígono de las 200 millas del Perú y la franja de alta mar pegada a él."""
    def eez(filtro: str):
        d = pedir(EEZ, {"service": "WFS", "version": "2.0.0", "request": "GetFeature", "typeNames": "MarineRegions:eez", "cql_filter": filtro, "outputFormat": "application/json"}).json()
        return unary_union([shape(f["geometry"]).buffer(0) for f in d["features"]])

    peru = eez("mrgid=8432")
    time.sleep(1)
    # Los vecinos (Ecuador, con Galápagos, y Chile) y las zonas en régimen conjunto: su mar no es alta mar.
    vecinos = eez("iso_ter1 IN ('ECU','CHL') OR iso_ter2 IN ('ECU','CHL','PER')")
    franja = peru.buffer(FRANJA_GRADOS).difference(peru.buffer(0.02)).difference(vecinos.buffer(0.02)).intersection(box(-95, -22, -70, 1))
    franja = unary_union([p for p in getattr(franja, "geoms", [franja]) if p.area > 0.5]).simplify(0.05)
    return mapping(peru.simplify(0.05)), mapping(franja)


def informe(token: str, geojson: dict, dataset: str, desde: str, hasta: str, temporal: str, agrupar: str | None = None, filtro: str | None = None) -> list[dict]:
    params = {"spatial-resolution": "LOW", "temporal-resolution": temporal, "datasets[0]": dataset, "date-range": f"{desde},{hasta}", "format": "JSON", "spatial-aggregation": "true"}
    if agrupar:
        params["group-by"] = agrupar
    if filtro:
        params["filters[0]"] = filtro
    for intento in range(4):
        r = requests.post(API, params=params, json={"geojson": geojson}, headers={"Authorization": f"Bearer {token}", "User-Agent": AGENTE}, timeout=300)
        if r.status_code == 200:
            entradas = r.json().get("entries") or []
            time.sleep(1.2)
            return [fila for e in entradas for filas in e.values() for fila in filas]
        if r.status_code in (429, 500, 502, 503, 524):
            time.sleep(15 * (intento + 1))
            continue
        raise SystemExit(f"Global Fishing Watch respondió {r.status_code}: {r.text[:200]}")
    raise SystemExit("Global Fishing Watch no respondió tras cuatro intentos")


def por_bandera(token: str, zona: dict, anios: list[int], fin: str) -> list[dict]:
    salida = []
    for a in anios:
        hasta = min(f"{a + 1}-01-01", fin)
        filas = informe(token, zona, ESFUERZO, f"{a}-01-01", hasta, "YEARLY", agrupar="FLAG")
        suma: dict[str, dict] = defaultdict(lambda: {"horas": 0.0, "barcos": 0})
        for f in filas:
            k = (f.get("flag") or "").strip() or "SIN"
            suma[k]["horas"] += f.get("hours") or 0
            suma[k]["barcos"] += f.get("vesselIDs") or 0
        salida.append({"anio": a, "banderas": sorted(({"bandera": k, "horas": round(v["horas"]), "barcos": v["barcos"]} for k, v in suma.items() if v["horas"] >= 1), key=lambda x: -x["horas"])})
        print(f"  {a}: {[(b['bandera'], b['horas'], b['barcos']) for b in salida[-1]['banderas'][:4]]}", flush=True)
    return salida


def mensual(token: str, zona: dict, desde: str, hasta: str) -> list[dict]:
    filas = informe(token, zona, ESFUERZO, desde, hasta, "MONTHLY", agrupar="FLAG")
    meses: dict[str, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    for f in filas:
        meses[str(f["date"])[:7]][(f.get("flag") or "").strip() or "SIN"] += f.get("hours") or 0
    return [{"mes": m, "horas": {k: round(v) for k, v in sorted(b.items(), key=lambda x: -x[1]) if v >= 1}} for m, b in sorted(meses.items())]


def celdas(token: str, zona: dict, desde: str, hasta: str) -> list[list]:
    """La pesca en el mapa: una celda de 0,1° por fila, [lon, lat, horas, grupo, barcos, bandera principal]. Los grupos:
    PER, CHN y OTR (las demás banderas juntas). Las celdas con menos de 5 horas en el año no se guardan."""
    params = {"spatial-resolution": "LOW", "temporal-resolution": "ENTIRE", "group-by": "FLAG", "datasets[0]": ESFUERZO, "date-range": f"{desde},{hasta}", "format": "JSON"}
    r_ = requests.post(API, params=params, json={"geojson": zona}, headers={"Authorization": f"Bearer {token}", "User-Agent": AGENTE}, timeout=300)
    if r_.status_code != 200:
        raise SystemExit(f"Global Fishing Watch respondió {r_.status_code} en las celdas: {r_.text[:200]}")
    time.sleep(1.2)
    suma: dict[tuple, float] = defaultdict(float)
    barcos: dict[tuple, int] = defaultdict(int)
    por_bandera: dict[tuple, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    for e in r_.json().get("entries") or []:
        for filas in e.values():
            for f in filas:
                bandera = (f.get("flag") or "").strip() or "SIN"
                grupo = bandera if bandera in ("PER", "CHN") else "OTR"
                clave = (round(f["lon"], 1), round(f["lat"], 1), grupo)
                suma[clave] += f.get("hours") or 0
                # Barcos distintos por bandera en la celda: en «otras» se suman los de cada bandera.
                barcos[clave] += f.get("vesselIDs") or 0
                por_bandera[clave][bandera] += f.get("hours") or 0
    # [lon, lat, horas, grupo, barcos, la bandera con más horas en la celda]
    return [[lon, lat, round(h), g, barcos[(lon, lat, g)], max(por_bandera[(lon, lat, g)].items(), key=lambda x: x[1])[0]] for (lon, lat, g), h in suma.items() if h >= 5]


def radar(token: str, zona: dict, anios: list[int], fin: str) -> list[dict]:
    salida = []
    for a in anios:
        filas = informe(token, zona, RADAR, f"{a}-01-01", min(f"{a + 1}-01-01", fin), "YEARLY", filtro="matched='false'")
        salida.append({"anio": a, "detecciones": sum(f.get("detections") or 0 for f in filas)})
    return salida


def main() -> None:
    token = os.environ.get("GFW_TOKEN", "").strip()
    if not token:
        raise SystemExit("Falta GFW_TOKEN en el entorno (está en ~/.simplia/secretos.env). No se escribe nada.")
    peru, franja = zonas()
    hoy_ = date.today()
    # Los datos de GFW llegan con unos días de retraso: se corta al primer día del mes en curso.
    fin = f"{hoy_.year}-{hoy_.month:02d}-01"
    anios = list(range(PRIMER_ANIO, hoy_.year + 1))
    desde_mes = f"{hoy_.year - 1}-{hoy_.month:02d}-01"  # la API da como mucho 366 días por consulta
    print("dentro de las 200 millas")
    dentro = por_bandera(token, peru, anios, fin)
    print("franja de alta mar")
    afuera = por_bandera(token, franja, anios, fin)
    datos = {
        "consultado": hoy(),
        "hasta": fin,
        "fuente": {"nombre": "Global Fishing Watch, esfuerzo pesquero aparente (AIS) y detecciones por radar; CC BY-NC 4.0", "url": "https://globalfishingwatch.org"},
        "atribucion": "Powered by Global Fishing Watch",
        "nota": "Horas de pesca aparente: las estima un modelo a partir de cómo se mueve cada barco que transmite su posición (AIS). Sólo totales por bandera; ningún barco con nombre. El último año va hasta la fecha de corte.",
        "franja_millas": round(FRANJA_GRADOS * 60),
        "dentro": dentro,
        "franja": afuera,
        "franja_mensual": mensual(token, franja, desde_mes, fin),
        "celdas": {"desde": desde_mes, "hasta": fin, "grados": 0.1, "filas": celdas(token, peru, desde_mes, fin) + celdas(token, franja, desde_mes, fin)},
        "radar": {"dentro": radar(token, peru, anios[-4:], fin), "franja": radar(token, franja, anios[-4:], fin)},
    }
    if not any(a["banderas"] for a in datos["franja"]):
        raise SystemExit("la franja salió vacía: no se escribe")
    ruta = escribir("mar_barcos", datos)
    print(ruta, "radar:", datos["radar"])


if __name__ == "__main__":
    main()
