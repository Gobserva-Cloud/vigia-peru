"""
Fotos, cantos e ilustraciones de cada especie con ficha → frontend/data/naturaleza/especies_medios.json

(Gobserva Naturaleza, 2026-12-01; el usuario: «busquemos datasets, imágenes, etc. de animales, flora, fauna».)

  galería       Las fotos con más votos de observaciones confirmadas EN EL PERÚ (iNaturalist, lugar 7513), sólo con
                licencia CC0, CC BY o CC BY-SA, revisada foto por foto (el filtro de iNaturalist es por observación).
                Hasta 8, de observaciones distintas. Se enlazan desde inaturalist-open-data (AWS Open Data).
  sonido        El canto o la llamada con más votos y licencia abierta (iNaturalist), del Perú si lo hay; si no, de
                otro país (es la misma especie). Sólo aves, anfibios, mamíferos e insectos. Se enlaza; el navegador lo
                toca sólo cuando alguien pulsa reproducir.
  ilustraciones Láminas antiguas de Wikimedia Commons (la categoría «<especie> (illustrations)»), sólo de dominio
                público, CC0, CC BY o CC BY-SA, en el ancho estándar de 500 px (Commons rechaza los demás).

El crédito (autor y licencia) va con cada cosa. Nunca la foto «por defecto» de iNaturalist sin revisar su licencia (la
del gallito de las rocas es CC BY-NC-ND). Pide de a uno por segundo a cada servicio y guarda en caché lo ya pedido.

    python frontend/scripts/naturaleza/especies_medios.py
"""
import html
import json
import re
import time

import requests

from especies import DATOS, LICENCIAS, pedir

ABIERTAS = "cc-by,cc0,cc-by-sa"
CON_SONIDO = {"aves", "anfibios", "mamiferos", "insectos"}
COMMONS = "https://commons.wikimedia.org/w/api.php"
LIBRE_COMMONS = re.compile(r"public domain|^pd|cc0|^cc[ -]by(?:[ -]sa)?[ -]?\d|no restrictions", re.I)
NO_LIBRE = re.compile(r"\bnc\b|\bnd\b|non-?commercial|no derivatives", re.I)

wiki = requests.Session()
wiki.headers["User-Agent"] = "gobserva-naturaleza/0.1 (datos abiertos; ilustraciones de especies)"
ultimo_wiki = [0.0]


def tamano(url: str, t: str) -> str:
    return re.sub(r"/(square|small|medium|large|original|thumb)\.", f"/{t}.", url)


def galeria(taxon: int) -> list[dict]:
    d = pedir("/observations", {"taxon_id": taxon, "place_id": 7513, "photo_license": ABIERTAS, "quality_grade": "research", "order_by": "votes", "photos": "true", "per_page": 20})
    fotos = []
    for o in d.get("results", []):
        for f in o.get("photos", [])[:1]:  # una por observación: más variedad
            lic = (f.get("license_code") or "").lower()
            if lic not in LICENCIAS or not f.get("url"):
                continue
            fotos.append({
                "m": tamano(f["url"], "medium"),
                "g": tamano(f["url"], "large"),
                "a": html.unescape(re.sub(r"\s*\(c\)\s*", "", f.get("attribution") or "").split(",")[0]).strip() or None,
                "l": LICENCIAS[lic],
                "u": f"https://www.inaturalist.org/photos/{f['id']}",
            })
        if len(fotos) >= 8:
            break
    return fotos


def sonido(taxon: int) -> dict | None:
    for lugar in (7513, None):
        params = {"taxon_id": taxon, "sounds": "true", "sound_license": ABIERTAS, "quality_grade": "research", "order_by": "votes", "per_page": 5}
        if lugar:
            params["place_id"] = lugar
        d = pedir("/observations", params)
        for o in d.get("results", []):
            for s in o.get("sounds", []):
                lic = (s.get("license_code") or "").lower()
                if lic in LICENCIAS and s.get("file_url"):
                    return {
                        "url": s["file_url"],
                        "a": html.unescape(re.sub(r"\s*\(c\)\s*", "", s.get("attribution") or "").split(",")[0]).strip() or None,
                        "l": LICENCIAS[lic],
                        "u": f"https://www.inaturalist.org/observations/{o['id']}",
                        "peru": bool(lugar),
                    }
    return None


def commons(params: dict) -> dict:
    for intento in range(4):
        espera = 1.2 - (time.time() - ultimo_wiki[0])
        if espera > 0:
            time.sleep(espera)
        ultimo_wiki[0] = time.time()
        try:
            r = wiki.get(COMMONS, params={**params, "format": "json", "formatversion": 2}, timeout=60)
        except requests.RequestException:
            time.sleep(5 * (intento + 1))
            continue
        if r.status_code == 429:
            time.sleep(20 * (intento + 1))
            continue
        if r.status_code == 200:
            return r.json()
        time.sleep(3)
    return {}


