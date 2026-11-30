"""
Las sanciones forestales y ambientales del Estado → frontend/data/naturaleza/sanciones.json (Gobserva Naturaleza).

Tres registros de la Plataforma Nacional de Datos Abiertos (datosabiertos.gob.pe, licencia ODC-BY):

  OSINFOR  «Sanciones emitidas por OSINFOR a Títulos Habilitantes»: multas, amonestaciones y caducidades a los titulares
           de concesiones, permisos y autorizaciones forestales y de fauna (una fila por resolución; trae fecha de corte).
  SERFOR   «Registro Nacional de Infractores en materia forestal y de fauna silvestre»: SERFOR sube cada mes una foto
           nueva del registro (INFRACTORES_N.csv); se toma la de número más alto. Incluye sanciones de los gobiernos
           regionales, de OSINFOR, de SERNANP y del propio SERFOR. Trae el DNI de las personas: no se guarda.
  OEFA     «Registro Único de Infractores Ambientales Sancionados» (RUIAS): las empresas sancionadas por el OEFA (minería,
           hidrocarburos, pesca, electricidad, industria…), una fila por infracción. Su último corte es del 30-04-2024:
           sale marcado como antiguo.

La plataforma pide 10 segundos entre pedidos (robots.txt: Crawl-delay 10) y no deja usar /search/: el script lee sólo la
página /dataset/ de cada registro para hallar el enlace del CSV y espera 10 s entre cada pedido.

    python frontend/scripts/naturaleza/sanciones.py                # baja los tres CSV
    python frontend/scripts/naturaleza/sanciones.py carpeta/       # usa osinfor.csv, serfor.csv y oefa.csv ya bajados

Privacidad: ningún DNI ni RUC 10; el nombre de una persona natural no se guarda, sólo se cuenta. Las listas de nombres
(empresas, ranking) son sólo de personas jurídicas: RUC 20, o un nombre que dice que es empresa, comunidad, asociación,
cooperativa, municipalidad… Una fila sin RUC y con nombre de persona se cuenta como persona natural.
"""
import csv
import io
import re
import sys
import time
from collections import Counter, defaultdict
from email.utils import parsedate_to_datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import DEPARTAMENTOS, corto, escribir, espacios, es_juridica, hoy, pedir, ruc_publico, sin_tildes  # noqa: E402

PLATAFORMA = "https://www.datosabiertos.gob.pe"
PAGINAS = {
    "osinfor": f"{PLATAFORMA}/dataset/sanciones-emitidas-por-osinfor-t%C3%ADtulos-habilitantes-organismo-de-supervisi%C3%B3n-de-los-recursos",
    "serfor": f"{PLATAFORMA}/dataset/registro-nacional-de-infractores-en-materia-forestal-y-de-fauna-silvestre-serfor",
    "oefa": f"{PLATAFORMA}/dataset/registro-%C3%BAnico-de-infractores-ambientales-sancionados-organismo-de-evaluaci%C3%B3n-y",
}
ARCHIVOS = {
    "osinfor": re.compile(r"/sites/default/files/DATASET%20-%20Sanciones%20emitidas[^\"'?]*\.csv", re.I),
    "serfor": re.compile(r"/sites/default/files/INFRACTORES(?:_(\d+))?\.csv", re.I),
    "oefa": re.compile(r"/sites/default/files/1a_Registro[^\"'?]*\.csv", re.I),
}
NOMBRES = {
    "osinfor": "OSINFOR, Sanciones emitidas a títulos habilitantes (Plataforma Nacional de Datos Abiertos)",
    "serfor": "SERFOR, Registro Nacional de Infractores en materia forestal y de fauna silvestre (Plataforma Nacional de Datos Abiertos)",
    "oefa": "OEFA, Registro Único de Infractores Ambientales Sancionados (Plataforma Nacional de Datos Abiertos)",
}
ESPERA = 10.5  # Crawl-delay 10 de datosabiertos.gob.pe
# Sin tope (2026-11-30): antes se guardaban sólo las 300 sanciones más recientes de cada fuente y el sitio decía «300».
TOPE = None

_ultimo_pedido = 0.0


def pedir_plataforma(url: str):
    """Un pedido a datosabiertos.gob.pe, nunca antes de 10 s del anterior."""
    global _ultimo_pedido
    assert "/search/" not in url
    falta = ESPERA - (time.time() - _ultimo_pedido)
    if falta > 0:
        time.sleep(falta)
    try:
        return pedir(url, timeout=300, intentos=3, espera=ESPERA)
    finally:
        _ultimo_pedido = time.time()


