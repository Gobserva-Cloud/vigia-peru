"""
La minería que se come la selva, para Gobserva Naturaleza → frontend/data/naturaleza/mineria.json.

  Amazon Mining Watch (Earth Genome, CC BY 4.0): el ráster de cicatrices mineras de la Amazonía, en píxeles de unos 10 m
      (9e-5°), donde cada píxel con minería guarda el año en que se confirmó (2018 a 2024; los trimestres de 2025 y 2026
      como año × 10 + trimestre). «2018» incluye toda la minería que ya había ese año. Pesa 65 MB y casi todo es vacío:
      se leen sólo sus teselas con algo (unas 7 600 de 452 mil), las que caen en el Perú, y se suma el área por año, por
      departamento y por cuadro de la grilla del mapa (mapa.json). Se baja una vez a la carpeta temporal.
  SERNANP: los sitios de minería ilegal registrados en áreas protegidas (ya están en anp.json, de anp.py).
  INGEMMET, REINFO: el registro de mineros pequeños y artesanales en proceso de formalización. Trae nombres y RUC de personas
      naturales: aquí sólo se cuentan, por región, actividad y tipo de persona.

    python frontend/scripts/naturaleza/mineria.py
"""
import base64
import datetime as dt
import json
import math
import subprocess
import sys
import tempfile
import time
from collections import Counter, defaultdict
from pathlib import Path

import imagecodecs
import numpy as np
import requests
import shapely
import tifffile
from shapely.geometry import Point, box, shape
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely.strtree import STRtree

sys.path.insert(0, str(Path(__file__).resolve().parent))
import geobosques  # noqa: E402  (mejor_fecha: el día de 30 m más claro de un lugar)

RAIZ = Path(__file__).resolve().parents[2]
DATOS = RAIZ / "data" / "naturaleza"
AGENTE = "gobserva-naturaleza/0.1 (compatible; datos abiertos)"
MASCARA_URL = "https://data.source.coop/earthgenome/amazon-mining-watch/amazon_basin_mining_scar_masks.tif"
MASCARA = Path(tempfile.gettempdir()) / "gobserva-naturaleza-amw" / "masks.tif"
REINFO = "https://geocatmin.ingemmet.gob.pe/arcgis/rest/services/SERV_REINFO/MapServer/0"
PASO = 9e-5  # grados por píxel del ráster

sesion = requests.Session()
sesion.headers["User-Agent"] = AGENTE


def bajar(url: str, destino: Path) -> None:
    if destino.exists() and destino.stat().st_size > 10_000_000:
        return
    destino.parent.mkdir(parents=True, exist_ok=True)
    with sesion.get(url, stream=True, timeout=900) as r:
        r.raise_for_status()
        with open(destino, "wb") as f:
            for trozo in r.iter_content(1 << 20):
                f.write(trozo)


