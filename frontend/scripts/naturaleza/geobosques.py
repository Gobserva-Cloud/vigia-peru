"""
El bosque del Perú en una grilla de cuadros, para el mapa en píxeles de Gobserva Naturaleza, y las cifras de las alertas de
Geobosques (MINAM) → frontend/data/naturaleza/mapa.json, perdida.json y alertas.json.

Geobosques publica sus capas en ArcGIS (gis.bosques.gob.pe/server/rest/services/Interoperabilidad), abiertas y sin clave:

  alertas_tempranas_pt_2026   cada alerta de pérdida de bosque de 2026 como un punto con fecha y ubigeo; la capa 0 es la
                              última entrega (unas dos semanas) y la 1, el acumulado del año hasta ella.
  bosque_humedo_2025          el bosque húmedo que queda en 2025 (capa 4).
  perdida_bosque_humedo_2001_2025  la pérdida de cada año, una capa por año (2025: sólo la antrópica, la deforestación).

La grilla parte el país en cuadros de 0,15° (unos 16 km). Para saber cuánto de cada cuadro tiene bosque, pérdida o alertas,
se le pide al servidor que dibuje la capa en una imagen fina (48 × 48 puntos por cuadro; cada punto, unos 350 m) y se
cuentan los puntos pintados. Es una muestra, no una medición: sirve para ver dónde y cuánto, no para sumar hectáreas.
Las cifras (cuántas alertas, por región y por distrito) salen de las estadísticas del mismo servidor, que sí cuenta.

    python frontend/scripts/naturaleza/geobosques.py            # todo
    python frontend/scripts/naturaleza/geobosques.py alertas    # sólo lo que cambia cada semana (alertas e imágenes)
    python frontend/scripts/naturaleza/geobosques.py cifras     # sólo alertas.json (las cifras y las imágenes de 30 m)

La pérdida por año cambia una vez al año: si perdida.json ya existe, `alertas` no la vuelve a pedir.
"""
import base64
import datetime as dt
import io
import json
import math
import sys
import time
from pathlib import Path

import numpy as np
import requests
from PIL import Image
from shapely.geometry import box, shape
from shapely.strtree import STRtree

RAIZ = Path(__file__).resolve().parents[2]
DATOS = RAIZ / "data" / "naturaleza"
SERVICIOS = "https://gis.bosques.gob.pe/server/rest/services/Interoperabilidad"
ALERTAS = f"{SERVICIOS}/alertas_tempranas_pt_2026/MapServer"
AGENTE = "gobserva-naturaleza/0.1 (compatible; datos abiertos)"

# La grilla: el rectángulo del Perú en cuadros de 0,15°.
OESTE, NORTE, PASO, COLUMNAS, FILAS = -81.45, 0.15, 0.15, 86, 124
SUB = 48  # puntos por lado de cada cuadro en la imagen fina
PARTES = 4  # la imagen fina se pide en 4 × 4 pedazos (el servidor no da más de 4096 px por lado)

# Las capas de pérdida por año del servicio perdida_bosque_humedo_2001_2025 (el id de cada año no sigue el orden).
PERDIDA = {2001: 26, 2002: 27, 2003: 5, 2004: 4, 2005: 3, 2006: 1, 2007: 0, 2008: 28, 2009: 29, 2010: 31, 2011: 32,
           2012: 33, 2013: 34, 2014: 30, 2015: 35, 2016: 36, 2017: 37, 2018: 38, 2019: 39, 2020: 40, 2021: 41, 2022: 42,
           2023: 43, 2024: 44, 2025: 25}

sesion = requests.Session()
sesion.headers["User-Agent"] = AGENTE


def pedir(url: str, params: dict, intentos: int = 4) -> requests.Response:
    for i in range(intentos):
        try:
            r = sesion.get(url, params=params, timeout=120)
            if r.status_code == 200:
                return r
        except requests.RequestException:
            pass
        time.sleep(3 * (i + 1))
    raise RuntimeError(f"{url} no respondió")


def json_de(url: str, params: dict) -> dict:
    d = pedir(url, {**params, "f": "json"}).json()
    if "error" in d:
        raise RuntimeError(f"{url}: {d['error']}")
    return d


