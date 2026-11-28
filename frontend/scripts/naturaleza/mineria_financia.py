"""Minería y política (Naturaleza): qué relación hay entre los inscritos en el REINFO (el registro de mineros en
formalización de INGEMMET y MINEM) y el dinero y las candidaturas de la política, según lo declarado a la ONPE.

Cómo: el REINFO publica el RUC de cada inscrito. El de una persona natural (RUC 10) lleva su DNI (los 8 dígitos del
medio); el de una empresa es un RUC 20. Los aportes y las candidaturas de ONPE Claridad (dataset/_raw/onpe_claridad, ya
descargados) traen el DNI de cada persona o el RUC de cada empresa. Se cruzan por ese número.

Qué sale (bloque «financia» de data/naturaleza/mineria.json):

  contexto        Todo lo declarado a la ONPE en esos procesos, para saber qué parte es del REINFO.
  aportes         De personas del REINFO: por organización, región, año, elección, tipo y tamaño del aporte.
  candidatos      Personas del REINFO que fueron candidatas: por organización, región y elección.
  empresas        Empresas inscritas en el REINFO que figuran como aportantes: con su razón social y su RUC 20.

Privacidad (reglas de Gobserva, las mismas de Vigía): una persona natural sale con su apellido paterno, el materno
tapado («•••») y sus nombres; nunca su DNI ni su RUC 10. Las empresas se nombran: son personas jurídicas.
Estar en el REINFO es estar en formalización: no prueba minería ilegal; el texto de la página lo dice.

Uso: python frontend/scripts/naturaleza/mineria_financia.py
"""
from __future__ import annotations

import json
import re
import time
import unicodedata
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[3]
ONPE = RAIZ / "dataset" / "_raw" / "onpe_claridad"
SALIDA = RAIZ / "frontend" / "data" / "naturaleza" / "mineria.json"
REINFO = "https://geocatmin.ingemmet.gob.pe/arcgis/rest/services/SERV_REINFO/MapServer/0/query"
PAGINA = 2000
MINIMO = 1  # desde que cada persona sale con un apellido tapado, los grupos se desglosan todos
TAPA = "•••"  # la misma marca que usa Vigía (backend/api/src/lib/privacidad.ts)
PARTICULAS = {"DE", "DEL", "LA", "LAS", "LOS", "SAN", "SANTA", "Y", "VDA", "VDA."}
TIPOS = {"F": "En dinero", "E": "En especie"}
RANGOS = [(0, 500, "Hasta S/ 500"), (500, 2000, "De S/ 500 a 2,000"), (2000, 10000, "De S/ 2,000 a 10,000"), (10000, float("inf"), "Más de S/ 10,000")]


def organizacion_limpia(t: str | None) -> str:
    """El nombre de una organización política, sin tildes ni espacios de más: la ONPE la escribe de varias formas."""
    sin = "".join(c for c in unicodedata.normalize("NFD", t or "") if unicodedata.category(c) != "Mn")
    return " ".join(sin.split()).upper()


def persona_tapada(apellidos: str | None, nombres: str | None) -> str:
    """Como en Vigía: el apellido paterno, el materno tapado y los nombres («QUISPE ••• JUAN CARLOS»). Un apellido
    compuesto («DE LA CRUZ») va entero: las partículas se quedan con la palabra que sigue. Si la fuente trae todo en un
    solo campo («APELLIDO APELLIDO NOMBRES»), el segundo apellido se quita igual."""
    def primer_apellido(palabras: list[str]) -> int:
        """Cuántas palabras ocupa el primer apellido (con sus partículas)."""
        for i, palabra in enumerate(palabras):
            if palabra not in PARTICULAS:
                return i + 1
        return len(palabras)

    ap = " ".join((apellidos or "").split()).upper().split()
    nom = " ".join((nombres or "").split()).upper().split()
    if ap:
        return " ".join([*ap[:primer_apellido(ap)], TAPA, *nom]).strip()
    # Todo en «nombres»: paterno, materno (que se tapa) y lo demás.
    n1 = primer_apellido(nom)
    resto = nom[n1:]
    n2 = primer_apellido(resto) if len(resto) > 1 else 0
    return " ".join([*nom[:n1], TAPA, *resto[n2:]]).strip()


