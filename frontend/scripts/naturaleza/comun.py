"""
Lo que comparten los scripts de datos de Gobserva Naturaleza (anp.py, incendios.py, sanciones.py, normas.py, metas.py):
la sesión HTTP que se identifica, los pedidos con reintentos, las consultas paginadas a ArcGIS, los departamentos del
Perú (frontend/public/peru-departments.json) para saber dónde cae un punto, y la escritura del JSON compacto.

Cada script escribe en frontend/data/naturaleza/<nombre>.json con:
  "actualizado"  la fecha de los datos (la del corte o del último registro de la fuente),
  "consultado"   el día en que se corrió el script,
  "fuente"       {"nombre", "url"} de la fuente oficial.

Privacidad, como en el resto de Gobserva: nunca un DNI ni otro documento de una persona; un RUC que empieza con 10 (persona
natural) no se guarda, y el nombre de una persona natural tampoco: sólo se cuenta.
"""
import datetime as dt
import json
import re
import time
import unicodedata
from pathlib import Path

import requests
from shapely.geometry import Point, shape
from shapely.strtree import STRtree

RAIZ = Path(__file__).resolve().parents[2]
DATOS = RAIZ / "data" / "naturaleza"
AGENTE = "gobserva-naturaleza/0.1 (compatible; datos abiertos)"

sesion = requests.Session()
sesion.headers["User-Agent"] = AGENTE

# Los nombres bien escritos de cada departamento, por su código del INEI (el mismo `code` de peru-departments.json).
DEPARTAMENTOS = {
    "01": "Amazonas", "02": "Áncash", "03": "Apurímac", "04": "Arequipa", "05": "Ayacucho", "06": "Cajamarca",
    "07": "Callao", "08": "Cusco", "09": "Huancavelica", "10": "Huánuco", "11": "Ica", "12": "Junín",
    "13": "La Libertad", "14": "Lambayeque", "15": "Lima", "16": "Loreto", "17": "Madre de Dios", "18": "Moquegua",
    "19": "Pasco", "20": "Piura", "21": "Puno", "22": "San Martín", "23": "Tacna", "24": "Tumbes", "25": "Ucayali",
}


def hoy() -> str:
    return dt.date.today().isoformat()


def pedir(url: str, params: dict | None = None, intentos: int = 4, espera: float = 3, **kw) -> requests.Response:
    """Un GET con reintentos (sin apuro: espera más en cada intento). Falla si nunca responde 200."""
    ultimo = None
    for i in range(intentos):
        try:
            r = sesion.get(url, params=params, timeout=kw.pop("timeout", 120), **kw)
            if r.status_code == 200:
                return r
            ultimo = f"HTTP {r.status_code}"
            # 403/410/418: no va a cambiar. Un 404 sí se reintenta: El Peruano a veces lo da por un momento.
            if r.status_code in (403, 410, 418):
                break
        except requests.RequestException as e:
            ultimo = type(e).__name__
        time.sleep(espera * (i + 1))
    raise RuntimeError(f"{url} no respondió ({ultimo})")


# ── ArcGIS ──────────────────────────────────────────────────────────────────────────────────────────────────────────

def arcgis(url: str, params: dict) -> dict:
    d = pedir(url, {**params, "f": params.get("f", "json")}).json()
    if "error" in d:
        raise RuntimeError(f"{url}: {d['error']}")
    return d


def arcgis_todo(capa: str, where: str = "1=1", campos: str = "*", geometria: bool = True, por_pagina: int = 1000,
                **extra) -> list[dict]:
    """Todas las filas de una capa en GeoJSON, de a `por_pagina` (el servidor no da más de su maxRecordCount), en orden de
    objectid para que las páginas no se pisen."""
    filas, desde = [], 0
    while True:
        d = arcgis(f"{capa}/query", {
            "where": where, "outFields": campos, "returnGeometry": str(geometria).lower(), "outSR": 4326,
            "orderByFields": "objectid", "resultOffset": desde, "resultRecordCount": por_pagina, "f": "geojson", **extra,
        })
        lote = d.get("features", [])
        filas += lote
        if len(lote) < por_pagina and not d.get("exceededTransferLimit") and not d.get("properties", {}).get("exceededTransferLimit"):
            break
        desde += len(lote)
        if not lote:
            break
        time.sleep(0.3)
    return filas


