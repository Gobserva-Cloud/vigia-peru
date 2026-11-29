"""
El mar del Perú → frontend/data/naturaleza/mar.json

Cuatro fuentes abiertas, sin cuenta ni clave:

  1. Marine Regions (VLIZ, CC BY): el límite de las 200 millas (zona económica exclusiva). Es referencial, sin valor legal.
  2. SkyTruth Cerulean (CC BY-SA 4.0, uso para conservación): POSIBLES manchas de petróleo que un modelo ve en imágenes de
     radar Sentinel-1. No son derrames confirmados. Aquí sólo entran las de confianza del modelo ≥ CONFIANZA con un posible
     origen cerca (el filtro que recomienda SkyTruth; sin él salen miles, casi todas ruido) y centro dentro de las 200 millas. No se guarda nada sobre barcos: el posible origen que calcula Cerulean es un candidato
     del modelo y este sitio no señala a nadie.
  3. PRODUCE (datosabiertos.gob.pe, ODC-BY): descargas de anchoveta por puerto. Sólo totales por puerto y año.
  4. IMARPE (datosabiertos.gob.pe, ODC-BY): temperatura superficial del mar medida cada día en sus laboratorios costeros.

    python frontend/scripts/naturaleza/mar.py
"""
import csv
import io
import time
from collections import defaultdict

from shapely.geometry import Point, shape
from shapely.prepared import prep

import requests

from comun import AGENTE, escribir, hoy, pedir

EEZ = "https://geo.vliz.be/geoserver/MarineRegions/wfs"
CERULEAN = "https://api.cerulean.skytruth.org/collections/public.slick_plus/items"
ANCHOVETA = "https://www.datosabiertos.gob.pe/sites/default/files/DescargaAnchoveta_2026_hTrim2.csv"
ANCHOVETA_PAGINA = "https://www.datosabiertos.gob.pe/dataset/descargas-de-anchoveta-ministerio-de-la-producci%C3%B3n-produce"
TSM = "https://www.datosabiertos.gob.pe/sites/default/files/IMARPE_Temperatura_TSM.csv"
TSM_PAGINA = "https://www.datosabiertos.gob.pe/dataset/temperatura-superficial-del-mar-tsm-instituto-del-mar-del-per%C3%BA-imarpe"
CATALOGO = "https://planetarycomputer.microsoft.com/api/stac/v1/collections/sentinel-1-grd/items"
CAJA = "-85,-19,-70,-3"
CONFIANZA = 0.7
PAGINA = 200
ESPERA_PORTAL = 10  # el robots.txt de datosabiertos.gob.pe pide 10 s entre peticiones


def zona() -> tuple[dict, object]:
    d = pedir(EEZ, {"service": "WFS", "version": "2.0.0", "request": "GetFeature", "typeNames": "MarineRegions:eez", "cql_filter": "mrgid=8432", "outputFormat": "application/json"}).json()
    f = d["features"][0]
    g = shape(f["geometry"]).buffer(0)
    s = g.simplify(0.03, preserve_topology=True)
    mayor = max(getattr(s, "geoms", [s]), key=lambda p: p.area)
    anillo: list[float] = []
    for x, y in mayor.exterior.coords:
        anillo += [round(x, 3), round(y, 3)]
    return {"nombre": "Zona de las 200 millas (dominio marítimo)", "km2": int(f["properties"]["area_km2"]), "anillo": anillo}, g


def escena_abierta(escena: str | None) -> str | None:
    """El identificador de la imagen de radar Sentinel-1 en el catálogo abierto de Planetary Computer, si está ahí. Es la
    misma escena que usó Cerulean, sin su sufijo de cuatro letras. Se comprueba que exista, para no enlazar una rota."""
    if not escena:
        return None
    corto = escena.rsplit("_", 1)[0]
    try:
        r = requests.get(f"{CATALOGO}/{corto}", headers={"User-Agent": AGENTE}, timeout=60)
    except requests.RequestException:
        return None
    time.sleep(0.5)
    return corto if r.status_code == 200 else None


