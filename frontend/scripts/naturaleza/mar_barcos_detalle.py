"""
Los barcos de pesca, uno por uno → frontend/data/naturaleza/mar_barcos_detalle.json

Fuente: Global Fishing Watch, API v3 (4wings/report agrupado por barco). Licencia CC BY-NC 4.0, atribución «Powered by
Global Fishing Watch». La clave se lee de GFW_TOKEN y nunca sale de este script.

Responde a «¿entran al mar peruano?»: la lista de los barcos que pescaron DENTRO de las 200 millas en los últimos doce
meses según su señal AIS, y la de los que más pescaron en la franja de alta mar pegada al límite.

De cada barco se guarda lo que identifica a la nave, que es dato público del registro marítimo: su nombre, su bandera, su
arte de pesca, sus horas, y la primera y la última vez que se le vio pescando en la zona. NO se guarda nada del armador ni
del dueño. El nombre de un barco no es el de una persona aunque a veces lo parezca: es el de la nave.

Límites que la página dice: la «pesca aparente» la estima un modelo por el movimiento; un barco puede apagar su AIS; la
bandera es la que el barco transmite (algunos barcos peruanos transmiten un código mal puesto y salen con otra bandera).

    set -a; . ~/.simplia/secretos.env; set +a
    python frontend/scripts/naturaleza/mar_barcos_detalle.py
"""
import os
from collections import Counter
from datetime import date

from comun import escribir, hoy
from mar_barcos import ESFUERZO, FRANJA_GRADOS, informe, zonas

ARTES = {
    "FISHING": "Pesca, sin arte identificado",
    "PURSE_SEINES": "Cerco",
    "TUNA_PURSE_SEINES": "Cerco atunero",
    "OTHER_PURSE_SEINES": "Cerco",
    "SEINERS": "Cerco",
    "OTHER_SEINES": "Cerco",
    "DRIFTING_LONGLINES": "Palangre de deriva",
    "SET_LONGLINES": "Palangre de fondo",
    "SQUID_JIGGER": "Potera (calamar gigante o pota)",
    "TRAWLERS": "Arrastre",
    "FIXED_GEAR": "Arte fijo",
    "SET_GILLNETS": "Red de enmalle",
    "POLE_AND_LINE": "Caña",
    "TROLLERS": "Curricán",
    "POTS_AND_TRAPS": "Nasas y trampas",
    "DREDGE_FISHING": "Draga",
}


def barcos(filas: list[dict]) -> list[list]:
    """Una fila por barco: [nombre, bandera, arte, horas, primera vez, última vez, mmsi]. Se suman los tramos del mismo barco."""
    suma: dict[str, dict] = {}
    for f in filas:
        clave = f.get("vesselId") or f.get("mmsi") or f.get("shipName")
        if not clave:
            continue
        b = suma.setdefault(clave, {"nombre": " ".join(str(f.get("shipName") or "").split()) or None, "bandera": (f.get("flag") or "").strip() or None, "arte": f.get("geartype") or None, "horas": 0.0, "desde": None, "hasta": None, "mmsi": str(f.get("mmsi") or "") or None})
        b["horas"] += f.get("hours") or 0
        for campo, valor, mejor in (("desde", f.get("entryTimestamp"), min), ("hasta", f.get("exitTimestamp"), max)):
            v = str(valor or "")[:10] or None
            if v:
                b[campo] = v if not b[campo] else mejor(b[campo], v)
    lista = [[b["nombre"], b["bandera"], ARTES.get(b["arte"] or "", b["arte"]), round(b["horas"]), b["desde"], b["hasta"], b["mmsi"]] for b in suma.values() if b["horas"] >= 1]
    lista.sort(key=lambda x: -x[3])
    return lista


def por_bandera(lista: list[list]) -> list[dict]:
    n, h = Counter(), Counter()
    for b in lista:
        k = b[1] or "SIN"
        n[k] += 1
        h[k] += b[3]
    return [{"bandera": k, "barcos": n[k], "horas": h[k]} for k, _ in h.most_common()]


def main() -> None:
    token = os.environ.get("GFW_TOKEN", "").strip()
    if not token:
        raise SystemExit("Falta GFW_TOKEN en el entorno (está en ~/.simplia/secretos.env). No se escribe nada.")
    peru, franja = zonas()
    h = date.today()
    fin = f"{h.year}-{h.month:02d}-01"
    desde = f"{h.year - 1}-{h.month:02d}-01"
    dentro = barcos(informe(token, peru, ESFUERZO, desde, fin, "ENTIRE", agrupar="VESSEL_ID"))
    afuera = barcos(informe(token, franja, ESFUERZO, desde, fin, "ENTIRE", agrupar="VESSEL_ID"))
    if len(dentro) < 20:
        raise SystemExit(f"sólo {len(dentro)} barcos dentro: no se escribe")
    ruta = escribir("mar_barcos_detalle", {
        "consultado": hoy(),
        "desde": desde,
        "hasta": fin,
        "fuente": {"nombre": "Global Fishing Watch, esfuerzo pesquero aparente por barco (AIS); CC BY-NC 4.0", "url": "https://globalfishingwatch.org"},
        "atribucion": "Powered by Global Fishing Watch",
        "nota": "Barcos que transmitieron su posición (AIS) y a los que el modelo de Global Fishing Watch les estimó horas de pesca. Un barco puede apagar su señal, y la mayoría de la flota artesanal peruana no la usa: aquí no están. La bandera es la que el barco transmite. Pescar en la franja de alta mar es legal: son aguas internacionales.",
        "campos": ["nombre", "bandera", "arte", "horas", "primera_vez", "ultima_vez", "mmsi"],
        "franja_millas": round(FRANJA_GRADOS * 60),
        "dentro": {"total": len(dentro), "por_bandera": por_bandera(dentro), "barcos": dentro},
        # La franja tiene cientos: se guardan los 150 que más pescaron y el total por bandera de todos.
        "franja": {"total": len(afuera), "por_bandera": por_bandera(afuera), "barcos": afuera[:150]},
    })
    print(ruta, "dentro:", len(dentro), por_bandera(dentro)[:8])
    print("franja:", len(afuera), por_bandera(afuera)[:6], afuera[:3])


if __name__ == "__main__":
    main()