def fecha_modificada(pagina: str) -> str | None:
    """La «Fecha modificada» que muestra la página del dataset."""
    texto = re.sub(r"<[^>]+>", " ", pagina)
    m = re.search(r"Fecha modificada\s+(\d{4}-\d{2}-\d{2})", re.sub(r"\s+", " ", texto))
    return m[1] if m else None


def bajar(clave: str, carpeta: Path | None) -> tuple[str, dict]:
    """El texto del CSV y lo que se sabe de él (enlace, fecha de la página, fecha del archivo)."""
    if carpeta:
        return (carpeta / f"{clave}.csv").read_text(encoding="utf-8-sig"), {"pagina": PAGINAS[clave]}
    pagina = pedir_plataforma(PAGINAS[clave]).text
    enlaces = []
    for m in ARCHIVOS[clave].finditer(pagina):
        n = int(m.group(1)) if m.groups() and m.group(1) else -1
        enlaces.append((n, m.group(0)))
    if not enlaces:
        raise RuntimeError(f"{clave}: no se halló el CSV en {PAGINAS[clave]}")
    # SERFOR: la foto más nueva es la de número más alto (INFRACTORES_202.csv sube después que INFRACTORES_201.csv).
    _, ruta = max(enlaces)
    url = PLATAFORMA + ruta
    r = pedir_plataforma(url)
    archivo = None
    if r.headers.get("last-modified"):
        archivo = parsedate_to_datetime(r.headers["last-modified"]).date().isoformat()
    print(f"{clave}: {url} ({len(r.content) // 1024} KB, archivo del {archivo})")
    return r.content.decode("utf-8-sig"), {"pagina": PAGINAS[clave], "archivo": url,
                                          "fecha_archivo": archivo, "modificado": fecha_modificada(pagina)}


def filas(texto: str, sep: str) -> list[dict]:
    return [{(k or "").strip(): (v or "").strip() for k, v in f.items()} for f in csv.DictReader(io.StringIO(texto), delimiter=sep)]


# ── Nombres y lugares ───────────────────────────────────────────────────────────────────────────────────────────────

FORMAS = [
    (r"SOCIEDAD ANONIMA CERRADA", "SAC"), (r"SOCIEDAD ANONIMA ABIERTA", "SAA"), (r"SOCIEDAD ANONIMA", "SA"),
    (r"EMPRESA INDIVIDUAL DE RESPONSABILIDAD LIMITADA?", "EIRL"),
    (r"SOCIEDAD COMERCIAL DE RESPONSABILIDAD LIMITADA", "SCRL"), (r"SOCIEDAD DE RESPONSABILIDAD LIMITADA", "SRL"),
    (r"\bS\s?A\s?C\b", "SAC"), (r"\bE\s?I\s?R\s?L(TDA)?\b", "EIRL"), (r"\bS\s?R\s?L(TDA)?\b", "SRL"),
    (r"\bS\s?C\s?R\s?L(TDA)?\b", "SCRL"), (r"\bS\s?A\s?A\b", "SAA"), (r"\bS\s?A\b", "SA"),
]


def llave(nombre: str) -> str:
    """El nombre normalizado para juntar a la misma empresa escrita de varias formas («S.A.C.», «SAC», «SOCIEDAD
    ANÓNIMA CERRADA»)."""
    t = sin_tildes(nombre)
    t = re.sub(r"\(EX-?\s?TITULAR\)", " ", t)
    t = re.sub(r"[^A-Z0-9& ]+", " ", t.replace(".", ""))
    t = re.sub(r"\s+", " ", t).strip()
    for patron, forma in FORMAS:
        t = re.sub(patron, forma, t)
    return re.sub(r"\s+", " ", t).strip()


def nombre_limpio(nombre: str) -> str:
    t = re.sub(r"\((?:ex-?\s?titular)\)", " ", nombre, flags=re.I)
    return espacios(t).strip(" -")


def departamento(t: str) -> str | None:
    """«MADRE DE DIOS», «Madre De Dios», «Junin» → «Madre de Dios», «Junín»."""
    t = sin_tildes(t)
    if not t or t == "-":
        return None
    for nombre in DEPARTAMENTOS.values():
        if sin_tildes(nombre) == t:
            return nombre
    return t.title()