def b64(a: np.ndarray) -> str:
    return base64.b64encode(a.tobytes()).decode()


# ── La grilla ────────────────────────────────────────────────────────────────────────────────────────────────────────

def celdas_de_tierra() -> tuple[np.ndarray, np.ndarray]:
    """Los cuadros que caen en el Perú (al menos un cuarto dentro de un departamento) y el departamento de cada uno."""
    geo = json.loads((RAIZ / "public" / "peru-departments.json").read_text(encoding="utf-8"))
    formas = [shape(f["geometry"]) for f in geo["features"]]
    codigos = [int(f["properties"]["code"]) for f in geo["features"]]
    arbol = STRtree(formas)
    indices, deps = [], []
    for fila in range(FILAS):
        for col in range(COLUMNAS):
            o = OESTE + col * PASO
            n = NORTE - fila * PASO
            caja = box(o, n - PASO, o + PASO, n)
            mejor, area = 0, 0.0
            for k in arbol.query(caja):
                a = formas[k].intersection(caja).area
                if a > area:
                    mejor, area = codigos[k], a
            if area >= 0.25 * caja.area:
                indices.append(fila * COLUMNAS + col)
                deps.append(mejor)
    return np.array(indices, dtype="<u2"), np.array(deps, dtype=np.uint8)


def dibujar(url: str, extra: dict, partes: int = PARTES) -> np.ndarray:
    """Cuántos puntos pintados tiene cada cuadro cuando el servidor dibuja la capa en la imagen fina (FILAS × COLUMNAS)."""
    sub = 12  # puntos por lado de cada cuadro en cada pedazo: 12 × partes en total
    ancho_g = COLUMNAS * PASO / partes
    alto_g = FILAS * PASO / partes
    w, h = COLUMNAS * sub, FILAS * sub
    total = np.zeros((FILAS * sub * partes, COLUMNAS * sub * partes), dtype=bool)
    for py in range(partes):
        for px in range(partes):
            o = OESTE + px * ancho_g
            n = NORTE - py * alto_g
            r = pedir(f"{url}/export", {
                "bbox": f"{o},{n - alto_g},{o + ancho_g},{n}", "bboxSR": 4326, "imageSR": 4326, "size": f"{w},{h}",
                "format": "png32", "transparent": "true", "dpi": 96, "f": "image", **extra,
            })
            img = np.asarray(Image.open(io.BytesIO(r.content)).convert("RGBA"))
            total[py * h:(py + 1) * h, px * w:(px + 1) * w] = img[:, :, 3] > 0
            time.sleep(0.2)
    lado = sub * partes
    return total.reshape(FILAS, lado, COLUMNAS, lado).sum(axis=(1, 3))


def capa(conteo: np.ndarray, celdas: np.ndarray, escala: float = 1.0) -> np.ndarray:
    """El conteo de cada cuadro de tierra, en un byte (0–255)."""
    v = conteo.reshape(-1)[celdas.astype(np.int64)] * escala
    return np.clip(np.round(v), 0, 255).astype(np.uint8)


def puntos_alerta(capa_id: int, donde: str) -> dict:
    regla = {"type": "simple", "symbol": {"type": "esriSMS", "style": "esriSMSSquare", "color": [200, 60, 40, 255],
                                          "size": 0.75, "outline": {"color": [0, 0, 0, 0], "width": 0}}}
    capas = [{"id": capa_id, "source": {"type": "mapLayer", "mapLayerId": capa_id}, "definitionExpression": donde,
              "drawingInfo": {"renderer": regla}}]
    return {"dynamicLayers": json.dumps(capas)}


# ── Las cifras ───────────────────────────────────────────────────────────────────────────────────────────────────────

