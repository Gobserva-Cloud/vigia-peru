"""
El REINFO para la sección especial de Gobserva Naturaleza (2026-12-02; el usuario: «crea una SECCIÓN ESPECIAL llamada
REINFO… pintar en el mapa cuáles concesiones son pedidas por usuarios del REINFO»).

  Inscripciones vigentes: la capa pública del REINFO en GEOCATMIN (INGEMMET y MINEM), con el punto de cada inscripción
      y el código del derecho minero donde trabaja. Es información de acceso público por el D.S. 018-2017-EM, art. 3.4.

Privacidad, igual que en el resto de Gobserva: nunca un DNI ni un RUC 10; las personas naturales salen con el apellido
paterno, el materno tapado («•••») y sus nombres, y su número interno es un ordinal. Las empresas (personas jurídicas,
RUC 20) van con su nombre y su RUC. Los puntos se redondean a 0,001° (unos 110 m).

Escribe:
  frontend/data/naturaleza/reinfo.json                       resumen para el servidor (totales, regiones, empresas, derechos)
  frontend/public/naturaleza/reinfo/puntos.json              los puntos del mapa y la lista de derechos mineros
  frontend/public/naturaleza/reinfo/derecho/NN.json          quiénes trabajan cada derecho (64 partes, por el código)
  frontend/public/naturaleza/reinfo/buscar/X.json            el buscador, por la primera letra del nombre que se muestra

    python frontend/scripts/naturaleza/reinfo.py
"""
import datetime as dt
import json
import re
import sys
import time
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from mineria_financia import PAGINA, consultar, persona_tapada  # noqa: E402

FRONT = Path(__file__).resolve().parents[2]
DATOS = FRONT / "data" / "naturaleza"
PUBLICO = FRONT / "public" / "naturaleza" / "reinfo"
PARTES = 64
FUENTE = {"nombre": "INGEMMET y MINEM, Registro Integral de Formalización Minera (REINFO), capa pública de GEOCATMIN", "url": "https://geocatmin.ingemmet.gob.pe/arcgis/rest/services/SERV_REINFO/MapServer/0"}
CONSULTA_WEB = "https://pad.minem.gob.pe/REINFO_WEB/Index.aspx"