def es_persona_natural(nombre: str, doc: str = "") -> bool:
    doc = re.sub(r"\D", "", doc or "")
    if len(doc) == 8:  # un DNI
        return True
    return not es_juridica(nombre, doc)


def contar(valores, clave: str, tope: int | None = None) -> list[dict]:
    c = Counter(v for v in valores if v)
    return [{clave: k, "n": n} for k, n in c.most_common(tope)]


def por_anio(anios) -> list[dict]:
    c = Counter(a for a in anios if a)
    return [{"anio": a, "n": n} for a, n in sorted(c.items())]


def numero(t: str) -> float:
    t = (t or "").strip()
    if not t or t == "-":
        return 0.0
    if "," in t and "." in t:  # «5,000.00»
        t = t.replace(",", "")
    return float(t.replace(",", "."))


# ── OSINFOR ─────────────────────────────────────────────────────────────────────────────────────────────────────────

ARREGLOS_OSINFOR = [  # letras que el archivo de OSINFOR perdió (ñ, tildes)
    (r"CastaNa|Casta a", "Castaña"), (r"Zool gicos", "Zoológicos"), (r"ci n\b", "ción"), (r"bamb ", "bambú "),
    (r"acu ticos", "acuáticos"), (r"\bForestacion\b", "Forestación"), (r"\bConservacion\b", "Conservación"),
    (r"\bbambu\b", "bambú"),
]


SANCION = {"MULTA": "Multa", "AMONESTACION": "Amonestación", "CADUCIDAD": "Caducidad"}


def modalidad(t: str) -> str | None:
    for patron, bien in ARREGLOS_OSINFOR:
        t = re.sub(patron, bien, t)
    return espacios(t) or None


def anio_de(resolucion: str) -> int | None:
    m = re.search(r"-((?:19|20)\d\d)-", resolucion or "")
    return int(m[1]) if m else None


def osinfor(texto: str, meta: dict) -> tuple[dict, list[dict]]:
    fs = filas(texto, ";")
    corte = fs[0]["FECHA_CORTE"] if fs else ""
    corte = f"{corte[:4]}-{corte[4:6]}-{corte[6:8]}" if re.fullmatch(r"\d{8}", corte) else None
    naturales, juridicas, empresas = set(), set(), []
    filas_naturales = 0
    for f in fs:
        nombre = nombre_limpio(f["TITULAR"])
        f["_anio"] = anio_de(f["RD_TERMINO"])
        if es_persona_natural(nombre):
            naturales.add(llave(nombre))
            filas_naturales += 1
            continue
        juridicas.add(llave(nombre))
        empresas.append({
            "nombre": nombre, "ruc": None, "departamento": departamento(f["DEPARTAMENTO"]), "anio": f["_anio"],
            "infraccion": espacios(f["INFRACCIONES"]) or None, "multa_uit": round(numero(f["MONTO_MULTA"]), 3) or None,
            "medida": SANCION.get(f["SANCION"], f["SANCION"].capitalize())
                      + (" y caducidad" if f["CADUCIDAD"] == "SI" and f["SANCION"] != "CADUCIDAD" else ""),
            "titulo": modalidad(f["MODALIDAD"]), "resolucion": espacios(f["RD_TERMINO"]),
            # El permiso sancionado: su código, su modalidad y su área; dónde; el año de la supervisión que lo detectó; y
            # si la sanción se reconsideró (la misma OSINFOR) o se apeló (Tribunal Forestal y de Fauna Silvestre).
            "provincia": espacios(f["PROVINCIA"]).title() or None, "distrito": espacios(f["DISTRITO"]).title() or None,
            "ubigeo": f["UBIGEO"] if re.fullmatch(r"\d{6}", f["UBIGEO"] or "") else None,
            "titulo_hab": espacios(f["TITULO"]) or None, "area_ha": round(numero(f["AREA_OTORGADA"]), 2) or None,
            "supervision": int(f["ANIO_SUPERV"]) if re.fullmatch(r"\d{4}", f["ANIO_SUPERV"] or "") else None,
            "reconsideracion": espacios(f["NUM_RESODIREC_RR"]) or None, "apelacion": espacios(f["NUM_RESODIREC_TFFS"]) or None,
            "caducidad": f["CADUCIDAD"] == "SI" or None,
            "_orden": (f["_anio"] or 0, f["RD_TERMINO"]),
        })
    empresas.sort(key=lambda e: e["_orden"], reverse=True)
    salida = {
        "nombre": NOMBRES["osinfor"], "url": meta["pagina"], "archivo": meta.get("archivo"), "corte": corte,
        "total": len(fs),
        "personas_naturales": len(naturales), "sanciones_a_personas_naturales": filas_naturales,
        "personas_juridicas": len(juridicas),
        "por_anio": por_anio(f["_anio"] for f in fs),
        "por_departamento": contar((departamento(f["DEPARTAMENTO"]) for f in fs), "departamento"),
        "por_tipo": contar((SANCION.get(f["SANCION"], f["SANCION"].capitalize()) for f in fs), "tipo"),
        "por_titulo": contar((modalidad(f["MODALIDAD"]) for f in fs), "titulo", 12),
        "caducidades": sum(1 for f in fs if f["CADUCIDAD"] == "SI"),
        "multa_total_uit": round(sum(numero(f["MONTO_MULTA"]) for f in fs), 1),
        "nota": "El año es el de la resolución que impuso la sanción (OSINFOR no publica su fecha exacta).",
        "empresas": empresas[:TOPE],
    }
    return salida, empresas


