"""
Los límites de las áreas protegidas, simplificados → frontend/data/naturaleza/anp_poligonos.json

«Qué hay aquí» decidía el área protegida por el rectángulo que la encierra. Con esto lo decide por su límite: el punto
está dentro del polígono o no. Los polígonos son los del SERNANP (los mismos de anp.py), simplificados a TOLERANCIA grados
para que el archivo pese poco: un punto a menos de esa distancia del borde puede caer del lado equivocado, y la página lo
avisa.

Forma: por código de área, una lista de polígonos; cada polígono, una lista de anillos (el primero es el borde, los demás
son huecos); cada anillo, una lista plana lon, lat, lon, lat… con cuatro decimales.

    python frontend/scripts/naturaleza/anp_poligonos.py
"""
from anp import leer_areas
from comun import Departamentos, escribir, hoy

TOLERANCIA = 0.002  # grados: unos 220 m


def anillo(coords) -> list[float]:
    plano: list[float] = []
    for x, y in coords:
        plano += [round(x, 4), round(y, 4)]
    return plano


def main() -> None:
    areas = leer_areas(Departamentos())
    salida: dict[str, list] = {}
    vertices = 0
    for a in areas.values():
        g = a.get("_geom")
        if g is None or g.is_empty:
            continue
        s = g.simplify(TOLERANCIA, preserve_topology=True)
        if s.is_empty:
            s = g
        poligonos = []
        for pol in getattr(s, "geoms", [s]):
            if pol.geom_type != "Polygon" or pol.is_empty:
                continue
            anillos = [anillo(pol.exterior.coords)] + [anillo(h.coords) for h in pol.interiors if len(h.coords) >= 4]
            vertices += sum(len(r) // 2 for r in anillos)
            poligonos.append(anillos)
        if poligonos:
            salida[a["codigo"]] = poligonos
    if len(salida) < 200:
        raise SystemExit(f"sólo {len(salida)} áreas con polígono: no se escribe")
    ruta = escribir("anp_poligonos", {
        "consultado": hoy(),
        "fuente": {"nombre": "Servicio Nacional de Áreas Naturales Protegidas por el Estado (SERNANP)", "url": "https://geoservicios.sernanp.gob.pe/arcgis/rest/services/servicios_ogc"},
        "nota": f"Límites simplificados a {TOLERANCIA} grados (unos {round(TOLERANCIA * 111_000 / 10) * 10} m). Sirven para saber si un punto está dentro; no son el límite legal.",
        "tolerancia_grados": TOLERANCIA,
        "areas": salida,
    })
    print(ruta, len(salida), "áreas,", vertices, "vértices")


if __name__ == "__main__":
    main()
