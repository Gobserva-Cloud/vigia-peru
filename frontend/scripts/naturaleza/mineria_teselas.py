"""
Las teselas del mapa de minería de Gobserva Naturaleza → frontend/public/naturaleza/mineria/{z}/{x}/{y}.png

Lee el ráster de cicatrices de minería de Amazon Mining Watch (Earth Genome, CC BY 4.0; el mismo masks.tif que baja
mineria.py: 9e-5°, unos 10 m, uint16 = año o año × 10 + trimestre), se queda con lo que cae dentro del Perú y lo reparte en
teselas web (EPSG:3857, 256 px) de zoom 5 a 13, con un índice de las que existen (indice.json: el mapa no pide
teselas vacías). Cada píxel guarda el AÑO más antiguo en que el satélite vio minería ahí, en
el canal rojo (año − 2000); el verde es 255 (hay minería); el azul, qué parte del píxel es minería (0 a 255: lejos, un
píxel de la tesela junta cientos del ráster, y pintarlo entero exageraba el área), y el alfa 255. El navegador las
decodifica y pinta sólo hasta el año elegido, más opaco cuanto más minería hay en el píxel (AppMineria).

    python frontend/scripts/naturaleza/mineria_teselas.py
"""
import json
import math
import shutil
import sys
from pathlib import Path

import imagecodecs
import numpy as np
import shapely
import tifffile
from PIL import Image
from shapely.geometry import box, shape
from shapely.ops import unary_union
from shapely.prepared import prep

sys.path.insert(0, str(Path(__file__).resolve().parent))
from mineria import MASCARA, PASO, anio_de  # noqa: E402

RAIZ = Path(__file__).resolve().parents[2]
SALIDA = RAIZ / "public" / "naturaleza" / "mineria"
ZOOMS = range(5, 14)
VACIO = 255  # «sin minería» mientras se acumula el año más antiguo


def a_pixel(lon: np.ndarray, lat: np.ndarray, z: int) -> tuple[np.ndarray, np.ndarray]:
    n = 256 * 2**z
    x = (lon + 180.0) / 360.0 * n
    s = np.sin(np.radians(lat))
    y = (0.5 - np.log((1 + s) / (1 - s)) / (4 * math.pi)) * n
    return x.astype(np.int64), y.astype(np.int64)


def main() -> None:
    if not MASCARA.exists():
        sys.exit(f"Falta {MASCARA}: corre antes mineria.py (lo baja).")
    geo = json.loads((RAIZ / "public" / "peru-departments.json").read_text(encoding="utf-8"))
    peru_geo = unary_union([shape(f["geometry"]) for f in geo["features"]])
    peru = prep(peru_geo)

    teselas: dict[tuple[int, int, int], np.ndarray] = {}
    cuentas: dict[tuple[int, int, int], np.ndarray] = {}
    pixeles = 0
    with tifffile.TiffFile(MASCARA) as t:
        p = t.pages[0]
        etiquetas = {k.name: k.value for k in p.tags.values()}
        oeste0, norte0 = etiquetas["ModelTiepointTag"][3], etiquetas["ModelTiepointTag"][4]
        tw, tl = p.tilewidth, p.tilelength
        ntx = math.ceil(p.shape[1] / tw)
        fh = t.filehandle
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
            lons = lon0 + (xs + 0.5) * PASO
            lats = lat0 - (ys + 0.5) * PASO
            codigos = a[ys, xs].astype(np.int32)
            if not peru.contains(caja):
                dentro = shapely.contains_xy(peru_geo, lons, lats)
                lons, lats, codigos = lons[dentro], lats[dentro], codigos[dentro]
                if not len(lons):
                    continue
            anios = (anio_de(codigos) - 2000).astype(np.uint8)
            pixeles += len(lons)
            for z in ZOOMS:
                px, py = a_pixel(lons, lats, z)
                tx_, ty_ = px >> 8, py >> 8
                clave = tx_ * (1 << 22) + ty_
                for k in np.unique(clave):
                    m = clave == k
                    t_ = (z, int(k >> 22), int(k & ((1 << 22) - 1)))
                    arr = teselas.get(t_)
                    if arr is None:
                        arr = teselas[t_] = np.full((256, 256), VACIO, dtype=np.uint8)
                        cuentas[t_] = np.zeros((256, 256), dtype=np.uint32)
                    np.minimum.at(arr, (py[m] & 255, px[m] & 255), anios[m])
                    np.add.at(cuentas[t_], (py[m] & 255, px[m] & 255), 1)
    print("píxeles de minería en el Perú:", pixeles, "teselas:", len(teselas))

    if SALIDA.exists():
        shutil.rmtree(SALIDA)
    total = 0
    for (z, x, y), arr in teselas.items():
        # Cuántos píxeles del ráster caben en uno de la tesela (a la latitud de la tesela).
        lado = 360.0 / (256 * 2**z)
        lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + 0.5) / 2**z))))
        caben = max(1.0, (lado / PASO) * (lado * math.cos(math.radians(lat)) / PASO))
        cobertura = np.clip(cuentas[(z, x, y)] / caben, 0, 1)
        hay = arr != VACIO
        rgba = np.zeros((256, 256, 4), dtype=np.uint8)
        rgba[..., 0] = np.where(hay, arr, 0)
        rgba[..., 1] = np.where(hay, 255, 0)
        rgba[..., 2] = np.where(hay, np.maximum(1, np.round(cobertura * 255)), 0).astype(np.uint8)
        rgba[..., 3] = np.where(hay, 255, 0)
        destino = SALIDA / str(z) / str(x) / f"{y}.png"
        destino.parent.mkdir(parents=True, exist_ok=True)
        Image.fromarray(rgba, "RGBA").save(destino, optimize=True)
        total += destino.stat().st_size
    # El índice: por zoom, las teselas que existen como «x/y».
    indice = {str(z): sorted(f"{x}/{y}" for (zz, x, y) in teselas if zz == z) for z in ZOOMS}
    (SALIDA / "indice.json").write_text(json.dumps(indice, separators=(",", ":")), encoding="utf-8")
    por_zoom = {z: len(indice[str(z)]) for z in ZOOMS}
    print("teselas por zoom:", por_zoom, "peso:", round(total / 1024 / 1024, 1), "MB")


if __name__ == "__main__":
    main()
