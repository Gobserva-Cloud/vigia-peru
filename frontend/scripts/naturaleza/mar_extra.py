"""
Más del mar con la misma API → frontend/data/naturaleza/mar_extra.json (Gobserva Naturaleza).

Fuente: Global Fishing Watch, API v3 (CC BY-NC 4.0, «Powered by Global Fishing Watch»). La clave se lee de GFW_TOKEN y
nunca sale de este script. De los últimos doce meses:

  celdas_mes     la pesca de cada cuadro del mapa mes a mes, para ver cómo se mueve la flota en el año;
  radar_celdas   dónde el radar vio barcos que no transmitían su posición, dentro de las 200 millas;
  dentro_mensual las horas de pesca dentro de las 200 millas, por mes y bandera;
  radar_mensual  cuántas veces por mes el radar vio un barco sin señal dentro de las 200 millas;
  artes          las horas de pesca por arte (cerco, potera, palangre…), dentro y en la franja de afuera.

Sólo sumas por cuadro, bandera o arte: ningún barco con nombre.

    set -a; . ~/.simplia/secretos.env; set +a
    python frontend/scripts/naturaleza/mar_extra.py
"""
import os
import time
from collections import defaultdict
from datetime import date

import requests

from comun import AGENTE, escribir, hoy
from mar_barcos import API, ESFUERZO, FRANJA_GRADOS, RADAR, informe, mensual, zonas
from mar_barcos_detalle import ARTES


def crudo(token: str, zona: dict, params: dict) -> list[dict]:
    r = requests.post(API, params={"format": "JSON", **params}, json={"geojson": zona}, headers={"Authorization": f"Bearer {token}", "User-Agent": AGENTE}, timeout=300)
    if r.status_code != 200:
        raise SystemExit(f"Global Fishing Watch respondió {r.status_code}: {r.text[:200]}")
    time.sleep(1.5)
    return [f for e in r.json().get("entries") or [] for filas in e.values() for f in (filas or [])]


def celdas_mes(token: str, zonas_: list[dict], desde: str, hasta: str) -> dict:
    """Cada cuadro de 0,1° con sus horas de pesca de cada mes: [lon, lat, grupo, h_mes1 … h_mes12]. Los grupos son los del
    mapa: PER, CHN y OTR. Sólo los cuadros con 5 horas o más en el año."""
    suma: dict[tuple, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    meses: set[str] = set()
    for zona in zonas_:
        for f in crudo(token, zona, {"spatial-resolution": "LOW", "temporal-resolution": "MONTHLY", "group-by": "FLAG", "datasets[0]": ESFUERZO, "date-range": f"{desde},{hasta}"}):
            bandera = (f.get("flag") or "").strip()
            grupo = bandera if bandera in ("PER", "CHN") else "OTR"
            mes = str(f.get("date") or "")[:7]
            if not mes:
                continue
            meses.add(mes)
            suma[(round(f["lon"], 1), round(f["lat"], 1), grupo)][mes] += f.get("hours") or 0
    orden = sorted(meses)
    filas = [[lon, lat, g, *[round(h.get(m, 0)) for m in orden]] for (lon, lat, g), h in suma.items() if sum(h.values()) >= 5]
    return {"meses": orden, "grados": 0.1, "filas": filas}


def radar_celdas(token: str, zona: dict, desde: str, hasta: str) -> list[list]:
    """Dónde el radar vio barcos sin señal: [lon, lat, detecciones] por cuadro de 0,1°."""
    suma: dict[tuple, int] = defaultdict(int)
    for f in crudo(token, zona, {"spatial-resolution": "LOW", "temporal-resolution": "ENTIRE", "datasets[0]": RADAR, "date-range": f"{desde},{hasta}", "filters[0]": "matched='false'"}):
        suma[(round(f["lon"], 1), round(f["lat"], 1))] += f.get("detections") or 0
    return [[lon, lat, n] for (lon, lat), n in suma.items() if n > 0]


def artes(token: str, zona: dict, desde: str, hasta: str) -> list[dict]:
    suma: dict[str, dict] = defaultdict(lambda: {"horas": 0.0, "barcos": 0})
    for f in informe(token, zona, ESFUERZO, desde, hasta, "ENTIRE", agrupar="GEARTYPE"):
        crudo_ = str(f.get("geartype") or "").upper()
        nombre = ARTES.get(crudo_, crudo_.replace("_", " ").capitalize() or "Pesca, sin arte identificado")
        suma[nombre]["horas"] += f.get("hours") or 0
        suma[nombre]["barcos"] += f.get("vesselIDs") or 0
    return sorted(({"arte": k, "horas": round(v["horas"]), "barcos": v["barcos"]} for k, v in suma.items() if v["horas"] >= 1), key=lambda x: -x["horas"])


def radar_mensual(token: str, zona: dict, desde: str, hasta: str) -> list[dict]:
    """Cuántas veces por mes el radar vio un barco sin señal dentro de las 200 millas."""
    suma: dict[str, int] = defaultdict(int)
    for f in informe(token, zona, RADAR, desde, hasta, "MONTHLY", filtro="matched='false'"):
        mes = str(f.get("date") or "")[:7]
        if mes:
            suma[mes] += f.get("detections") or 0
    return [{"mes": m, "detecciones": n} for m, n in sorted(suma.items())]


def main() -> None:
    token = os.environ.get("GFW_TOKEN", "").strip()
    if not token:
        raise SystemExit("Falta GFW_TOKEN en el entorno (está en ~/.simplia/secretos.env). No se escribe nada.")
    peru, franja = zonas()
    h = date.today()
    fin = f"{h.year}-{h.month:02d}-01"
    desde = f"{h.year - 1}-{h.month:02d}-01"
    print("celdas por mes", flush=True)
    cm = celdas_mes(token, [peru, franja], desde, fin)
    print(len(cm["filas"]), "cuadros,", len(cm["meses"]), "meses; radar", flush=True)
    rc = radar_celdas(token, peru, desde, fin)
    print(len(rc), "cuadros con barcos sin señal; meses y artes", flush=True)
    datos = {
        "consultado": hoy(),
        "desde": desde,
        "hasta": fin,
        "fuente": {"nombre": "Global Fishing Watch, esfuerzo pesquero aparente (AIS) y detecciones por radar; CC BY-NC 4.0", "url": "https://globalfishingwatch.org"},
        "atribucion": "Powered by Global Fishing Watch",
        "nota": "Sumas por cuadro, bandera o arte de pesca; ningún barco con nombre. El radar (Sentinel-1) mira sobre todo cerca de la costa: lejos de ella no ver nada no es que no haya barcos.",
        "franja_millas": round(FRANJA_GRADOS * 60),
        "celdas_mes": cm,
        "radar_celdas": rc,
        "dentro_mensual": mensual(token, peru, desde, fin),
        "radar_mensual": radar_mensual(token, peru, desde, fin),
        "artes": {"dentro": artes(token, peru, desde, fin), "franja": artes(token, franja, desde, fin)},
    }
    if not cm["filas"]:
        raise SystemExit("las celdas por mes salieron vacías: no se escribe")
    escribir("mar_extra", datos)


if __name__ == "__main__":
    main()
