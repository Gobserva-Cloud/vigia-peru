"""
Inscritos del REINFO que un funcionario declaró como pariente en su Declaración Jurada de Intereses (Contraloría, Ley
31227) → frontend/data/naturaleza/reinfo_familiares.json (2026-12-02; el usuario: «vincular REINFO con hermanos de
políticos»).

Sólo un vínculo documentado: el número de documento del pariente que el propio funcionario declaró (tabla dji_vinculos de
Vigía, leída de los PDF públicos de la DJI) igual al de una persona con inscripción vigente en el REINFO. Un apellido igual
NO cuenta: no prueba nada. Nada se publica del documento: el funcionario va con su nombre, cargo y entidad (es público);
el pariente, como en el REINFO de Gobserva, con el apellido materno tapado. Lee la base de PROD en sólo lectura.

    python frontend/scripts/naturaleza/reinfo_familiares.py
"""
import datetime as dt
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(RAIZ / "infrastructure" / "aws"))
from mineria_financia import PAGINA, consultar, persona_tapada  # noqa: E402
from tunel_rds import conexion  # noqa: E402

SALIDA = RAIZ / "frontend" / "data" / "naturaleza" / "reinfo_familiares.json"
# La misma lista CERRADA de Vigía (backend/api/src/lib/privacidad.ts, PARENTESCO_PUBLICABLE y FAMILIA_POLITICA): con el
# nombre del funcionario a la vista, sólo estos parentescos no permiten deducir el apellido del pariente. Hermano(a),
# hijo(a), sobrino(a), primo(a), nieto(a) o un parentesco desconocido destapan: esos van sólo en los totales.
PUBLICABLE = {
    "CONYUGE": "Cónyuge", "CONVIVIENTE": "Conviviente", "PADRE DEL DECLARANTE": "Padre", "MADRE DEL DECLARANTE": "Madre",
    "TIO (A)": "Tío o tía", "TIO(A)": "Tío o tía", "TIO(A) ABUELO(A)": "Tío abuelo o tía abuela",
    "ABUELO PATERNO DEL DECLARANTE": "Abuelo paterno", "ABUELA PATERNA DEL DECLARANTE": "Abuela paterna",
    "ABUELO MATERNO DEL DECLARANTE": "Abuelo materno", "ABUELA MATERNA DEL DECLARANTE": "Abuela materna",
    "BISABUELO(A)": "Bisabuelo o bisabuela", "TATARABUELO(A)": "Tatarabuelo o tatarabuela", "CUNADO(A)": "Cuñado o cuñada",
    "SUEGRO(A)": "Suegro o suegra", "YERNO": "Yerno", "NUERA": "Nuera", "HIJASTRO(A)": "Hijastro o hijastra",
    "HIJASTRO(A) POR PARTE DEL CONYUGE": "Hijastro o hijastra", "NIETASTRO(A) POR PARTE DEL CONYUGE": "Nietastro o nietastra",
}
FAMILIA_POLITICA = re.compile(r"^(PADRE|MADRE|HERMANO\(A\)|HIJO|HIJO\(A\)|NIETO\(A\)|ABUEL[OA] (PATERN|MATERN)[OA]) DEL (CONYUGE|CONVIVIENTE|EXCONYUGE)$")


def parentesco_publicable(p: str | None) -> str | None:
    import unicodedata
    t = " ".join("".join(c for c in unicodedata.normalize("NFD", p or "") if unicodedata.category(c) != "Mn").upper().split())
    if t in PUBLICABLE:
        return PUBLICABLE[t]
    m = FAMILIA_POLITICA.match(t)
    return f"Familiar de su {dict(CONYUGE='cónyuge', CONVIVIENTE='conviviente', EXCONYUGE='excónyuge')[m.group(3)]}" if m else None


# Sólo se nombra a quien decide: autoridades y cargos directivos. Del resto (colaboradores, «otro cargo») van totales.
AUTORIDAD = re.compile(r"CONGRESISTA|ALCALDE|REGIDOR|GOBERNADOR|CONSEJER|MINISTR|PRESIDENT|GERENTE|DIRECTOR|JEFE|PREFECT|FISCAL|JUEZ|INTENDENTE|SUPERINTENDENTE|SECRETARI[OA] GENERAL|PROCURADOR|DEFENSOR|VOCAL|ADMINISTRADOR", re.I)


def titulo(t: str | None) -> str:
    return " ".join(p if p in ("de", "del", "la", "y") else p.capitalize() for p in " ".join(str(t or "").split()).lower().split())


def inscritos() -> dict[str, dict]:
    """DNI (interno) → la persona del REINFO: su nombre tapado, sus derechos y departamentos."""
    ids = consultar({"where": "1=1", "returnIdsOnly": "true"})["objectIds"]
    personas: dict[str, dict] = {}
    for desde in range(min(ids), max(ids) + 1, PAGINA):
        d = consultar({"where": f"OBJECTID >= {desde} AND OBJECTID < {desde + PAGINA}", "outFields": "NOMBRE_MIN,M_RUC,ID_UNIDAD,DEPARTAMENTO", "returnGeometry": "false"})
        for f in d.get("features", []):
            a = f["attributes"]
            ruc = str(a.get("M_RUC") or "").strip()
            if len(ruc) == 11 and ruc.startswith("10"):
                p = personas.setdefault(ruc[2:10], {"nombre": persona_tapada(None, a.get("NOMBRE_MIN")), "derechos": set(), "departamentos": set()})
                p["derechos"].add(str(a.get("ID_UNIDAD") or "").strip())
                p["departamentos"].add(titulo(a.get("DEPARTAMENTO")))
    return personas


