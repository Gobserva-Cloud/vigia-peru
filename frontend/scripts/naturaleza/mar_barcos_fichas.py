"""
La ficha de cada barco de pesca → frontend/data/naturaleza/mar_barcos_fichas.json

Fuente: Global Fishing Watch, API v3 (CC BY-NC 4.0, «Powered by Global Fishing Watch»). La clave se lee de GFW_TOKEN y
nunca sale de este script.

De quién: los barcos de otra bandera que pescaron DENTRO de las 200 millas en los últimos doce meses, los peruanos con más
horas adentro (PERU_TOP) y los que más
pescaron en la franja de alta mar pegada al límite (FRANJA_TOP). De cada uno:

  identidad   nombre, bandera, MMSI, IMO, señal de llamada, eslora, tonelaje, arte de pesca y desde cuándo transmite
              (registros públicos que junta Global Fishing Watch);
  permisos    en qué organizaciones regionales de pesca figura autorizado, y hasta cuándo;
  pesca       cada evento de pesca aparente del año: dónde, cuándo y cuántas horas;
  encuentros  cuándo estuvo pegado a otro barco en el mar (posible trasbordo), con el nombre y la bandera del otro;
  apagones    los vacíos de su señal AIS, con dónde se apagó y dónde volvió, y si el modelo los cree intencionales;
  puertos     sus visitas a puerto;
  merodeos    cuántas veces estuvo a la deriva lejos de puerto (sólo el conteo).

NO se guarda nada del armador ni del dueño (la API los da en `registryOwners`: no se piden ni se leen). El nombre de un barco
es el de la nave. Un «apagón» o un «encuentro» son indicios que estima un modelo: no prueban una falta.

    set -a; . ~/.simplia/secretos.env; set +a
    python frontend/scripts/naturaleza/mar_barcos_fichas.py
"""
import os
import time
from datetime import date

import requests

from comun import AGENTE, escribir, hoy
from mar_barcos import ESFUERZO, FRANJA_GRADOS, informe, zonas
from mar_barcos_detalle import ARTES

B = "https://gateway.api.globalfishingwatch.org/v3"
FRANJA_TOP = 150
# Los barcos peruanos con más horas dentro que también llevan ficha (los de otra bandera la llevan todos).
PERU_TOP = 60
MAX_PESCA = 200
ORGANIZACIONES = {
    "SPRFMO": "Organización Regional de Pesca del Pacífico Sur (OROP-PS)",
    "IATTC": "Comisión Interamericana del Atún Tropical (CIAT)",
    "NPFC": "Comisión de Pesca del Pacífico Norte",
    "WCPFC": "Comisión de Pesca del Pacífico Occidental y Central",
    "ICCAT": "Comisión del Atún del Atlántico",
    "CCSBT": "Comisión del Atún Rojo del Sur",
    "IOTC": "Comisión del Atún del Índico",
}


def pedir(token: str, ruta: str, params: dict) -> dict:
    for intento in range(5):
        r = requests.get(f"{B}/{ruta}", params=params, headers={"Authorization": f"Bearer {token}", "User-Agent": AGENTE}, timeout=180)
        if r.status_code == 200:
            time.sleep(0.9)
            return r.json()
        if r.status_code in (429, 500, 502, 503, 504, 524):
            time.sleep(12 * (intento + 1))
            continue
        if r.status_code == 404:
            return {}
        raise SystemExit(f"Global Fishing Watch respondió {r.status_code} en {ruta}: {r.text[:200]}")
    return {}


def eventos(token: str, vid: str, conjunto: str, desde: str, hasta: str, limite: int) -> tuple[int, list[dict]]:
    """Los eventos de un barco, de a 200 por página, hasta `limite`. Devuelve el total que dice la API y los que trajo."""
    total, lista, pagina = 0, [], 0
    while len(lista) < limite:
        d = pedir(token, "events", {"vessels[0]": vid, "datasets[0]": conjunto, "start-date": desde, "end-date": hasta, "limit": min(200, limite - len(lista)) or 1, "offset": pagina})
        total = int(d.get("total") or 0)
        lote = d.get("entries") or []
        lista += lote
        if not lote or len(lista) >= total:
            break
        pagina += len(lote)
    return total, lista


def horas(e: dict) -> float:
    from datetime import datetime
    try:
        a = datetime.fromisoformat(e["start"].replace("Z", "+00:00"))
        b = datetime.fromisoformat(e["end"].replace("Z", "+00:00"))
        return round((b - a).total_seconds() / 3600, 1)
    except Exception:
        return 0.0


def punto(e: dict) -> tuple[float, float] | None:
    p = e.get("position") or {}
    if p.get("lon") is None or p.get("lat") is None:
        return None
    return round(p["lon"], 3), round(p["lat"], 3)