def arcgis_estadistica(capa: str, stats: list[tuple[str, str, str]], agrupar: str = "", where: str = "1=1") -> list[dict]:
    """Una consulta de estadísticas del servidor: stats es [(tipo, campo, nombre de salida)]."""
    s = [{"statisticType": t, "onStatisticField": c, "outStatisticFieldName": n} for t, c, n in stats]
    params = {"where": where, "outStatistics": json.dumps(s)}
    if agrupar:
        params["groupByFieldsForStatistics"] = agrupar
    d = arcgis(f"{capa}/query", params)
    if d.get("exceededTransferLimit"):
        raise RuntimeError(f"{capa}: la estadística vino cortada")
    return [f["attributes"] for f in d["features"]]


def fecha_ms(ms: int | float | None) -> str | None:
    """Una fecha de ArcGIS (milisegundos desde 1970). Se toma el día en UTC: el servidor guarda la medianoche de Lima
    (05:00 UTC) o la de UTC, y en los dos casos el día UTC es el correcto."""
    if ms is None:
        return None
    # Con timedelta y no fromtimestamp: en Windows fromtimestamp falla con las fechas anteriores a 1970 (las normas
    # que crearon los primeros parques).
    return (dt.datetime(1970, 1, 1) + dt.timedelta(milliseconds=ms)).date().isoformat()


# ── Departamentos ───────────────────────────────────────────────────────────────────────────────────────────────────

class Departamentos:
    """Los 25 departamentos (con el Callao) de frontend/public/peru-departments.json, para ubicar puntos y áreas."""

    def __init__(self):
        geo = json.loads((RAIZ / "public" / "peru-departments.json").read_text(encoding="utf-8"))
        self.codigos = [f["properties"]["code"] for f in geo["features"]]
        self.formas = [shape(f["geometry"]).buffer(0) for f in geo["features"]]
        self.arbol = STRtree(self.formas)
        self.peru = None

    def nombre(self, codigo: str) -> str:
        return DEPARTAMENTOS.get(codigo, codigo)

    def de_punto(self, lon: float, lat: float) -> str | None:
        """El código del departamento donde cae el punto, o None si cae fuera del Perú."""
        p = Point(lon, lat)
        for k in self.arbol.query(p):
            if self.formas[k].contains(p):
                return self.codigos[k]
        return None

    def de_area(self, geom, minimo: float = 0.01) -> list[str]:
        """Los departamentos que toca un área, del que más tiene al que menos; se omiten los que tienen menos de
        `minimo` (1 %) del área, que suelen ser bordes mal calzados entre dos mapas. Un área en el mar (las reservas
        marinas) toma el departamento más cercano."""
        partes = []
        for k in self.arbol.query(geom):
            a = self.formas[k].intersection(geom).area
            if a > 0:
                partes.append((a, self.codigos[k]))
        total = sum(a for a, _ in partes)
        if total > 0 and total >= 0.02 * geom.area:
            return [c for a, c in sorted(partes, reverse=True) if a >= minimo * total]
        # En el mar: cada pedazo toma su departamento más cercano (la reserva guanera tiene islas y puntas de Piura a
        # Moquegua), del que más área suma al que menos.
        suma: dict[str, float] = {}
        for g in getattr(geom, "geoms", [geom]):
            c = self.codigos[self.arbol.nearest(g)]
            suma[c] = suma.get(c, 0) + g.area
        return [c for c, _ in sorted(suma.items(), key=lambda x: -x[1])]


# ── Textos ──────────────────────────────────────────────────────────────────────────────────────────────────────────

def espacios(t) -> str:
    return re.sub(r"\s+", " ", str(t or "")).strip()


