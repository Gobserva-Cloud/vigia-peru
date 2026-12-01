"""
La vida del mar peruano → frontend/data/naturaleza/mar_vida.json

(Gobserva Naturaleza, 2026-12-01; el usuario: «busquemos datasets… de animales, flora, fauna».)

OBIS, el sistema mundial de información sobre la biodiversidad del océano (api.obis.org, abierto y sin clave; zona 190 =
el mar del Perú): cuántos registros y especies hay, desde cuándo, las especies más registradas, las amenazadas según la
UICN y una grilla de registros para el mapa. El nombre en español y una foto con licencia abierta (CC0, CC BY, CC BY-SA,
revisada foto por foto) salen de iNaturalist. Sin personas.

    python frontend/scripts/naturaleza/mar_vida.py
"""
import requests

from comun import escribir, hoy
from especies import LICENCIAS, pedir

OBIS = "https://api.obis.org/v3"
ZONA = 190
CATEGORIA = {"CR": "En peligro crítico", "EN": "En peligro", "VU": "Vulnerable", "NT": "Casi amenazada"}
GRUPO = {"Aves": "ave", "Mammalia": "mamífero", "Elasmobranchii": "tiburón o raya", "Actinopteri": "pez", "Teleostei": "pez", "Testudines": "tortuga", "Reptilia": "reptil", "Anthozoa": "coral", "Holocephali": "quimera"}


def obis(ruta: str, **params) -> dict:
    r = requests.get(f"{OBIS}{ruta}", params={"areaid": ZONA, **params}, timeout=90, headers={"user-agent": "gobserva-naturaleza/0.1 (datos abiertos)"})
    r.raise_for_status()
    return r.json()


def en_espanol(cientifico: str) -> dict:
    """El nombre en español y una foto abierta, de iNaturalist (taxa: la foto curada con licencia abierta)."""
    d = pedir("/taxa", {"q": cientifico, "locale": "es", "per_page": 1, "rank": "species"})
    t = (d.get("results") or [{}])[0]
    if not t or (t.get("name") or "").lower() != cientifico.lower():
        return {}
    salida = {"inat": t["id"], "nombre": t.get("preferred_common_name")}
    detalle = pedir(f"/taxa/{t['id']}", {"locale": "es"})
    for tp in (detalle.get("results") or [{}])[0].get("taxon_photos", []):
        f = tp.get("photo") or {}
        lic = (f.get("license_code") or "").lower()
        if lic in LICENCIAS and f.get("medium_url"):
            salida["foto"] = {"m": f["medium_url"], "a": (f.get("attribution") or "").replace("(c) ", "").split(",")[0].strip() or None, "l": LICENCIAS[lic]}
            break
    return salida


def grupo(r: dict) -> str:
    for k in ("class", "superclass", "subclass", "order"):
        if r.get(k) in GRUPO:
            return GRUPO[r[k]]
    return "otro"


def main() -> None:
    est = obis("/statistics")
    roja = obis("/checklist/redlist", size=100)["results"]
    top = obis("/checklist", size=40)["results"]
    grilla = obis("/occurrence/grid/3")
    amenazadas = []
    for r in sorted(roja, key=lambda x: (["CR", "EN", "VU", "NT"].index(x["category"]) if x.get("category") in CATEGORIA else 9, -x.get("records", 0))):
        if r.get("category") not in CATEGORIA:
            continue
        amenazadas.append({"cientifico": r["scientificName"], "categoria": r["category"], "registros": r.get("records", 0), "grupo": grupo(r), **en_espanol(r["scientificName"])})
    mas = []
    for r in top:
        if r.get("taxonRank") != "Species":
            continue
        mas.append({"cientifico": r["scientificName"], "registros": r.get("records", 0), "grupo": grupo(r), **en_espanol(r["scientificName"])})
        if len(mas) >= 12:
            break
    celdas = [[round(sum(p[0] for p in f["geometry"]["coordinates"][0][:4]) / 4, 2), round(sum(p[1] for p in f["geometry"]["coordinates"][0][:4]) / 4, 2), f["properties"]["n"]] for f in grilla.get("features", [])]
    escribir("mar_vida", {
        "consultado": hoy(),
        "fuente": {"nombre": "OBIS, Ocean Biodiversity Information System (UNESCO)", "url": "https://obis.org/area/190"},
        "nota": "Registros de especies en el mar del Perú reunidos de 138 bases de datos (museos, cruceros científicos, monitoreos). Un registro es una vez que alguien vio o colectó la especie; más registros dice dónde se buscó más, no siempre dónde hay más.",
        "totales": {"registros": est["records"], "especies": est["species"], "bases": est["datasets"], "desde": est["yearrange"][0], "hasta": est["yearrange"][1]},
        "categorias": CATEGORIA,
        "amenazadas": amenazadas,
        "mas_registradas": mas,
        "grilla": {"lado": 1.40625, "celdas": celdas},
    })
    print(est, len(amenazadas), "amenazadas,", len(mas), "más registradas,", len(celdas), "celdas")


if __name__ == "__main__":
    main()