def identidad(token: str, mmsi: str, vid: str) -> dict:
    """Lo que dicen los registros públicos del barco. No se piden los dueños."""
    d = pedir(token, "vessels/search", {"query": mmsi, "datasets[0]": "public-global-vessel-identity:latest", "includes[0]": "AUTHORIZATIONS"})
    for e in d.get("entries") or []:
        propios = e.get("selfReportedInfo") or []
        if not any(x.get("id") == vid for x in propios):
            continue
        reg = next((x for x in e.get("registryInfo") or [] if x.get("latestVesselInfo")), None) or ((e.get("registryInfo") or [None])[0])
        yo = next((x for x in propios if x.get("id") == vid), {})
        permisos = []
        for a in e.get("registryPublicAuthorizations") or []:
            for org in a.get("sourceCode") or []:
                permisos.append({"sigla": org, "nombre": ORGANIZACIONES.get(org, org), "desde": str(a.get("dateFrom") or "")[:10] or None, "hasta": str(a.get("dateTo") or "")[:10] or None})
        artes = (reg or {}).get("geartypes") or []
        return {
            "imo": (reg or {}).get("imo") or yo.get("imo") or None,
            "senal": (reg or {}).get("callsign") or yo.get("callsign") or None,
            "eslora_m": (reg or {}).get("lengthM"),
            "tonelaje_gt": (reg or {}).get("tonnageGt"),
            "arte_registro": ARTES.get(artes[0], artes[0]) if artes else None,
            "transmite_desde": str(yo.get("transmissionDateFrom") or (reg or {}).get("transmissionDateFrom") or "")[:10] or None,
            "permisos": sorted(permisos, key=lambda x: x["sigla"]),
        }
    return {"imo": None, "senal": None, "eslora_m": None, "tonelaje_gt": None, "arte_registro": None, "transmite_desde": None, "permisos": []}