def sin_tildes(t: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", t or "") if unicodedata.category(c) != "Mn").upper().strip()


def slug(t: str) -> str:
    t = sin_tildes(t).lower()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


def corto(t, n: int) -> str | None:
    """El texto en una línea y, si pasa de n caracteres, cortado en la última palabra completa con «…»."""
    t = espacios(t)
    if not t:
        return None
    if len(t) <= n:
        return t
    return t[:n].rsplit(" ", 1)[0].rstrip(",;:.-") + "…"


# Lo que dice que un nombre es de una empresa, una comunidad o una institución (y no de una persona natural).
JURIDICA = re.compile(
    r"\b(S\.?\s?A\.?\s?C\.?|S\.?\s?A\.?\s?A\.?|S\.?\s?R\.?\s?L(TDA)?\.?|E\.?\s?I\.?\s?R\.?\s?L(TDA)?\.?|E\.?\s?R\.?\s?L\.?|"
    r"S\.?\s?A\.?|S\.?\s?C\.?\s?R\.?\s?L(TDA)?\.?|SCRLTDA|LTDA|CC\.?\s?NN|C\.\s?N|"
    r"SOCIEDAD|EMPRESA|EMP|COMPA[NÑ]IA|CORPORACION|COMUNIDAD|ASOCIACION|ASOC|COOPERATIVA|COOP|MUNICIPALIDAD|GOBIERNO|"
    r"MINISTERIO|DIRECCION|COMITE|FEDERACION|CONSORCIO|INVERSIONES|NEGOCIACION|AGROINDUSTRIA[LS]?|INDUSTRIA[LS]?|"
    r"MADERERA|MADERAS|ASERRADERO|FORESTAL|AGROPECUARIA|INSTITUTO|UNIVERSIDAD|FUNDACION|ORGANIZACION|SINDICATO|"
    r"PROYECTO|SERVICIOS|CONSTRUCTORA|MINERA|PETROLERA|TRANSPORTES|RESTAURANT|ESCUELA|CENTRO|COMERCIALIZADORA|"
    r"EXPORTADORA|IMPORTADORA|EXPORTACIONES|IMPORTACIONES|EXPLOTACIONES|GRUPO|LIMITADA|ANONIMA|CERRADA|SUCURSAL|"
    r"HOLDING|HIJOS|RONDA|JUNTA|NATIVA|CAMPESINA|ENTIDAD|BANCO|FONDO|CLUB|PARROQUIA|IGLESIA|COLEGIO)\b"
)


def es_juridica(nombre: str | None, ruc: str | None = None) -> bool:
    """¿Es una persona jurídica (empresa, comunidad, asociación, municipio…)? Un RUC 20 lo dice; un RUC 10 dice que no;
    sin RUC, se mira el nombre."""
    ruc = re.sub(r"\D", "", ruc or "")
    # RUC 10, 15 y 17: personas naturales (con DNI, con otro documento, extranjeras).
    if len(ruc) == 11 and ruc[:2] in ("10", "15", "17"):
        return False
    if ruc.startswith("20") and len(ruc) == 11:
        return True
    return bool(JURIDICA.search(sin_tildes(nombre or "")))


def ruc_publico(ruc) -> str | None:
    """El RUC sólo si es de una persona jurídica (11 cifras que empiezan con 20)."""
    r = re.sub(r"\D", "", str(ruc or ""))
    if r.endswith(".0"):
        r = r[:-2]
    return r if len(r) == 11 and r.startswith("20") else None


def limpio(d: dict) -> dict:
    return {k: v for k, v in d.items() if v not in (None, "", [], {})}


# ── Salida ──────────────────────────────────────────────────────────────────────────────────────────────────────────

def escribir(nombre: str, datos: dict) -> Path:
    DATOS.mkdir(parents=True, exist_ok=True)
    ruta = DATOS / f"{nombre}.json"
    ruta.write_text(json.dumps(datos, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{ruta}: {ruta.stat().st_size / 1024:.0f} KB")
    return ruta