def manchas(forma) -> dict:
    dentro = prep(forma)
    filas, sin_lugar, desde = [], 0, 0
    while True:
        d = pedir(CERULEAN, {
            "bbox": CAJA, "limit": PAGINA, "offset": desde, "filter": f"machine_confidence GTE {CONFIANZA} AND max_source_collated_score GTE 0",
            "properties": "id,slick_timestamp,machine_confidence,area,slick_url,s1_scene_id", "simplify": 0.001, "sortby": "-slick_timestamp",
            "utm_source": "gobserva-naturaleza", "utm_medium": "api",
        }).json()
        lote = d.get("features", [])
        for f in lote:
            if not f.get("geometry"):
                sin_lugar += 1
                continue
            g = shape(f["geometry"])
            c = g.representative_point()
            if not dentro.contains(Point(c.x, c.y)):
                continue
            p = f["properties"]
            # El contorno de la mancha (simplificado) y el rectángulo que la encierra, con margen, para pedir su imagen.
            contorno = []
            for pol in getattr(g.simplify(0.002), "geoms", [g.simplify(0.002)]):
                if pol.geom_type == "Polygon" and not pol.is_empty:
                    plano: list[float] = []
                    for x, y in pol.exterior.coords:
                        plano += [round(x, 4), round(y, 4)]
                    contorno.append(plano)
            o, s_, e, n_ = g.bounds
            ancho, alto = max(e - o, 0.08), max(n_ - s_, 0.05)
            # La imagen se pide de 5 por 3: el rectángulo se ensancha hasta esa proporción.
            lado = max(ancho * 1.5, alto * 1.5 * 5 / 3)
            cx, cy = (o + e) / 2, (s_ + n_) / 2
            caja = [round(cx - lado / 2, 4), round(cy - lado * 0.3, 4), round(cx + lado / 2, 4), round(cy + lado * 0.3, 4)]
            filas.append({"id": p["id"], "fecha": p["slick_timestamp"][:10], "km2": round((p.get("area") or 0) / 1e6, 2), "confianza": round(p["machine_confidence"], 2), "lon": round(c.x, 3), "lat": round(c.y, 3), "url": p["slick_url"].split("?")[0], "hora": p["slick_timestamp"][11:16], "escena": escena_abierta(p.get("s1_scene_id")), "caja": caja, "contorno": contorno})
        desde += len(lote)
        print(f"  manchas: {desde} leídas, {len(filas)} dentro de las 200 millas", flush=True)
        if len(lote) < PAGINA:
            break
        time.sleep(1)
    if len(filas) < 10:
        raise SystemExit(f"sólo {len(filas)} manchas: no se escribe")
    por_anio: dict[int, dict] = defaultdict(lambda: {"n": 0, "km2": 0.0})
    por_mes: dict[str, int] = defaultdict(int)
    for m in filas:
        a = int(m["fecha"][:4])
        por_anio[a]["n"] += 1
        por_anio[a]["km2"] += m["km2"]
        por_mes[m["fecha"][:7]] += 1
    meses = sorted(por_mes)[-24:]
    return {
        "fuente": {"nombre": "SkyTruth Cerulean, posibles manchas de petróleo en imágenes Sentinel-1 (CC BY-SA 4.0)", "url": "https://cerulean.skytruth.org"},
        "nota": f"Posibles manchas detectadas por un modelo en imágenes de radar, con confianza de {CONFIANZA} o más, con un posible origen cerca (un barco o una instalación) y centro dentro de las 200 millas. Es el filtro que recomienda SkyTruth. No son derrames confirmados, y aquí no se dice cuál sería el origen.",
        "confianza_minima": CONFIANZA,
        "desde": min(m["fecha"] for m in filas),
        "hasta": max(m["fecha"] for m in filas),
        "total": len(filas),
        "sin_lugar": sin_lugar,
        "por_anio": [{"anio": a, "n": v["n"], "km2": round(v["km2"])} for a, v in sorted(por_anio.items())],
        "por_mes": [{"mes": k, "n": por_mes[k]} for k in meses],
        "recientes": filas[:10],
        "mayores": sorted(filas, key=lambda m: -m["km2"])[:10],
        # Todas, con su contorno y su imagen de radar (Sentinel-1, de Copernicus, servida por Planetary Computer).
        "lista": filas,
        "imagen": {"fuente": "Sentinel-1 (Copernicus), por Microsoft Planetary Computer", "url": "https://planetarycomputer.microsoft.com/dataset/sentinel-1-grd", "base": "https://planetarycomputer.microsoft.com/api/data/v1/item/crop"},
        # Para el mapa: un punto por mancha (lon, lat, km², año).
        "puntos": [[m["lon"], m["lat"], m["km2"], int(m["fecha"][:4])] for m in filas],
    }


