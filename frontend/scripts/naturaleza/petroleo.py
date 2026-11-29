"""
Lotes de petróleo y gas y el Oleoducto Norperuano → frontend/data/naturaleza/petroleo.json

Fuente: Perupetro, por el servicio WFS abierto de su geoportal (sin clave):
  cartografia_pp:lote_contrato           los lotes con contrato vigente, con su operador
  cartografia_pp:Oleoducto_Norperuano    los tramos del oleoducto

Perupetro advierte que la información es referencial. Los operadores son empresas (personas jurídicas).

De cada lote se calcula lo que el sitio ya sabe que cae adentro: cuántas comunidades nativas y campesinas tienen su
centro dentro del lote, qué áreas protegidas se superponen, y los focos de calor de 7 días. Tener un lote no es
contaminar: el cruce dice dónde coinciden un contrato y un territorio, no qué pasó ahí.

    python frontend/scripts/naturaleza/petroleo.py
"""
import json
import math
import subprocess
import time

from shapely.geometry import Point, Polygon, shape
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely.strtree import STRtree

from comun import AGENTE, DATOS, escribir, hoy

WFS = "https://geoportal.perupetro.com.pe/geoserver/wfs"


def capa(nombre: str) -> list[dict]:
    """Una capa del WFS. Se pide con curl y no con requests: el servidor de Perupetro no envía su certificado intermedio,
    y curl lo completa con el almacén del sistema sin dejar de verificar la conexión."""
    url = f"{WFS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=cartografia_pp:{nombre}&outputFormat=application/json&srsName=EPSG:4326"
    r = subprocess.run(["curl", "-s", "--fail", "-m", "180", "-A", AGENTE, url], capture_output=True, check=False)
    if r.returncode != 0:
        raise SystemExit(f"Perupetro no respondió ({nombre}): curl {r.returncode}")
    time.sleep(1)
    return json.loads(r.stdout.decode("utf-8")).get("features", [])


def fecha(t) -> str | None:
    p = str(t or "").split("/")
    return f"{p[2]}-{p[1]}-{p[0]}" if len(p) == 3 and len(p[2]) == 4 else None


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


