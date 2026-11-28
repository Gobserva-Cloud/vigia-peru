"""¿Quién financia? (Naturaleza, minería; 28 nov. 2026): cuántas personas inscritas en el REINFO (el registro de mineros
en formalización de INGEMMET y MINEM) aparecen como aportantes de organizaciones políticas en ONPE Claridad, por proceso
y organización, con cuánto aportaron.

Cómo: el REINFO publica el RUC de cada inscrito; el de una persona natural (RUC 10) lleva su DNI (los 8 dígitos del
medio). Los aportes declarados a la ONPE (dataset/_raw/onpe_claridad/<proceso>/*.json, ya descargados) traen el DNI de
cada aportante. Se cruzan por DNI, solo personas naturales.

Privacidad (reglas de Gobserva): en el JSON publicado van SOLO totales, ni nombres, ni DNI, ni RUC, y una organización o
un departamento sólo se desglosa si tiene tres aportantes o más (con menos se podría reconocer a la persona en Claridad). Estar en el REINFO es estar en formalización: no prueba minería ilegal; el texto de la página lo dice.

Uso: python frontend/scripts/naturaleza/mineria_financia.py   (escribe el bloque «financia» en data/naturaleza/mineria.json)
"""
from __future__ import annotations

import json
import re
import time
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[3]
ONPE = RAIZ / "dataset" / "_raw" / "onpe_claridad"
SALIDA = RAIZ / "frontend" / "data" / "naturaleza" / "mineria.json"
REINFO = "https://geocatmin.ingemmet.gob.pe/arcgis/rest/services/SERV_REINFO/MapServer/0/query"
PAGINA = 2000
MINIMO = 3  # menos aportantes que esto en una organización o un departamento: no se desglosa


def consultar(params: dict) -> dict:
    url = f"{REINFO}?{urllib.parse.urlencode({**params, 'f': 'json'})}"
    for intento in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "gobserva-naturaleza"}), timeout=60) as r:
                return json.load(r)
        except Exception:  # la fuente a veces corta; se reintenta
            time.sleep(3 * (intento + 1))
    raise SystemExit(f"REINFO no respondió: {url[:120]}")


def inscritos_por_dni() -> dict[str, str]:
    """DNI → departamento de cada persona natural del REINFO (por rangos de OBJECTID, de 2000 en 2000)."""
    ids = consultar({"where": "1=1", "returnIdsOnly": "true"})["objectIds"]
    dnis: dict[str, str] = {}
    lo, hi = min(ids), max(ids)
    for desde in range(lo, hi + 1, PAGINA):
        datos = consultar({"where": f"OBJECTID >= {desde} AND OBJECTID < {desde + PAGINA}", "outFields": "M_RUC,DEPARTAMENTO", "returnGeometry": "false"})
        for f in datos.get("features", []):
            ruc = str(f["attributes"].get("M_RUC") or "").strip()
            if len(ruc) == 11 and ruc.startswith("10"):
                dnis[ruc[2:10]] = (f["attributes"].get("DEPARTAMENTO") or "Sin dato").title()
    return dnis


