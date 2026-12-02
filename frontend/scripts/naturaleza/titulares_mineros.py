"""
Los titulares de las concesiones mineras (Gobserva Naturaleza, 2026-11-30; el usuario: «persona natural sí mostramos,
pero borremos un apellido, como en Vigía; la idea es capturar cuántas concesiones pide, si hay clanes familiares»).

Lo usa mineria_catastro.py con las filas que ya bajó del catastro del INGEMMET (CODIGOU, TIT_CONCES, LEYENDA, HECTAGIS,
FEC_DENU, DEMAGIS). Escribe:

  data/naturaleza/mineria_titulares.json        los que más concesiones tienen (empresas y personas) y las familias más
                                                 grandes, para la página /concesiones-mineras/titulares (lo lee el servidor)
  public/naturaleza/titulares-mineros/NN.json   por cada concesión, su nombre («n», si no parece el de una persona) y los
                                                 números de su titular o titulares («t»); parte = suma de los caracteres del
                                                 código, módulo 64 (igual que lib/naturaleza/titulares.ts)
  public/naturaleza/titulares-mineros/t/NN.json cada titular con todas sus concesiones (parte = número de titular, módulo 64)
  public/naturaleza/titulares-mineros/f/NN.json cada familia con sus miembros (parte = número de familia, módulo 64)
  public/naturaleza/titulares-mineros/d/NN.json en cada distrito y región, quién tiene más concesiones (parte = ubigeo de
                                                 seis o de dos cifras, módulo 64)

Privacidad (la regla de Vigía): una empresa (persona jurídica, comun.es_juridica) va con su nombre; una persona natural,
con el apellido paterno, el materno tapado («•••») y sus nombres. El catastro escribe a las personas con los nombres
primero y los dos apellidos al final («JUAN CARLOS QUISPE MAMANI» → «QUISPE ••• JUAN CARLOS»). Con dos palabras o menos
no se sabe cuál es el apellido: se deja la primera y se tapa lo demás. Ningún nombre completo de persona se escribe.

Familias: las personas que comparten los dos apellidos (hermanos, casi siempre). Se agrupan por los dos, pero sólo se
muestra el paterno. Los números de titular y de familia son de orden (no salen del nombre: un número sacado del nombre
dejaría adivinar el apellido tapado) y pueden cambiar cuando se regeneran los datos.
"""
import json
import re
import time
from collections import defaultdict
from pathlib import Path

from comun import es_juridica, escribir, espacios, hoy
from mineria_financia import PARTICULAS, TAPA

RAIZ = Path(__file__).resolve().parents[2]
SALIDA = RAIZ / "public" / "naturaleza" / "titulares-mineros"
PARTES = 64
ESTADO = {"TITULADO": "T", "TRAMITE": "R", "EXTINGUIDO": "E"}
# Lo que en el catastro minero también es una persona jurídica y comun.es_juridica no reconoce: entidades del Estado
# (Provías, la PCM), sociedades mineras de responsabilidad limitada (S.M.R.L.) y empresas extranjeras o de mineros.
JURIDICA_MINERA = re.compile(
    r"\b(S\.?\s?M\.?\s?R\.?\s?L\.?|PRESIDENCIA|PROVIAS|CONSEJO|PROGRAMA|NACIONAL|REGIONAL|PROVINCIAL|DISTRITAL|GERENCIA|"
    r"AUTORIDAD|SERVICIO|SUPERINTENDENCIA|OFICINA|MINEROS|ARTESANALES?|PRODUCTORES|TRABAJADORES|MINING|RESOURCES|GOLD|"
    r"METALS?|INTERNACIONAL|INTERNATIONAL|INVESTMENTS?|LIMITED|LTD|INC|CORP|LLC|PERU|AGREGADOS|CEMENTOS?|CANTERAS?)\b"
)
# Un grupo de más personas que esto con los mismos dos apellidos no es una familia: son apellidos frecuentes (QUISPE QUISPE).
MAX_FAMILIA = 9
# Lo que a veces sigue a una persona en el campo del titular y no es otra persona: «… Y OTROS», «… Y SRA.».
COLA = re.compile(r"\s+Y\s+(OTROS?|OTRAS?|SRA\.?|ESPOSA|ESPOSO|HNOS\.?|HERMANOS|HIJOS)\.?$")


def parte_codigo(codigo: str) -> int:
    return sum(ord(ch) for ch in codigo) % PARTES