def fecha_iso(t) -> str:
    """«09/09/2020» → «2020-09-09»; lo que ya venga en ISO se deja."""
    m = re.match(r"(\d{2})/(\d{2})/(\d{4})", str(t or ""))
    return f"{m.group(3)}-{m.group(2)}-{m.group(1)}" if m else str(t or "")[:10]


def consultar(params: dict) -> dict:
    url = f"{REINFO}?{urllib.parse.urlencode({**params, 'f': 'json'})}"
    for intento in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "gobserva-naturaleza"}), timeout=60) as r:
                return json.load(r)
        except Exception:  # la fuente a veces corta; se reintenta
            time.sleep(3 * (intento + 1))
    raise SystemExit(f"REINFO no respondió: {url[:120]}")


def inscritos() -> tuple[dict[str, str], dict[str, str]]:
    """DNI → departamento de cada persona natural del REINFO, y RUC 20 → departamento de cada empresa."""
    ids = consultar({"where": "1=1", "returnIdsOnly": "true"})["objectIds"]
    personas: dict[str, str] = {}
    empresas: dict[str, str] = {}
    for desde in range(min(ids), max(ids) + 1, PAGINA):
        datos = consultar({"where": f"OBJECTID >= {desde} AND OBJECTID < {desde + PAGINA}", "outFields": "M_RUC,DEPARTAMENTO", "returnGeometry": "false"})
        for f in datos.get("features", []):
            ruc = str(f["attributes"].get("M_RUC") or "").strip()
            dep = (f["attributes"].get("DEPARTAMENTO") or "Sin dato").title()
            if len(ruc) == 11 and ruc.startswith("10"):
                personas[ruc[2:10]] = dep
            elif len(ruc) == 11 and ruc.startswith("20"):
                empresas[ruc] = dep
    return personas, empresas


def grupos(filas: list[tuple[str, str, float]], minimo: int = MINIMO) -> tuple[list[dict], dict]:
    """De filas (grupo, persona, monto) a una lista por grupo; los grupos con menos de `minimo` personas van juntos en «otros»."""
    g: dict[str, dict] = defaultdict(lambda: {"personas": set(), "n": 0, "monto": 0.0})
    for grupo, persona, monto in filas:
        g[grupo]["personas"].add(persona)
        g[grupo]["n"] += 1
        g[grupo]["monto"] += monto
    lista = sorted(({"nombre": k, "personas": len(v["personas"]), "n": v["n"], "monto": round(v["monto"], 2)} for k, v in g.items() if len(v["personas"]) >= minimo), key=lambda x: (-x["personas"], -x["monto"]))
    chicos = [v for v in g.values() if len(v["personas"]) < minimo]
    return lista, {"grupos": len(chicos), "n": sum(v["n"] for v in chicos), "monto": round(sum(v["monto"] for v in chicos), 2)}