# ── SERFOR ──────────────────────────────────────────────────────────────────────────────────────────────────────────

def fecha_dmy(t: str) -> str | None:
    m = re.fullmatch(r"(\d{1,2})/(\d{1,2})/(\d{4})", (t or "").strip())
    if not m or int(m[3]) < 1990:
        return None
    return f"{m[3]}-{int(m[2]):02d}-{int(m[1]):02d}"


def ambito(t: str) -> str | None:
    """«ATFFS SELVA CENTRAL» → «ATFFS Selva Central»; «GORE SAN MARTIN» → «Gobierno Regional San Martín»."""
    t = espacios(t)
    if not t:
        return None
    m = re.match(r"(ATFFS|GORE)\s+(.*)", t, re.I)
    if not m:
        return t
    resto = " - ".join(departamento(p) or p.title() for p in re.split(r"\s+-\s+", m[2]))
    return ("ATFFS " if m[1].upper() == "ATFFS" else "Gobierno Regional ") + resto


def serfor(texto: str, meta: dict) -> tuple[dict, list[dict]]:
    fs = filas(texto, ",")
    fs = [f for f in fs if f.get("Infractor")]
    naturales, juridicas, empresas = set(), set(), []
    filas_naturales = 0
    for f in fs:
        nombre = nombre_limpio(f["Infractor"])
        doc = re.sub(r"\D", "", f["DocumentoIdentidad"])
        f["_fecha"] = fecha_dmy(f["FechaResolucion"])
        if es_persona_natural(nombre, doc) or re.match(r"R\.?D\.? N", nombre):
            # La persona se cuenta por su documento (que no sale de aquí) o, si no tiene, por su nombre.
            naturales.add(doc or llave(nombre))
            filas_naturales += 1
            continue
        juridicas.add(ruc_publico(doc) or llave(nombre))
        empresas.append({
            "nombre": nombre, "ruc": ruc_publico(doc), "fecha": f["_fecha"],
            "resolucion": espacios(f["Resolucion"]).replace("N�", "N°") or None,
            "organo": espacios(f["OrganoSancionador"]) or None, "ambito": ambito(f["AmbitoInfraccion"]),
            "titulo": espacios(f["tituloHab"]) or None,
        })
    empresas.sort(key=lambda e: e["fecha"] or "", reverse=True)
    corte = max((f["_fecha"] for f in fs if f["_fecha"]), default=None)
    salida = {
        "nombre": NOMBRES["serfor"], "url": meta["pagina"], "archivo": meta.get("archivo"),
        "corte": corte, "publicado": meta.get("fecha_archivo"),
        "total": len(fs),
        "personas_naturales": len(naturales), "sanciones_a_personas_naturales": filas_naturales,
        "personas_juridicas": len(juridicas),
        "por_anio": por_anio(int(f["_fecha"][:4]) for f in fs if f["_fecha"]),
        "sin_fecha": sum(1 for f in fs if not f["_fecha"]),
        "por_ambito": contar((ambito(f["AmbitoInfraccion"]) for f in fs), "ambito"),
        "por_organo": contar((espacios(f["OrganoSancionador"]) for f in fs), "organo"),
        "nota": ("«corte» es la fecha de la resolución más reciente del archivo; «publicado», la del archivo en la "
                 "plataforma. El registro reúne sanciones de los gobiernos regionales (ARFFS), OSINFOR, SERNANP y SERFOR; "
                 "no trae el tipo de infracción ni la multa."),
        "empresas": [{k: v for k, v in e.items()} for e in empresas[:TOPE]],
    }
    return salida, empresas


