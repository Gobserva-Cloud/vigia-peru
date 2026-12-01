"""
El catálogo completo de las especies del Perú con foto libre → frontend/data/naturaleza/especies_catalogo.json

(Gobserva Naturaleza, 2026-12-01; el usuario: «el Perú tiene miles de plantas… no debe tener sólo 200 aves y ya».)

especies.json guarda las más vistas con su ficha completa (resumen de Wikipedia, lugares, galería). Este catálogo guarda
TODAS las especies con observaciones confirmadas en el Perú en iNaturalist (unas 19 800) que tienen una foto con licencia
libre (CC0, CC BY o CC BY-SA, revisada foto por foto): su nombre en español, su nombre científico, su grupo, cuántos
registros tiene, su estado de conservación y la foto. Se pide de a 500 (conteos) y de a 30 (detalles): unas 350
consultas, una por segundo.

    python frontend/scripts/naturaleza/especies_catalogo.py
"""
import json

from especies import AGENTE, DATOS, ESTADOS, LICENCIAS, PERU, armar_foto, conteos, estado_de, pedir  # noqa: F401

GRUPOS = [
    ("aves", "Aves", "Aves"),
    ("mamiferos", "Mamíferos", "Mammalia"),
    ("anfibios", "Anfibios", "Amphibia"),
    ("reptiles", "Reptiles", "Reptilia"),
    ("peces", "Peces", "Actinopterygii"),
    ("insectos", "Insectos", "Insecta"),
    ("aracnidos", "Arañas y alacranes", "Arachnida"),
    ("moluscos", "Caracoles y moluscos", "Mollusca"),
    ("plantas", "Plantas", "Plantae"),
    ("hongos", "Hongos", "Fungi"),
]


def foto_de(r: dict, detalle: dict) -> dict | None:
    for f in [r["taxon"].get("default_photo") or {}] + [tf.get("photo") or {} for tf in detalle.get("taxon_photos", [])]:
        lic = (f.get("license_code") or "").lower()
        if lic in LICENCIAS and f.get("url"):
            return armar_foto(f, lic, None, False)
    return None


def main() -> None:
    filas: list[list] = []
    grupos: dict[str, dict] = {}
    vistos: set[int] = set()
    for clave, nombre, iconico in GRUPOS:
        resultados: list[dict] = []
        pagina, total = 1, 0
        while True:
            d = conteos(iconic_taxa=iconico, per_page=500, page=pagina)
            total = d["total_results"]
            resultados += d["results"]
            if len(d["results"]) < 500 or pagina * 500 >= 10_000:
                break
            pagina += 1
        especies = [r for r in resultados if r["taxon"].get("rank") == "species" and r["taxon"]["id"] not in vistos]
        con_foto = 0
        for i in range(0, len(especies), 30):
            lote = especies[i : i + 30]
            ids = ",".join(str(r["taxon"]["id"]) for r in lote)
            detalles = {t["id"]: t for t in pedir(f"/taxa/{ids}", {"locale": "es", "preferred_place_id": PERU}).get("results", [])}
            for r in lote:
                t = r["taxon"]
                det = detalles.get(t["id"]) or {}
                # Sin foto libre también entra (2026-12-01: la lista tiene que estar completa); la página dibuja un ícono.
                foto = foto_de(r, det) or {"medio": None, "autor": None, "licencia": None}
                estado = estado_de(det)
                filas.append([
                    t["id"],
                    det.get("preferred_common_name") or t.get("preferred_common_name") or t["name"],
                    t["name"],
                    clave,
                    r["count"],
                    # «VU» de la UICN; «VU-PE» de la lista del Perú.
                    (estado["codigo"] + ("-PE" if estado["ambito"] == "Perú" else "")) if estado else None,
                    foto["medio"],
                    foto["autor"] if foto["autor"] not in (None, "iNaturalist") else None,
                    foto["licencia"],
                ])
                vistos.add(t["id"])
                con_foto += 1 if foto["medio"] else 0
        grupos[clave] = {"nombre": nombre, "registradas": total, "con_foto": con_foto, "en_lista": sum(1 for f in filas if f[3] == clave)}
        print(f"{nombre}: {total} registradas, {grupos[clave]['en_lista']} en la lista, {con_foto} con foto libre", flush=True)
    salida = {
        "consultado": __import__("datetime").date.today().isoformat(),
        "fuente": {"nombre": "iNaturalist, observaciones confirmadas en el Perú", "url": "https://www.inaturalist.org/places/peru"},
        "nota": "Todas las especies con observaciones confirmadas en el Perú en iNaturalist; las fotos, sólo con licencia libre (CC0, CC BY o CC BY-SA). No es la lista oficial del país: falta lo que nadie registró.",
        "campos": ["id", "nombre", "cientifico", "grupo", "registros", "estado", "foto", "autor", "licencia"],
        "estados": ESTADOS,
        "grupos": grupos,
        "especies": sorted(filas, key=lambda f: -f[4]),
    }
    destino = DATOS / "especies_catalogo.json"
    destino.write_text(json.dumps(salida, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(destino, len(filas), "especies;", round(destino.stat().st_size / 1024), "KB")


if __name__ == "__main__":
    main()
