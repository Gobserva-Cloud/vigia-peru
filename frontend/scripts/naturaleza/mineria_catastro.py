"""
Concesiones mineras, en números → frontend/data/naturaleza/mineria_catastro.json

Fuente: INGEMMET, catastro minero (GEOCATMIN, ArcGIS REST, sin clave):
  SERV_CATASTRO_MINERO_WGS84/MapServer/0

El catastro trae el nombre del titular y el de la concesión. Los dos van a titulares_mineros.py: el de la concesión se
publica sólo si no parece el de una persona; el del titular, una empresa con su nombre; una persona natural con el apellido paterno, el materno tapado y sus
nombres, como en Vigía (el usuario, 2026-11-30). Ningún nombre completo de persona se escribe.

El servicio no pagina ni da estadísticas: se baja por rangos del identificador, sin geometría.

Una concesión minera es un derecho a explorar o explotar el subsuelo: no es una mina en operación ni dice que haya
actividad. El INGEMMET advierte que el catastro es referencial.

    python frontend/scripts/naturaleza/mineria_catastro.py
"""
import json
import subprocess
import time
from urllib.parse import urlencode

from pathlib import Path

import titulares_indice
import titulares_mineros
from comun import AGENTE, DEPARTAMENTOS, escribir, hoy

CAPA = "https://geocatmin.ingemmet.gob.pe/arcgis/rest/services/SERV_CATASTRO_MINERO_WGS84/MapServer/0"
PASO = 2000
# La leyenda del propio servicio.
ESTADOS = {"TITULADO": "titulado", "TRAMITE": "tramite", "EXTINGUIDO": "extinguido"}


def arcgis(url: str, params: dict) -> dict:
    """Una consulta al servicio. Con curl y no con requests: el servidor no envía su certificado intermedio, y curl lo
    completa con el almacén del sistema sin dejar de verificar la conexión."""
    r = subprocess.run(["curl", "-s", "--fail", "-m", "180", "-A", AGENTE, f"{url}?{urlencode({**params, 'f': 'json'})}"], capture_output=True, check=False)
    if r.returncode != 0:
        raise SystemExit(f"INGEMMET no respondió: curl {r.returncode}")
    d = json.loads(r.stdout.decode("utf-8"))
    if "error" in d:
        raise SystemExit(f"INGEMMET: {d['error']}")
    return d


