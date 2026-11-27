"""
Los focos de calor (posibles incendios) que los satélites detectaron en el Perú en las últimas 24 horas y en los últimos
7 días → frontend/data/naturaleza/incendios.json (Gobserva Naturaleza).

La NASA publica en FIRMS, abiertos y sin clave, los focos de cada satélite para Sudamérica en CSV, renovados varias veces
al día (firms.modaps.eosdis.nasa.gov/active_fire/):

  NOAA-20 (J1) y NOAA-21 (J2), sensor VIIRS de 375 m: los dos pasan sobre el Perú cerca de la 1 p. m. y la 1 a. m.
  Suomi NPP: desde 2026 su archivo viene vacío (se intenta igual, por si vuelve).

Si FIRMS no responde, se usan los focos diarios del INPE de Brasil (dataserver-coids.inpe.br), que copia los mismos
satélites VIIRS y marca el país.

Se queda sólo con los focos dentro del Perú (punto en polígono contra frontend/public/peru-departments.json), cada uno con
su departamento y, si cae dentro de un área natural protegida, el código del área (polígonos de SERNANP, como en anp.py).

Un foco es un punto de 375 m donde el satélite vio más calor que alrededor: puede ser un incendio forestal, una quema
agrícola o de pastos, o una fuente de calor industrial. Un mismo fuego puede salir en los dos satélites y en varias pasadas:
se cuentan detecciones, no incendios. Fecha y hora van en hora de Lima (FIRMS las da en UTC).

El registro histórico de incendios del MINAM (2000–2017) está en la Plataforma Nacional de Datos Abiertos; aquí sólo va
el enlace (fuente.historico).

    python frontend/scripts/naturaleza/incendios.py
    python frontend/scripts/naturaleza/incendios.py --inpe     # usa el INPE aunque FIRMS responda (para probar)
"""
import csv
import datetime as dt
import io
import sys
from collections import Counter
from pathlib import Path

from shapely.geometry import Point
from shapely.strtree import STRtree

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import Departamentos, escribir, hoy, pedir  # noqa: E402
import anp  # noqa: E402

FIRMS = "https://firms.modaps.eosdis.nasa.gov/data/active_fire"
# satélite → (carpeta, prefijo del archivo)
SATELITES = {
    "NOAA-20": ("noaa-20-viirs-c2", "J1_VIIRS_C2"),
    "NOAA-21": ("noaa-21-viirs-c2", "J2_VIIRS_C2"),
    "Suomi NPP": ("suomi-npp-viirs-c2", "SUOMI_VIIRS_C2"),
}
INPE = "https://dataserver-coids.inpe.br/queimadas/queimadas/focos/csv/diario/America_Sul/focos_diario_{}.csv"
INPE_VIIRS = {"NOAA-20": "NOAA-20", "NOAA-21": "NOAA-21", "NPP-375": "Suomi NPP"}
# El registro histórico del MINAM en la Plataforma Nacional de Datos Abiertos (incendios de 2000 a 2017; la página no se
# actualiza desde el 2018-10-02). Sólo va como enlace.
HISTORICO = ("https://www.datosabiertos.gob.pe/dataset/registros-hist%C3%B3ricos-de-ocurrencias-de-incendios-"
             "georeferenciados-ministerio-del-ambiente")
LIMA = dt.timezone(dt.timedelta(hours=-5))
CAJA_PERU = (-81.5, -18.5, -68.5, 0.1)  # oeste, sur, este, norte: un primer filtro barato
TOPE_7D = 3000
CONFIANZA = {"l": "baja", "low": "baja", "n": "nominal", "nominal": "nominal", "h": "alta", "high": "alta"}


def en_caja(lon: float, lat: float) -> bool:
    o, s, e, n = CAJA_PERU
    return o <= lon <= e and s <= lat <= n