# ── OEFA ────────────────────────────────────────────────────────────────────────────────────────────────────────────

def fecha_ymd(t: str) -> str | None:
    t = (t or "").strip()
    return f"{t[:4]}-{t[4:6]}-{t[6:8]}" if re.fullmatch(r"(19|20)\d{6}", t) else None


def oefa(texto: str, meta: dict) -> tuple[dict, list[dict]]:
    fs = filas(texto, ";")
    corte = fecha_ymd(fs[0]["FECHA_CORTE"]) if fs else None
    naturales, juridicas = set(), set()
    filas_naturales = 0
    resoluciones: dict[str, dict] = {}
    sectores = defaultdict(lambda: {"infracciones": 0, "multa_uit": 0.0, "resoluciones": set()})
    for f in fs:
        nombre = espacios(f["NOMBRE_ADMINISTRADO"])
        doc = re.sub(r"\D", "", f["ID_DOC_ADMINISTRADO"])
        natural = f["TIPO_DOC"].upper().startswith("D.N.I") or es_persona_natural(nombre, doc)
        sector = espacios(f["SUBSECTOR_ECONOMICO"]).strip("-") or "Sin sector"
        s = sectores[sector]
        s["infracciones"] += 1
        s["multa_uit"] += numero(f["CANTIDAD_MULTA"])
        s["resoluciones"].add(f["NRO_RD"])
        if natural:
            naturales.add(doc or llave(nombre))
            filas_naturales += 1
            continue
        juridicas.add(ruc_publico(doc) or llave(nombre))
        r = resoluciones.setdefault(f["NRO_RD"], {
            "nombre": nombre, "ruc": ruc_publico(doc),
            "departamento": ", ".join(d for d in (departamento(x) for x in f["DEPARTAMENTO"].split(",")) if d) or None,
            "fecha": fecha_ymd(f["FECHA_RD"]), "sector": sector if sector != "Sin sector" else None,
            "unidad": corto(f["NOMBRE_UNIDAD_FISCALIZABLE"].strip("-"), 60),
            "_tipos": Counter(), "infracciones": 0, "multa_uit": 0.0, "_medidas": set(),
            "resolucion": espacios(f["NRO_RD"]),
        })
        r["_tipos"][espacios(f["TIPO_INFRACCION"])] += 1
        DETALLE_OEFA[r["resolucion"]].append({k: v for k, v in {
            "tipo": espacios(f["TIPO_INFRACCION"]).strip("-") or None,
            "detalle": espacios(f["DETALLE_INFRACCION"]).strip("-") or None,
            "norma": espacios(f["NORMA_TIPIFICADORA"]).strip("-") or None,
            "sancion": espacios(f["TIPO_SANCION"]).strip("-") or None,
            "multa_uit": round(numero(f["CANTIDAD_MULTA"]), 3) or None,
            "medida": espacios(f["MEDIDA_DICTADA"]).strip("-") or None,
        }.items() if v})
        # Lo que rodea a la resolución (expediente, supervisión, recurso) también va aparte, con su detalle.
        m = META_OEFA[r["resolucion"]]
        if f["TIPO_RECURSO_IMPUGNATIVO"].strip("- "):
            m["recurso"] = espacios(f["TIPO_RECURSO_IMPUGNATIVO"]).capitalize()
            if f["ACTO_RESUELVE"].strip("- "):
                m["resuelve"] = espacios(f["ACTO_RESUELVE"])
                m["resuelve_fecha"] = fecha_ymd(f["FECHA_ACTO"])
        if f["NRO_EXPEDIENTE"].strip("- "):
            m.setdefault("expediente", espacios(f["NRO_EXPEDIENTE"]))
        if fecha_ymd(f["FECHA_INICIO_SUP"]):
            m.setdefault("supervision", [fecha_ymd(f["FECHA_INICIO_SUP"]), fecha_ymd(f["FECHA_FIN_SUP"])])
        r["infracciones"] += 1
        r["multa_uit"] += numero(f["CANTIDAD_MULTA"])
        for m in (f["TIPO_SANCION"], f["MEDIDA_DICTADA"]):
            if m and m != "-":
                r["_medidas"].add(m.capitalize())
    empresas = []
    for r in resoluciones.values():
        tipos = [t for t, _ in r.pop("_tipos").most_common(2) if t and t != "-"]
        medidas = sorted(r.pop("_medidas"))
        r["infraccion"] = "; ".join(tipos) or None
        r["medida"] = " y ".join(medidas) or "Declaración de responsabilidad"
        r["multa_uit"] = round(r["multa_uit"], 2) or None
        empresas.append(r)
    empresas.sort(key=lambda e: (e["fecha"] or "", e["resolucion"]), reverse=True)
    deps = []
    for f in fs:
        deps += [departamento(x) for x in f["DEPARTAMENTO"].split(",")]
    salida = {
        "nombre": NOMBRES["oefa"], "url": meta["pagina"], "archivo": meta.get("archivo"),
        "corte": corte, "antiguo": True,
        "total": len(fs), "resoluciones": len({f["NRO_RD"] for f in fs}),
        "personas_naturales": len(naturales), "sanciones_a_personas_naturales": filas_naturales,
        "personas_juridicas": len(juridicas),
        "por_anio": por_anio(int(f["FECHA_RD"][:4]) for f in fs if fecha_ymd(f["FECHA_RD"])),
        "por_departamento": contar(deps, "departamento"),
        "por_tipo": contar((espacios(f["TIPO_INFRACCION"]) for f in fs if f["TIPO_INFRACCION"] != "-"), "tipo"),
        "sectores": sorted(({"sector": k, "infracciones": v["infracciones"], "resoluciones": len(v["resoluciones"]),
                             "multa_uit": round(v["multa_uit"], 1)} for k, v in sectores.items()),
                           key=lambda x: -x["infracciones"]),
        "multa_total_uit": round(sum(numero(f["CANTIDAD_MULTA"]) for f in fs), 1),
        "nota": ("Corte del 30 de abril de 2024: el OEFA no ha publicado uno más reciente en la plataforma. «total» cuenta "
                 "infracciones (una resolución puede sancionar varias); las empresas van una vez por resolución. Una "
                 "empresa sale del registro a los cinco años de su sanción."),
        "empresas": empresas[:TOPE],
    }
    return salida, empresas