def anchoveta() -> dict:
    texto = pedir(ANCHOVETA).content.decode("latin-1")
    puertos: dict[str, dict] = defaultdict(lambda: {"tm": defaultdict(float), "ubigeo": None, "localidad": None})
    anios: dict[int, float] = defaultdict(float)
    corte = ""
    for f in csv.DictReader(io.StringIO(texto), delimiter="|"):
        try:
            a, tm = int(f["ANIO"]), float(f["TMDESCARGADA"] or 0)
        except (ValueError, TypeError):
            continue
        p = puertos[(f["PUERTO"] or "Sin puerto").strip().title()]
        p["tm"][a] += tm
        p["ubigeo"] = p["ubigeo"] or (f.get("UBIGEO") or "").strip() or None
        p["localidad"] = p["localidad"] or " ".join((f.get("LOCALIDAD") or "").split()).title() or None
        anios[a] += tm
        corte = max(corte, (f.get("FECHA_CORTE") or "").strip())
    if not anios:
        raise SystemExit("anchoveta: sin filas")
    lista = sorted(({"puerto": n, "localidad": p["localidad"], "ubigeo": p["ubigeo"], "tm": {str(a): round(v) for a, v in sorted(p["tm"].items())}, "total": round(sum(p["tm"].values()))} for n, p in puertos.items()), key=lambda x: -x["total"])
    return {
        "fuente": {"nombre": "Ministerio de la Producción (PRODUCE), descargas de anchoveta (Plataforma Nacional de Datos Abiertos, ODC-BY)", "url": ANCHOVETA_PAGINA},
        "nota": "Toneladas de anchoveta descargadas en cada puerto, sumadas por año. El último año va hasta su fecha de corte.",
        "corte": f"{corte[:4]}-{corte[4:6]}-{corte[6:8]}" if len(corte) == 8 else None,
        "por_anio": [{"anio": a, "tm": round(v)} for a, v in sorted(anios.items())],
        "puertos": lista,
    }


def temperatura() -> dict:
    texto = pedir(TSM).content.decode("utf-8-sig")
    labs: dict[str, dict[int, list[float]]] = defaultdict(lambda: defaultdict(list))
    ultimo: dict[str, tuple[str, float]] = {}
    for f in csv.DictReader(io.StringIO(texto)):
        try:
            t = float(f["TEMPERATURA_SUPERFICIAL"])
        except (ValueError, TypeError):
            continue
        if not 5 < t < 35:
            continue
        lab, fecha = f["LABORATORIO_COSTERO"].strip().title(), f["FECHA_MEDICION"][:10]
        labs[lab][int(fecha[:4])].append(t)
        if lab not in ultimo or fecha > ultimo[lab][0]:
            ultimo[lab] = (fecha, round(t, 1))
    if len(labs) < 3:
        raise SystemExit("temperatura: menos de tres laboratorios")
    salida = []
    for lab, por_anio in sorted(labs.items()):
        # Un año cuenta si tiene al menos 330 días medidos: un año a medias (sólo el verano, por ejemplo) daría un promedio engañoso.
        medias = {a: round(sum(v) / len(v), 2) for a, v in sorted(por_anio.items()) if len(v) >= 330}
        if len(medias) < 10:
            continue
        base = [m for a, m in medias.items() if 1991 <= a <= 2020]
        salida.append({"laboratorio": lab, "anios": [{"anio": a, "c": m} for a, m in medias.items()], "normal_1991_2020": round(sum(base) / len(base), 2) if base else None, "ultima": {"fecha": ultimo[lab][0], "c": ultimo[lab][1]}})
    return {
        "fuente": {"nombre": "Instituto del Mar del Perú (IMARPE), temperatura superficial del mar en laboratorios costeros (Plataforma Nacional de Datos Abiertos, ODC-BY)", "url": TSM_PAGINA},
        "nota": "Promedio de cada año de las mediciones diarias en la orilla. Sólo los años con 330 días medidos o más: el año en curso no entra. La «normal» es el promedio de 1991 a 2020.",
        "hasta": max(u[0] for u in ultimo.values()),
        "laboratorios": salida,
    }


def main() -> None:
    limite, forma = zona()
    print("200 millas:", limite["km2"], "km²,", len(limite["anillo"]) // 2, "vértices")
    m = manchas(forma)
    time.sleep(1)
    a = anchoveta()
    print("anchoveta:", len(a["puertos"]), "puertos,", a["por_anio"])
    time.sleep(ESPERA_PORTAL)
    t = temperatura()
    print("temperatura:", [x["laboratorio"] for x in t["laboratorios"]], "hasta", t["hasta"])
    ruta = escribir("mar", {
        "consultado": hoy(),
        "limite": {**limite, "fuente": {"nombre": "Marine Regions (Flanders Marine Institute, VLIZ), CC BY", "url": "https://www.marineregions.org/gazetteer.php?p=details&id=8432"}, "nota": "Referencial: no tiene valor legal."},
        "manchas": m,
        "anchoveta": a,
        "temperatura": t,
    })
    print(ruta, m["total"], "manchas de", m["desde"], "a", m["hasta"])


if __name__ == "__main__":
    main()