def leer_firms(periodo: str) -> tuple[list[dict], list[str]]:
    """Los focos de Sudamérica de cada satélite para `periodo` (24h o 7d) que caen en la caja del Perú."""
    focos, usados = [], []
    for sat, (carpeta, prefijo) in SATELITES.items():
        url = f"{FIRMS}/{carpeta}/csv/{prefijo}_South_America_{periodo}.csv"
        try:
            texto = pedir(url, timeout=180).text
        except RuntimeError as e:
            print(f"  {sat} {periodo}: {e}")
            continue
        n = 0
        for f in csv.DictReader(io.StringIO(texto)):
            lat, lon = float(f["latitude"]), float(f["longitude"])
            if not en_caja(lon, lat):
                continue
            utc = dt.datetime.strptime(f["acq_date"] + f["acq_time"].zfill(4), "%Y-%m-%d%H%M").replace(tzinfo=dt.UTC)
            focos.append({"lat": lat, "lon": lon, "cuando": utc.astimezone(LIMA), "satelite": sat,
                          "confianza": CONFIANZA.get(f["confidence"].strip().lower(), f["confidence"].strip()),
                          "frp": float(f["frp"]) if f.get("frp") else None})
            n += 1
        print(f"  {sat} {periodo}: {n} focos en la caja del Perú")
        if n or texto.count("\n") > 1:
            usados.append(sat)
    return focos, usados


def leer_inpe(dias: int) -> list[dict]:
    """Respaldo: los focos VIIRS del Perú en los archivos diarios del INPE de los últimos `dias` días (UTC)."""
    focos = []
    hoy_utc = dt.datetime.now(dt.UTC).date()
    for k in range(dias + 1):
        dia = hoy_utc - dt.timedelta(days=k)
        try:
            texto = pedir(INPE.format(dia.strftime("%Y%m%d")), timeout=180, intentos=2).text
        except RuntimeError as e:
            print(f"  INPE {dia}: {e}")
            continue
        for f in csv.DictReader(io.StringIO(texto)):
            sat = INPE_VIIRS.get(f["satelite"].strip())
            if not sat or f["pais"].strip().lower() not in ("peru", "perú"):
                continue
            utc = dt.datetime.strptime(f["data_hora_gmt"].strip(), "%Y-%m-%d %H:%M:%S").replace(tzinfo=dt.UTC)
            focos.append({"lat": float(f["lat"]), "lon": float(f["lon"]), "cuando": utc.astimezone(LIMA), "satelite": sat,
                          "confianza": None, "frp": float(f["frp"]) if f.get("frp", "").strip() else None})
    return focos


def ubicar(focos: list[dict], deps: Departamentos, formas: list, codigos: list[str]) -> list[dict]:
    """Deja sólo los focos dentro del Perú, con su departamento y su área protegida (si cae en una)."""
    arbol = STRtree(formas)
    salida = []
    for f in focos:
        dep = deps.de_punto(f["lon"], f["lat"])
        if not dep:
            continue
        p = Point(f["lon"], f["lat"])
        dentro = sorted(k for k in arbol.query(p) if formas[k].contains(p))
        salida.append({**f, "dep": dep, "anp": codigos[dentro[0]] if dentro else None})
    return salida


def compacto(f: dict) -> dict:
    """Un foco en pocas letras: el departamento va por su ubigeo (el nombre está en `departamentos`)."""
    d = {
        "lat": round(f["lat"], 4), "lon": round(f["lon"], 4),
        "fecha": f["cuando"].date().isoformat(), "hora": f["cuando"].strftime("%H:%M"),
        "satelite": f["satelite"], "confianza": f["confianza"], "frp": round(f["frp"], 1) if f["frp"] is not None else None,
        "ubigeo": f["dep"],
    }
    if f["anp"]:
        d["anp"] = f["anp"]
    return {k: v for k, v in d.items() if v is not None}