def main() -> None:
    total = arcgis(f"{CAPA}/query", {"where": "1=1", "returnCountOnly": "true"})["count"]
    ids = arcgis(f"{CAPA}/query", {"where": "1=1", "returnIdsOnly": "true"}).get("objectIds") or []
    if len(ids) != total:
        raise SystemExit(f"el servicio dio {len(ids)} identificadores de {total}: no se escribe")
    ids.sort()
    filas = []
    for i in range(0, len(ids), PASO):
        a, b = ids[i], ids[min(i + PASO, len(ids)) - 1]
        d = arcgis(f"{CAPA}/query", {"where": f"OBJECTID>={a} AND OBJECTID<={b}", "outFields": "CODIGOU,CONCESION,LEYENDA,SUSTANCIA,DEMAGIS,HECTAGIS,FEC_DENU,TIT_CONCES", "returnGeometry": "false"})
        lote = [f["attributes"] for f in d.get("features", [])]
        if d.get("exceededTransferLimit"):
            raise SystemExit(f"el rango {a}-{b} vino cortado: no se escribe")
        filas += lote
        time.sleep(0.4)
    if len(filas) != total:
        raise SystemExit(f"se bajaron {len(filas)} de {total}: no se escribe")

    def vacio() -> dict:
        return {"titulado": [0, 0.0], "tramite": [0, 0.0], "extinguido": [0, 0.0], "otros": [0, 0.0], "metalica": 0, "no_metalica": 0}

    pais, deps, dists = vacio(), {}, {}
    sin_lugar = 0
    # Los pedidos por año (el de FEC_DENU, en hora de Lima), por estado de hoy: en el país y en cada departamento.
    anios_pais: dict[int, list] = {}
    anios_dep: dict[str, dict[int, list]] = {}
    ORDEN_ESTADO = {"titulado": 0, "tramite": 1, "extinguido": 2, "otros": 3}
    for f in filas:
        estado = ESTADOS.get(str(f.get("LEYENDA") or "").strip().upper(), "otros")
        ha = float(f.get("HECTAGIS") or 0)
        # El catastro lista todos los distritos que toca la concesión, separados por punto y coma.
        ubigeos = [u for u in (x.strip() for x in str(f.get("DEMAGIS") or "").split(";")) if len(u) == 6 and u.isdigit() and u[:2] in DEPARTAMENTOS]
        ubigeos = list(dict.fromkeys(ubigeos))
        if not ubigeos:
            sin_lugar += 1
        vigente = estado in ("titulado", "tramite")
        s = str(f.get("SUSTANCIA") or "").strip().upper()
        codigos = list(dict.fromkeys(u[:2] for u in ubigeos))
        # La concesión se cuenta en cada lugar que toca; sus hectáreas se reparten en partes iguales entre ellos.
        destinos = [(pais, 1.0)] + [(deps.setdefault(c, vacio()), 1 / len(codigos)) for c in codigos] + [(dists.setdefault(u, vacio()), 1 / len(ubigeos)) for u in ubigeos]
        ms = f.get("FEC_DENU")
        anio = time.gmtime((ms - 5 * 3600_000) / 1000).tm_year if isinstance(ms, (int, float)) and ms > 0 else None
        if anio and 1900 < anio <= int(hoy()[:4]):
            for bolsa_anio in [anios_pais] + [anios_dep.setdefault(c, {}) for c in codigos]:
                fila = bolsa_anio.setdefault(anio, [0, 0, 0, 0])
                fila[ORDEN_ESTADO[estado]] += 1
        for bolsa, parte in destinos:
            bolsa[estado][0] += 1
            bolsa[estado][1] += ha * parte
            if vigente and s == "M":
                bolsa["metalica"] += 1
            elif vigente and s == "N":
                bolsa["no_metalica"] += 1

    def plano(b: dict) -> dict:
        return {
            "tituladas": b["titulado"][0], "tituladas_ha": round(b["titulado"][1]),
            "en_tramite": b["tramite"][0], "en_tramite_ha": round(b["tramite"][1]),
            "extinguidas": b["extinguido"][0], "otras": b["otros"][0],
            "metalicas": b["metalica"], "no_metalicas": b["no_metalica"],
        }

    ruta = escribir("mineria_catastro", {
        "consultado": hoy(),
        "fuente": {"nombre": "INGEMMET, catastro minero (GEOCATMIN)", "url": "https://geocatmin.ingemmet.gob.pe/geocatmin/"},
        "nota": "Una concesión minera es un derecho a explorar o explotar: no es una mina en operación. El catastro es referencial, según el INGEMMET. Una concesión que toca varios distritos o departamentos se cuenta en cada uno, y sus hectáreas se reparten en partes iguales entre ellos: las hectáreas por lugar son una aproximación. Aquí no hay nombres de titulares.",
        "total": total,
        "sin_lugar": sin_lugar,
        "pais": plano(pais),
        "departamentos": sorted(({"ubigeo": k, "nombre": DEPARTAMENTOS[k], **plano(v)} for k, v in deps.items()), key=lambda x: -x["tituladas_ha"]),
        # Los pedidos por año: [año, hoy tituladas, en trámite, extinguidas, otras], del más viejo al más nuevo.
        "por_anio": [[a, *v] for a, v in sorted(anios_pais.items())],
        "por_anio_departamento": {c: [[a, *v] for a, v in sorted(m.items())] for c, m in sorted(anios_dep.items())},
        # Los distritos, compactos: [ubigeo, tituladas, ha tituladas, en trámite, ha en trámite]
        "distritos": sorted(([k, v["titulado"][0], round(v["titulado"][1]), v["tramite"][0], round(v["tramite"][1])] for k, v in dists.items() if v["titulado"][0] + v["tramite"][0]), key=lambda x: -x[2]),
    })
    # Los titulares, sus concesiones y las familias (titulares_mineros.py): empresas con su nombre, personas con un apellido tapado.
    titulares_mineros.procesar(filas)
    # Los índices para buscarlos desde el mapa de minería (titulares_indice.py).
    titulares_indice.main()
    print(ruta, total, "concesiones;", sin_lugar, "sin lugar;", plano(pais))
    print([(d["nombre"], d["tituladas"], d["tituladas_ha"]) for d in sorted(({"nombre": DEPARTAMENTOS[k], **plano(v)} for k, v in deps.items()), key=lambda x: -x["tituladas_ha"])[:8]])


if __name__ == "__main__":
    main()