def estadistica(capa_id: int, agrupar: str, donde: str = "1=1", con_lugar: bool = False) -> list[dict]:
    stats = [{"statisticType": "count", "onStatisticField": "objectid", "outStatisticFieldName": "n"}]
    if con_lugar:
        for campo in ("longitud", "latitud"):
            for t in ("avg", "min", "max"):
                stats.append({"statisticType": t, "onStatisticField": campo, "outStatisticFieldName": f"{t}_{campo}"})
    d = json_de(f"{ALERTAS}/{capa_id}/query", {"where": donde, "outStatistics": json.dumps(stats),
                                                "groupByFieldsForStatistics": agrupar})
    if d.get("exceededTransferLimit"):
        raise RuntimeError("la estadística vino cortada")
    return [f["attributes"] for f in d["features"]]


def fecha(ms: int | None) -> str | None:
    return dt.datetime.fromtimestamp(ms / 1000, dt.UTC).date().isoformat() if ms is not None else None


def rango(capa_id: int) -> tuple[str, str, int]:
    s = [{"statisticType": "count", "onStatisticField": "objectid", "outStatisticFieldName": "n"},
         {"statisticType": "min", "onStatisticField": "fe_alerta", "outStatisticFieldName": "desde"},
         {"statisticType": "max", "onStatisticField": "fe_alerta", "outStatisticFieldName": "hasta"}]
    a = json_de(f"{ALERTAS}/{capa_id}/query", {"where": "1=1", "outStatistics": json.dumps(s)})["features"][0]["attributes"]
    return fecha(a["desde"]), fecha(a["hasta"]), int(a["n"])


def lugares(filas: list[dict], zonas: dict[str, str], tope: int) -> list[dict]:
    out = []
    for f in sorted(filas, key=lambda x: -x["n"])[:tope]:
        u = (f.get("ubigeo") or "").strip()
        if len(u) != 6:
            continue
        out.append({
            "ubigeo": u, "distrito": zonas.get(u, u), "provincia": zonas.get(u[:4]), "departamento": zonas.get(u[:2]),
            "alertas": int(f["n"]),
            "centro": [round(f["avg_longitud"], 4), round(f["avg_latitud"], 4)],
            "caja": [round(f["min_longitud"], 4), round(f["min_latitud"], 4), round(f["max_longitud"], 4), round(f["max_latitud"], 4)],
        })
    return out


def por_departamento(filas: list[dict], zonas: dict[str, str]) -> list[dict]:
    suma: dict[str, int] = {}
    for f in filas:
        u = (f.get("ubigeo") or "").strip()[:2]
        if len(u) == 2:
            suma[u] = suma.get(u, 0) + int(f["n"])
    return [{"ubigeo": u, "nombre": zonas.get(u, u), "alertas": n} for u, n in sorted(suma.items(), key=lambda x: -x[1])]


# ── Las imágenes de 30 m para «antes y ahora» ──────────────────────────────────────────────────────────────────────────

GIBS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/HLS_{s}_Nadir_BRDF_Adjusted_Reflectance/default/{d}/GoogleMapsCompatible_Level12/{z}/{y}/{x}.png"


def tesela(lon: float, lat: float, z: int) -> tuple[int, int]:
    n = 2 ** z
    x = int((lon + 180) / 360 * n)
    y = int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    return x, y


def nitidez(lon: float, lat: float, dia: dt.date, sensor: str) -> float | None:
    """
    Qué parte del lugar se ve ese día en 30 m, con imagen y sin nubes, de 0 a 1: cuatro teselas de zoom 10 alrededor (unos
    80 km de lado, lo que abre el visor). Una sola tesela del centro dejaba pasar días con medio cuadro sin pasada o con una
    franja clara de otra pasada.
    """
    x, y = tesela(lon, lat, 10)
    vistas = []
    for dx, dy in ((0, 0), (-1, 0), (0, -1), (-1, -1)):
        try:
            r = sesion.get(GIBS.format(s=sensor, d=dia.isoformat(), z=10, x=x + dx, y=y + dy), timeout=30)
        except requests.RequestException:
            return None
        if r.status_code != 200:
            return None
        if len(r.content) < 3000:
            return 0.0
        a = np.asarray(Image.open(io.BytesIO(r.content)).convert("RGBA")).astype(np.int16)
        con_dato = a[:, :, 3] > 0
        rgb = a[:, :, :3]
        nube = (rgb.mean(axis=2) > 170) & con_dato
        # La franja clara y amarillenta de algunas pasadas (rojo alto, azul bajo) tampoco deja ver el bosque.
        bruma = (rgb[:, :, 0] > 170) & (rgb[:, :, 2] < 150) & con_dato
        vistas.append(float((con_dato & ~nube & ~bruma).mean()))
        if vistas[-1] < 0.5:
            return vistas[-1]
    return sum(vistas) / len(vistas)