def main() -> None:
    personas = inscritos()
    print("personas del REINFO:", len(personas), flush=True)
    with conexion("prod") as c:
        cur = c.cursor()
        cur.execute("SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY")
        cur.execute(
            """
            SELECT v.pariente_doc, v.parentesco, v.grado, v.declarante_norm,
                   coalesce(e.nombre, (SELECT d.entidad FROM dji_funcionarios d JOIN dji_entidad_ruc r ON r.entidad = d.entidad
                                        WHERE r.ruc = v.entidad_ruc LIMIT 1)) AS entidad,
                   -- El cargo de ESA persona en ESA entidad (por nombre y RUC de la entidad), no el de un homónimo.
                   (SELECT d.cargo FROM dji_funcionarios d JOIN dji_entidad_ruc r ON r.entidad = d.entidad
                     WHERE r.ruc = v.entidad_ruc AND d.nombre_norm = v.declarante_norm
                     ORDER BY d.fecha_presentacion DESC NULLS LAST LIMIT 1) AS cargo,
                   v.capturado
            FROM dji_vinculos v
            LEFT JOIN entidades e ON e.ruc = v.entidad_ruc
            WHERE v.pariente_doc = ANY(%s)
            """,
            (list(personas),),
        )
        filas = cur.fetchall()
        cur.execute("SELECT count(DISTINCT (declarante_norm, entidad_ruc)) FROM dji_vinculos")
        leidas = cur.fetchone()[0]
    print("vínculos encontrados:", len(filas), flush=True)

    # Un funcionario puede haber presentado varias DJI: una fila por (funcionario, pariente), con la DJI más nueva.
    vistos: dict[tuple, dict] = {}
    for doc, parentesco, grado, funcionario, entidad, cargo, capturado in filas:
        funcionario = " ".join(str(funcionario or "").split())
        presentada = str(capturado or "")[:10]
        if not funcionario:
            continue
        clave = (funcionario.upper(), doc)
        previa = vistos.get(clave)
        if previa and (previa["leida"] or "") >= (presentada or ""):
            continue
        p = personas[doc]
        vistos[clave] = {
            "funcionario": titulo(funcionario),
            "cargo": titulo(cargo),
            "entidad": " ".join(str(entidad or "").split()),
            "leida": presentada or None,
            "parentesco": titulo(parentesco or grado),
            "publicable": parentesco_publicable(parentesco),
            "inscripciones": len(p["derechos"]),
            "derechos": sorted(p["derechos"])[:6],
            "departamentos": sorted(p["departamentos"]),
        }
    lista = sorted(vistos.values(), key=lambda x: (x["entidad"], x["funcionario"]))
    por_entidad = defaultdict(int)
    por_parentesco = defaultdict(int)
    for x in lista:
        por_entidad[x["entidad"]] += 1
        por_parentesco[x["parentesco"].replace(" del Declarante", "")] += 1
    directivos = [x for x in lista if AUTORIDAD.search(x["cargo"] or "")]
    # Con nombre, sólo si el parentesco no destapa al pariente; el resto de los directivos va como «reservados».
    nombrados = [{**x, "parentesco": x["publicable"]} for x in directivos if x["publicable"]]
    reservados = len(directivos) - len(nombrados)
    for x in lista:
        x.pop("publicable", None)
    salida = {
        "consultado": dt.date.today().isoformat(),
        "fuentes": [
            {"nombre": "Contraloría General de la República, Declaraciones Juradas de Intereses (Ley 31227)", "url": "https://appdji.contraloria.gob.pe/djic/"},
            {"nombre": "INGEMMET y MINEM, REINFO (capa pública de GEOCATMIN)", "url": "https://geocatmin.ingemmet.gob.pe/arcgis/rest/services/SERV_REINFO/MapServer/0"},
        ],
        "nota": "Sólo vínculos documentados: el pariente que el propio funcionario declaró en su DJI tiene, con el mismo número de documento, una inscripción vigente en el REINFO. El número nunca se publica, ni el nombre del pariente. Se nombra sólo a autoridades y cargos directivos; del resto, totales. Estar inscrito en el REINFO es legal y no prueba minería ilegal; tampoco un conflicto de interés por sí solo.",
        "djis_leidas": leidas,
        "total": len(lista),
        "por_entidad": sorted(({"entidad": k, "n": v} for k, v in por_entidad.items()), key=lambda x: -x["n"])[:20],
        "entidades": len(por_entidad),
        "por_parentesco": sorted(({"parentesco": k, "n": v} for k, v in por_parentesco.items()), key=lambda x: -x["n"]),
        "nombrados": nombrados,
        "directivos": len(directivos),
        "reservados": reservados,
    }
    SALIDA.write_text(json.dumps(salida, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("reinfo_familiares.json:", len(lista), "vínculos de", len(por_entidad), "entidades", flush=True)


if __name__ == "__main__":
    main()
