"""
Qué especies protege la ley peruana y el comercio internacional → frontend/data/naturaleza/especies_legal.json

(Gobserva Naturaleza, 2026-12-01; el usuario: «busquemos datasets… de animales, flora, fauna».)

Las listas oficiales, ya pasadas de los PDF del diario El Peruano a datos por Paul E. Santos (paquetes de R con licencia
MIT en github.com/PaulESantos; las normas legales no tienen derecho de autor en el Perú, DL 822 art. 9):

  DS 004-2014-MINAGRI   fauna silvestre amenazada (535 taxones)          perufaunads004/data/ds004_fauna.rda
  Libro Rojo SERFOR      fauna silvestre amenazada, 2018 (528)             perufaunads004/data/libro_rojo_especies.rda
  DS 043-2006-AG        flora silvestre amenazada (777)                   peruflorads43/inst/extdata/ds_043_2006_ag.csv
  CITES (MINAM)          fauna 2023 (568) y flora 2018 (2 506), apéndices  citesperu/data/cites_*_peru_*.rda

De cada especie, por su nombre científico («Genus species»): su categoría en la norma peruana, el apéndice CITES y si
está en el Libro Rojo. Sin personas: son listas de especies.

    python frontend/scripts/naturaleza/especies_legal.py      (necesita pyreadr)
"""
import csv
import io
import re
import tempfile
from collections import Counter
from pathlib import Path

import pyreadr
import requests

from comun import escribir, hoy

RAW = "https://raw.githubusercontent.com/PaulESantos/{}/HEAD/{}"
ARCHIVOS = {
    "ds004": ("perufaunads004", "data/ds004_fauna.rda"),
    "libro": ("perufaunads004", "data/libro_rojo_especies.rda"),
    "ds043": ("peruflorads43", "inst/extdata/ds_043_2006_ag.csv"),
    "cites_fauna": ("citesperu", "data/cites_fauna_peru_2023.rda"),
    "cites_flora": ("citesperu", "data/cites_flora_peru_2018.rda"),
}
CATEGORIAS = {"CR": "En peligro crítico", "EN": "En peligro", "VU": "Vulnerable", "NT": "Casi amenazada", "DD": "Datos insuficientes"}


def bajar(clave: str) -> bytes:
    repo, ruta = ARCHIVOS[clave]
    r = requests.get(RAW.format(repo, ruta), timeout=60, headers={"user-agent": "gobserva-naturaleza/0.1 (datos abiertos)"})
    r.raise_for_status()
    return r.content


def tabla_r(contenido: bytes):
    with tempfile.NamedTemporaryFile(suffix=".rda", delete=False) as f:
        f.write(contenido)
        ruta = f.name
    try:
        return next(iter(pyreadr.read_r(ruta).values()))
    finally:
        Path(ruta).unlink(missing_ok=True)


def binomio(nombre) -> str | None:
    """«Arapaima gigas (Schinz, 1822)» → «arapaima gigas». None si no hay dos palabras latinas."""
    if not isinstance(nombre, str):
        return None
    ws = re.findall(r"[A-Za-z][a-z\-]+", nombre.replace("×", " "))
    return f"{ws[0]} {ws[1]}".lower() if len(ws) >= 2 and ws[0][0].isupper() else None


def codigo(cat) -> str | None:
    m = re.search(r"\((CR|EN|VU|NT|DD)\)|^(CR|EN|VU|NT|DD)$", str(cat or "").strip().upper())
    return (m.group(1) or m.group(2)) if m else None


def main() -> None:
    especies: dict[str, dict] = {}

    def poner(nombre, **campos) -> None:
        k = binomio(nombre)
        if not k:
            return
        x = especies.setdefault(k, {})
        for c, v in campos.items():
            if v and not x.get(c):
                x[c] = v

    fauna = tabla_r(bajar("ds004"))
    for _, f in fauna.iterrows():
        cat = codigo(f["ds004_categoria_codigo"])
        comun = f["common_name"] if isinstance(f["common_name"], str) and f["common_name"].strip() else None
        poner(f["scientific_name"], ds=cat, norma="fauna", comun=comun)
        poner(f["synonym_scientific_name"], ds=cat, norma="fauna", comun=comun)
    libro = tabla_r(bajar("libro"))
    for _, f in libro.iterrows():
        poner(f["scientific_name"], lr=codigo(f["libro_rojo_codigo"]))
    flora = list(csv.DictReader(io.StringIO(bajar("ds043").decode("utf-8"))))
    for f in flora:
        cat = codigo(f["categoria"])
        comun = f["nombre_comun"] if f["nombre_comun"] not in ("", "NA") else None
        poner(f["accepted_species"], ds=cat, norma="flora", comun=comun)
        poner(f["especie"], ds=cat, norma="flora", comun=comun)
    cf = tabla_r(bajar("cites_fauna"))
    for _, f in cf.iterrows():
        ap = str(f["apendice"] or "").strip().upper().replace(" ", "")
        poner(f["especie_nombre_cientifico"], cites=ap if ap in ("I", "II", "III", "I/II") else None)
    cfl = tabla_r(bajar("cites_flora"))
    for _, f in cfl.iterrows():
        ap = str(f["apendice"] or "").strip().upper().replace(" ", "")
        poner(f["especie"], cites=ap if ap in ("I", "II", "III", "I/II") else None)

    totales = {
        "fauna_ds004": dict(Counter(codigo(c) for c in fauna["ds004_categoria_codigo"])),
        "flora_ds043": dict(Counter(codigo(f["categoria"]) for f in flora)),
        "libro_rojo": len(libro),
        "cites_fauna": dict(Counter(str(a).strip().upper() for a in cf["apendice"])),
        "cites_flora": dict(Counter(str(a).strip().upper() for a in cfl["apendice"])),
    }
    escribir("especies_legal", {
        "consultado": hoy(),
        "fuentes": [
            {"nombre": "DS 004-2014-MINAGRI, fauna silvestre amenazada", "url": "https://sinia.minam.gob.pe/normas/lista-especies-amenazadas-fauna-silvestre-legalmente-protegidas"},
            {"nombre": "DS 043-2006-AG, flora silvestre amenazada", "url": "https://www.serfor.gob.pe/"},
            {"nombre": "Libro Rojo de la Fauna Silvestre Amenazada del Perú (SERFOR, 2018)", "url": "https://www.serfor.gob.pe/"},
            {"nombre": "Listados CITES del Perú (MINAM: fauna 2023, flora 2018)", "url": "https://www.gob.pe/minam"},
            {"nombre": "Las listas en datos: Paul E. Santos (MIT)", "url": "https://github.com/PaulESantos"},
        ],
        "categorias": CATEGORIAS,
        "totales": totales,
        "nota": "Una norma peruana protege a la especie en el país; CITES ordena su comercio entre países (apéndice I: prohibido salvo excepciones; II: con permiso; III: controlado a pedido de un país).",
        "especies": {k: especies[k] for k in sorted(especies)},
    })
    print(len(especies), "especies;", totales)


if __name__ == "__main__":
    main()
