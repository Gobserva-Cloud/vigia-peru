"""
Territorios indígenas del Perú → frontend/data/naturaleza/territorios.json

Fuente: Ministerio de Cultura, Base de Datos de Pueblos Indígenas u Originarios (BDPI), por su servicio WFS abierto:
  mc_localidad_ubigeo        comunidades nativas y campesinas (polígonos)
  mc_reserva_piaci_ubigeo    reservas indígenas y territoriales para pueblos en aislamiento y contacto inicial (PIACI)

La BDPI advierte que su información es referencial y no constitutiva de derechos; la página lo dice.

Reglas del sitio: sólo nombres colectivos (la comunidad, el pueblo), nunca personas. De las reservas PIACI sólo se guarda
el límite oficial de la reserva, simplificado; nada más preciso.

De cada comunidad se guarda lo mínimo (no su polígono, que pesa mucho): nombre, tipo, pueblo, si está titulada, su
distrito, su centro, sus hectáreas y lo que el sitio ya sabe que cae adentro: focos de calor de 7 días, sitios de minería
ilegal registrados por el SERNANP, y el área protegida que contiene su centro.

    python frontend/scripts/naturaleza/territorios.py
"""
import json
import math
import time
from collections import defaultdict

from shapely.geometry import Point, shape
from shapely.prepared import prep
from shapely.strtree import STRtree

from comun import DATOS, escribir, hoy, pedir

WFS = "https://geoservicios.cultura.gob.pe/geoserver/geoprocesamiento/ows"
PAGINA = 500


def capa(nombre: str) -> list[dict]:
    filas, desde = [], 0
    while True:
        d = pedir(WFS, {"service": "WFS", "version": "2.0.0", "request": "GetFeature", "typeNames": f"geoprocesamiento:{nombre}", "outputFormat": "application/json", "srsName": "EPSG:4326", "count": PAGINA, "startIndex": desde, "sortBy": "id" if nombre == "mc_localidad_ubigeo" else "nombre"}).json()
        lote = d.get("features", [])
        filas += lote
        print(f"  {nombre}: {len(filas)}", flush=True)
        if len(lote) < PAGINA:
            return filas
        desde += len(lote)
        time.sleep(1)


def hectareas(g) -> float:
    """Superficie aproximada en hectáreas (grados a metros con la latitud del centro)."""
    lat = g.centroid.y
    return g.area * (111_320 * math.cos(math.radians(lat))) * 110_570 / 10_000


def anillos(g, tolerancia: float) -> list[list[float]]:
    s = g.simplify(tolerancia, preserve_topology=True)
    salida = []
    for pol in getattr(s, "geoms", [s]):
        if pol.geom_type != "Polygon" or pol.is_empty:
            continue
        plano: list[float] = []
        for x, y in pol.exterior.coords:
            plano += [round(x, 3), round(y, 3)]
        salida.append(plano)
    return salida