def main() -> None:
    dnis = inscritos_por_dni()
    grupos: dict[tuple[str, str], dict] = {}
    personas_total: set[str] = set()
    # El mismo aporte sale en la campaña y en el informe financiero anual (IFA) de ese año: se cuenta UNA vez (misma
    # organización, mismo DNI, misma fecha, mismo monto) y se dice en qué procesos aparece.
    vistos: set[tuple] = set()
    for archivo in sorted(ONPE.glob("*/*.json")):
        d = json.loads(archivo.read_text(encoding="utf-8"))
        proceso = d.get("proceso") or archivo.parent.name
        organizacion = " ".join((d.get("organizacion") or "").split()).upper()
        for a in d.get("aportantes") or []:
            dni = str(a.get("dni") or "").strip()
            if not dni or dni not in dnis:
                continue
            g = grupos.setdefault(organizacion, {"aportes": 0, "personas": set(), "monto": 0.0, "departamentos": defaultdict(set), "procesos": set()})
            g["procesos"].add(proceso)
            aporte = (organizacion, dni, a.get("fechaAporte"), round(float(a.get("monto") or 0), 2))
            if aporte in vistos:
                continue
            vistos.add(aporte)
            g["aportes"] += 1
            g["personas"].add(dni)
            g["monto"] += float(a.get("monto") or 0)
            g["departamentos"][dnis[dni]].add(dni)
            personas_total.add(dni)
    # Privacidad: ONPE publica el nombre de cada aportante, así que una organización con uno o dos aportantes del REINFO
    # dejaría reconocer a la persona (bastaría abrir su lista en Claridad). Sólo se nombran las organizaciones con MINIMO
    # o más; el resto va junto en «otras», y lo mismo los departamentos.
    por_dep: dict[str, dict] = defaultdict(lambda: {"personas": set(), "monto": 0.0})
    for (organizacion, dni, _fecha, monto) in vistos:
        por_dep[dnis[dni]]["personas"].add(dni)
        por_dep[dnis[dni]]["monto"] += monto
    # Por año del aporte (de su fecha): cuántas personas y cuánto. Un año con menos de MINIMO personas va en «otros».
    por_anio: dict[str, dict] = defaultdict(lambda: {"personas": set(), "monto": 0.0, "aportes": 0})
    for (organizacion, dni, fecha, monto) in vistos:
        m = re.search(r"(19|20)\d{2}", str(fecha or ""))
        k = m.group(0) if m else "sin fecha"
        por_anio[k]["personas"].add(dni)
        por_anio[k]["monto"] += monto
        por_anio[k]["aportes"] += 1
    anios_chicos = [v for k, v in por_anio.items() if len(v["personas"]) < MINIMO or k == "sin fecha"]
    todas = sorted(grupos.items(), key=lambda kv: (-kv[1]["monto"], kv[0]))
    filas = [
        {"organizacion": o, "procesos": sorted(g["procesos"]), "aportantes": len(g["personas"]), "aportes": g["aportes"], "monto": round(g["monto"], 2)}
        for o, g in todas if len(g["personas"]) >= MINIMO
    ]
    chicas = [g for _, g in todas if len(g["personas"]) < MINIMO]
    datos = json.loads(SALIDA.read_text(encoding="utf-8"))
    datos["financia"] = {
        "fuentes": [
            {"nombre": "INGEMMET y MINEM, Registro Integral de Formalización Minera (REINFO)", "url": "https://geocatmin.ingemmet.gob.pe/geocatmin/"},
            {"nombre": "ONPE, Claridad (aportes declarados por las organizaciones políticas)", "url": "https://claridad.onpe.gob.pe/"},
        ],
        "consultado": time.strftime("%Y-%m-%d"),
        "inscritos_personas": len(dnis),
        "aportantes": len(personas_total),
        "aportes": len(vistos),
        "monto": round(sum(g["monto"] for _, g in todas), 2),
        "procesos": sorted({p for _, g in todas for p in g["procesos"]}),
        "minimo": MINIMO,
        "organizaciones_total": len(todas),
        "organizaciones": filas,
        "otras": {"organizaciones": len(chicas), "monto": round(sum(g["monto"] for g in chicas), 2)},
        "por_anio": sorted(
            ({"anio": int(k), "aportantes": len(v["personas"]), "aportes": v["aportes"], "monto": round(v["monto"], 2)} for k, v in por_anio.items() if k != "sin fecha" and len(v["personas"]) >= MINIMO),
            key=lambda x: x["anio"],
        ),
        "otros_anios": {"aportes": sum(v["aportes"] for v in anios_chicos), "monto": round(sum(v["monto"] for v in anios_chicos), 2)},
        "por_departamento": sorted(
            ({"nombre": dep, "aportantes": len(v["personas"]), "monto": round(v["monto"], 2)} for dep, v in por_dep.items() if len(v["personas"]) >= MINIMO),
            key=lambda x: -x["aportantes"],
        ),
    }
    # Compacto, como lo deja mineria.py.
    SALIDA.write_text(json.dumps(datos, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"REINFO personas naturales: {len(dnis)}; aportantes en ONPE: {len(personas_total)}; organizaciones: {len(todas)}, nombradas {len(filas)}")


if __name__ == "__main__":
    main()
