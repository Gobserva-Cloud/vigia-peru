"""
La flora y la fauna del Perú para Gobserva Naturaleza → frontend/data/naturaleza/especies.json.

iNaturalist (api.inaturalist.org, abierto y sin clave; lugar 7513 = Perú) dice qué especies registró la gente en el Perú,
con observaciones de «grado de investigación» (confirmadas por otros): cuántas especies por grupo, las más vistas, las
amenazadas y las endémicas. De cada especie se guarda el nombre en español, el estado de conservación (el del Perú si lo
hay, si no el de la UICN), un resumen de Wikipedia en español y una foto.

Las fotos: sólo con licencia CC0, CC BY o CC BY-SA (se pueden mostrar en cualquier sitio citando al autor); las «no
comerciales» (CC BY-NC) no se usan. Se prefieren fotos tomadas en el Perú. Se enlazan desde el depósito abierto de
iNaturalist (inaturalist-open-data, en AWS Open Data); el crédito va con cada foto.

Las cifras oficiales de especies del país (aves, anfibios, mamíferos, plantas) son las del MINAM («Cifras de la
Diversidad Biológica», 2019) y van escritas aquí con su fuente.

    python frontend/scripts/naturaleza/especies.py

Pide de a uno por segundo (lo que iNaturalist pide a quien usa su API) y guarda en caché lo ya pedido en la carpeta
temporal, para no volver a pedirlo si se corre de nuevo el mismo día.
"""
import datetime as dt
import hashlib
import html
import json
import re
import tempfile
import time
from pathlib import Path

import requests

DATOS = Path(__file__).resolve().parents[2] / "data" / "naturaleza"
API = "https://api.inaturalist.org/v1"
PERU = 7513
AGENTE = "gobserva-naturaleza/0.1 (compatible; datos abiertos)"
CACHE = Path(tempfile.gettempdir()) / "gobserva-naturaleza-inat"
LICENCIAS = {"cc0": "CC0", "cc-by": "CC BY", "cc-by-sa": "CC BY-SA"}

GRUPOS = [
    ("aves", "Aves", "Aves"),
    ("mamiferos", "Mamíferos", "Mammalia"),
    ("anfibios", "Anfibios", "Amphibia"),
    ("reptiles", "Reptiles", "Reptilia"),
    ("peces", "Peces", "Actinopterygii"),
    ("insectos", "Insectos", "Insecta"),
    ("plantas", "Plantas", "Plantae"),
    ("hongos", "Hongos", "Fungi"),
]
# Cuántas especies por grupo (2026-12-01, el usuario: «SOLO 30»; antes eran 30 por grupo y 48 amenazadas y endémicas).
POR_GRUPO = {"aves": 300, "mamiferos": 150, "anfibios": 150, "reptiles": 150, "peces": 150, "insectos": 300, "plantas": 400, "hongos": 100}
TOPE_AMENAZADAS = 300
TOPE_ENDEMICAS = 300

# MINAM, «Cifras de la Diversidad Biológica» (diciembre de 2019): especies conocidas en el Perú.
OFICIALES = {
    "fuente": {"nombre": "Ministerio del Ambiente, Cifras de la Diversidad Biológica (2019)",
               "url": "https://bioseguridad.minam.gob.pe/wp-content/uploads/2020/01/Cifras_de_la_Diversidad_Biol%C3%B3gica.pdf"},
    "aves": 1857,
    "anfibios": 622,
    "mamiferos": 559,
    "plantas": 20000,  # «más de 20 mil especies de flora»
}

ESTADOS = {
    "CR": "En peligro crítico", "EN": "En peligro", "VU": "Vulnerable", "NT": "Casi amenazada", "LC": "Preocupación menor",
    "DD": "Datos insuficientes", "EX": "Extinta", "EW": "Extinta en estado silvestre",
}

sesion = requests.Session()
sesion.headers["User-Agent"] = AGENTE
ultimo = [0.0]


def pedir(ruta: str, params: dict) -> dict:
    clave = hashlib.sha1(json.dumps([ruta, params], sort_keys=True).encode()).hexdigest()
    archivo = CACHE / f"{dt.date.today().isoformat()}-{clave}.json"
    if archivo.exists():
        return json.loads(archivo.read_text(encoding="utf-8"))
    for intento in range(5):
        espera = 1.05 - (time.time() - ultimo[0])
        if espera > 0:
            time.sleep(espera)
        ultimo[0] = time.time()
        try:
            r = sesion.get(f"{API}{ruta}", params=params, timeout=60)
        except requests.RequestException:
            time.sleep(5 * (intento + 1))
            continue
        if r.status_code == 429:
            time.sleep(30)
            continue
        if r.status_code == 200:
            CACHE.mkdir(parents=True, exist_ok=True)
            archivo.write_text(r.text, encoding="utf-8")
            return r.json()
        time.sleep(3 * (intento + 1))
    raise RuntimeError(f"iNaturalist no respondió: {ruta}")