def main() -> None:
    incendios = json.loads((DATOS / "incendios.json").read_text(encoding="utf-8"))
    anp = json.loads((DATOS / "anp.json").read_text(encoding="utf-8"))
    limites = json.loads((DATOS / "anp_poligonos.json").read_text(encoding="utf-8"))["areas"]
    focos = [Point(f["lon"], f["lat"]) for f in incendios["focos_7d"]]
    sitios = [Point(s["lon"], s["lat"]) for s in anp["mineria_ilegal"]]
    arbol_focos, arbol_sitios = STRtree(focos), STRtree(sitios)

    def en_area(lon: float, lat: float) -> str | None:
        for a in anp["areas"]:
            o, s_, e, n = a["bbox"]
            if not (o <= lon <= e and s_ <= lat <= n):
                continue
            for pol in limites.get(a["codigo"], []):
                r = pol[0]
                dentro = False
                j = len(r) - 2
                for i in range(0, len(r), 2):
                    if (r[i + 1] > lat) != (r[j + 1] > lat) and lon < (r[j] - r[i]) * (lat - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]:
                        dentro = not dentro
                    j = i
                if dentro:
                    return a["codigo"]
        return None

    def adentro(g, arbol, puntos) -> int:
        p = prep(g)
        return sum(1 for k in arbol.query(g) if p.contains(puntos[k]))

    comunidades = []
    for f in capa("mc_localidad_ubigeo"):
        p = f["properties"]
        if not f.get("geometry") or not p.get("nombre"):
            continue
        g = shape(f["geometry"]).buffer(0)
        if g.is_empty:
            continue
        c = g.representative_point()
        tipo = (p.get("tipo_localidad") or "").strip().lower()
        comunidades.append({
            "id": p.get("id"),
            "nombre": " ".join(str(p["nombre"]).split()),
            "tipo": "nativa" if "nativ" in tipo else "campesina" if "campes" in tipo else "otra",
            "pueblo": " ".join(str(p.get("pueblo_indigena") or "").split()) or None,
            "titulada": bool(p.get("titulacion")) and "sin" not in str(p.get("titulacion")).lower(),
            "ubigeo": str(p.get("ubigeo") or "")[:6] or None,
            "lon": round(c.x, 4),
            "lat": round(c.y, 4),
            "ha": round(hectareas(g)),
            "focos": adentro(g, arbol_focos, focos),
            "sitios": adentro(g, arbol_sitios, sitios),
            "anp": en_area(c.x, c.y),
        })
    if len(comunidades) < 3000:
        raise SystemExit(f"sólo {len(comunidades)} comunidades: no se escribe")
    time.sleep(1)
    reservas = []
    for f in capa("mc_reserva_piaci_ubigeo"):
        p = f["properties"]
        if not f.get("geometry"):
            continue
        g = shape(f["geometry"]).buffer(0)
        c = g.representative_point()
        reservas.append({"nombre": " ".join(str(p.get("nombre") or "").split()), "categoria": " ".join(str(p.get("categoria") or "").split()), "departamento": " ".join(str(p.get("departamento") or "").split()).title(), "lon": round(c.x, 3), "lat": round(c.y, 3), "ha": round(hectareas(g)), "focos": adentro(g, arbol_focos, focos), "sitios": adentro(g, arbol_sitios, sitios), "anillos": anillos(g, 0.01)})

    por_region: dict[str, dict] = defaultdict(lambda: {"nativas": 0, "campesinas": 0, "ha": 0, "focos": 0, "sitios": 0})
    por_pueblo: dict[str, dict] = defaultdict(lambda: {"n": 0, "ha": 0})
    for c in comunidades:
        r = por_region[(c["ubigeo"] or "00")[:2]]
        r["nativas" if c["tipo"] == "nativa" else "campesinas"] += 1
        r["ha"] += c["ha"]
        r["focos"] += c["focos"]
        r["sitios"] += c["sitios"]
        if c["pueblo"]:
            por_pueblo[c["pueblo"]]["n"] += 1
            por_pueblo[c["pueblo"]]["ha"] += c["ha"]
    ruta = escribir("territorios", {
        "consultado": hoy(),
        "fuente": {"nombre": "Ministerio de Cultura, Base de Datos de Pueblos Indígenas u Originarios (BDPI)", "url": "https://bdpi.cultura.gob.pe/"},
        "nota": "Información referencial y no constitutiva de derechos, según la propia BDPI. Las hectáreas se calculan del polígono publicado y pueden diferir del título. Los focos y los sitios de minería son los que caen dentro del polígono.",
        "totales": {"comunidades": len(comunidades), "nativas": sum(1 for c in comunidades if c["tipo"] == "nativa"), "campesinas": sum(1 for c in comunidades if c["tipo"] == "campesina"), "ha": sum(c["ha"] for c in comunidades), "con_focos": sum(1 for c in comunidades if c["focos"]), "con_sitios": sum(1 for c in comunidades if c["sitios"]), "pueblos": len(por_pueblo), "reservas": len(reservas)},
        "por_region": [{"ubigeo": u, **v} for u, v in sorted(por_region.items(), key=lambda kv: -(kv[1]["nativas"] + kv[1]["campesinas"]))],
        "por_pueblo": [{"pueblo": k, **v} for k, v in sorted(por_pueblo.items(), key=lambda kv: -kv[1]["n"])],
        "reservas": sorted(reservas, key=lambda r: -r["ha"]),
        # Compacto: una comunidad por fila, [id, nombre, tipo (n/c/o), pueblo, titulada (1/0), ubigeo, lon, lat, ha, focos, sitios, anp].
        "comunidades": [[c["id"], c["nombre"], c["tipo"][0], c["pueblo"], 1 if c["titulada"] else 0, c["ubigeo"], c["lon"], c["lat"], c["ha"], c["focos"], c["sitios"], c["anp"]] for c in comunidades],
    })
    print(ruta, len(comunidades), "comunidades;", len(reservas), "reservas;", len(por_pueblo), "pueblos")


if __name__ == "__main__":
    main()