def main():
    forzar_inpe = "--inpe" in sys.argv
    deps = Departamentos()
    print("áreas protegidas (SERNANP)…")
    areas = anp.leer_areas(deps)
    vivas = [a for a in areas.values() if a.get("_geom") is not None]
    # Primero las nacionales y zonas reservadas: si un foco cae en una nacional y en una privada superpuesta, va a la nacional.
    vivas.sort(key=lambda a: anp.ORDEN_AMBITO[a["ambito"]])
    formas, codigos = [a["_geom"] for a in vivas], [a["codigo"] for a in vivas]
    nombres = {a["codigo"]: a["nombre"] for a in vivas}

    fuente = "firms"
    usados: list[str] = []
    if not forzar_inpe:
        print("FIRMS (NASA)…")
        f24, u24 = leer_firms("24h")
        f7, u7 = leer_firms("7d")
        usados = sorted(set(u24) | set(u7))
        # El archivo de 7 días se renueva menos que el de 24 horas: se le suman los focos de 24 h que aún no tiene.
        vistos = {(f["satelite"], f["cuando"], round(f["lat"], 4), round(f["lon"], 4)) for f in f7}
        f7 += [f for f in f24 if (f["satelite"], f["cuando"], round(f["lat"], 4), round(f["lon"], 4)) not in vistos]
    if forzar_inpe or not usados:
        print("INPE (respaldo)…")
        fuente = "inpe"
        f7 = leer_inpe(7)
        limite = dt.datetime.now(LIMA) - dt.timedelta(hours=24)
        f24 = [f for f in f7 if f["cuando"] >= limite]
        usados = sorted({f["satelite"] for f in f7})

    f24 = ubicar(f24, deps, formas, codigos)
    f7 = ubicar(f7, deps, formas, codigos)
    f24.sort(key=lambda f: f["cuando"], reverse=True)
    f7.sort(key=lambda f: f["cuando"], reverse=True)

    por_dep = Counter(f["dep"] for f in f7)
    por_dia = Counter(f["cuando"].date().isoformat() for f in f7)
    por_anp = Counter(f["anp"] for f in f7 if f["anp"])
    ultimo = max((f["cuando"] for f in f7 + f24), default=None)

    if fuente == "firms":
        nombre_fuente = "NASA FIRMS, focos de calor VIIRS 375 m (" + ", ".join(usados) + ")"
        url_fuente = "https://firms.modaps.eosdis.nasa.gov/active_fire/"
    else:
        nombre_fuente = "INPE (Brasil), Programa Queimadas, focos VIIRS (" + ", ".join(usados) + ")"
        url_fuente = "https://terrabrasilis.dpi.inpe.br/queimadas/portal/"
    escribir("incendios", {
        "actualizado": ultimo.date().isoformat() if ultimo else hoy(),
        "ultimo_foco": ultimo.strftime("%Y-%m-%d %H:%M") if ultimo else None,
        "consultado": hoy(),
        "fuente": {
            "nombre": nombre_fuente,
            "url": url_fuente,
            "historico": {"nombre": ("Registros históricos de ocurrencias de incendios georreferenciados, MINAM "
                                     "(Plataforma Nacional de Datos Abiertos; 2000–2017)"),
                          "url": HISTORICO},
        },
        "nota": ("Detecciones de calor de satélite, en hora de Lima. Un foco puede ser un incendio forestal, una quema "
                 "agrícola o una fuente de calor industrial; un mismo fuego puede aparecer en más de un satélite o pasada."),
        "departamentos": {c: deps.nombre(c) for c in sorted({f["dep"] for f in f7 + f24})},
        "focos_24h": [compacto(f) for f in f24],
        "focos_7d": [compacto(f) for f in f7[:TOPE_7D]],
        "total_24h": len(f24),
        "total_7d": len(f7),
        "focos_7d_recortados": len(f7) > TOPE_7D,
        "por_departamento_7d": [{"departamento": deps.nombre(c), "ubigeo": c, "n": n} for c, n in por_dep.most_common()],
        "por_dia": [{"fecha": d, "n": n} for d, n in sorted(por_dia.items())],
        "por_satelite_7d": dict(Counter(f["satelite"] for f in f7)),
        "por_confianza_7d": dict(Counter(f["confianza"] or "sin dato" for f in f7)),
        "dentro_de_anp_7d": sum(por_anp.values()),
        "por_anp_7d": [{"codigo": c, "nombre": nombres[c], "n": n} for c, n in por_anp.most_common(20)],
    })
    print(f"Perú: {len(f24)} focos en 24 h, {len(f7)} en 7 días ({sum(por_anp.values())} dentro de un área protegida); "
          f"último {ultimo}")


if __name__ == "__main__":
    main()
