"""
Las normas legales del sector Ambiente (y las forestales) publicadas en El Peruano en los últimos 120 días
→ frontend/data/naturaleza/normas.json (Gobserva Naturaleza).

El buscador de El Peruano (busquedas.elperuano.pe, robots.txt: Allow /) filtra por tipo de publicación, por «entidad»
(el sector con que el diario agrupa cada norma) y por rango de fechas, y entrega cada norma con su tipo, número, sector,
sumilla y fecha: no hace falta abrir cada /dispositivo/NL/{id}. Su sitemap (sitemap-normas_legales.xml) sólo trae las
normas del día, por eso no se usa.

Se piden, por mes y de a 20 resultados:
  - las entidades del sector: AMBIENTE (MINAM, SENAMHI, IIAP…), OEFA, OSINFOR, SERNANP, SENACE y la ANA;
  - DESARROLLO AGRARIO Y RIEGO (el SERFOR publica dentro de él): sólo las del SERFOR o con tema forestal en la sumilla;
  - la búsqueda de la palabra «forestal» en todo el diario (gobiernos regionales, otros ministerios): sólo las que la
    tienen en la sumilla (la búsqueda mira el texto completo y trae mucho ruido).
Normas Legales (NL) y Edición Extraordinaria (EX).

Sin apuro: un pedido por segundo como máximo. Las páginas de los meses ya cerrados (que terminaron hace más de 3 días)
se guardan en disco y no se vuelven a pedir; las del mes en curso, sí.

    python frontend/scripts/naturaleza/normas.py
    python frontend/scripts/naturaleza/normas.py 180              # otro número de días
    NORMAS_CACHE=carpeta python frontend/scripts/naturaleza/normas.py
"""
import datetime as dt
import hashlib
import json
import os
import re
import sys
import tempfile
import time
from pathlib import Path
from urllib.parse import urlencode

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import escribir, espacios, hoy, pedir, sin_tildes  # noqa: E402

BASE = "https://busquedas.elperuano.pe"
CACHE = Path(os.environ.get("NORMAS_CACHE") or Path(tempfile.gettempdir()) / "gobserva-naturaleza-elperuano")
DIAS = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 120

# código de «entidad» del buscador → (nombre, ¿filtrar por tema forestal?)
ENTIDADES = {
    "8879": ("AMBIENTE", False),
    "8977": ("ORGANISMO DE EVALUACION Y FISCALIZACION AMBIENTAL", False),
    "8976": ("ORGANISMO DE SUPERVISION DE LOS RECURSOS FORESTALES Y DE FAUNA SILVESTRE", False),
    "8955": ("SERVICIO NACIONAL DE AREAS NATURALES PROTEGIDAS POR EL ESTADO", False),
    "9101": ("SERVICIO NACIONAL DE CERTIFICACIÓN AMBIENTAL PARA LAS INVERSIONES SOSTENIBLES", False),
    "9000": ("AUTORIDAD NACIONAL DEL AGUA", False),
    "9360": ("DESARROLLO AGRARIO Y RIEGO", True),
}
PALABRAS = ["forestal"]
PUBLICACIONES = ["NL", "EX"]
TEMA_FORESTAL = re.compile(r"FOREST|FAUNA SILVESTRE|BOSQUE|DEFOREST|AREAS? NATURALES? PROTEGIDA|SERFOR|OSINFOR|"
                           r"SERNANP|CONCESION(ES)? FORESTAL|MADERA|TALA\b|ZONIFICACION FORESTAL|HUMEDAL|MANGLAR")
# Lo que trae la búsqueda de «forestal» pero no es una norma forestal (títulos de ingenieros forestales, etc.).
EXCLUIR = re.compile(r"DUPLICADO DE(L)? DIPLOMA|TITULO PROFESIONAL|GRADO ACADEMICO|DIPLOMA DE")
PERSONAL = re.compile(r"^(DESIGNAN|ENCARGAN|ACEPTAN (LA )?RENUNCIA|DAN POR CONCLUID|AUTORIZAN (EL )?VIAJE|"
                      r"DEJAN SIN EFECTO (LA )?DESIGNACI|DESIGNAR|ENCARGAR|NOMBRAN|RECONFORMAN|CONFORMAN)")
