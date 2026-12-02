"""
Los congresistas del Perú de 2000 a 2031 para la sección Congreso de Vigía (2026-12-02; el usuario: «una sección llamada
CONGRESO… todos los congresistas electos ahora, de 2021-2026, 2016-2021, desde el 2000… con fichas, trazabilidad,
líneas de tiempo»). Paso 1: la lista y la ficha oficial de cada uno → frontend/data/congreso/crudo_congresistas.json.

  2000-2001 a 2021-2026: el portal del Congreso (www3.congreso.gob.pe/pleno/congresistas/, su robots.txt lo permite):
      la lista por periodo (un POST con su token) y la ficha de cada uno (votos, inicio, término, partido, bancada,
      distrito, condición y la foto oficial, que se enlaza, no se copia).
  2026-2031: la API pública de WordPress del Senado y de la Cámara de Diputados (senado.congreso.gob.pe,
      diputados.congreso.gob.pe, /wp-json/wp/v2/senador y /diputado).

Sin DNI: el Congreso no lo publica aquí. Un pedido a la vez, con pausa y un User-Agent que dice quién somos.

    python frontend/scripts/congreso/congresistas.py
"""
import datetime as dt
import html
import json
import re
import sys
import time
from pathlib import Path

import requests

SALIDA = Path(__file__).resolve().parents[2] / "data" / "congreso"
SALIDA.mkdir(parents=True, exist_ok=True)
W3 = "https://www3.congreso.gob.pe/pleno/congresistas/"
PERIODOS = {"3": "2000-2001", "4": "2001-2006", "5": "2006-2011", "6": "2011-2016", "7": "2016-2021", "13": "2021-2026"}
s = requests.Session()
s.headers["User-Agent"] = "Gobserva/1.0 (+https://gobserva.cloud; datos abiertos)"
PAUSA = 1.2


def texto(h: str) -> str:
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", h)).split())


def pedir(metodo: str, url: str, **kw) -> requests.Response:
    for intento in range(4):
        try:
            r = s.request(metodo, url, timeout=60, **kw)
            if r.status_code < 500:
                return r
        except requests.RequestException:
            pass
        time.sleep(5 * (intento + 1))
    raise SystemExit(f"no respondió: {url}")


def lista(periodo: str) -> list[dict]:
    """La lista de un periodo: nombre, bancada, correo y el id de su ficha."""
    r = pedir("GET", W3)
    token = re.search(r"name=\"_csrf_token\"[^>]*value=\"([^\"]+)\"", r.text) or re.search(r"name='_csrf_token'[^>]*value='([^']+)'", r.text)
    time.sleep(PAUSA)
    r = pedir("POST", W3, data={"_csrf_token": token.group(1) if token else "", "idRegistroPadre": periodo})
    filas = []
    for tr in re.findall(r"<tr.*?</tr>", r.text, flags=re.S):
        m = re.search(r"href=\"(\?K=290&(?:amp;)?TPL=if0&(?:amp;)?a=iv&(?:amp;)?id=(\d+))\"", tr)
        if not m:
            continue
        celdas = [texto(c) for c in re.findall(r"<td[^>]*>(.*?)</td>", tr, flags=re.S)]
        celdas = [c for c in celdas if c]
        filas.append({"id_ficha": int(m.group(2)), "celdas": celdas})
    return filas


CAMPOS = {
    "Nombres": "nombre",
    "Votación Obtenida": "votos",
    "Inicio": "inicio",
    "Término": "termino",
    "Grupo o Partido Político": "partido",
    "Bancada": "bancada",
    "Distrito Electoral": "distrito",
    "Condición": "condicion",
}


def ficha(id_ficha: int) -> dict:
    r = pedir("GET", W3, params={"K": "290", "TPL": "if0", "a": "iv", "id": str(id_ficha)})
    t = texto(re.sub(r"<script.*?</script>|<style.*?</style>", "", r.text, flags=re.S))
    datos: dict = {}
    claves = list(CAMPOS)
    for i, k in enumerate(claves):
        fin = "|".join([re.escape(x) + ":" for x in claves[i + 1:]] + ["Web:", "Guardando", "Datos Generales", "Periodo de Funciones:"])
        m = re.search(re.escape(k) + r":\s*(.*?)\s*(?:" + fin + r"|$)", t)
        if m:
            datos[CAMPOS[k]] = m.group(1).strip() or None
    foto = re.search(r"<img[^>]+src=\"(/Storage/tbl_congresistas/[^\"]+)\"", r.text)
    datos["foto"] = f"https://www3.congreso.gob.pe{foto.group(1)}" if foto else None
    web = re.search(r"href=\"(https?://[^\"]+)\"[^>]*>\s*Ver Web", r.text)
    datos["web"] = web.group(1) if web else None
    if datos.get("votos"):
        datos["votos"] = int(re.sub(r"\D", "", datos["votos"]) or 0) or None
    for k in ("inicio", "termino"):
        if datos.get(k):
            try:
                datos[k] = dt.datetime.strptime(datos[k], "%d-%b-%Y").date().isoformat()
            except ValueError:
                pass
    return datos


