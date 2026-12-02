"""
Autoridades electas que tienen ELLAS MISMAS una inscripción vigente en el REINFO → frontend/data/naturaleza/
reinfo_autoridades.json (2026-12-02; el usuario: «¿habremos cruzado alcaldes electos, congresistas… con el REINFO?»).

Cruce por número de documento (nunca publicado) entre las personas del REINFO (capa pública de GEOCATMIN) y las
candidaturas del JNE con resultado «electo» que Vigía tiene cargadas (jne_candidaturas; las autoridades vigentes, de
jne_autoridades). Una autoridad electa va con su nombre: es una figura pública (la misma regla de Vigía). Estar inscrito
en el REINFO es legal. Lee la base de PROD en sólo lectura.

    python frontend/scripts/naturaleza/reinfo_autoridades.py
"""
import datetime as dt
import json
import sys
from collections import Counter
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(RAIZ / "infrastructure" / "aws"))
from reinfo_familiares import inscritos, titulo  # noqa: E402
from tunel_rds import conexion  # noqa: E402

SALIDA = RAIZ / "frontend" / "data" / "naturaleza" / "reinfo_autoridades.json"


def main() -> None:
    personas = inscritos()
    with conexion("prod") as c:
        cur = c.cursor()
        cur.execute("SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY")
        cur.execute(
            """SELECT numero_documento, nombre, cargo, "año", partido, region, provincia, distrito, resultado
               FROM jne_candidaturas WHERE numero_documento = ANY(%s)""",
            (list(personas),),
        )
        candidaturas = cur.fetchall()
        cur.execute("SELECT dni FROM jne_autoridades WHERE vigente AND dni = ANY(%s)", (list(personas),))
        vigentes = {r[0] for r in cur.fetchall()}
        cur.execute("""SELECT array_agg(DISTINCT "año" ORDER BY "año") FROM jne_candidaturas""")
        anios = cur.fetchone()[0]

    electos = []
    for doc, nombre, cargo, anio, partido, region, provincia, distrito, resultado in candidaturas:
        if resultado != "electo":
            continue
        p = personas[doc]
        electos.append({
            "nombre": " ".join(str(nombre or "").split()).upper(),
            "cargo": titulo(cargo),
            "eleccion": int(anio),
            "partido": " ".join(str(partido or "").split()).upper(),
            "lugar": ", ".join(titulo(x) for x in (distrito, provincia, region) if x),
            "en_funciones": doc in vigentes,
            "inscripciones": len(p["derechos"]),
            "derechos": sorted(p["derechos"])[:6],
            "departamentos": sorted(p["departamentos"]),
        })
    electos.sort(key=lambda x: (not x["en_funciones"], -x["eleccion"], x["cargo"], x["nombre"]))
    personas_cand = {r[0] for r in candidaturas}
    salida = {
        "consultado": dt.date.today().isoformat(),
        "fuentes": [
            {"nombre": "Jurado Nacional de Elecciones, candidaturas y autoridades electas (cargadas en Vigía)", "url": "https://plataformaelectoral.jne.gob.pe/"},
            {"nombre": "INGEMMET y MINEM, REINFO (capa pública de GEOCATMIN)", "url": "https://geocatmin.ingemmet.gob.pe/arcgis/rest/services/SERV_REINFO/MapServer/0"},
        ],
        "nota": "Cruce por número de documento, que nunca se publica. Elecciones cubiertas: " + ", ".join(str(a) for a in anios) + ". Estar inscrito en el REINFO es legal; ser autoridad y minero en formalización a la vez no es delito, pero es un dato de interés público.",
        "elecciones": anios,
        "candidatos": len(personas_cand),
        "candidaturas": len(candidaturas),
        "por_cargo_candidaturas": [{"cargo": titulo(k), "n": v} for k, v in Counter(r[2] for r in candidaturas).most_common()],
        "electos": electos,
    }
    SALIDA.write_text(json.dumps(salida, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("reinfo_autoridades.json:", len(electos), "electos,", sum(x["en_funciones"] for x in electos), "en funciones;", len(personas_cand), "candidatos")


if __name__ == "__main__":
    main()