# Sigla de la entidad que firma, sacada del número de la norma (D000382-2026-MINAM → MINAM).
SIGLAS = ["SERNANP", "SERFOR", "OSINFOR", "OEFA", "SENACE", "SENAMHI", "IIAP", "ANA", "MINAM", "MIDAGRI", "PCM",
          "INAIGEM", "PRODUCE", "MINEM", "MINCETUR"]
NOMBRE_SIGLA = {
    "MINAM": "Ministerio del Ambiente", "SERNANP": "SERNANP", "SERFOR": "SERFOR", "OSINFOR": "OSINFOR", "OEFA": "OEFA",
    "SENACE": "SENACE", "SENAMHI": "SENAMHI", "IIAP": "IIAP", "ANA": "Autoridad Nacional del Agua",
    "MIDAGRI": "Ministerio de Desarrollo Agrario y Riego", "INAIGEM": "INAIGEM", "PCM": "Presidencia del Consejo de Ministros",
}
MINUSCULAS = {"de", "del", "la", "las", "los", "y", "e", "en", "a", "el", "para", "por", "con"}

_ultimo = 0.0


# ── El buscador ─────────────────────────────────────────────────────────────────────────────────────────────────────

def decodificar(html: str) -> dict:
    """Los datos que la página trae para React (formato turbo-stream de Remix: una lista plana donde cada objeto
    apunta por índice a sus claves y valores)."""
    trozos = re.findall(r'streamController\.enqueue\((".*?")\);', html, re.S)
    if not trozos:
        raise RuntimeError("la página no trae datos")
    plano = json.loads("".join(json.loads(t) for t in trozos).split("\n")[0])
    especiales = {-1: None, -5: None, -7: None}
    memo: dict[int, object] = {}

    def valor(i):
        if isinstance(i, int) and i < 0:
            return especiales.get(i)
        if i in memo:
            return memo[i]
        x = plano[i]
        if isinstance(x, dict):
            o: dict = {}
            memo[i] = o
            for k, v in x.items():
                o[plano[int(k[1:])]] = valor(v)
            return o
        if isinstance(x, list):
            if x and x[0] == "D":  # una fecha
                return x[1]
            lista: list = []
            memo[i] = lista
            lista.extend(valor(v) for v in x)
            return lista
        return x

    return valor(0)


def pagina(params: dict, guardar: bool) -> dict:
    """Una página de resultados del buscador (de caché si su mes ya cerró)."""
    global _ultimo
    url = f"{BASE}/?{urlencode(params)}"
    archivo = CACHE / (hashlib.sha1(url.encode()).hexdigest() + ".json")
    if guardar and archivo.exists():
        return json.loads(archivo.read_text(encoding="utf-8"))
    falta = 1.05 - (time.time() - _ultimo)
    if falta > 0:
        time.sleep(falta)
    try:
        html = pedir(url, timeout=90).text
    finally:
        _ultimo = time.time()
    res = decodificar(html)["loaderData"]["routes/_index"]["results"]
    if guardar:
        CACHE.mkdir(parents=True, exist_ok=True)
        archivo.write_text(json.dumps(res, ensure_ascii=False), encoding="utf-8")
    return res


def meses(desde: dt.date, hasta: dt.date):
    """Ventanas de un mes calendario, la última cortada en `hasta`."""
    ini = desde
    while ini <= hasta:
        sig = (ini.replace(day=1) + dt.timedelta(days=32)).replace(day=1)
        fin = min(sig - dt.timedelta(days=1), hasta)
        yield ini, fin
        ini = sig


def buscar(filtro: dict, desde: dt.date, hasta: dt.date) -> list[dict]:
    hits = []
    for ini, fin in meses(desde, hasta):
        cerrado = fin < dt.date.today() - dt.timedelta(days=3)
        inicio = 0
        while True:
            params = {"showFilters": "true", **filtro, "fechaIni": ini.strftime("%Y%m%d"),
                      "fechaFin": fin.strftime("%Y%m%d"), "start": inicio, "ci": "all"}
            res = pagina(params, cerrado)
            lote = res.get("hits") or []
            hits += lote
            if not res.get("hasNext") or not lote:
                break
            inicio += len(lote)
            if inicio > 2000:
                break
    return hits


