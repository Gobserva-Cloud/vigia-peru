"""
Los proyectos de ley de cada congresista para la sección Congreso de Vigía (2026-12-02). Paso 2 →
frontend/data/congreso/crudo_proyectos.json.

Fuente: la API pública del portal de proyectos de ley del Congreso (api.congreso.gob.pe/spley-portal-service, la que
usa wb2server.congreso.gob.pe/spley-portal). Sólo cubre 2021-2026 y 2026-2031 (Senado y Diputados); lo anterior está
en www2.congreso.gob.pe, que no permite robots, y no se toca.

  1. La lista entera de proyectos de cada periodo (número, estado, fecha, título, autores), de 500 en 500.
  2. Por cada congresista, los números de los proyectos que firmó como autor (1), coautor (2) o adherente (3).

El id de autor se mantiene entre periodos. No se guarda el DNI que trae el expediente.

    python frontend/scripts/congreso/proyectos.py
"""
import datetime as dt
import json
import time
from pathlib import Path

import requests

SALIDA = Path(__file__).resolve().parents[2] / "data" / "congreso"
SALIDA.mkdir(parents=True, exist_ok=True)
API = "https://api.congreso.gob.pe/spley-portal-service"
s = requests.Session()
s.headers["User-Agent"] = "Gobserva/1.0 (+https://gobserva.cloud; datos abiertos)"
PAUSA = 0.8
# (periodo, cámara): C = Congreso unicameral 2021-2026; S = Senado y D = Diputados desde 2026.
CAMARAS = [(2021, "C"), (2026, "S"), (2026, "D")]
VACIO = {
    "perLegId": None, "comisionId": None, "estadoId": None, "congresistaId": None, "grupoParlamentarioId": None,
    "proponenteId": None, "legislaturaId": None, "fecPresentacionDesde": None, "fecPresentacionHasta": None,
    "pleyNum": None, "palabras": None, "tipoFirmanteId": None,
}


def pedir(metodo: str, ruta: str, **kw) -> dict:
    for intento in range(5):
        try:
            r = s.request(metodo, API + ruta, timeout=90, **kw)
            if r.status_code == 200:
                return r.json()["data"]
        except (requests.RequestException, ValueError, KeyError):
            pass
        time.sleep(5 * (intento + 1))
    raise SystemExit(f"no respondió: {ruta}")


def lista(periodo: int, camara: str, **filtro) -> list[dict]:
    salida, inicio = [], 0
    while True:
        cuerpo = {**VACIO, "perParId": periodo, "codTipoParl": camara, "pageSize": 500, "rowStart": inicio, **filtro}
        datos = pedir("POST", "/proyecto-ley/lista-con-filtro", json=cuerpo)
        salida += datos["proyectos"]
        inicio += 500
        if inicio >= (datos.get("rowsTotal") or 0) or not datos["proyectos"]:
            return salida
        time.sleep(PAUSA)


def main() -> None:
    destino = SALIDA / "crudo_proyectos.json"
    crudo = json.loads(destino.read_text(encoding="utf-8")) if destino.exists() else {}
    for periodo, camara in CAMARAS:
        clave = f"{periodo}-{camara}"
        actual = crudo.setdefault(clave, {"periodo": periodo, "camara": camara, "firmas": {}})
        if "autores" not in actual:
            filtros = pedir("GET", f"/periodo-parlamentario/{periodo}/filtros", params={"codTipoParl": camara} if camara != "C" else None)
            actual["autores"] = [{"id": a["id"], "nombre": a["descripcion"]} for a in filtros["autores"]]
            actual["grupos"] = [{"id": g["id"], "nombre": g["descripcion"]} for g in filtros.get("gruposParlamentarios") or []]
            time.sleep(PAUSA)
        if "proyectos" not in actual:
            proyectos = lista(periodo, camara)
            actual["proyectos"] = [
                {"num": p["pleyNum"], "codigo": p["proyectoLey"], "estado": p["desEstado"], "fecha": (p["fecPresentacion"] or "")[:10],
                 "titulo": " ".join((p["titulo"] or "").split()), "proponente": p.get("desProponente"), "autores": p.get("autores")}
                for p in proyectos
            ]
            print(clave, len(actual["proyectos"]), "proyectos", flush=True)
            destino.write_text(json.dumps(crudo, ensure_ascii=False), encoding="utf-8")
        for k, a in enumerate(actual["autores"]):
            sid = str(a["id"])
            if sid in actual["firmas"]:
                continue
            firmas = {}
            for tipo in (1, 2, 3):
                firmas[str(tipo)] = sorted(p["pleyNum"] for p in lista(periodo, camara, congresistaId=a["id"], tipoFirmanteId=tipo))
                time.sleep(PAUSA)
            actual["firmas"][sid] = firmas
            if k % 10 == 0:
                print(" ", clave, k, "de", len(actual["autores"]), a["nombre"], {t: len(v) for t, v in firmas.items()}, flush=True)
                destino.write_text(json.dumps(crudo, ensure_ascii=False), encoding="utf-8")
    crudo["consultado"] = dt.date.today().isoformat()
    destino.write_text(json.dumps(crudo, ensure_ascii=False), encoding="utf-8")
    print("listo", flush=True)


if __name__ == "__main__":
    main()