def apellido_al_final(ws: list[str]) -> tuple[list[str], str]:
    """El último apellido de una lista de palabras (con sus partículas: «DE LA CRUZ») y lo que queda antes."""
    if not ws:
        return ws, ""
    i = len(ws) - 1
    while i > 0 and ws[i - 1] in PARTICULAS and ws[i - 1] != "Y":
        i -= 1
    return ws[:i], " ".join(ws[i:])


def persona(nombre: str) -> dict:
    """«JUAN CARLOS QUISPE MAMANI» → mostrar «QUISPE ••• JUAN CARLOS», llave de la persona y de su familia (internas)."""
    ws = nombre.replace(",", " ").split()
    if len(ws) <= 2:
        return {"mostrar": f"{ws[0]} {TAPA}" if ws else TAPA, "llave": " ".join(ws), "familia": None}
    resto, materno = apellido_al_final(ws)
    nombres, paterno = apellido_al_final(resto)
    if not nombres:  # sólo había apellidos
        return {"mostrar": f"{paterno} {TAPA}", "llave": " ".join(ws), "familia": None}
    return {"mostrar": f"{paterno} {TAPA} {' '.join(nombres)}", "llave": " ".join(ws), "familia": (paterno, materno), "paterno": paterno}


def titulares_de(texto: str) -> list[dict]:
    """Uno o varios titulares en el campo: «A Y B» son dos personas si cada lado tiene al menos dos palabras."""
    t = COLA.sub("", espacios(texto).upper())
    if not t:
        return []
    if es_juridica(t) or JURIDICA_MINERA.search(t):
        return [{"mostrar": t, "llave": t, "tipo": "e", "familia": None}]
    lados = [x.strip() for x in t.split(" Y ")]
    if len(lados) > 1:
        # Varias personas: cada lado con al menos dos palabras es una; un lado de una sola palabra no se cuenta.
        return [{**persona(x), "tipo": "p"} for x in lados if len(x.split()) >= 2]
    return [{**persona(t), "tipo": "p"}]


def anio_de(ms) -> int | None:
    if not isinstance(ms, (int, float)) or ms <= 0:
        return None
    a = time.gmtime((ms - 5 * 3600_000) / 1000).tm_year
    return a if a > 1900 else None


def sancionadas() -> dict[str, dict]:
    """Las personas jurídicas sancionadas por el OSINFOR, el SERFOR o el OEFA (data/naturaleza/sanciones.json), por su
    nombre normalizado con la misma llave de sanciones.py («S.A.C.», «SAC» y «SOCIEDAD ANÓNIMA CERRADA» se juntan). Los
    nombres que se repiten en todo el país (COMUNIDAD NATIVA SANTA ROSA) no se cruzan: podrían ser otras."""
    import sanciones as S
    ruta = RAIZ / "data" / "naturaleza" / "sanciones.json"
    if not ruta.exists():
        return {}
    d = json.loads(ruta.read_text(encoding="utf-8"))
    salida: dict[str, dict] = {}
    for fuente in ("osinfor", "serfor", "oefa"):
        for e in d[fuente]["empresas"]:
            k = S.llave(e["nombre"])
            if not k or S.GENERICO.match(k):
                continue
            r = salida.setdefault(k, {"nombres": set(), "osinfor": 0, "serfor": 0, "oefa": 0})
            r["nombres"].add(e["nombre"])
            r[fuente] += 1
    return salida


def sin_tildes_mayus(s: str) -> str:
    import unicodedata
    s = unicodedata.normalize("NFD", (s or "").upper())
    return " ".join("".join(ch for ch in s if unicodedata.category(ch) != "Mn").split())


