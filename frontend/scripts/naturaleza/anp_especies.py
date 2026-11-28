"""
Las especies registradas dentro de cada área protegida → frontend/data/naturaleza/anp_especies.json

iNaturalist (API abierta, sin clave): para el rectángulo de cada área del SERNANP (anp.json), cuántas especies tienen
observaciones confirmadas («grado de investigación») y las más registradas, con su nombre común en español y su foto, sólo
si la foto es CC0, CC BY o CC BY-SA. Es el rectángulo que encierra el área, no su límite exacto: la ficha lo dice.
Un pedido por segundo (lo que pide iNaturalist).

    python frontend/scripts/naturaleza/anp_especies.py
"""
import json
import time
from pathlib import Path

import requests

DATOS = Path(__file__).resolve().parents[2] / "data" / "naturaleza"
S = requests.Session()
S.headers["User-Agent"] = "GobservaNaturaleza/0.1 (https://naturaleza.gobserva.cloud; datos abiertos)"
LIBRES = {"cc0": "CC0", "cc-by": "CC BY", "cc-by-sa": "CC BY-SA"}
GRUPOS = {"Aves": "ave", "Mammalia": "mamífero", "Reptilia": "reptil", "Amphibia": "anfibio", "Actinopterygii": "pez", "Insecta": "insecto", "Arachnida": "arácnido", "Plantae": "planta", "Fungi": "hongo", "Mollusca": "molusco"}


def pedir(params: dict) -> dict:
    for intento in range(4):
        r = S.get("https://api.inaturalist.org/v1/observations/species_counts", params=params, timeout=60)
        if r.status_code == 429 or r.status_code >= 500:
            time.sleep(10 * (intento + 1))
            continue
        r.raise_for_status()
        return r.json()
    return {"total_results": 0, "results": []}


def main() -> None:
    anp = json.loads((DATOS / "anp.json").read_text(encoding="utf-8"))
    destino = DATOS / "anp_especies.json"
    hecho = json.loads(destino.read_text(encoding="utf-8"))["areas"] if destino.exists() else {}
    for k, a in enumerate(anp["areas"]):
        if a["codigo"] in hecho:
            continue
        o, s, e, n = a["bbox"]
        j = pedir({"swlng": o, "swlat": s, "nelng": e, "nelat": n, "quality_grade": "research", "locale": "es", "preferred_place_id": 7513, "per_page": 100})
        especies = []
        for x in j.get("results", []):
            t = x["taxon"]
            f = t.get("default_photo") or {}
            if t.get("rank") != "species" or f.get("license_code") not in LIBRES or not f.get("medium_url"):
                continue
            especies.append({
                "nombre": (t.get("preferred_common_name") or t["name"]).strip(),
                "cientifico": t["name"],
                "grupo": GRUPOS.get(t.get("iconic_taxon_name") or "", "otro"),
                "n": x["count"],
                "foto": f["medium_url"],
                "autor": (f.get("attribution") or "").replace("(c) ", "").split(",")[0][:60],
                "licencia": LIBRES[f["license_code"]],
                "url": f"https://www.inaturalist.org/taxa/{t['id']}",
            })
            if len(especies) >= 8:
                break
        hecho[a["codigo"]] = {"especies": j.get("total_results", 0), "destacadas": especies}
        if k % 20 == 0:
            print(k, a["nombre"], j.get("total_results"), len(especies), flush=True)
            destino.write_text(json.dumps({"consultado": time.strftime("%Y-%m-%d"), "areas": hecho}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        time.sleep(1.05)
    destino.write_text(json.dumps({"consultado": time.strftime("%Y-%m-%d"), "areas": hecho}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("anp_especies.json:", len(hecho), "áreas,", sum(1 for v in hecho.values() if v["especies"]), "con especies")


if __name__ == "__main__":
    main()