def anio_de(codigo: np.ndarray) -> np.ndarray:
    """2018…2024 tal cual; los trimestres (20251 = primer trimestre de 2025) a su año."""
    return np.where(codigo > 10000, codigo // 10, codigo)


def b64(a: np.ndarray) -> str:
    return base64.b64encode(a.tobytes()).decode()


def consultar(params: dict) -> dict:
    """
    Una consulta al REINFO. El servidor del INGEMMET no manda su certificado intermedio y Python no lo puede verificar; curl
    del sistema (que en Windows usa el almacén de certificados del sistema) sí. No se desactiva la verificación.
    """
    try:
        return sesion.get(f"{REINFO}/query", params={**params, "f": "json"}, timeout=120).json()
    except requests.exceptions.SSLError:
        url = requests.Request("GET", f"{REINFO}/query", params={**params, "f": "json"}).prepare().url
        salida = subprocess.run(["curl", "-s", "-m", "120", "-A", AGENTE, url], capture_output=True, check=True)
        return json.loads(salida.stdout)


def estadistica(agrupar: str) -> list[dict]:
    stats = [{"statisticType": "count", "onStatisticField": "OBJECTID", "outStatisticFieldName": "n"}]
    # El servidor devuelve los nombres en mayúsculas («N»): se normalizan.
    filas = [{k.upper(): v for k, v in f["attributes"].items()} for f in consultar({"where": "1=1", "outStatistics": json.dumps(stats), "groupByFieldsForStatistics": agrupar}).get("features", [])]
    return [{**x, "n": x.get("N", 0)} for x in filas]


def main() -> None:
    bajar(MASCARA_URL, MASCARA)
    deps_geo = json.loads((RAIZ / "public" / "peru-departments.json").read_text(encoding="utf-8"))
    provs_geo = json.loads((RAIZ / "public" / "peru-provinces.json").read_text(encoding="utf-8"))
    deps = [(shape(f["geometry"]), f["properties"]["code"], f["properties"]["name"]) for f in deps_geo["features"]]
    provs = [(shape(f["geometry"]), f["properties"]["name"]) for f in provs_geo["features"]]
    arbol_deps = STRtree([d[0] for d in deps])
    arbol_provs = STRtree([p[0] for p in provs])
    peru_geo = unary_union([d[0] for d in deps])
    peru = prep(peru_geo)

    mapa = json.loads((DATOS / "mapa.json").read_text(encoding="utf-8"))
    g = mapa["grilla"]
    crudo = base64.b64decode(mapa["celdas"])
    posicion = {int.from_bytes(crudo[k * 2:k * 2 + 2], "little"): k for k in range(len(crudo) // 2)}
    dep_de_celda = base64.b64decode(mapa["departamento"])
    nombre_dep = {int(d[1]): d[2] for d in deps}

    ha_anio: Counter = Counter()
    ha_celda: dict[int, np.ndarray] = defaultdict(lambda: np.zeros(len(posicion), dtype=np.float64))
    ha_dep: Counter = Counter()
    ha_bin: dict[tuple[int, int], float] = defaultdict(float)
    primer_bin: dict[tuple[int, int], int] = {}
    print("leyendo el ráster de Amazon Mining Watch…")
    with tifffile.TiffFile(MASCARA) as t:
        p = t.pages[0]
        etiquetas = {k.name: k.value for k in p.tags.values()}
        oeste0, norte0 = etiquetas["ModelTiepointTag"][3], etiquetas["ModelTiepointTag"][4]
        tw, tl = p.tilewidth, p.tilelength
        ntx = math.ceil(p.shape[1] / tw)
        fh = t.filehandle
        leidas = 0
        for i, (off, bc) in enumerate(zip(p.dataoffsets, p.databytecounts)):
            if bc <= 40:
                continue
            ty, tx = divmod(i, ntx)
            lon0 = oeste0 + tx * tw * PASO
            lat0 = norte0 - ty * tl * PASO
            caja = box(lon0, lat0 - tl * PASO, lon0 + tw * PASO, lat0)
            if not peru.intersects(caja):
                continue
            fh.seek(off)
            a = np.frombuffer(imagecodecs.zstd_decode(fh.read(bc)), dtype="<u2").reshape(tl, tw)
            ys, xs = np.nonzero(a)
            if not len(ys):
                continue
            leidas += 1
            lons = lon0 + (xs + 0.5) * PASO
            lats = lat0 - (ys + 0.5) * PASO
            if not peru.contains(caja):
                dentro = shapely.contains_xy(peru_geo, lons, lats)
                lons, lats, ys, xs = lons[dentro], lats[dentro], ys[dentro], xs[dentro]
                if not len(ys):
                    continue
            anios = anio_de(a[ys, xs].astype(np.int32))
            # Área de cada píxel: 9e-5° de lado, el ancho achicado por el coseno de la latitud.
            ha = (PASO * 111_320 * np.cos(np.radians(lats))) * (PASO * 110_574) / 10_000
            cols = ((lons - g["oeste"]) // g["paso"]).astype(int)
            filas = ((g["norte"] - lats) // g["paso"]).astype(int)
            for anio in np.unique(anios):
                m = anios == anio
                ha_anio[int(anio)] += float(ha[m].sum())
                idx = filas[m] * g["columnas"] + cols[m]
                uniq, inv = np.unique(idx, return_inverse=True)
                sumas = np.bincount(inv, weights=ha[m])
                for celda, s in zip(uniq, sumas):
                    k = posicion.get(int(celda))
                    if k is not None:
                        ha_celda[int(anio)][k] += s
                        ha_dep[int(dep_de_celda[k])] += s
            bx = (lons // 0.05).astype(int)
            by = (lats // 0.05).astype(int)
            uniq, inv = np.unique(np.stack([bx, by], axis=1), axis=0, return_inverse=True)
            sumas = np.bincount(inv.ravel(), weights=ha)
            for (x, y), s in zip(uniq, sumas):
                ha_bin[(int(x), int(y))] += s
            # El año más viejo de cada bin (para «desde»).
            for anio in np.unique(anios):
                m = anios == anio
                for x, y in set(zip((lons[m] // 0.05).astype(int).tolist(), (lats[m] // 0.05).astype(int).tolist())):
                    primer_bin[(x, y)] = min(primer_bin.get((x, y), 9999), int(anio))
    print("  teselas con minería en el Perú:", leidas, {k: round(v) for k, v in sorted(ha_anio.items())})

    anios_ord = sorted(ha_anio)
    acumulado = 0.0
    serie = []
    for a in anios_ord:
        acumulado += ha_anio[a]
        serie.append({"anio": a, "ha_nuevas": round(ha_anio[a]), "ha_acumuladas": round(acumulado)})

    # Los lugares: los bins de ~5 km con más hectáreas, sin vecinos a menos de ~25 km de uno ya elegido; su área es la de
    # los bins a menos de ~13 km del centro.
    lugares = []
    for (bx, by), _ in sorted(ha_bin.items(), key=lambda x: -x[1]):
        lon, lat = (bx + 0.5) * 0.05, (by + 0.5) * 0.05
        if any(abs(lon - l["centro"][0]) < 0.25 and abs(lat - l["centro"][1]) < 0.25 for l in lugares):
            continue
        pt = Point(lon, lat)
        prov = next((provs[k] for k in arbol_provs.query(pt) if provs[k][0].contains(pt)), None)
        dep = next((deps[k] for k in arbol_deps.query(pt) if deps[k][0].contains(pt)), None)
        cerca = [(b, h) for b, h in ha_bin.items() if abs((b[0] + 0.5) * 0.05 - lon) < 0.12 and abs((b[1] + 0.5) * 0.05 - lat) < 0.12]
        lugares.append({
            "provincia": prov[1] if prov else None,
            "departamento": dep[2] if dep else None,
            "centro": [round(lon, 4), round(lat, 4)],
            "ha": round(sum(h for _, h in cerca)),
            "desde": min(primer_bin.get(b, 9999) for b, _ in cerca),
        })
        if len(lugares) >= 6:
            break
    print("imágenes de 30 m de los lugares…")
    hasta = dt.date.today() - dt.timedelta(days=2)
    for l in lugares:
        # El día más claro de los últimos seis meses (incluye la temporada seca), no el más reciente con pocas nubes.
        l["imagen"] = geobosques.mas_clara(l["centro"][0], l["centro"][1], hasta - dt.timedelta(days=180), hasta)
        print("  ", l["provincia"], l["departamento"], l["ha"], l["desde"], l["imagen"])

    anp = json.loads((DATOS / "anp.json").read_text(encoding="utf-8"))
    nombres = {a["codigo"]: a["nombre"] for a in anp["areas"]}
    sitios = anp["mineria_ilegal"]
    por_area: dict[str, dict] = {}
    for s in sitios:
        if not s.get("area"):
            continue
        x = por_area.setdefault(s["area"], {"codigo": s["area"], "nombre": nombres.get(s["area"], s["area"]), "sitios": 0, "activos": 0, "tipos": Counter()})
        x["sitios"] += 1
        x["activos"] += 1 if s.get("estado") == "Activo" else 0
        x["tipos"][s.get("tipo") or "Sin tipo"] += 1
    areas = sorted(por_area.values(), key=lambda x: -x["sitios"])
    for x in areas:
        x["tipos"] = dict(x["tipos"])

    print("REINFO…")
    reinfo_dep = sorted(estadistica("DEPARTAMENTO"), key=lambda x: -x["n"])
    reinfo_act = sorted(estadistica("TIPO_ACT"), key=lambda x: -x["n"])
    reinfo_per = sorted(estadistica("M_TIPO_PERSONA"), key=lambda x: -x["n"])
    fecha = consultar({"where": "1=1", "outStatistics": json.dumps([{"statisticType": "max", "onStatisticField": "FECHA_ACTUALIZACION", "outStatisticFieldName": "f"}])})
    atributos = (fecha.get("features") or [{}])[0].get("attributes", {})
    ms = atributos.get("f", atributos.get("F"))
    actualizado_reinfo = time.strftime("%Y-%m-%d", time.gmtime(ms / 1000)) if isinstance(ms, (int, float)) else None

    salida = {
        "consultado": dt.date.today().isoformat(),
        "amw": {
            "fuente": {"nombre": "Amazon Mining Watch (Earth Genome), CC BY 4.0", "url": "https://amazonminingwatch.org"},
            "nota": "Cicatrices de minería detectadas por un modelo en imágenes de Sentinel-2, en píxeles de unos 10 m, con el año en que se confirmaron. 2018 incluye toda la minería que ya había ese año; el último año llega hasta donde se confirmó.",
            "ha": round(sum(ha_anio.values())),
            "anios": serie,
            "por_departamento": [{"ubigeo": f"{u:02d}", "nombre": nombre_dep.get(u, str(u)), "ha": round(h)} for u, h in ha_dep.most_common() if h >= 1],
            # Cada cuadro de la grilla: la raíz de sus hectáreas nuevas ese año, para que la minería chica se vea.
            "capas": [{"anio": a, "capa": b64(np.clip(np.round(np.sqrt(ha_celda[a]) * 8), 0, 255).astype(np.uint8))} for a in anios_ord],
            "lugares": lugares,
        },
        "sernanp": {
            "fuente": anp["fuente"],
            "actualizado": anp["actualizado"],
            "sitios": len(sitios),
            "dentro": sum(1 for s in sitios if s.get("area")),
            "activos": sum(1 for s in sitios if s.get("estado") == "Activo"),
            "por_area": areas,
        },
        "reinfo": {
            "fuente": {"nombre": "INGEMMET y MINEM, Registro Integral de Formalización Minera (REINFO)", "url": "https://geocatmin.ingemmet.gob.pe/geocatmin/"},
            "actualizado": actualizado_reinfo,
            "total": sum(x["n"] for x in reinfo_dep),
            "por_departamento": [{"nombre": (x.get("DEPARTAMENTO") or "Sin dato").title(), "n": x["n"]} for x in reinfo_dep],
            "por_actividad": [{"tipo": x.get("TIPO_ACT") or "Sin dato", "n": x["n"]} for x in reinfo_act],
            "por_persona": [{"tipo": x.get("M_TIPO_PERSONA") or "Sin dato", "n": x["n"]} for x in reinfo_per],
        },
    }
    (DATOS / "mineria.json").write_text(json.dumps(salida, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("mineria.json:", round((DATOS / "mineria.json").stat().st_size / 1024), "KB")


if __name__ == "__main__":
    main()