def main() -> None:
    token = os.environ.get("GFW_TOKEN", "").strip()
    if not token:
        raise SystemExit("Falta GFW_TOKEN en el entorno (está en ~/.simplia/secretos.env). No se escribe nada.")
    peru, franja = zonas()
    h = date.today()
    fin = f"{h.year}-{h.month:02d}-01"
    desde = f"{h.year - 1}-{h.month:02d}-01"

    def flota(zona: dict) -> list[dict]:
        suma: dict[str, dict] = {}
        for f in informe(token, zona, ESFUERZO, desde, fin, "ENTIRE", agrupar="VESSEL_ID"):
            vid = f.get("vesselId")
            if not vid:
                continue
            b = suma.setdefault(vid, {"vid": vid, "nombre": " ".join(str(f.get("shipName") or "").split()) or None, "bandera": (f.get("flag") or "").strip() or None, "arte": ARTES.get(f.get("geartype") or "", f.get("geartype")), "mmsi": str(f.get("mmsi") or "") or None, "horas": 0.0})
            b["horas"] += f.get("hours") or 0
        return sorted(suma.values(), key=lambda x: -x["horas"])

    todos_dentro = flota(peru)
    dentro = [b for b in todos_dentro if b["bandera"] != "PER" and b["horas"] >= 1] + [b for b in todos_dentro if b["bandera"] == "PER"][:PERU_TOP]
    afuera = flota(franja)[:FRANJA_TOP]
    elegidos: dict[str, dict] = {}
    for zona, lista in (("dentro", dentro), ("franja", afuera)):
        for b in lista:
            if b["vid"] in elegidos:
                elegidos[b["vid"]]["zonas"].append(zona)
                elegidos[b["vid"]][f"horas_{zona}"] = round(b["horas"])
                continue
            elegidos[b["vid"]] = {**b, "zonas": [zona], f"horas_{zona}": round(b["horas"])}
    print(len(elegidos), "barcos:", len(dentro), "de adentro y", len(afuera), "de la franja", flush=True)

    fichas = []
    mmsi_vistos: set[str] = set()
    for k, b in enumerate(elegidos.values()):
        vid = b["vid"]
        # La API a veces parte una nave en dos identidades con el mismo MMSI: queda la de más horas, que va primero.
        if b.get("mmsi") and b["mmsi"] in mmsi_vistos:
            continue
        mmsi_vistos.add(b.get("mmsi") or f"sin-{k}")
        ident = identidad(token, b["mmsi"], vid) if b["mmsi"] else {}
        n_pesca, pesca = eventos(token, vid, "public-global-fishing-events:latest", desde, fin, MAX_PESCA)
        n_enc, enc = eventos(token, vid, "public-global-encounters-events:latest", desde, fin, 100)
        n_gap, gaps = eventos(token, vid, "public-global-gaps-events:latest", desde, fin, 100)
        n_puerto, puertos = eventos(token, vid, "public-global-port-visits-events:latest", desde, fin, 100)
        n_merodeo, _ = eventos(token, vid, "public-global-loitering-events:latest", desde, fin, 1)
        ficha = {
            # El MMSI como identificador: no cambia de una corrida a otra, y así la dirección de la página del barco es estable.
            "id": int(b["mmsi"]) if str(b.get("mmsi") or "").isdigit() else 900000000 + k,
            "nombre": b["nombre"],
            "bandera": b["bandera"],
            "mmsi": b["mmsi"],
            "arte": ident.get("arte_registro") or b["arte"],
            "zonas": b["zonas"],
            "horas_dentro": b.get("horas_dentro", 0),
            "horas_franja": b.get("horas_franja", 0),
            **{c: ident.get(c) for c in ("imo", "senal", "eslora_m", "tonelaje_gt", "transmite_desde")},
            "permisos": ident.get("permisos") or [],
            # [lon, lat, día, horas]
            "pesca": {"total": n_pesca, "puntos": [[*punto(e), e["start"][:10], horas(e)] for e in pesca if punto(e)]},
            "encuentros": {"total": n_enc, "lista": [{"dia": e["start"][:10], "lon": punto(e)[0], "lat": punto(e)[1], "horas": horas(e), "con": " ".join(str(((e.get("encounter") or {}).get("vessel") or {}).get("name") or "").split()) or None, "bandera_con": ((e.get("encounter") or {}).get("vessel") or {}).get("flag") or None, "tipo_con": ((e.get("encounter") or {}).get("vessel") or {}).get("type") or None} for e in enc if punto(e)]},
            "apagones": {"total": n_gap, "lista": [{"desde": e["start"][:10], "hasta": e["end"][:10], "horas": round(float((e.get("gap") or {}).get("durationHours") or horas(e)), 1), "km": round(float((e.get("gap") or {}).get("distanceKm") or 0)), "intencional": bool((e.get("gap") or {}).get("intentionalDisabling")), "apaga": [round(((e.get("gap") or {}).get("offPosition") or {}).get("lon", punto(e)[0]), 3), round(((e.get("gap") or {}).get("offPosition") or {}).get("lat", punto(e)[1]), 3)], "vuelve": [round(((e.get("gap") or {}).get("onPosition") or {}).get("lon", punto(e)[0]), 3), round(((e.get("gap") or {}).get("onPosition") or {}).get("lat", punto(e)[1]), 3)]} for e in gaps if punto(e)]},
            "puertos": {"total": n_puerto, "lista": [{"dia": e["start"][:10], "lon": punto(e)[0], "lat": punto(e)[1], "horas": horas(e), "puerto": (((e.get("port_visit") or {}).get("startAnchorage") or {}).get("name") or ((e.get("port_visit") or {}).get("intermediateAnchorage") or {}).get("name") or None), "pais": (((e.get("port_visit") or {}).get("startAnchorage") or {}).get("flag") or None)} for e in puertos if punto(e)]},
            "merodeos": n_merodeo,
        }
        fichas.append(ficha)
        print(f"  {k + 1}/{len(elegidos)} {ficha['nombre']} ({ficha['bandera']}): pesca {n_pesca}, encuentros {n_enc}, apagones {n_gap}, puertos {n_puerto}, merodeos {n_merodeo}", flush=True)

    if len(fichas) < 20:
        raise SystemExit(f"sólo {len(fichas)} fichas: no se escribe")
    escribir("mar_barcos_fichas", {
        "consultado": hoy(),
        "desde": desde,
        "hasta": fin,
        "fuente": {"nombre": "Global Fishing Watch: identidad de naves y eventos (pesca, encuentros, puertos, vacíos de señal); CC BY-NC 4.0", "url": "https://globalfishingwatch.org"},
        "atribucion": "Powered by Global Fishing Watch",
        "nota": "Datos de la nave y de lo que su señal AIS dejó ver; nada del armador ni del dueño. Un evento de pesca, un encuentro o un vacío de señal los estima un modelo: son indicios, no pruebas de una falta. Hasta 400 eventos de pesca por barco.",
        "franja_millas": round(FRANJA_GRADOS * 60),
        "fichas": fichas,
    })
    print("fichas:", len(fichas), "| con puertos:", sum(1 for f in fichas if f["puertos"]["total"]), "| con apagones:", sum(1 for f in fichas if f["apagones"]["total"]), "| con encuentros:", sum(1 for f in fichas if f["encuentros"]["total"]))


if __name__ == "__main__":
    main()
