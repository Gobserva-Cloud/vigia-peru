"""
La portada de Gobserva Naturaleza → frontend/data/naturaleza/portada.json.

  La línea de tiempo del satélite: el corredor minero de La Pampa (Madre de Dios), un año por punto: los mosaicos Landsat
      de 1985, 1990 y 2000 (WELD, sin nubes) y, desde 2014, el día más claro de la temporada seca (junio a octubre) en 30 m
      (HLS, Landsat y Sentinel-2), medido como en geobosques.mejor_fecha. El año en curso, el más claro de los últimos meses.
  Las fotos de las tarjetas: de Wikimedia Commons, sólo con licencia CC0, CC BY, CC BY-SA o de dominio público, con su autor
      y su licencia (se enlazan las miniaturas de upload.wikimedia.org).

    python frontend/scripts/naturaleza/portada.py
"""
import datetime as dt
import json
import re
import sys
import time
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
import geobosques  # noqa: E402

DATOS = Path(__file__).resolve().parents[2] / "data" / "naturaleza"
# Wikimedia pide que quien usa su API se identifique con un contacto: va la dirección pública del sitio.
AGENTE = "GobservaNaturaleza/0.1 (https://naturaleza.gobserva.cloud; datos abiertos)"

LUGAR = {"nombre": "Madre de Dios, Perú", "detalle": "el corredor minero de La Pampa", "centro": [-70.05, -12.93], "z": 11, "x0": 624, "y0": 1097, "columnas": 3, "filas": 2}
MOSAICOS = [1985, 1990, 2000]

# Las fotos de las tarjetas (elegidas a mano en Commons; la licencia y el autor se leen de la API).
FOTOS = {
    "biodiversidad": "File:Manu riverbank.jpg",
    # La Selva de los Espejos, en la Reserva Nacional Pacaya Samiria (Loreto). (La primera elegida, «Manu National Park,
    # Peru», resultó ser una piña.)
    "areas": 'File:Reserva Pacaya Samiria-"La Selva de los Espejos".jpg',
    "incendios": "File:Incendio forestal en las afueras de Iquitos.jpg",
    "mineria": "File:Gold Suction Dredge - Madre de Dios River (8183089237).jpg",
    "deforestacion": "File:DeForestation.jpg",
}
LIBRE = re.compile(r"CC BY|CC0|Public domain|^PD", re.I)


def fotos() -> dict:
    s = requests.Session()
    s.headers["User-Agent"] = AGENTE
    salida = {}
    for clave, titulo in FOTOS.items():
        for intento in range(4):
            r = s.get("https://commons.wikimedia.org/w/api.php", params={
                "action": "query", "titles": titulo, "prop": "imageinfo", "iiprop": "url|extmetadata", "iiurlwidth": 960, "format": "json",
            }, timeout=60)
            if r.status_code == 429:
                time.sleep(20 * (intento + 1))
                continue
            break
        pagina = next(iter(r.json()["query"]["pages"].values()))
        ii = pagina["imageinfo"][0]
        m = ii.get("extmetadata", {})
        lic = m.get("LicenseShortName", {}).get("value", "")
        if not LIBRE.search(lic) or re.search(r"\bNC\b|\bND\b", lic):
            print("  sin licencia libre:", titulo, lic)
            continue
        autor = re.sub(r"<[^>]+>", "", m.get("Artist", {}).get("value", "")).strip() or "Wikimedia Commons"
        salida[clave] = {"url": ii["thumburl"].split("?")[0], "pagina": ii["descriptionurl"], "autor": re.sub(r"\s+", " ", autor)[:80], "licencia": lic}
        print("  ", clave, lic, autor[:40])
        time.sleep(3)
    return salida


def silueta() -> None:
    """El contorno del Perú (de public/peru-departments.json, simplificado) como un camino SVG de 100 de ancho, para el mini
    mapa de la portada, y dónde cae el lugar → data/naturaleza/silueta.json."""
    from shapely.geometry import shape
    from shapely.ops import unary_union

    geo = json.loads((DATOS.parents[1] / "public" / "peru-departments.json").read_text(encoding="utf-8"))
    peru = unary_union([shape(f["geometry"]) for f in geo["features"]]).simplify(0.06)
    o, s_, e, n = peru.bounds
    escala = 100 / (e - o)
    alto = (n - s_) * escala

    def punto(lon: float, lat: float) -> str:
        return f"{(lon - o) * escala:.1f} {(n - lat) * escala:.1f}"

    partes = []
    for poligono in getattr(peru, "geoms", [peru]):
        if poligono.area < 0.05:
            continue
        cs = list(poligono.exterior.coords)
        partes.append("M" + " L".join(punto(x, y) for x, y in cs) + "Z")
    lon, lat = LUGAR["centro"]
    # «oeste», «norte» y «escala» sirven para ubicar cualquier otro punto (la ficha de un área protegida).
    datos = {"ancho": 100, "alto": round(alto, 1), "camino": " ".join(partes), "lugar": [round((lon - o) * escala, 1), round((n - lat) * escala, 1)], "oeste": round(o, 4), "norte": round(n, 4), "escala": round(escala, 4)}
    (DATOS / "silueta.json").write_text(json.dumps(datos, separators=(",", ":")), encoding="utf-8")
    print("silueta.json:", len(datos["camino"]), "caracteres")


def main() -> None:
    lon, lat = LUGAR["centro"]
    anios = [{"anio": a, "tipo": "landsat"} for a in MOSAICOS]
    hoy = dt.date.today()
    for a in range(2014, hoy.year + 1):
        # El día más claro de la temporada seca (junio a octubre; el año en curso, hasta hoy): sin nubes chicas.
        hasta = dt.date(a, 10, 31) if a < hoy.year else hoy - dt.timedelta(days=2)
        f = geobosques.mas_clara(lon, lat, dt.date(a, 6, 1), hasta)
        print(a, f)
        if f and f["nitidez"] >= 0.75:
            anios.append({"anio": a, "tipo": "hls", "fecha": f["fecha"], "sensor": f["sensor"]})
    portada = {"consultado": hoy.isoformat(), "lugar": LUGAR, "anios": anios, "fotos": fotos()}
    (DATOS / "portada.json").write_text(json.dumps(portada, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("portada.json:", len(anios), "años,", len(portada["fotos"]), "fotos")


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "silueta":
        silueta()
    else:
        silueta()
        main()
