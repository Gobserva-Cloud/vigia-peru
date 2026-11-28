"""
Fotos y textos de las áreas protegidas de Gobserva Naturaleza → frontend/data/naturaleza/anp_extra.json

  Wikidata (CC0): las áreas protegidas del Perú, con su imagen (P18) y su artículo en Wikipedia en español. Se emparejan con
      las del SERNANP (anp.json) por el nombre, sin tildes ni mayúsculas.
  Wikipedia en español (CC BY-SA 4.0): el primer párrafo del artículo y, si Wikidata no trae imagen, la del artículo.
  Wikimedia Commons: la miniatura de 960 px, el autor y la licencia; sólo CC0, CC BY, CC BY-SA o dominio público.

    python frontend/scripts/naturaleza/anp_extra.py
"""
import json
import re
import time
import unicodedata
from pathlib import Path
from urllib.parse import unquote

import requests

DATOS = Path(__file__).resolve().parents[2] / "data" / "naturaleza"
# Wikimedia pide que quien usa su API se identifique con un contacto: va la dirección pública del sitio.
S = requests.Session()
S.headers["User-Agent"] = "GobservaNaturaleza/0.1 (https://naturaleza.gobserva.cloud; datos abiertos)"
LIBRE = re.compile(r"CC BY|CC0|Public domain|^PD", re.I)

CONSULTA = """SELECT ?item ?nombre ?img ?art WHERE {
  ?item wdt:P17 wd:Q419 ; wdt:P31/wdt:P279* wd:Q473972 .
  OPTIONAL { ?item wdt:P18 ?img }
  OPTIONAL { ?art schema:about ?item ; schema:isPartOf <https://es.wikipedia.org/> }
  ?item rdfs:label ?nombre FILTER(lang(?nombre)="es")
}"""


def normal(s: str) -> str:
    s = unicodedata.normalize("NFKD", s.lower())
    s = "".join(c for c in s if not unicodedata.combining(c))
    return " ".join(re.sub(r"[^a-z0-9 ]+", " ", s).split())


def clave(s: str) -> str:
    """Para emparejar nombres escritos distinto: sin «de», «del», «la»… ni espacios («Machupicchu» y «Machu Picchu»)."""
    return "".join(w for w in normal(s).split() if w not in {"de", "del", "la", "las", "los", "el", "y"})


def api(url: str, params: dict) -> dict:
    for intento in range(4):
        r = S.get(url, params={**params, "format": "json"}, timeout=90)
        if r.status_code == 429:
            time.sleep(15 * (intento + 1))
            continue
        r.raise_for_status()
        return r.json()
    raise RuntimeError("demasiados pedidos")


def main() -> None:
    anp = json.loads((DATOS / "anp.json").read_text(encoding="utf-8"))
    por_nombre = {clave(a["nombre"]): a["codigo"] for a in anp["areas"]}
    filas = S.get("https://query.wikidata.org/sparql", params={"query": CONSULTA, "format": "json"}, timeout=180).json()["results"]["bindings"]
    pares: dict[str, dict] = {}
    for f in filas:
        codigo = por_nombre.get(clave(f["nombre"]["value"]))
        if not codigo:
            continue
        x = pares.setdefault(codigo, {"wikidata": f["item"]["value"].rsplit("/", 1)[-1]})
        if "img" in f and "img" not in x:
            x["img"] = "File:" + unquote(f["img"]["value"].rsplit("/", 1)[-1])
        if "art" in f and "art" not in x:
            x["art"] = unquote(f["art"]["value"].rsplit("/", 1)[-1]).replace("_", " ")
    print("emparejadas:", len(pares), "de", len(anp["areas"]))

    # Wikipedia: el primer párrafo y la imagen del artículo.
    arts = [x["art"] for x in pares.values() if "art" in x]
    resumenes: dict[str, dict] = {}
    for k in range(0, len(arts), 20):
        j = api("https://es.wikipedia.org/w/api.php", {
            "action": "query", "titles": "|".join(arts[k:k + 20]), "prop": "extracts|pageimages", "exintro": 1, "explaintext": 1,
            "exsentences": 3, "piprop": "name", "redirects": 1,
        })
        redir = {r["from"]: r["to"] for r in j["query"].get("redirects", [])}
        for p in j["query"]["pages"].values():
            resumenes[p["title"]] = {"resumen": (p.get("extract") or "").strip(), "imagen": p.get("pageimage")}
        for a, b in redir.items():
            if b in resumenes:
                resumenes[a] = resumenes[b]
        time.sleep(1)

    # Commons: la licencia y el autor de cada imagen.
    for x in pares.values():
        w = resumenes.get(x.get("art", ""), {})
        if "img" not in x and w.get("imagen"):
            x["img"] = "File:" + w["imagen"]
    imgs = sorted({x["img"] for x in pares.values() if "img" in x})
    info: dict[str, dict] = {}
    for k in range(0, len(imgs), 25):
        j = api("https://commons.wikimedia.org/w/api.php", {
            "action": "query", "titles": "|".join(imgs[k:k + 25]), "prop": "imageinfo", "iiprop": "url|extmetadata", "iiurlwidth": 960,
        })
        norm = {n["to"]: n["from"] for n in j["query"].get("normalized", [])}
        for p in j["query"]["pages"].values():
            ii = (p.get("imageinfo") or [None])[0]
            if not ii:
                continue
            m = ii.get("extmetadata", {})
            lic = m.get("LicenseShortName", {}).get("value", "")
            if not LIBRE.search(lic) or re.search(r"\bNC\b|\bND\b", lic):
                continue
            autor = re.sub(r"<[^>]+>", "", m.get("Artist", {}).get("value", "")).strip() or "Wikimedia Commons"
            dato = {"url": ii["thumburl"].split("?")[0], "pagina": ii["descriptionurl"], "autor": re.sub(r"\s+", " ", autor)[:80], "licencia": lic}
            info[p["title"]] = dato
            if p["title"] in norm:
                info[norm[p["title"]]] = dato
        time.sleep(1)

    salida = {}
    for codigo, x in sorted(pares.items()):
        e: dict = {"wikidata": x["wikidata"]}
        if x.get("img") and info.get(x["img"]):
            e["imagen"] = info[x["img"]]
        w = resumenes.get(x.get("art", ""))
        if w and w["resumen"]:
            e["wikipedia"] = {"titulo": x["art"], "url": "https://es.wikipedia.org/wiki/" + x["art"].replace(" ", "_"), "resumen": w["resumen"][:700]}
        if len(e) > 1:
            salida[codigo] = e
    destino = DATOS / "anp_extra.json"
    destino.write_text(json.dumps({"consultado": time.strftime("%Y-%m-%d"), "areas": salida}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("anp_extra.json:", len(salida), "áreas,", sum(1 for v in salida.values() if "imagen" in v), "con foto,", sum(1 for v in salida.values() if "wikipedia" in v), "con texto")


if __name__ == "__main__":
    main()