def politica() -> dict[str, dict]:
    """Los aportes y las candidaturas declarados a la ONPE (ONPE Claridad, ya descargado: la carpeta de la variable
    ONPE_CLARIDAD o dataset/_raw/onpe_claridad del repositorio), por el nombre completo de la persona tal como lo escribe
    el catastro («NOMBRES PATERNO MATERNO»). Un nombre que en la ONPE corresponde a más de un documento se descarta: no se
    sabría cuál es. El documento sólo se usa aquí para eso; no se escribe en ninguna parte."""
    import os
    carpeta = Path(os.environ.get("ONPE_CLARIDAD") or (RAIZ.parent / "dataset" / "_raw" / "onpe_claridad"))
    if not carpeta.exists():
        print("sin datos de la ONPE: no se cruza con la política")
        return {}
    from mineria_financia import organizacion_limpia
    docs: dict[str, set] = defaultdict(set)
    aportes: dict[str, dict] = {}
    vistos: set = set()
    for archivo in sorted(carpeta.glob("*/*.json")):
        if archivo.parent.name == "candidatos":
            continue
        d = json.loads(archivo.read_text(encoding="utf-8"))
        proceso = d.get("proceso") or archivo.parent.name
        org = organizacion_limpia(d.get("organizacion"))
        for a in d.get("aportantes") or []:
            if not a.get("apellidos"):
                continue
            nombre = sin_tildes_mayus(f"{a.get('nombres') or ''} {a.get('apellidos') or ''}")
            doc = str(a.get("dni") or "").strip()
            clave = (org, doc, a.get("fechaAporte"), round(float(a.get("monto") or 0), 2))
            docs[nombre].add(doc)
            if clave in vistos:
                continue
            vistos.add(clave)
            r = aportes.setdefault(nombre, {"aportes": 0, "monto": 0.0, "organizaciones": defaultdict(float), "procesos": set()})
            r["aportes"] += 1
            r["monto"] += clave[3]
            r["organizaciones"][org] += clave[3]
            r["procesos"].add(proceso)
    candidaturas: dict[str, list] = defaultdict(list)
    for archivo in sorted((carpeta / "candidatos").glob("*.json")):
        c = json.loads(archivo.read_text(encoding="utf-8"))
        for x in c.get("candidatos") or []:
            nombre = sin_tildes_mayus(f"{x.get('nombres') or ''} {x.get('apellidos') or ''}")
            docs[nombre].add(str(x.get("dni") or "").strip())
            candidaturas[nombre].append({"organizacion": organizacion_limpia(x.get("organizacion")), "proceso": x.get("proceso") or archivo.stem})
    salida = {}
    for nombre in set(aportes) | set(candidaturas):
        if len(docs[nombre] - {""}) != 1:
            continue
        a = aportes.get(nombre)
        cs = candidaturas.get(nombre, [])
        salida[nombre] = {
            **({"aportes": a["aportes"], "monto": round(a["monto"]), "organizaciones": [o for o, _ in sorted(a["organizaciones"].items(), key=lambda x: -x[1])[:3]]} if a else {}),
            **({"candidaturas": [dict(t) for t in {tuple(sorted(c.items())) for c in cs}][:5]} if cs else {}),
        }
    return salida