# ── Cada norma ──────────────────────────────────────────────────────────────────────────────────────────────────────

def titulo(t: str) -> str:
    palabras = espacios(t).lower().split(" ")
    return " ".join(p if (k and p in MINUSCULAS) else p[:1].upper() + p[1:] for k, p in enumerate(palabras))


def numero(t: str) -> str:
    t = espacios(t)
    t = re.sub(r"^.*?\bN\s*[°º]\s*", "", t)  # «RESOLUCIÓN N° D000243-…» o «Nº 025-2026-MINAM»
    return t.strip()


def entidad(num: str, sector: str) -> str:
    partes = set(re.split(r"[-/ ]", sin_tildes(num)))
    for s in SIGLAS:
        if s in partes:
            return NOMBRE_SIGLA.get(s, s)
    return titulo(sector) if sector else ""


def norma(h: dict) -> dict | None:
    num = numero(h.get("numeroDispositivo") or "")
    if not h.get("op") or not num:
        return None
    f = h.get("fechaPublicacion") or ""
    sumilla = espacios(h.get("sumilla"))
    sector = espacios(h.get("distributor"))
    return {
        "fecha": f"{f[:4]}-{f[4:6]}-{f[6:8]}" if re.fullmatch(r"\d{8}", f) else None,
        "tipo": titulo(h.get("tipoDispositivo") or ""),
        "numero": num,
        "entidad": entidad(num, sector),
        "sector": titulo(sector),
        "sumilla": sumilla,
        "personal": bool(PERSONAL.match(sin_tildes(sumilla))),
        "edicion": "extraordinaria" if h.get("tipoPublicacion") == "EX" else None,
        "url": f"{BASE}/dispositivo/{h.get('tipoPublicacion') or 'NL'}/{h['op']}",
    }


def main():
    hasta = dt.date.today()
    desde = hasta - dt.timedelta(days=DIAS)
    todas: dict[str, dict] = {}
    for codigo, (nombre, solo_forestal) in ENTIDADES.items():
        for pub in PUBLICACIONES:
            hits = buscar({"tipoPublicacion": pub, "entidad": codigo}, desde, hasta)
            n = 0
            for h in hits:
                x = norma(h)
                if not x:
                    continue
                if solo_forestal and not TEMA_FORESTAL.search(sin_tildes(x["sumilla"] + " " + x["numero"])):
                    continue
                todas.setdefault(x["url"], x)
                n += 1
            print(f"{nombre[:40]} ({pub}): {len(hits)} resultados, {n} guardadas")
    for palabra in PALABRAS:
        for pub in PUBLICACIONES:
            hits = buscar({"tipoPublicacion": pub, "query": palabra}, desde, hasta)
            n = 0
            for h in hits:
                x = norma(h)
                if x and TEMA_FORESTAL.search(sin_tildes(x["sumilla"])) and not EXCLUIR.search(sin_tildes(x["sumilla"])):
                    if x["url"] not in todas:
                        n += 1
                    todas.setdefault(x["url"], x)
            print(f"«{palabra}» ({pub}): {len(hits)} resultados, {n} nuevas con tema forestal en la sumilla")

    normas = sorted(todas.values(), key=lambda x: (x["fecha"] or "", x["url"]), reverse=True)
    normas = [{k: v for k, v in x.items() if v not in (None, "")} for x in normas]
    escribir("normas", {
        "actualizado": normas[0]["fecha"] if normas else hoy(),
        "consultado": hoy(),
        "desde": desde.isoformat(),
        "fuente": {"nombre": "Diario Oficial El Peruano, buscador de normas legales", "url": BASE},
        "nota": ("Normas del sector Ambiente (MINAM, SENAMHI, IIAP), OEFA, OSINFOR, SERNANP, SENACE y ANA, y las del SERFOR "
                 "o de otras entidades con tema forestal en la sumilla. «personal»: designaciones, encargos, renuncias y "
                 "viajes."),
        "normas": normas,
    })
    print(f"{len(normas)} normas del {desde} al {hasta} ({sum(1 for x in normas if not x.get('personal'))} sin contar "
          f"las de personal)")


if __name__ == "__main__":
    main()