# El detalle de cada infracción del OEFA, por resolución: no va en sanciones.json (pesaría unos 6 MB en el servidor) sino en
# archivos estáticos repartidos por un número que sale de la resolución (shard_oefa), que la ficha pide sólo si los necesita.
DETALLE_OEFA: dict[str, list[dict]] = defaultdict(list)
META_OEFA: dict[str, dict] = defaultdict(dict)
PARTES_OEFA = 64


def shard_oefa(resolucion: str) -> int:
    """La parte en que va una resolución: la suma de sus códigos de carácter, módulo 64 (igual en lib/naturaleza/sancion.ts)."""
    return sum(ord(ch) for ch in resolucion) % PARTES_OEFA


def escribir_detalle_oefa():
    import json
    carpeta = Path(__file__).resolve().parents[2] / "public" / "naturaleza" / "sanciones-oefa"
    carpeta.mkdir(parents=True, exist_ok=True)
    partes: dict[int, dict] = defaultdict(dict)
    for rd, lista in DETALLE_OEFA.items():
        partes[shard_oefa(rd)][rd] = {**META_OEFA.get(rd, {}), "infracciones": lista}
    for n in range(PARTES_OEFA):
        (carpeta / f"{n:02d}.json").write_text(json.dumps(partes.get(n, {}), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"detalle OEFA: {len(DETALLE_OEFA)} resoluciones en {PARTES_OEFA} archivos")


# El RUC de cada nombre (normalizado) en SERFOR y OEFA, para ponérselo a las empresas de OSINFOR, que no lo traen.
RUC_POR_NOMBRE: dict[str, set] = defaultdict(set)
GENERICO = re.compile(r"^(COMUNIDAD|COMUN |CC NN|C N |CN |CCNN|ASOCIACION|GRUPO CAMPESINO)")


def ruc_seguro(nombre: str) -> str | None:
    """El RUC sólo si ese nombre tiene uno solo en SERFOR y OEFA y no es un nombre que se repite en todo el país (hay
    muchas «Comunidad Nativa Santa Rosa»): mejor sin RUC que con el de otra."""
    k = llave(nombre)
    rucs = RUC_POR_NOMBRE.get(k, set())
    return next(iter(rucs)) if len(rucs) == 1 and not GENERICO.match(k) else None


# ── Ranking ─────────────────────────────────────────────────────────────────────────────────────────────────────────

def ranking(osi: list[dict], ser: list[dict], oef: list[dict]) -> list[dict]:
    """Las 20 personas jurídicas con más sanciones sumando los registros que se le pasan. Del registro de SERFOR no se
    cuentan las sanciones que puso OSINFOR (ya están en el de OSINFOR); del OEFA se cuentan resoluciones, no
    infracciones. Sin RUC, una entidad de OSINFOR se reconoce por su nombre y su departamento."""
    cuenta: dict[str, dict] = {}

    def sumar(e: dict, fuente: str):
        ruc = e.get("ruc") or (ruc_seguro(e["nombre"]) if fuente == "osinfor" else None)
        k = ruc or (llave(e["nombre"]) + ("|" + (e.get("departamento") or "") if fuente == "osinfor" else ""))
        c = cuenta.setdefault(k, {"nombres": Counter(), "ruc": ruc, "osinfor": 0, "serfor": 0, "oefa": 0})
        c["nombres"][e["nombre"]] += 1
        c[fuente] += 1

    for e in osi:
        sumar(e, "osinfor")
    for e in ser:
        if (e.get("organo") or "").upper() != "OSINFOR":
            sumar(e, "serfor")
    for e in oef:
        sumar(e, "oefa")
    lista = []
    for c in cuenta.values():
        total = c["osinfor"] + c["serfor"] + c["oefa"]
        lista.append({"nombre": c["nombres"].most_common(1)[0][0], "ruc": c["ruc"], "osinfor": c["osinfor"],
                      "serfor": c["serfor"], "oefa": c["oefa"], "total": total})
    lista.sort(key=lambda x: (-x["total"], x["nombre"]))
    return lista[:100]


def main():
    carpeta = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    texto, meta = bajar("osinfor", carpeta)
    d_osi, e_osi = osinfor(texto, meta)
    texto, meta = bajar("serfor", carpeta)
    d_ser, e_ser = serfor(texto, meta)
    texto, meta = bajar("oefa", carpeta)
    d_oef, e_oef = oefa(texto, meta)
    for e in e_osi:
        e.pop("_orden", None)
    for e in e_ser + e_oef:
        if e.get("ruc"):
            RUC_POR_NOMBRE[llave(e["nombre"])].add(e["ruc"])
    # La lista de OSINFOR no trae RUC: se le pone el que la misma empresa tiene en SERFOR u OEFA (si no hay duda).
    for e in d_osi["empresas"]:
        e["ruc"] = ruc_seguro(e["nombre"])
    datos = {
        "actualizado": max(d for d in (d_osi["corte"], d_ser["publicado"] or d_ser["corte"]) if d),
        "consultado": hoy(),
        "fuente": {"nombre": "Plataforma Nacional de Datos Abiertos (OSINFOR, SERFOR, OEFA), licencia ODC-BY",
                   "url": "https://www.datosabiertos.gob.pe/"},
        "nota": ("Sólo se nombran personas jurídicas (empresas, comunidades, asociaciones, municipios). Las personas "
                 "naturales sancionadas se cuentan pero no se nombran."),
        "osinfor": d_osi,
        "serfor": d_ser,
        "oefa": d_oef,
        "ranking": ranking(e_osi, e_ser, e_oef),
        # Sólo lo forestal (OSINFOR y SERFOR): el ranking de los tres lo llenan las petroleras y mineras del OEFA.
        "ranking_forestal": ranking(e_osi, e_ser, []),
    }
    # Que no quede ningún campo vacío en las listas.
    for clave in ("osinfor", "serfor", "oefa"):
        datos[clave]["empresas"] = [{k: v for k, v in e.items() if v not in (None, "")} for e in datos[clave]["empresas"]]
    escribir("sanciones", datos)
    escribir_detalle_oefa()
    for clave in ("osinfor", "serfor", "oefa"):
        d = datos[clave]
        print(f"{clave}: {d['total']} filas, corte {d['corte']}, {d['personas_naturales']} personas naturales (sólo "
              f"contadas), {d['personas_juridicas']} jurídicas, {len(d['empresas'])} en la lista")


if __name__ == "__main__":
    main()
