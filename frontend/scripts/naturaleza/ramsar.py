"""
Los sitios Ramsar del Perú → frontend/data/naturaleza/ramsar.json (Gobserva Naturaleza).

Fuente: Ministerio del Ambiente, geoservidor (capa «Sitios RAMSAR»). Son los humedales que el Perú inscribió en la
Convención de Ramsar como de importancia internacional. La capa repite algunos sitios: aquí va uno por nombre.

De cada sitio: su nombre, dónde está, su superficie, su límite simplificado, y lo que el sitio ya sabe que cae adentro
(comunidades indígenas con su centro adentro y focos de calor de 7 días).

    python frontend/scripts/naturaleza/ramsar.py
"""
import json
import math
import subprocess
import time
from urllib.parse import urlencode

from shapely.geometry import Point, shape
from shapely.ops import unary_union
from shapely.prepared import prep

from comun import AGENTE, DATOS, escribir, espacios, hoy, sin_tildes, slug

CAPA = "https://geoservidorperu.minam.gob.pe/arcgis/rest/services/Servicios_GeoPERU/ServicioSitiosRAMSAR_MINAM/MapServer/0"
# Nombres que la capa trae abreviados o en minúsculas.
NOMBRES = {"junin": "Lago Junín", "paracas": "Reserva Nacional de Paracas", "abanico del rio pastaza": "Abanico del río Pastaza"}


def capa() -> list[dict]:
    """Con curl y no con requests: el servidor del MINAM no envía su certificado intermedio, y curl lo completa con el
    almacén del sistema sin dejar de verificar la conexión."""
    url = f"{CAPA}/query?{urlencode({'where': '1=1', 'outFields': 'NOMBRE,UBICA_POLI,D_LEGAL,HA', 'outSR': 4326, 'f': 'geojson'})}"
    r = subprocess.run(["curl", "-s", "--fail", "-m", "180", "-A", AGENTE, url], capture_output=True, check=False)
    if r.returncode != 0:
        raise SystemExit(f"El geoservidor del MINAM no respondió: curl {r.returncode}")
    time.sleep(1)
    return json.loads(r.stdout.decode("utf-8")).get("features", [])


def anillos(g, tolerancia: float) -> list[list[float]]:
    s = g.simplify(tolerancia, preserve_topology=True)
    salida = []
    for pol in getattr(s, "geoms", [s]):
        if pol.geom_type != "Polygon" or pol.is_empty:
            continue
        plano: list[float] = []
        for x, y, *_ in pol.exterior.coords:
            plano += [round(x, 3), round(y, 3)]
        salida.append(plano)
    return salida


def hectareas(g) -> float:
    """La superficie de un polígono en grados, pasada a hectáreas con el coseno de su latitud (aproximada)."""
    lat = g.centroid.y
    return g.area * (111.32 ** 2) * math.cos(math.radians(lat)) * 100


def main() -> None:
    territorios = json.loads((DATOS / "territorios.json").read_text(encoding="utf-8"))
    incendios = json.loads((DATOS / "incendios.json").read_text(encoding="utf-8"))
    comunidades = [Point(c[6], c[7]) for c in territorios["comunidades"]]
    focos = [Point(f["lon"], f["lat"]) for f in incendios["focos_7d"]]
    juntos: dict[str, dict] = {}
    for f in capa():
        p = f.get("properties") or {}
        if not f.get("geometry") or not p.get("NOMBRE"):
            continue
        clave = sin_tildes(espacios(p["NOMBRE"])).lower()
        x = juntos.setdefault(clave, {"nombre": NOMBRES.get(clave, espacios(p["NOMBRE"])), "donde": (lambda d: d.title() if d.isupper() else d)(espacios(p.get("UBICA_POLI") or "")) or None, "norma": espacios(p.get("D_LEGAL") or "") or None, "ha": 0.0, "formas": []})
        x["ha"] = max(x["ha"], float(p.get("HA") or 0))
        x["formas"].append(shape(f["geometry"]).buffer(0))
    sitios = []
    for clave, x in juntos.items():
        g = unary_union(x["formas"])
        if g.is_empty:
            continue
        listo = prep(g)
        c = g.representative_point()
        ha = x["ha"] or hectareas(g)
        tol = 0.002 if ha < 5000 else 0.01 if ha < 200000 else 0.03
        sitios.append({
            "id": slug(x["nombre"]),
            "nombre": x["nombre"],
            "donde": x["donde"],
            "norma": x["norma"],
            "ha": round(ha),
            # Si el registro no trae la superficie, se calcula del límite: es aproximada.
            "ha_calculada": not x["ha"],
            "lon": round(c.x, 3),
            "lat": round(c.y, 3),
            "comunidades": sum(1 for p in comunidades if listo.contains(p)),
            "focos": sum(1 for p in focos if listo.contains(p)),
            "anillos": anillos(g, tol),
        })
    sitios.sort(key=lambda s: -s["ha"])
    if len(sitios) < 5:
        raise SystemExit(f"sólo {len(sitios)} sitios: no se escribe")
    escribir("ramsar", {
        "consultado": hoy(),
        "fuente": {"nombre": "Ministerio del Ambiente, geoservidor: sitios Ramsar", "url": "https://geoservidor.minam.gob.pe/"},
        "nota": "Los humedales que el Perú inscribió en la Convención de Ramsar. El límite es referencial. La capa oficial no trae todos los sitios inscritos.",
        "total": len(sitios),
        "ha": sum(s["ha"] for s in sitios),
        "sitios": sitios,
    })
    for s in sitios:
        print(f"  {s['nombre']}: {s['ha']:,} ha, {s['comunidades']} comunidades, {s['focos']} focos, {len(s['anillos'])} anillos")


if __name__ == "__main__":
    main()