def sin_tildes(t: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", t) if unicodedata.category(c) != "Mn")


def limpio(t: str | None) -> str:
    """Sin espacios de más; el «?» entre dos letras es una Ñ que la fuente perdió («COMPA?IA» → «COMPAÑIA»)."""
    return re.sub(r"(?<=[A-Za-z])\?(?=[A-Za-z])", "Ñ", " ".join(str(t or "").split()).strip())


def titulo(t: str | None) -> str:
    """«MADRE DE DIOS» → «Madre de Dios»."""
    return " ".join(p if p in ("de", "del", "la", "las", "los", "y") else p.capitalize() for p in limpio(t).lower().split())


def parte(codigo: str) -> int:
    """La parte de un código: el mismo cálculo que hace el navegador (lib/naturaleza/reinfo-cliente.ts)."""
    h = 0
    for c in codigo:
        h = (h * 31 + ord(c)) % 1000003
    return h % PARTES


def letra(nombre: str) -> str:
    c = sin_tildes(nombre[:1]).upper()
    return c if "A" <= c <= "Z" else "0"


def leer() -> list[dict]:
    ids = consultar({"where": "1=1", "returnIdsOnly": "true"})["objectIds"]
    filas = []
    for desde in range(min(ids), max(ids) + 1, PAGINA):
        d = consultar({
            "where": f"OBJECTID >= {desde} AND OBJECTID < {desde + PAGINA}",
            "outFields": "NOMBRE_MIN,M_TIPO_PERSONA,M_RUC,ID_UNIDAD,NOMBRE_DM,DEPARTAMENTO,PROVINCIA,DISTRITO,TIPO_ACT,FECHA_ACTUALIZACION",
            "returnGeometry": "true",
            "outSR": "4326",
        })
        for f in d.get("features", []):
            filas.append({**f["attributes"], "lon": (f.get("geometry") or {}).get("x"), "lat": (f.get("geometry") or {}).get("y")})
        print("  leídas", len(filas), flush=True)
        time.sleep(0.5)
    return filas


def main() -> None:
    print("REINFO (GEOCATMIN)…", flush=True)
    filas = leer()
    # El ubigeo de cada departamento por su nombre (tabla de zonas del INEI, la misma de los otros scripts).
    zonas = json.loads((FRONT / "scripts" / "naturaleza" / "ubigeos.json").read_text(encoding="utf-8"))
    ubigeos = {sin_tildes(n).upper(): u for u, n in zonas.items() if len(u) == 2}

    # Cada titular con un número interno ordinal: personas por su RUC 10 (que no se publica), empresas por su RUC 20.
    id_de: dict[str, int] = {}
    titulares: dict[int, dict] = {}
    derechos: dict[str, dict] = {}
    puntos = []
    por_dep: dict[str, dict] = defaultdict(lambda: {"inscripciones": 0, "mineros": set(), "derechos": set()})
    actividad = Counter()
    ultima = 0
    for f in filas:
        ruc = limpio(f.get("M_RUC"))
        persona = str(f.get("M_TIPO_PERSONA") or "").upper().startswith("N") or ruc.startswith("10")
        clave = ruc or f"sin-ruc-{len(id_de)}"
        if clave not in id_de:
            id_de[clave] = len(id_de) + 1
            nombre = persona_tapada(None, f.get("NOMBRE_MIN")) if persona else limpio(f.get("NOMBRE_MIN")).upper()
            titulares[id_de[clave]] = {"id": id_de[clave], "nombre": nombre, "tipo": "p" if persona else "e", "ruc": None if persona or not ruc.startswith("20") else ruc, "inscripciones": 0, "derechos": set(), "departamentos": Counter()}
        t = titulares[id_de[clave]]
        codigo = limpio(f.get("ID_UNIDAD")) or "SIN CÓDIGO"
        dep = titulo(f.get("DEPARTAMENTO"))
        t["inscripciones"] += 1
        t["derechos"].add(codigo)
        t["departamentos"][dep] += 1
        d = derechos.setdefault(codigo, {"codigo": codigo, "nombre": limpio(f.get("NOMBRE_DM")), "departamento": dep, "provincia": titulo(f.get("PROVINCIA")), "distrito": titulo(f.get("DISTRITO")), "inscritos": []})
        act = "b" if "BENEF" in str(f.get("TIPO_ACT") or "").upper() else "e"
        d["inscritos"].append([t["id"], act])
        actividad["Beneficio" if act == "b" else "Explotación"] += 1
        g = por_dep[dep]
        g["inscripciones"] += 1
        g["mineros"].add(t["id"])
        g["derechos"].add(codigo)
        if isinstance(f.get("FECHA_ACTUALIZACION"), (int, float)):
            ultima = max(ultima, f["FECHA_ACTUALIZACION"])
        if f.get("lon") is not None and f.get("lat") is not None:
            puntos.append([round(f["lon"], 3), round(f["lat"], 3), 1 if t["tipo"] == "e" else 0, 1 if act == "b" else 0, codigo])

    lista_derechos = sorted(derechos)
    indice = {c: i for i, c in enumerate(lista_derechos)}
    PUBLICO.mkdir(parents=True, exist_ok=True)
    (PUBLICO / "derecho").mkdir(exist_ok=True)
    (PUBLICO / "buscar").mkdir(exist_ok=True)

    (PUBLICO / "puntos.json").write_text(json.dumps({
        "derechos": [[c, derechos[c]["nombre"]] for c in lista_derechos],
        "puntos": [[x, y, t, a, indice[c]] for x, y, t, a, c in puntos],
    }, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    partes: dict[int, dict] = defaultdict(dict)
    for c, d in derechos.items():
        partes[parte(c)][c] = {
            "nombre": d["nombre"], "lugar": [d["distrito"], d["provincia"], d["departamento"]],
            "inscritos": [[titulares[i]["nombre"], titulares[i]["tipo"], a, titulares[i]["ruc"], i] for i, a in d["inscritos"]],
        }
    for k in range(PARTES):
        (PUBLICO / "derecho" / f"{k:02d}.json").write_text(json.dumps(partes.get(k, {}), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    buscar: dict[str, list] = defaultdict(list)
    for t in titulares.values():
        principal = t["departamentos"].most_common(1)[0][0] if t["departamentos"] else ""
        buscar[letra(t["nombre"])].append([t["nombre"], t["tipo"], t["ruc"], t["inscripciones"], len(t["derechos"]), principal, sorted(t["derechos"])[:12], t["id"]])
    for c, d in derechos.items():
        if d["nombre"]:
            buscar[letra(d["nombre"])].append([d["nombre"], "d", c, len(d["inscritos"]), 0, d["departamento"], [c], 0])
    for k, v in buscar.items():
        v.sort(key=lambda x: (-x[3], x[0]))
        (PUBLICO / "buscar" / f"{k}.json").write_text(json.dumps(v, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    personas = sum(1 for t in titulares.values() if t["tipo"] == "p")
    empresas = [t for t in titulares.values() if t["tipo"] == "e"]
    resumen = {
        "consultado": dt.date.today().isoformat(),
        "actualizado": time.strftime("%Y-%m-%d", time.gmtime(ultima / 1000)) if ultima else None,
        "fuente": FUENTE,
        "consulta_web": CONSULTA_WEB,
        "nota": "Inscripciones vigentes en la capa pública del REINFO. Un minero puede tener varias inscripciones (una por derecho minero o planta). Las personas salen con un apellido tapado; nunca su DNI ni su RUC.",
        "totales": {
            "inscripciones": len(filas),
            "mineros": len(titulares),
            "personas": personas,
            "empresas": len(empresas),
            "derechos": sum(1 for c in derechos if not c.startswith("B")),
            "plantas": sum(1 for c in derechos if c.startswith("B")),
            "con_punto": len(puntos),
        },
        "por_actividad": [{"tipo": k, "n": v} for k, v in actividad.most_common()],
        "por_departamento": sorted(
            ({"nombre": k, "ubigeo": ubigeos.get(sin_tildes(k).upper()), "inscripciones": v["inscripciones"], "mineros": len(v["mineros"]), "derechos": len(v["derechos"])} for k, v in por_dep.items()),
            key=lambda x: -x["inscripciones"],
        ),
        "empresas": [
            {"id": t["id"], "nombre": t["nombre"], "ruc": t["ruc"], "inscripciones": t["inscripciones"], "derechos": len(t["derechos"]), "departamentos": [k for k, _ in t["departamentos"].most_common(3)]}
            for t in sorted(empresas, key=lambda x: (-x["inscripciones"], x["nombre"]))[:30]
        ],
        "derechos_top": [
            {"codigo": c, "nombre": d["nombre"], "inscritos": len(d["inscritos"]), "lugar": [d["distrito"], d["provincia"], d["departamento"]]}
            for c, d in sorted(derechos.items(), key=lambda x: -len(x[1]["inscritos"]))[:30]
        ],
    }
    (DATOS / "reinfo.json").write_text(json.dumps(resumen, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("reinfo.json:", resumen["totales"], flush=True)


if __name__ == "__main__":
    main()