def wordpress(camara: str) -> list[dict]:
    """Senadores o diputados 2026-2031 por la API REST de WordPress de su sitio."""
    base = f"https://{'senado' if camara == 'senado' else 'diputados'}.congreso.gob.pe/wp-json/wp/v2/{'senador' if camara == 'senado' else 'diputado'}"
    salida, pagina = [], 1
    while True:
        r = pedir("GET", base, params={"per_page": 100, "page": pagina, "_fields": "id,title,link,class_list,featured_media"})
        if r.status_code != 200:
            break
        datos = r.json()
        if not datos:
            break
        for d in datos:
            clases = d.get("class_list") or []
            if isinstance(clases, dict):
                clases = list(clases.values())
            salida.append({"camara": camara, "wp_id": d["id"], "nombre": texto(d["title"]["rendered"]), "link": d["link"], "clases": clases,
                           "featured_media": d.get("featured_media") or None})
        if len(datos) < 100:
            break
        pagina += 1
        time.sleep(PAUSA)
    return salida


def main() -> None:
    destino = SALIDA / "crudo_congresistas.json"
    crudo = json.loads(destino.read_text(encoding="utf-8")) if destino.exists() else {"periodos": {}, "fichas": {}}
    for codigo, nombre in PERIODOS.items():
        if codigo not in crudo["periodos"]:
            filas = lista(codigo)
            crudo["periodos"][codigo] = {"periodo": nombre, "filas": filas}
            print(nombre, len(filas), "congresistas", flush=True)
            destino.write_text(json.dumps(crudo, ensure_ascii=False), encoding="utf-8")
            time.sleep(PAUSA)
    ids = sorted({f["id_ficha"] for p in crudo["periodos"].values() for f in p["filas"]})
    faltan = [i for i in ids if str(i) not in crudo["fichas"]]
    print("fichas:", len(ids), "faltan", len(faltan), flush=True)
    for k, i in enumerate(faltan):
        crudo["fichas"][str(i)] = ficha(i)
        if k % 25 == 0:
            print("  ficha", k, "de", len(faltan), crudo["fichas"][str(i)].get("nombre"), flush=True)
            destino.write_text(json.dumps(crudo, ensure_ascii=False), encoding="utf-8")
        time.sleep(PAUSA)
    if "2026" not in crudo or any("featured_media" not in x for x in crudo["2026"]):
        crudo["2026"] = wordpress("senado") + wordpress("diputados")
        print("2026-2031:", len(crudo["2026"]), flush=True)
    # La foto oficial de cada senador y diputado: la URL del archivo en la biblioteca de medios de su web (se enlaza).
    for k, x in enumerate(crudo["2026"]):
        if "foto" in x or not x.get("featured_media"):
            continue
        sitio = "senado" if x["camara"] == "senado" else "diputados"
        r = pedir("GET", f"https://{sitio}.congreso.gob.pe/wp-json/wp/v2/media/{x['featured_media']}", params={"_fields": "source_url"})
        x["foto"] = r.json().get("source_url") if r.status_code == 200 else None
        if k % 25 == 0:
            print("  foto", k, "de", len(crudo["2026"]), flush=True)
            destino.write_text(json.dumps(crudo, ensure_ascii=False), encoding="utf-8")
        time.sleep(PAUSA)
    # La votación obtenida y la condición de cada senador y diputado, de su página pública («Votación obtenida 4,040»).
    for k, x in enumerate(crudo["2026"]):
        if "votos" in x:
            continue
        r = pedir("GET", x["link"])
        t = texto(re.sub(r"<script.*?</script>|<style.*?</style>", "", r.text, flags=re.S)) if r.status_code == 200 else ""
        m = re.search(r"Votaci[oó]n obtenida\s+([\d.,]+)", t)
        x["votos"] = int(re.sub(r"\D", "", m.group(1))) if m else None
        m = re.search(r"Condici[oó]n\s+(.+?)\s+Votaci[oó]n obtenida", t)
        x["condicion"] = m.group(1).strip() if m else None
        if k % 25 == 0:
            print("  página", k, "de", len(crudo["2026"]), x["nombre"], x["votos"], x["condicion"], flush=True)
            destino.write_text(json.dumps(crudo, ensure_ascii=False), encoding="utf-8")
        time.sleep(PAUSA)
    crudo["consultado"] = dt.date.today().isoformat()
    destino.write_text(json.dumps(crudo, ensure_ascii=False), encoding="utf-8")
    print("listo", flush=True)


if __name__ == "__main__":
    main()