def main() -> None:
    territorios = json.loads((DATOS / "territorios.json").read_text(encoding="utf-8"))
    anp = json.loads((DATOS / "anp.json").read_text(encoding="utf-8"))
    limites = json.loads((DATOS / "anp_poligonos.json").read_text(encoding="utf-8"))["areas"]
    incendios = json.loads((DATOS / "incendios.json").read_text(encoding="utf-8"))
    comunidades = [(Point(c[6], c[7]), c[2]) for c in territorios["comunidades"]]
    arbol_com = STRtree([p for p, _ in comunidades])
    focos = [Point(f["lon"], f["lat"]) for f in incendios["focos_7d"]]
    arbol_focos = STRtree(focos)
    areas = []
    for a in anp["areas"]:
        pols = [Polygon(list(zip(r[0][0::2], r[0][1::2]))) for r in limites.get(a["codigo"], []) if len(r[0]) >= 8]
        if pols:
            areas.append((a["codigo"], a["nombre"], unary_union([p.buffer(0) for p in pols])))
    arbol_areas = STRtree([g for _, _, g in areas])

    lotes = []
    for f in capa("lote_contrato"):
        p = f["properties"]
        if not f.get("geometry"):
            continue
        g = shape(f["geometry"]).buffer(0)
        dentro = prep(g)
        adentro = [comunidades[k][1] for k in arbol_com.query(g) if dentro.contains(comunidades[k][0])]
        cruzadas = []
        for k in arbol_areas.query(g):
            parte = areas[k][2].intersection(g).area
            # Se cuenta la superposición si pasa del 1 % del lote o del área: menos que eso suele ser un borde mal calzado.
            if parte > 0.01 * min(g.area, areas[k][2].area):
                cruzadas.append({"codigo": areas[k][0], "nombre": areas[k][1]})
        c = g.representative_point()
        lotes.append({
            "lote": str(p.get("lote") or "").replace("LOTE_", "").replace("_", " ").strip(),
            "operador": " ".join(str(p.get("cia_oper") or "").split()) or None,
            "contrato": str(p.get("contrato") or "").capitalize() or None,
            "tipo": str(p.get("tipo_contr") or "").capitalize() or None,
            "suscrito": fecha(p.get("f_suscripc")),
            "decreto": p.get("decreto_su") or None,
            "zona": str(p.get("ubicacion") or "").capitalize() or None,
            "ha": round(float(p.get("Area_Ha") or 0)),
            "lon": round(c.x, 3),
            "lat": round(c.y, 3),
            "nativas": sum(1 for t in adentro if t == "n"),
            "campesinas": sum(1 for t in adentro if t != "n"),
            "areas": cruzadas,
            "focos": sum(1 for k in arbol_focos.query(g) if dentro.contains(focos[k])),
            "anillos": anillos(g, 0.004),
        })
    if len(lotes) < 10:
        raise SystemExit(f"sólo {len(lotes)} lotes: no se escribe")
    lotes.sort(key=lambda x: -(x["nativas"] + x["campesinas"]))

    tramos = []
    for f in capa("Oleoducto_Norperuano"):
        p = f["properties"]
        g = shape(f["geometry"])
        s = g.simplify(0.003)
        lineas = []
        for parte in getattr(s, "geoms", [s]):
            plano: list[float] = []
            for x, y, *_ in parte.coords:
                plano += [round(x, 3), round(y, 3)]
            lineas.append(plano)
        # Comunidades con su centro a menos de 5 km del tubo (unos 0,045 grados).
        franja = g.buffer(0.045)
        cerca = prep(franja)
        com = [comunidades[k][1] for k in arbol_com.query(franja) if cerca.contains(comunidades[k][0])]
        lat = g.centroid.y
        km = g.length * 111.32 * math.cos(math.radians(lat)) if abs(g.bounds[2] - g.bounds[0]) > abs(g.bounds[3] - g.bounds[1]) else g.length * 110.57
        tramos.append({"tramo": p.get("tramo"), "desde": p.get("estacion"), "hasta": p.get("estacion_1"), "km": round(km), "nativas_a_5km": sum(1 for t in com if t == "n"), "campesinas_a_5km": sum(1 for t in com if t != "n"), "lineas": lineas})

    ruta = escribir("petroleo", {
        "consultado": hoy(),
        "fuente": {"nombre": "Perupetro, geoportal: lotes con contrato y Oleoducto Norperuano", "url": "https://geoportal.perupetro.com.pe/home/"},
        "nota": "Información referencial, según Perupetro. Un lote es un contrato para explorar o explotar: no toda su superficie tiene pozos. El cruce cuenta las comunidades cuyo centro cae dentro del lote y las áreas protegidas que se superponen; dice dónde coinciden, no qué pasó ahí.",
        "totales": {
            "lotes": len(lotes),
            "ha": sum(x["ha"] for x in lotes),
            "con_comunidades": sum(1 for x in lotes if x["nativas"] + x["campesinas"]),
            "comunidades": sum(x["nativas"] + x["campesinas"] for x in lotes),
            "nativas": sum(x["nativas"] for x in lotes),
            "con_areas": sum(1 for x in lotes if x["areas"]),
            "operadores": len({x["operador"] for x in lotes if x["operador"]}),
        },
        "lotes": lotes,
        "oleoducto": {"nombre": "Oleoducto Norperuano", "km": sum(t["km"] for t in tramos), "nativas_a_5km": sum(t["nativas_a_5km"] for t in tramos), "tramos": tramos},
    })
    print(ruta, len(lotes), "lotes;", sum(1 for x in lotes if x["nativas"] + x["campesinas"]), "con comunidades;", [(x["lote"], x["nativas"], x["campesinas"], len(x["areas"])) for x in lotes[:6]])
    print("oleoducto:", [(t["tramo"], t["km"], t["nativas_a_5km"]) for t in tramos])


if __name__ == "__main__":
    main()
