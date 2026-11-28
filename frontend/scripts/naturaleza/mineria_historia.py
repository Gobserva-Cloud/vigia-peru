"""
La minería en el Perú desde 1985, en hectáreas → frontend/data/naturaleza/mineria_historia.json

Amazon Mining Watch (el mapa de la app de Minería) empieza en 2018. Para mirar más atrás se usa MapBiomas Perú, que
clasifica la cobertura y el uso del suelo de todo el país cada año desde 1985 con imágenes Landsat de 30 m. De su tabla
por departamento (Colección 4, CC BY 4.0) se toma la clase 30, «Minería».

Dos cosas que la página debe decir: es TODA la minería que se ve desde el satélite (la formal, la informal y la ilegal,
sin distinguirlas), en todo el país y no sólo en la Amazonía; y es una clasificación automática, con su margen de error.

El .xlsx se lee con la biblioteca estándar (zip y XML), sin dependencias nuevas.

    python frontend/scripts/naturaleza/mineria_historia.py
"""
import io
import re
import xml.etree.ElementTree as ET
import zipfile
from collections import defaultdict

from comun import escribir, hoy, pedir, sin_tildes

XLSX = "https://peru.mapbiomas.org/wp-content/uploads/sites/6/2026/09/MAPBIOMAS-PERU-LULC-COL4-LIMITES-POLITICOS.xlsx"
PAGINA = "https://peru.mapbiomas.org/descargas/estadisticas/"
HOJA = "COVERAGE_4"
CLASE_MINERIA = 30
NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main", "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}
UBIGEOS = {
    "amazonas": "01", "ancash": "02", "apurimac": "03", "arequipa": "04", "ayacucho": "05", "cajamarca": "06", "callao": "07", "cusco": "08", "huancavelica": "09",
    "huanuco": "10", "ica": "11", "junin": "12", "la libertad": "13", "lambayeque": "14", "lima": "15", "loreto": "16", "madre de dios": "17", "moquegua": "18",
    "pasco": "19", "piura": "20", "puno": "21", "san martin": "22", "tacna": "23", "tumbes": "24", "ucayali": "25",
}


def filas(datos: bytes, hoja: str):
    """Las filas de una hoja, como listas de valores (texto o número)."""
    with zipfile.ZipFile(io.BytesIO(datos)) as z:
        libro = ET.fromstring(z.read("xl/workbook.xml"))
        rel = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
        ruta = next("xl/" + rel[h.get(f"{{{NS['r']}}}id")].lstrip("/").replace("xl/", "") for h in libro.find("m:sheets", NS) if h.get("name") == hoja)
        cadenas = ["".join(t.text or "" for t in si.iter(f"{{{NS['m']}}}t")) for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", NS)]
        with z.open(ruta) as f:
            fila: list = []
            for _, el in ET.iterparse(f, events=("end",)):
                if el.tag == f"{{{NS['m']}}}c":
                    n = 0
                    for c in re.match(r"[A-Z]+", el.get("r")).group(0):
                        n = n * 26 + ord(c) - 64
                    while len(fila) < n:
                        fila.append(None)
                    v = el.find("m:v", NS)
                    if v is not None and v.text is not None:
                        fila[n - 1] = cadenas[int(v.text)] if el.get("t") == "s" else (float(v.text) if el.get("t") in (None, "n") else v.text)
                elif el.tag == f"{{{NS['m']}}}row":
                    yield fila
                    fila = []
                    el.clear()


def main() -> None:
    datos = pedir(XLSX).content
    it = filas(datos, HOJA)
    cabecera = next(it)
    anios = [(i, int(c[1:])) for i, c in enumerate(cabecera) if re.fullmatch(r"y\d{4}", str(c or ""))]
    i_clase, i_dep = cabecera.index("class"), cabecera.index("territory_level_2_2")
    if len(anios) < 30:
        raise SystemExit(f"sólo {len(anios)} años en la tabla: cambió el formato")
    suma: dict[str, dict[int, float]] = defaultdict(lambda: defaultdict(float))
    for f in it:
        f = f + [None] * (len(cabecera) - len(f))
        if f[i_clase] != CLASE_MINERIA or not f[i_dep]:
            continue
        for i, a in anios:
            suma[str(f[i_dep])][a] += f[i] or 0
    deps = []
    for nombre, por_anio in suma.items():
        ubigeo = UBIGEOS.get(sin_tildes(nombre).lower().strip())
        if not ubigeo:
            raise SystemExit(f"departamento sin ubigeo: «{nombre}»")
        ha = [round(por_anio[a]) for _, a in anios]
        deps.append({"ubigeo": ubigeo, "nombre": nombre, "ha": ha})
    if len(deps) < 15:
        raise SystemExit(f"sólo {len(deps)} departamentos con minería: no se escribe")
    deps.sort(key=lambda d: -d["ha"][-1])
    lista = [a for _, a in anios]
    pais = [sum(d["ha"][i] for d in deps) for i in range(len(lista))]
    ruta = escribir("mineria_historia", {
        "consultado": hoy(),
        "fuente": {"nombre": "MapBiomas Perú, Colección 4 de mapas anuales de cobertura y uso del suelo (1985–2025), CC BY 4.0", "url": PAGINA, "archivo": XLSX},
        "cita": "MapBiomas Perú, Colección 4 de la Serie de Mapas de Cobertura y Uso del Suelo del Perú.",
        "nota": "Hectáreas clasificadas como minería en imágenes Landsat de 30 m. Es toda la minería que se ve desde el satélite (formal, informal e ilegal, sin distinguir) en todo el país. Es una clasificación automática: los valores son estimaciones.",
        "anios": lista,
        "pais": pais,
        "departamentos": deps,
    })
    print(ruta, len(deps), "departamentos;", lista[0], pais[0], "ha;", lista[-1], pais[-1], "ha")


if __name__ == "__main__":
    main()