def conteos(**filtros) -> dict:
    return pedir("/observations/species_counts", {"place_id": PERU, "quality_grade": "research", "locale": "es", "per_page": 50, **filtros})


def estado_de(taxon: dict) -> dict | None:
    """El estado de conservación en el Perú (si iNaturalist lo tiene para el país), si no el mundial de la UICN."""
    estados = taxon.get("conservation_statuses") or []
    peru = [e for e in estados if (e.get("place") or {}).get("id") == PERU]
    mundo = [e for e in estados if not e.get("place")]
    e = (peru or mundo or [None])[0]
    if not e:
        cs = taxon.get("conservation_status")
        if not cs:
            return None
        e = cs
    codigo = (e.get("status") or "").upper()
    if codigo not in ESTADOS:
        return None
    return {"codigo": codigo, "nombre": ESTADOS[codigo], "ambito": "Perú" if e in peru else "Mundo", "autoridad": e.get("authority")}


def resumen(texto: str | None) -> str | None:
    if not texto:
        return None
    t = re.sub(r"<[^>]+>", "", html.unescape(texto)).strip()
    t = re.sub(r"\s+", " ", t)
    if len(t) > 320:
        corte = t[:320].rsplit(". ", 1)[0]
        t = corte + "." if len(corte) > 120 else t[:317].rsplit(" ", 1)[0] + "…"
    return t


def foto_libre(taxon_id: int, taxon: dict) -> dict | None:
    """Una foto con licencia libre: primero de una observación confirmada en el Perú, si no de las fotos del taxón."""
    obs = pedir("/observations", {
        "taxon_id": taxon_id, "place_id": PERU, "quality_grade": "research", "photo_license": "cc0,cc-by,cc-by-sa",
        "order_by": "votes", "per_page": 3, "locale": "es",
    })
    for o in obs.get("results", []):
        for f in o.get("photos", []):
            lic = (f.get("license_code") or "").lower()
            if lic in LICENCIAS and f.get("url"):
                return armar_foto(f, lic, o.get("user", {}).get("name") or o.get("user", {}).get("login"), True)
    for tf in taxon.get("taxon_photos", []):
        f = tf.get("photo") or {}
        lic = (f.get("license_code") or "").lower()
        if lic in LICENCIAS and f.get("url"):
            return armar_foto(f, lic, None, False)
    return None


def armar_foto(f: dict, lic: str, autor: str | None, en_peru: bool) -> dict:
    url = f["url"]
    medio = re.sub(r"/square\.", "/medium.", url)
    grande = re.sub(r"/square\.", "/large.", url)
    atrib = f.get("attribution") or ""
    if not autor:
        m = re.match(r"\(c\)\s*([^,]+)", atrib)
        autor = m.group(1).strip() if m else None
    # Algunos nombres llegan mal codificados desde la fuente («CristÃ³bal»): se reparan si se puede.
    if autor and re.search(r"Ã.|Â.", autor):
        try:
            autor = autor.encode("latin-1").decode("utf-8")
        except (UnicodeEncodeError, UnicodeDecodeError):
            pass
    return {"medio": medio, "grande": grande, "autor": autor or "iNaturalist", "licencia": LICENCIAS[lic], "en_peru": en_peru}


AMENAZA = {"CR", "EN", "VU"}


def ficha(r: dict, solo_amenazadas: bool = False) -> dict | None:
    t = r["taxon"]
    detalle = pedir(f"/taxa/{t['id']}", {"locale": "es", "preferred_place_id": PERU})["results"][0]
    if solo_amenazadas and (estado_de(detalle) or {}).get("codigo") not in AMENAZA:
        return None
    foto = foto_libre(t["id"], detalle)
    if not foto:
        return None
    return {
        "id": t["id"],
        "nombre": detalle.get("preferred_common_name") or t.get("preferred_common_name") or t["name"],
        "cientifico": t["name"],
        "observaciones": r["count"],
        "estado": estado_de(detalle),
        "resumen": resumen(detalle.get("wikipedia_summary")),
        "wikipedia": detalle.get("wikipedia_url"),
        "foto": foto,
        "url": f"https://www.inaturalist.org/taxa/{t['id']}",
    }


def foto_del_taxon(r: dict, detalle: dict) -> dict | None:
    """Sin pedir nada más: la foto del conteo o una curada del taxón, si su licencia es libre (revisada foto por foto)."""
    f = r["taxon"].get("default_photo") or {}
    lic = (f.get("license_code") or "").lower()
    if lic in LICENCIAS and f.get("url"):
        return armar_foto(f, lic, None, False)
    for tf in detalle.get("taxon_photos", []):
        f = tf.get("photo") or {}
        lic = (f.get("license_code") or "").lower()
        if lic in LICENCIAS and f.get("url"):
            return armar_foto(f, lic, None, False)
    return None