def mejor_fecha(lon: float, lat: float, hasta: dt.date, dias: int) -> dict | None:
    """El día más reciente (de los `dias` antes de `hasta`) en que Sentinel-2 o Landsat vieron el lugar casi sin nubes."""
    mejor = None
    for k in range(dias):
        dia = hasta - dt.timedelta(days=k)
        for sensor in ("S30", "L30"):
            v = nitidez(lon, lat, dia, sensor)
            if v is None or v < 0.6:
                continue
            if mejor is None or v > mejor["nitidez"] + 0.1:
                mejor = {"fecha": dia.isoformat(), "sensor": sensor, "nitidez": round(v, 2)}
            if v > 0.85:
                return mejor
    return mejor



CMR = "https://cmr.earthdata.nasa.gov/search/granules.json"


def nubes_blancas(lon: float, lat: float, dia: str, sensor: str) -> float:
    """
    Qué parte de las cuatro teselas de zoom 10 alrededor del punto es nube (blanca: los tres colores altos y parejos) o
    no tiene imagen, de 0 a 1. A diferencia de `nitidez`, no confunde el suelo claro de la minería (beige) con nube, así
    que distingue un día con unas pocas nubes chicas de uno limpio.
    """
    x, y = tesela(lon, lat, 10)
    malas = total = 0
    for dx, dy in ((0, 0), (-1, 0), (0, -1), (-1, -1)):
        try:
            r = sesion.get(GIBS.format(s=sensor, d=dia, z=10, x=x + dx, y=y + dy), timeout=30)
        except requests.RequestException:
            return 1.0
        if r.status_code != 200 or len(r.content) < 3000:
            return 1.0
        a = np.asarray(Image.open(io.BytesIO(r.content)).convert("RGBA")).astype(np.int16)
        con = a[:, :, 3] > 0
        rgb = a[:, :, :3]
        blanco = (rgb.min(axis=2) > 175) & ((rgb.max(axis=2) - rgb.min(axis=2)) < 40) & con
        malas += int(blanco.sum()) + int((~con).sum())
        total += con.size
    return malas / total


def mas_clara(lon: float, lat: float, desde: dt.date, hasta: dt.date, candidatos: int = 20) -> dict | None:
    """
    El día más claro entre `desde` y `hasta` (2026-12-02; el usuario vio nubes en todas las imágenes): las pasadas de
    Landsat y Sentinel-2 sobre el punto que NASA CMR lista con menos nubes en su recuadro de 110 km, medidas con
    `nubes_blancas`, y la de menos nubes de todas. `mejor_fecha` se quedaba con el día más reciente que pasaba un mínimo,
    y en noviembre (ya en lluvias) eso dejaba nubes chicas sobre el lugar.
    """
    vistas: dict[tuple[str, str], float] = {}
    for corto, sensor in (("HLSS30", "S30"), ("HLSL30", "L30")):
        try:
            r = sesion.get(CMR, params={"short_name": corto, "point": f"{lon},{lat}", "temporal": f"{desde}T00:00:00Z,{hasta}T23:59:59Z", "cloud_cover": "0,60", "page_size": 500}, timeout=60)
            entradas = r.json()["feed"]["entry"]
        except (requests.RequestException, ValueError, KeyError):
            continue
        for e in entradas:
            clave = (e["time_start"][:10], sensor)
            nube = float(e.get("cloud_cover") or 100)
            vistas[clave] = min(nube, vistas.get(clave, 100.0))
    mejor = None
    for (dia, sensor), _ in sorted(vistas.items(), key=lambda x: x[1])[:candidatos]:
        f = nubes_blancas(lon, lat, dia, sensor)
        if mejor is None or f < mejor[0] or (f == mejor[0] and dia > mejor[1]):
            mejor = (f, dia, sensor)
        time.sleep(0.1)
    if mejor is None or mejor[0] > 0.25:
        return None
    return {"fecha": mejor[1], "sensor": mejor[2], "nitidez": round(1 - mejor[0], 3)}


