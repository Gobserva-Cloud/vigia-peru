"""
Los focos de calor del Perú año por año → frontend/data/naturaleza/incendios_historia.json

La app de Incendios sólo muestra los últimos siete días. Para la historia se usan los archivos anuales por país de NASA
FIRMS (sin clave): VIIRS del satélite Suomi NPP, de 375 m, desde 2012. Es un solo sensor en toda la serie, para que los
años se puedan comparar; no se mezcla con MODIS ni con los otros VIIRS.

De cada archivo se cuentan los focos por departamento y por mes. Se descartan los de confianza baja («l») y los que no
son de vegetación (tipo distinto de 0: volcanes, fuentes fijas, mar). Un foco no es un incendio: es un punto caliente.

    python frontend/scripts/naturaleza/incendios_historia.py
"""
import csv
import io
import time
from collections import defaultdict
from datetime import date

import requests

from comun import AGENTE, Departamentos, escribir, hoy

ARCHIVO = "https://firms.modaps.eosdis.nasa.gov/data/country/viirs-snpp/{a}/viirs-snpp_{a}_Peru.csv"
PRIMER_ANIO = 2012


def main() -> None:
    deps = Departamentos()
    anios: list[int] = []
    por_dep: dict[str, dict[int, int]] = defaultdict(lambda: defaultdict(int))
    por_mes: dict[int, list[int]] = {}
    hasta = ""
    for a in range(PRIMER_ANIO, date.today().year + 1):
        r = requests.get(ARCHIVO.format(a=a), headers={"User-Agent": AGENTE}, timeout=300)
        if r.status_code == 404:
            print(f"  {a}: aún no publicado")
            continue
        r.raise_for_status()
        meses = [0] * 12
        n = fuera = 0
        for f in csv.DictReader(io.StringIO(r.text)):
            if f.get("confidence") == "l" or f.get("type", "0") not in ("0", ""):
                continue
            try:
                lon, lat = float(f["longitude"]), float(f["latitude"])
            except (KeyError, ValueError):
                continue
            c = deps.de_punto(lon, lat)
            if not c:
                fuera += 1
                continue
            por_dep[c][a] += 1
            meses[int(f["acq_date"][5:7]) - 1] += 1
            hasta = max(hasta, f["acq_date"])
            n += 1
        anios.append(a)
        por_mes[a] = meses
        print(f"  {a}: {n} focos ({fuera} fuera del Perú)", flush=True)
        time.sleep(1)
    if len(anios) < 8:
        raise SystemExit(f"sólo {len(anios)} años: no se escribe")
    ruta = escribir("incendios_historia", {
        "consultado": hoy(),
        "hasta": hasta,
        "fuente": {"nombre": "NASA FIRMS, focos de calor VIIRS de 375 m del satélite Suomi NPP, archivos anuales por país", "url": "https://firms.modaps.eosdis.nasa.gov/country/"},
        "nota": "Focos de calor de confianza normal o alta sobre vegetación. Un foco es un punto caliente visto desde el satélite: puede ser un incendio forestal o una quema agrícola. Es un solo sensor en toda la serie; no se compara con los focos de 7 días, que suman otros satélites.",
        "anios": anios,
        "pais": [sum(por_mes[a]) for a in anios],
        "por_mes": [{"anio": a, "meses": por_mes[a]} for a in anios],
        "departamentos": sorted(({"ubigeo": c, "nombre": deps.nombre(c), "focos": [v.get(a, 0) for a in anios]} for c, v in por_dep.items()), key=lambda d: -sum(d["focos"])),
    })
    print(ruta, anios[0], "a", anios[-1], "hasta", hasta)


if __name__ == "__main__":
    main()