def lista(resultados: list[dict], tope: int, ya: set[int], solo_amenazadas: bool = False, fotos_extra: int = 40) -> list[dict]:
    """Las fichas de una lista, de a 30 por pedido (/taxa/1,2,3…): con miles de especies, pedir de a una tomaba horas. Si
    el taxón no trae una foto libre, se busca una de una observación en el Perú, hasta `fotos_extra` veces."""
    salida: list[dict] = []
    candidatos = [r for r in resultados if r["taxon"].get("rank") == "species" and r["taxon"]["id"] not in ya]
    for i in range(0, len(candidatos), 30):
        if len(salida) >= tope:
            break
        lote = candidatos[i : i + 30]
        ids = ",".join(str(r["taxon"]["id"]) for r in lote)
        detalles = {t["id"]: t for t in pedir(f"/taxa/{ids}", {"locale": "es", "preferred_place_id": PERU}).get("results", [])}
        for r in lote:
            if len(salida) >= tope:
                break
            t = r["taxon"]
            detalle = detalles.get(t["id"]) or {}
            estado = estado_de(detalle)
            if solo_amenazadas and (estado or {}).get("codigo") not in AMENAZA:
                continue
            foto = foto_del_taxon(r, detalle)
            if not foto and fotos_extra > 0:
                fotos_extra -= 1
                foto = foto_libre(t["id"], detalle)
            if not foto:
                continue
            salida.append({
                "id": t["id"],
                "nombre": detalle.get("preferred_common_name") or t.get("preferred_common_name") or t["name"],
                "cientifico": t["name"],
                "observaciones": r["count"],
                "estado": estado,
                "resumen": resumen(detalle.get("wikipedia_summary")),
                "wikipedia": detalle.get("wikipedia_url"),
                "foto": foto,
                "url": f"https://www.inaturalist.org/taxa/{t['id']}",
            })
            ya.add(t["id"])
        print(f"    {len(salida)} de {tope}", flush=True)
    return salida


def todos_los_conteos(tope: int, **filtros) -> tuple[list[dict], int]:
    """Los conteos de especies, de a 500 por página, hasta juntar unas `tope` (con margen para las que no tienen foto)."""
    resultados: list[dict] = []
    total = 0
    pagina = 1
    while len(resultados) < tope * 1.6:
        d = conteos(per_page=500, page=pagina, **filtros)
        total = d["total_results"]
        resultados += d["results"]
        if len(d["results"]) < 500:
            break
        pagina += 1
    return resultados, total


def main() -> None:
    hoy = dt.date.today().isoformat()
    grupos = []
    for clave, nombre, iconico in GRUPOS:
        print(nombre, flush=True)
        resultados, total = todos_los_conteos(POR_GRUPO[clave], iconic_taxa=iconico)
        grupos.append({"clave": clave, "nombre": nombre, "especies_registradas": total, "especies": lista(resultados, POR_GRUPO[clave], set())})
    print("amenazadas", flush=True)
    # El filtro «threatened» de iNaturalist junta cualquier lista (CITES, por ejemplo): se quedan sólo las que están en
    # peligro crítico, en peligro o vulnerables, en el Perú o en la UICN.
    amenazadas = lista(todos_los_conteos(TOPE_AMENAZADAS * 2, threatened="true")[0], TOPE_AMENAZADAS, set(), solo_amenazadas=True, fotos_extra=150)
    print("endémicas", flush=True)
    endemicas = lista(todos_los_conteos(TOPE_ENDEMICAS, endemic="true")[0], TOPE_ENDEMICAS, set(), fotos_extra=150)
    total = conteos()["total_results"]
    especies = {
        "consultado": hoy,
        "fuente": {"nombre": "iNaturalist, observaciones confirmadas en el Perú", "url": "https://www.inaturalist.org/places/peru"},
        "nota": "Especies registradas por personas en iNaturalist con observaciones confirmadas por la comunidad; no es la lista completa del país. Fotos con licencia CC0, CC BY o CC BY-SA, con el crédito de su autor. Resúmenes de Wikipedia en español (CC BY-SA).",
        "oficiales": OFICIALES,
        "especies_registradas": total,
        "grupos": grupos,
        "amenazadas": amenazadas,
        "endemicas": endemicas,
    }
    DATOS.mkdir(parents=True, exist_ok=True)
    (DATOS / "especies.json").write_text(json.dumps(especies, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("especies.json:", total, "especies en total;", round((DATOS / "especies.json").stat().st_size / 1024), "KB")


if __name__ == "__main__":
    main()