# ── Todo junto ───────────────────────────────────────────────────────────────────────────────────────────────────────

def main() -> None:
    solo_alertas = len(sys.argv) > 1 and sys.argv[1] in ("alertas", "cifras")
    solo_cifras = len(sys.argv) > 1 and sys.argv[1] == "cifras"  # sólo alertas.json, sin volver a dibujar la grilla
    DATOS.mkdir(parents=True, exist_ok=True)
    # Los nombres de cada ubigeo (tabla `zonas` de Vigía: departamentos, provincias y distritos del INEI).
    zonas = json.loads((Path(__file__).resolve().parent / "ubigeos.json").read_text(encoding="utf-8"))
    hoy = dt.date.today().isoformat()

    print("cifras de las alertas…")
    u_desde, u_hasta, u_n = rango(0)
    a_desde, a_hasta, a_n = rango(1)
    ult_ubigeo = estadistica(0, "ubigeo", con_lugar=True)
    anio_ubigeo = estadistica(1, "ubigeo", con_lugar=True)
    meses = sorted(estadistica(1, "mes_alerta"), key=lambda f: f["mes_alerta"])
    dias = sorted(estadistica(0, "fe_alerta"), key=lambda f: f["fe_alerta"])
    ult_mes = estadistica(0, "mes_alerta")
    por_mes = {int(f["mes_alerta"]): int(f["n"]) for f in meses}
    for f in ult_mes:
        por_mes[int(f["mes_alerta"])] = por_mes.get(int(f["mes_alerta"]), 0) + int(f["n"])

    # El año completo = el acumulado + la última entrega (no se pisan: el acumulado termina el día antes).
    suma: dict[str, dict] = {}
    for f in anio_ubigeo + ult_ubigeo:
        u = (f.get("ubigeo") or "").strip()
        s = suma.setdefault(u, {"ubigeo": u, "n": 0, "sx": 0.0, "sy": 0.0, "min_longitud": 999, "min_latitud": 999,
                                "max_longitud": -999, "max_latitud": -999})
        n = int(f["n"])
        s["n"] += n
        s["sx"] += f["avg_longitud"] * n
        s["sy"] += f["avg_latitud"] * n
        for k in ("min_longitud", "min_latitud"):
            s[k] = min(s[k], f[k])
        for k in ("max_longitud", "max_latitud"):
            s[k] = max(s[k], f[k])
    for s in suma.values():
        s["avg_longitud"], s["avg_latitud"] = s["sx"] / s["n"], s["sy"] / s["n"]

    distritos_ult = lugares(ult_ubigeo, zonas, 12)
    ult_por_ubigeo = {(f.get("ubigeo") or "").strip(): int(f["n"]) for f in ult_ubigeo}
    print("imágenes de 30 m para los lugares de la última entrega…")
    fin = dt.date.fromisoformat(u_hasta) + dt.timedelta(days=40)
    fin = min(fin, dt.date.today() - dt.timedelta(days=1))
    for lugar in distritos_ult[:6]:
        lon, lat = lugar["centro"]
        ahora = mejor_fecha(lon, lat, fin, 45)
        antes = mejor_fecha(lon, lat, fin - dt.timedelta(days=365), 45)
        lugar["imagenes"] = {"ahora": ahora, "antes": antes}
        print("  ", lugar["distrito"], ahora, antes)

    alertas = {
        "consultado": hoy,
        "actualizado": u_hasta,
        "fuente": {"nombre": "Geobosques, Ministerio del Ambiente", "url": "https://geobosques.minam.gob.pe/geobosque/view/index.php"},
        "ultima": {
            "desde": u_desde, "hasta": u_hasta, "alertas": u_n,
            "por_departamento": por_departamento(ult_ubigeo, zonas),
            "distritos": distritos_ult,
            "por_dia": [{"fecha": fecha(f["fe_alerta"]), "alertas": int(f["n"])} for f in dias],
        },
        "anio": {
            "anio": int(a_desde[:4]), "desde": a_desde, "hasta": u_hasta, "alertas": a_n + u_n,
            "por_mes": [{"mes": m, "alertas": n} for m, n in sorted(por_mes.items())],
            "por_departamento": por_departamento(anio_ubigeo + ult_ubigeo, zonas),
            # Todos los distritos con alguna alerta en el año (unos 400), con las de la última entrega.
            "distritos": [
                {**d, "ultima": ult_por_ubigeo.get(d["ubigeo"], 0)} for d in lugares(list(suma.values()), zonas, 10_000)
            ],
        },
    }
    (DATOS / "alertas.json").write_text(json.dumps(alertas, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("alertas.json:", u_n, "en la última entrega,", a_n + u_n, "en el año")

    if solo_cifras:
        return
    print("la grilla…")
    celdas, deps = celdas_de_tierra()
    print("  cuadros de tierra:", len(celdas))
    bosque = dibujar(f"{SERVICIOS}/bosque_humedo_2025/MapServer", {"layers": "show:4"}, partes=1)
    capas_mes = []
    for m in sorted(por_mes):
        if m > int(u_hasta[5:7]):
            continue
        ini = f"{a_desde[:4]}-{m:02d}-01"
        conteo = dibujar(ALERTAS, puntos_alerta(1, f"mes_alerta={m}"))
        conteo_u = dibujar(ALERTAS, puntos_alerta(0, f"mes_alerta={m}")) if m in {int(f['mes_alerta']) for f in ult_mes} else 0
        total = conteo + conteo_u
        capas_mes.append({"mes": ini[:7], "alertas": por_mes[m], "capa": b64(capa(total, celdas))})
        print("  mes", m, "máximo por cuadro", int(np.max(total)))
    ultima = dibujar(ALERTAS, puntos_alerta(0, "1=1"))
    mapa = {
        "consultado": hoy,
        "actualizado": u_hasta,
        "grilla": {"oeste": OESTE, "norte": NORTE, "paso": PASO, "columnas": COLUMNAS, "filas": FILAS, "puntos": SUB * SUB},
        "celdas": b64(celdas),
        "departamento": b64(deps),
        # El bosque: qué parte del cuadro (0–255) tiene bosque húmedo en 2025.
        "bosque": b64(capa(bosque, celdas, 255 / 144)),
        # Las alertas: cuántos puntos (de 48 × 48, cada uno de unos 350 m) del cuadro tienen alguna, hasta 255.
        "alertas": {"meses": capas_mes, "ultima": {"desde": u_desde, "hasta": u_hasta, "alertas": u_n, "capa": b64(capa(ultima, celdas))}},
    }
    (DATOS / "mapa.json").write_text(json.dumps(mapa, separators=(",", ":")), encoding="utf-8")
    print("mapa.json:", round((DATOS / "mapa.json").stat().st_size / 1024), "KB")

    if solo_alertas and (DATOS / "perdida.json").exists():
        return
    print("la pérdida de cada año…")
    anios = []
    for anio, id_capa in PERDIDA.items():
        conteo = dibujar(f"{SERVICIOS}/perdida_bosque_humedo_2001_2025/MapServer", {"layers": f"show:{id_capa}"})
        anios.append({"anio": anio, "capa": b64(capa(conteo, celdas))})
        print("  ", anio, "puntos", int(conteo.sum()), "máximo por cuadro", int(np.max(conteo)))
    perdida = {
        "consultado": hoy,
        "fuente": {"nombre": "Geobosques, Ministerio del Ambiente", "url": "https://geobosques.minam.gob.pe/geobosque/view/perdida.php"},
        "nota": "De 2001 a 2024, toda la pérdida de bosque húmedo; en 2025, sólo la causada por personas (deforestación).",
        "anios": anios,
    }
    (DATOS / "perdida.json").write_text(json.dumps(perdida, separators=(",", ":")), encoding="utf-8")
    print("perdida.json:", round((DATOS / "perdida.json").stat().st_size / 1024), "KB")


if __name__ == "__main__":
    main()