def limpio(h: str | None) -> str | None:
    if not h:
        return None
    t = re.sub(r"<[^>]+>", "", html.unescape(h)).strip()
    return re.sub(r"\s+", " ", t)[:120] or None


def ilustraciones(cientifico: str) -> list[dict]:
    d = commons({
        "action": "query", "generator": "categorymembers", "gcmtitle": f"Category:{cientifico} (illustrations)", "gcmtype": "file", "gcmlimit": 6,
        "prop": "imageinfo", "iiprop": "url|mime|extmetadata", "iiurlwidth": 500,
        "iiextmetadatafilter": "Artist|LicenseShortName|Credit|DateTimeOriginal|ObjectName",
    })
    salida = []
    for p in d.get("query", {}).get("pages", []):
        ii = (p.get("imageinfo") or [{}])[0]
        meta = ii.get("extmetadata") or {}
        lic = (meta.get("LicenseShortName") or {}).get("value", "")
        if ii.get("mime") not in ("image/jpeg", "image/png") or not LIBRE_COMMONS.search(lic) or NO_LIBRE.search(lic) or not ii.get("thumburl"):
            continue
        fecha = limpio((meta.get("DateTimeOriginal") or {}).get("value"))
        anio = re.search(r"1[5-9]\d\d", fecha or "")
        salida.append({
            "m": ii["thumburl"].split("?")[0],
            "a": re.sub(r"(Unknown author)+", "Autor desconocido", limpio((meta.get("Artist") or {}).get("value")) or "Autor desconocido"),
            "l": "Dominio público" if re.search(r"public domain|^pd|no restrictions", lic, re.I) else lic,
            "t": limpio((meta.get("ObjectName") or {}).get("value")) or re.sub(r"^File:|\.\w+$", "", p.get("title", "")),
            "anio": int(anio.group(0)) if anio else None,
            "u": ii.get("descriptionurl"),
        })
        if len(salida) >= 3:
            break
    return salida


PUBLICO = DATOS.parents[1] / "public" / "naturaleza" / "especies-medios"
PARTES = 64


def main() -> None:
    """Escribe public/naturaleza/especies-medios/NN.json (número de iNaturalist módulo 64): la ficha los pide desde el
    navegador, así no engordan el Worker (con 2 000 especies serían unos 4 MB). Retoma lo ya hecho."""
    e = json.loads((DATOS / "especies.json").read_text(encoding="utf-8"))
    especies: dict[int, tuple[str, str]] = {}
    for g in e["grupos"]:
        for s in g["especies"]:
            especies[s["id"]] = (s["cientifico"], g["clave"])
    for s in e["amenazadas"] + e["endemicas"]:
        especies.setdefault(s["id"], (s["cientifico"], ""))
    hecho: dict[str, dict] = {}
    for f in PUBLICO.glob("*.json"):
        hecho.update(json.loads(f.read_text(encoding="utf-8")))
    viejo = DATOS / "especies_medios.json"
    if viejo.exists():
        for k, v in json.loads(viejo.read_text(encoding="utf-8"))["especies"].items():
            hecho.setdefault(k, v)

    def guardar() -> None:
        PUBLICO.mkdir(parents=True, exist_ok=True)
        partes: dict[int, dict] = {}
        for k, v in hecho.items():
            if int(k) in especies:
                partes.setdefault(int(k) % PARTES, {})[k] = v
        for n, d in partes.items():
            (PUBLICO / f"{n:02d}.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    pendientes = [(t, c, g) for t, (c, g) in sorted(especies.items()) if str(t) not in hecho]
    print(len(especies), "especies;", len(pendientes), "por hacer", flush=True)
    for i, (taxon, cientifico, grupo) in enumerate(pendientes):
        x: dict = {"galeria": galeria(taxon)}
        # El canto: para los animales que suenan (si no se sabe el grupo, se prueba igual).
        if not grupo or any(k in grupo.lower() for k in CON_SONIDO):
            son = sonido(taxon)
            if son:
                x["sonido"] = son
        ils = ilustraciones(cientifico)
        if ils:
            x["ilustraciones"] = ils
        hecho[str(taxon)] = x
        if i % 25 == 0:
            print(f"{i + 1}/{len(pendientes)} {cientifico}: {len(x['galeria'])} fotos, {'canto' if 'sonido' in x else 'sin canto'}, {len(ils)} láminas", flush=True)
            guardar()
    guardar()
    con = [v for k, v in hecho.items() if int(k) in especies]
    print(len(con), "especies;", sum(len(v["galeria"]) for v in con), "fotos;", sum(1 for v in con if "sonido" in v), "cantos;", sum(len(v.get("ilustraciones", [])) for v in con), "láminas")


if __name__ == "__main__":
    main()