def procesar(filas: list[dict]) -> None:
    # 1. Cada titular con sus concesiones.
    tit: dict[str, dict] = {}
    por_concesion: dict[str, list[str]] = {}
    nombre_de: dict[str, str] = {}
    # En cada distrito (todos los que toca la concesión), cuántas concesiones tiene cada titular.
    por_distrito: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    for f in filas:
        codigo = espacios(str(f.get("CODIGOU") or ""))
        if not codigo:
            continue
        estado = ESTADO.get(str(f.get("LEYENDA") or "").strip().upper(), "O")
        ha = round(float(f.get("HECTAGIS") or 0), 2)
        anio = anio_de(f.get("FEC_DENU"))
        dep = next((u.strip()[:2] for u in str(f.get("DEMAGIS") or "").split(";") if len(u.strip()) == 6), None)
        llaves = []
        for t in titulares_de(str(f.get("TIT_CONCES") or "")):
            r = tit.setdefault(t["llave"], {"mostrar": t["mostrar"], "tipo": t["tipo"], "familia": t["familia"], "concesiones": []})
            r["concesiones"].append([codigo, estado, ha, anio, dep])
            llaves.append(t["llave"])
        if f.get("CONCESION"):
            nombre_de[codigo] = espacios(str(f["CONCESION"])).upper()
        if llaves:
            por_concesion[codigo] = llaves
            ubis = [u for u in dict.fromkeys(x.strip() for x in str(f.get("DEMAGIS") or "").split(";")) if len(u) == 6 and u.isdigit()]
            # En cada distrito que toca y en cada región (dos cifras): las regiones van en la misma carpeta d/.
            for u in ubis + list(dict.fromkeys(u[:2] for u in ubis)):
                for k in llaves:
                    por_distrito[u][k] += 1

    # 2. Números de orden: el que más concesiones tiene primero.
    orden = sorted(tit, key=lambda k: (-len(tit[k]["concesiones"]), tit[k]["mostrar"]))
    num = {k: i + 1 for i, k in enumerate(orden)}

    # 3. Familias: dos o más personas distintas con los mismos dos apellidos.
    grupos: dict[tuple, list[str]] = defaultdict(list)
    for k, r in tit.items():
        if r["tipo"] == "p" and r["familia"]:
            grupos[r["familia"]].append(k)
    familias = [m for f, m in grupos.items() if 2 <= len(m) <= MAX_FAMILIA and len(f[0]) > 1 and len(f[1]) > 1]
    familias.sort(key=lambda m: (-sum(len(tit[k]["concesiones"]) for k in m), tit[m[0]]["mostrar"]))
    fam_de: dict[str, int] = {}
    for i, m in enumerate(familias):
        for k in m:
            fam_de[k] = i + 1

    # El cruce con las sanciones: las empresas titulares que también fueron sancionadas.
    import sanciones as S
    sanc = sancionadas()
    sancion_de: dict[str, dict] = {}
    for k, r in tit.items():
        if r["tipo"] == "e":
            s = sanc.get(S.llave(r["mostrar"]))
            if s:
                sancion_de[k] = s

    # El cruce con la política: personas titulares que aportaron a un partido o fueron candidatas (por nombre completo).
    pol = politica()
    politica_de = {k: pol[sin_tildes_mayus(k)] for k, r in tit.items() if r["tipo"] == "p" and sin_tildes_mayus(k) in pol}

    def vigentes(cs: list) -> list:
        return [c for c in cs if c[1] in ("T", "R")]

    def resumen(k: str) -> dict:
        r = tit[k]
        cs = r["concesiones"]
        v = vigentes(cs)
        anios = [c[3] for c in cs if c[3]]
        deps = defaultdict(int)
        for c in cs:
            if c[4]:
                deps[c[4]] += 1
        return {
            "id": num[k], "nombre": r["mostrar"], "tipo": r["tipo"], "n": len(cs),
            "tituladas": sum(1 for c in cs if c[1] == "T"), "en_tramite": sum(1 for c in cs if c[1] == "R"),
            "ha": round(sum(c[2] for c in v)), "desde": min(anios) if anios else None, "hasta": max(anios) if anios else None,
            "departamentos": [d for d, _ in sorted(deps.items(), key=lambda x: -x[1])[:5]],
            **({"familia": fam_de[k]} if k in fam_de else {}),
            **({"politica": politica_de[k]} if k in politica_de else {}),
            **({"sancion": {"osinfor": sancion_de[k]["osinfor"], "serfor": sancion_de[k]["serfor"], "oefa": sancion_de[k]["oefa"], "nombre": sorted(sancion_de[k]["nombres"])[0]}} if k in sancion_de else {}),
        }

    def resumen_familia(i: int, m: list[str]) -> dict:
        cs = [c for k in m for c in tit[k]["concesiones"]]
        v = vigentes(cs)
        return {
            "id": i, "rotulo": f"{tit[m[0]]['familia'][0]} {TAPA}", "personas": len(m), "n": len(cs), "ha": round(sum(c[2] for c in v)),
            "en_tramite": sum(1 for c in cs if c[1] == "R"),
            "miembros": [{"id": num[k], "nombre": tit[k]["mostrar"], "n": len(tit[k]["concesiones"])} for k in sorted(m, key=lambda k: -len(tit[k]["concesiones"]))],
        }

    # 4. Archivos estáticos: por concesión, por titular y por familia.
    partes_d: dict[int, dict] = defaultdict(dict)
    for u, cuenta in por_distrito.items():
        top = sorted(cuenta.items(), key=lambda x: (-x[1], tit[x[0]]["mostrar"]))[:12]
        fams = defaultdict(int)
        for k, n in cuenta.items():
            if k in fam_de:
                fams[fam_de[k]] += n
        partes_d[int(u) % PARTES][u] = {
            "titulares": len(cuenta),
            "top": [{"id": num[k], "nombre": tit[k]["mostrar"], "tipo": tit[k]["tipo"], "n": n, "total": len(tit[k]["concesiones"])} for k, n in top],
            "familias": [{"id": i, "rotulo": f"{tit[familias[i - 1][0]]['familia'][0]} {TAPA}", "n": n} for i, n in sorted(fams.items(), key=lambda x: -x[1])[:5] if n >= 2],
        }
    for sub in ("", "t", "f", "d"):
        (SALIDA / sub).mkdir(parents=True, exist_ok=True)
    # El nombre de la concesión, sólo si no parece el de una persona: si comparte dos palabras con el de su titular persona
    # («JUAN QUISPE 2020» de JUAN QUISPE MAMANI) o si todas sus palabras son nombres o apellidos de personas del catastro.
    palabras = lambda s: set(re.findall(r"[A-Z]{3,}", sin_tildes_mayus(s)))  # noqa: E731
    de_personas: set[str] = set()
    for k, r in tit.items():
        if r["tipo"] == "p":
            de_personas |= palabras(k)

    def nombre_seguro(codigo: str, llaves: list[str]) -> str | None:
        n = nombre_de.get(codigo)
        if not n:
            return None
        ws = palabras(n)
        if any(tit[k]["tipo"] == "p" and len(ws & palabras(k)) >= 2 for k in llaves):
            return None
        if len(ws) >= 2 and ws <= de_personas:
            return None
        return n

    partes_c: dict[int, dict] = defaultdict(dict)
    ocultos = 0
    for codigo in set(por_concesion) | set(nombre_de):
        llaves = por_concesion.get(codigo, [])
        nombre = nombre_seguro(codigo, llaves)
        if nombre_de.get(codigo) and not nombre:
            ocultos += 1
        partes_c[parte_codigo(codigo)][codigo] = {**({"n": nombre} if nombre else {}), "t": [num[k] for k in llaves]}
    print(f"nombres de concesión: {len(nombre_de) - ocultos} publicados, {ocultos} no (parecen de una persona)")
    partes_t: dict[int, dict] = defaultdict(dict)
    for k in tit:
        partes_t[num[k] % PARTES][str(num[k])] = {**resumen(k), "concesiones": sorted(tit[k]["concesiones"], key=lambda c: -(c[3] or 0))}
    partes_f: dict[int, dict] = defaultdict(dict)
    for i, m in enumerate(familias):
        partes_f[(i + 1) % PARTES][str(i + 1)] = resumen_familia(i + 1, m)
    for n in range(PARTES):
        for sub, partes in (("", partes_c), ("t", partes_t), ("f", partes_f), ("d", partes_d)):
            (SALIDA / sub / f"{n:02d}.json").write_text(json.dumps(partes.get(n, {}), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # 5. Lo que lee el servidor: los rankings.
    empresas = [resumen(k) for k in orden if tit[k]["tipo"] == "e"][:100]
    personas = [resumen(k) for k in orden if tit[k]["tipo"] == "p"][:100]
    escribir("mineria_titulares", {
        "consultado": hoy(),
        "fuente": {"nombre": "INGEMMET, catastro minero (GEOCATMIN)", "url": "https://geocatmin.ingemmet.gob.pe/geocatmin/"},
        "nota": ("Una empresa va con su nombre; una persona natural, con el apellido paterno, el materno tapado y sus nombres, como "
                 "en Vigía. Una familia son dos o más personas con los mismos dos apellidos (parientes o coincidencia): se agrupan "
                 "por los dos, pero sólo se muestra el paterno. Dos personas distintas pueden llamarse igual. Tener concesiones "
                 "es legal: es un derecho a explorar o explotar, no una mina en operación."),
        "totales": {"titulares": len(tit), "empresas": sum(1 for r in tit.values() if r["tipo"] == "e"), "personas": sum(1 for r in tit.values() if r["tipo"] == "p"),
                    "familias": len(familias), "personas_en_familias": sum(len(m) for m in familias)},
        "empresas": empresas,
        "personas": personas,
        "familias": [resumen_familia(i + 1, m) for i, m in enumerate(familias[:100])],
        # Las personas titulares que aportaron a la política o fueron candidatas (ONPE, por su nombre completo).
        "en_politica": [resumen(k) for k in sorted(politica_de, key=lambda k: -len(tit[k]["concesiones"]))][:200],
        "en_politica_total": len(politica_de),
        # Las empresas titulares que también fueron sancionadas: con todos los nombres con que figuran en las sanciones,
        # para hallarlas desde la ficha del sancionado.
        "sancionadas": [{**resumen(k), "nombres_en_sanciones": sorted(sancion_de[k]["nombres"])} for k in sorted(sancion_de, key=lambda k: -len(tit[k]["concesiones"]))],
    })
    print(f"titulares: {len(tit)} ({sum(1 for r in tit.values() if r['tipo'] == 'e')} empresas), {len(familias)} familias de dos o más, {len(sancion_de)} empresas titulares también sancionadas, {len(politica_de)} personas titulares en la política")