def main() -> None:
    personas, empresas = inscritos()
    aportes: list[dict] = []  # de personas del REINFO, ya sin repetidos
    de_empresas: dict[tuple, dict] = {}
    vistos: set[tuple] = set()
    todo = {"aportes": 0, "monto": 0.0, "personas": set(), "organizaciones": set()}
    todos_vistos: set[tuple] = set()
    procesos: set[str] = set()
    for archivo in sorted(ONPE.glob("*/*.json")):
        if archivo.parent.name == "candidatos":
            continue
        d = json.loads(archivo.read_text(encoding="utf-8"))
        proceso = d.get("proceso") or archivo.parent.name
        organizacion = organizacion_limpia(d.get("organizacion"))
        procesos.add(proceso)
        for a in d.get("aportantes") or []:
            doc = str(a.get("dni") or "").strip()
            monto = round(float(a.get("monto") or 0), 2)
            # El mismo aporte sale en la campaña y en el informe anual (IFA) de ese año: se cuenta UNA vez.
            clave = (organizacion, doc, a.get("fechaAporte"), monto)
            if clave not in todos_vistos:
                todos_vistos.add(clave)
                todo["aportes"] += 1
                todo["monto"] += monto
                todo["personas"].add(doc)
                todo["organizaciones"].add(organizacion)
            if doc in empresas:
                e = de_empresas.setdefault(clave, {"razon_social": " ".join((a.get("razonSocial") or "").split()).upper(), "ruc": doc, "organizacion": organizacion, "fecha": str(a.get("fechaAporte") or "")[:10], "monto": monto, "tipo": TIPOS.get(a.get("tipoAporte"), "Sin dato"), "procesos": set(), "departamento": empresas[doc]})
                e["procesos"].add(proceso)
            if doc not in personas or clave in vistos:
                continue
            vistos.add(clave)
            m = re.search(r"(19|20)\d{2}", str(a.get("fechaAporte") or ""))
            aportes.append({"persona": persona_tapada(a.get("apellidos"), a.get("nombres")), "fecha": fecha_iso(a.get("fechaAporte")), "org": organizacion, "dni": doc, "monto": monto, "anio": m.group(0) if m else "Sin fecha", "proceso": proceso, "tipo": TIPOS.get(a.get("tipoAporte"), "Sin dato"), "dep": personas[doc]})

    aportantes = {a["dni"] for a in aportes}
    monto_total = round(sum(a["monto"] for a in aportes), 2)
    organizaciones, otras_org = grupos([(a["org"], a["dni"], a["monto"]) for a in aportes])
    por_dep, _ = grupos([(a["dep"], a["dni"], a["monto"]) for a in aportes])
    por_anio, otros_anios = grupos([(a["anio"], a["dni"], a["monto"]) for a in aportes if a["anio"] != "Sin fecha"])
    por_proceso, otros_procesos = grupos([(a["proceso"], a["dni"], a["monto"]) for a in aportes])
    por_tipo, _ = grupos([(a["tipo"], a["dni"], a["monto"]) for a in aportes])
    rango = lambda m: next(n for lo, hi, n in RANGOS if lo <= m < hi or (hi == float("inf") and m >= lo))  # noqa: E731
    por_rango, _ = grupos([(rango(a["monto"]), a["dni"], a["monto"]) for a in aportes])
    orden_rango = {n: i for i, (_, _, n) in enumerate(RANGOS)}
    por_rango.sort(key=lambda x: orden_rango[x["nombre"]])
    procesos_de_org: dict[str, set] = defaultdict(set)
    for a in aportes:
        procesos_de_org[a["org"]].add(a["proceso"])

    # Candidaturas: personas del REINFO que postularon.
    candidaturas: list[dict] = []
    total_candidatos = 0
    for archivo in sorted((ONPE / "candidatos").glob("*.json")):
        c = json.loads(archivo.read_text(encoding="utf-8"))
        lista = c.get("candidatos") or []
        total_candidatos = max(total_candidatos, len({str(x.get("dni") or "").strip() for x in lista}))
        for x in lista:
            dni = str(x.get("dni") or "").strip()
            if dni in personas:
                candidaturas.append({"persona": persona_tapada(x.get("apellidos"), x.get("nombres")), "dni": dni, "org": organizacion_limpia(x.get("organizacion")), "dep": (x.get("departamento") or "Sin dato").title(), "proceso": x.get("proceso") or "Sin dato", "ingresos": float(x.get("totalIngresos") or 0)})
    cand = {c["dni"] for c in candidaturas}
    cand_org, cand_otras = grupos([(c["org"], c["dni"], c["ingresos"]) for c in candidaturas])
    cand_dep, _ = grupos([(c["dep"], c["dni"], c["ingresos"]) for c in candidaturas])
    cand_proc, _ = grupos([(c["proceso"], c["dni"], c["ingresos"]) for c in candidaturas])

    datos = json.loads(SALIDA.read_text(encoding="utf-8"))
    datos["financia"] = {
        "fuentes": [
            {"nombre": "INGEMMET y MINEM, Registro Integral de Formalización Minera (REINFO)", "url": "https://geocatmin.ingemmet.gob.pe/geocatmin/"},
            {"nombre": "ONPE, Claridad (aportes y candidaturas declarados por las organizaciones políticas)", "url": "https://claridad.onpe.gob.pe/"},
        ],
        "consultado": time.strftime("%Y-%m-%d"),
        "minimo": MINIMO,
        "inscritos_personas": len(personas),
        "inscritos_empresas": len(empresas),
        "procesos": sorted(procesos),
        "contexto": {"aportes": todo["aportes"], "monto": round(todo["monto"], 2), "aportantes": len(todo["personas"]), "organizaciones": len(todo["organizaciones"])},
        # Aportes de personas del REINFO.
        "aportantes": len(aportantes),
        "aportes": len(aportes),
        "monto": monto_total,
        "aporte_mayor": max((a["monto"] for a in aportes), default=0),
        "organizaciones_total": len({a["org"] for a in aportes}),
        "organizaciones": [{"organizacion": o["nombre"], "procesos": sorted(procesos_de_org[o["nombre"]]), "aportantes": o["personas"], "aportes": o["n"], "monto": o["monto"]} for o in organizaciones],
        "otras": {"organizaciones": otras_org["grupos"], "monto": otras_org["monto"]},
        "por_departamento": [{"nombre": d["nombre"], "aportantes": d["personas"], "monto": d["monto"]} for d in por_dep],
        "por_anio": sorted(({"anio": int(a["nombre"]), "aportantes": a["personas"], "aportes": a["n"], "monto": a["monto"]} for a in por_anio), key=lambda x: x["anio"]),
        "otros_anios": {"aportes": otros_anios["n"], "monto": otros_anios["monto"]},
        "por_proceso": [{"proceso": p["nombre"], "aportantes": p["personas"], "aportes": p["n"], "monto": p["monto"]} for p in por_proceso],
        "otros_procesos": {"aportes": otros_procesos["n"], "monto": otros_procesos["monto"]},
        "por_tipo": [{"tipo": t["nombre"], "aportantes": t["personas"], "aportes": t["n"], "monto": t["monto"]} for t in por_tipo],
        "por_rango": [{"rango": r["nombre"], "aportantes": r["personas"], "aportes": r["n"], "monto": r["monto"]} for r in por_rango],
        # Candidaturas de personas del REINFO.
        "candidatos": {
            "total": len(cand),
            "candidaturas": len(candidaturas),
            "de": total_candidatos,
            "tambien_aportaron": len(cand & aportantes),
            "organizaciones_total": len({c["org"] for c in candidaturas}),
            "organizaciones": [{"organizacion": o["nombre"], "candidatos": o["personas"]} for o in cand_org],
            "otras": {"organizaciones": cand_otras["grupos"], "candidaturas": cand_otras["n"]},
            "por_departamento": [{"nombre": d["nombre"], "candidatos": d["personas"]} for d in cand_dep],
            "por_proceso": [{"proceso": p["nombre"], "candidatos": p["personas"]} for p in cand_proc],
        },
        # Uno por uno, con un apellido tapado y sin documento.
        "lista_aportes": sorted(({"persona": a["persona"], "organizacion": a["org"], "fecha": a["fecha"], "monto": a["monto"], "tipo": a["tipo"], "proceso": a["proceso"], "region": a["dep"]} for a in aportes), key=lambda x: (-x["monto"], x["fecha"])),
        "lista_candidatos": sorted(({"persona": c["persona"], "organizacion": c["org"], "proceso": c["proceso"], "region": c["dep"], "ingresos": round(c["ingresos"], 2), "aporto": c["dni"] in aportantes} for c in candidaturas), key=lambda x: (x["organizacion"], x["persona"])),
        # Empresas del REINFO que aportaron (personas jurídicas: se nombran).
        "empresas": sorted(({**{k: v for k, v in e.items() if k != "procesos"}, "procesos": sorted(e["procesos"])} for e in de_empresas.values()), key=lambda x: -x["monto"]),
    }
    SALIDA.write_text(json.dumps(datos, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    f = datos["financia"]
    print(f"REINFO: {len(personas)} personas, {len(empresas)} empresas. Aportantes: {len(aportantes)} ({len(aportes)} aportes, S/ {monto_total}). "
          f"Candidatos: {f['candidatos']['total']} de {total_candidatos}. Empresas aportantes: {len(f['empresas'])}. Contexto: {todo['aportes']} aportes, S/ {round(todo['monto'])}.")


if __name__ == "__main__":
    main()
