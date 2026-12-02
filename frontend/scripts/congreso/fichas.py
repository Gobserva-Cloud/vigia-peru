"""
Las fichas de la sección Congreso de Vigía (2026-12-02). Paso 3: junta a cada persona entre periodos y la cruza con lo
que Vigía ya tiene. Lee la base de PROD en sólo lectura.

Entradas:
  data/congreso/crudo_congresistas.json   (congresistas.py: el portal del Congreso, 2000-2026, y la web de 2026-2031)
  data/congreso/crudo_proyectos.json      (proyectos.py: los proyectos de ley de 2021-2026 y 2026-2031)
  data/naturaleza/votaciones.json         (los votos nominales de cuatro leyes forestales y mineras, actas del Pleno)

Salidas (públicas: las lee el servidor de la web):
  public/congreso/indice.json             la lista de personas, para la portada y los filtros
  public/congreso/fichas/NN.json          la ficha de cada persona, en 64 partes (por su id)

Cruces:
  · JNE (candidaturas cargadas en Vigía, 2014-2026): el electo de 2016, 2020, 2021 o 2026 se empata por su nombre dentro
    de su elección y desde ahí se usa su documento, que nunca sale: todas sus candidaturas y sus cruces por partido
    (partido_politico: sus empresas, órdenes, familiares declarados y sanciones). Antes de 2016, sólo si su nombre
    completo es idéntico al de una candidatura y no hay otro igual.
  · Declaraciones juradas (funcionario_resumen): por nombre completo exacto; se enlaza su ficha de rastro.
  · Visitas que recibió en el Congreso (registro de visitas, desde 2020): cuántas por año y qué organizaciones las
    pidieron. Nunca el nombre de quien visitó.
  · Proyectos de ley (2021 en adelante) y votos nominales de cuatro leyes (Ley Forestal y las prórrogas del REINFO).

Privacidad: congresistas, senadores y diputados son autoridades electas y van con su nombre completo. Nunca DNI.

    python frontend/scripts/congreso/fichas.py
"""
import datetime as dt
import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[3]
FRONT = RAIZ / "frontend"
sys.path.insert(0, str(RAIZ / "infrastructure" / "aws"))
from tunel_rds import conexion  # noqa: E402

DATOS = FRONT / "data" / "congreso"
PUBLICO = FRONT / "public" / "congreso"
PARTES = 64

# Los periodos, del más nuevo al más viejo. `elecciones`: los años del JNE de quienes lo integraron.
PERIODOS = [
    {"clave": "2026-2031-senado", "nombre": "Senado 2026-2031", "camara": "Senado", "anios": "2026-2031", "elecciones": [2026], "cargos": ["SENADOR"]},
    {"clave": "2026-2031-diputados", "nombre": "Diputados 2026-2031", "camara": "Cámara de Diputados", "anios": "2026-2031", "elecciones": [2026], "cargos": ["DIPUTADO"]},
    {"clave": "2021-2026", "nombre": "Congreso 2021-2026", "camara": "Congreso", "anios": "2021-2026", "elecciones": [2021], "cargos": ["CONGRESISTA", "CONGRESISTA DE LA REPUBLICA"]},
    {"clave": "2016-2021", "nombre": "Congreso 2016-2021", "camara": "Congreso", "anios": "2016-2021", "elecciones": [2016, 2020], "cargos": ["CONGRESISTA", "CONGRESISTA DE LA REPUBLICA"]},
    {"clave": "2011-2016", "nombre": "Congreso 2011-2016", "camara": "Congreso", "anios": "2011-2016", "elecciones": [], "cargos": []},
    {"clave": "2006-2011", "nombre": "Congreso 2006-2011", "camara": "Congreso", "anios": "2006-2011", "elecciones": [], "cargos": []},
    {"clave": "2001-2006", "nombre": "Congreso 2001-2006", "camara": "Congreso", "anios": "2001-2006", "elecciones": [], "cargos": []},
    {"clave": "2000-2001", "nombre": "Congreso 2000-2001", "camara": "Congreso", "anios": "2000-2001", "elecciones": [], "cargos": []},
]
CODIGO_W3 = {"3": "2000-2001", "4": "2001-2006", "5": "2006-2011", "6": "2011-2016", "7": "2016-2021", "13": "2021-2026"}
# El día de cada elección del JNE cargada en Vigía (para la línea de tiempo).
DIA_ELECCION = {2014: "2014-10-05", 2016: "2016-04-10", 2018: "2018-10-07", 2020: "2020-01-26", 2021: "2021-04-11", 2022: "2022-10-02", 2026: "2026-04-12"}
FICHA_W3 = "https://www3.congreso.gob.pe/pleno/congresistas/?K=290&TPL=if0&a=iv&id={}"
SPLEY = {"C": "https://wb2server.congreso.gob.pe/spley-portal/#/expediente/2021/{}",
         "S": "https://wb2server.congreso.gob.pe/spley-portal/#/senado/expediente/2026/{}",
         "D": "https://wb2server.congreso.gob.pe/spley-portal/#/diputados/expediente/2026/{}"}


def norm(t: str | None) -> str:
    t = "".join(c for c in unicodedata.normalize("NFD", t or "") if unicodedata.category(c) != "Mn").upper()
    return " ".join(re.sub(r"[^A-Z0-9 ]+", " ", t).split())


def fichas_tokens(t: str | None) -> list[str]:
    return norm(t).split()


def slug(t: str) -> str:
    return "-".join(norm(t).lower().split())


def parte(i: str) -> int:
    h = 0
    for ch in i:
        h = (h * 31 + ord(ch)) % 1000003
    return h % PARTES


def titulo(t: str | None) -> str:
    """«LA LIBERTAD» → «La Libertad»; respeta lo que ya viene con mayúsculas y minúsculas."""
    t = " ".join((t or "").split())
    if not t:
        return ""
    if t.upper() != t and t[0].isupper():
        return t[0].upper() + t[1:]
    chicas = {"de", "del", "la", "las", "los", "y", "el", "en", "por", "para"}
    return " ".join(w.lower() if (k and w.lower() in chicas) else w.capitalize() for k, w in enumerate(t.lower().split()))


def separar(ficha_nombre: str, lista_nombre: str) -> tuple[str, str]:
    """Nombres y apellidos: la ficha dice «Nombres Apellidos» y la lista «Apellidos Nombres»."""
    n, l = ficha_nombre.split(), lista_nombre.split()
    nn, ln = [norm(x) for x in n], [norm(x) for x in l]
    for k in range(1, len(n)):
        if ln[:k] == nn[-k:] and ln[k:] == nn[:-k]:
            return " ".join(n[:-k]), " ".join(n[-k:])
    return " ".join(n[:-2]), " ".join(n[-2:])


MESES = {"ENE": 1, "FEB": 2, "MAR": 3, "ABR": 4, "MAY": 5, "JUN": 6, "JUL": 7, "AGO": 8, "AUG": 8, "SET": 9, "SEP": 9, "OCT": 10, "NOV": 11, "DIC": 12, "DEC": 12, "JAN": 1, "APR": 4}


def fecha(s: str | None) -> str | None:
    """AAAA-MM-DD; el portal escribe algunas fechas con el mes en castellano («29-Ago-2001»)."""
    if not s:
        return None
    if re.match(r"^\d{4}-\d{2}-\d{2}$", s):
        return s
    m = re.match(r"^(\d{1,2})-([A-Za-z]{3})-(\d{4})$", s.strip())
    if m and m.group(2).upper() in MESES:
        return f"{m.group(3)}-{MESES[m.group(2).upper()]:02d}-{int(m.group(1)):02d}"
    return None


# Los departamentos que el portal escribe sin tilde.
ACENTOS = {"Junin": "Junín", "San Martin": "San Martín", "Huanuco": "Huánuco", "Apurimac": "Apurímac", "Ancash": "Áncash", "Peru": "Perú"}


def distrito_de(d: str | None) -> str:
    """El distrito electoral; el nacional (2000-2001, «Perú», y la lista nacional del Senado) con su nombre."""
    t = norm(d)
    if t in ("PERU", "NACIONAL DISTRITO UNICO", "DISTRITO NACIONAL UNICO", "NACIONAL"):
        return "Distrito nacional único"
    chicas = {"de", "del", "la", "las", "los", "y", "el", "en"}
    texto = " ".join(w.lower() if (k and w.lower() in chicas) else w[:1].upper() + w[1:].lower() for k, w in enumerate(" ".join((d or "").split()).split(" ")) if w)
    for sin, con in ACENTOS.items():
        texto = re.sub(rf"\b{sin}\b", con, texto)
    return texto


ROL_RNP = {"ORGANO ADMINISTRACION": "órgano de administración", "REPRESENTANTE LEGAL": "representante legal",
           "SOCIO ACCIONISTA TITULAR": "socio o accionista", "SOCIO ACCIONISTA": "socio o accionista"}


def roles(t: str | None) -> str:
    """«Organo_administracion, Representante_legal» del RNP → «órgano de administración, representante legal»."""
    salida = []
    for r in (t or "").split(","):
        k = norm(r.replace("_", " "))
        if k:
            v = ROL_RNP.get(k, k.lower())
            if v not in salida:
                salida.append(v)
    texto = ", ".join(salida)
    return texto[:1].upper() + texto[1:]


def estado_corto(e: str | None) -> str:
    """El estado de un proyecto como se dice: «Publicada en el Diario Oficial El Peruano» → «Ley publicada»."""
    t = norm(e)
    if "PUBLICAD" in t:
        return "Ley publicada"
    if "ARCHIVO" in t:
        return "Archivado"
    if t.startswith("RETIRADO"):
        return "Retirado por su autor"
    if t == "ORDEN DEL DIA":
        return "En orden del día"
    texto = " ".join((e or "").split()).lower()
    return texto[:1].upper() + texto[1:] if texto else "Sin estado"


def coincide(a: set[str], b: set[str], apellidos: set[str], primero: str) -> bool:
    """Mismo nombre: iguales, o uno contiene al otro con los dos apellidos y el primer nombre."""
    if a == b:
        return True
    menor, mayor = (a, b) if len(a) <= len(b) else (b, a)
    return menor <= mayor and apellidos <= menor and primero in menor and len(menor) >= 3


def main() -> None:
    crudo = json.loads((DATOS / "crudo_congresistas.json").read_text(encoding="utf-8"))
    proyectos_crudo = json.loads((DATOS / "crudo_proyectos.json").read_text(encoding="utf-8"))
    votaciones = json.loads((FRONT / "data" / "naturaleza" / "votaciones.json").read_text(encoding="utf-8"))

    # 1. Cada paso por el Congreso (una persona en un periodo), con sus nombres y apellidos separados.
    pasos: list[dict] = []
    for codigo, p in crudo["periodos"].items():
        clave = CODIGO_W3[codigo]
        for fila in p["filas"]:
            f = crudo["fichas"].get(str(fila["id_ficha"])) or {}
            lista_nombre = fila["celdas"][0] if fila["celdas"] else ""
            nombre = f.get("nombre") or titulo(lista_nombre)
            nombres, apellidos = separar(nombre, lista_nombre)
            pasos.append({
                "periodo": clave, "nombres": nombres, "apellidos": apellidos, "foto": f.get("foto"),
                "partido": titulo(f.get("partido")), "bancada": titulo(f.get("bancada") or (fila["celdas"][1] if len(fila["celdas"]) > 1 else "")),
                "distrito": distrito_de(f.get("distrito")), "votos": f.get("votos"), "inicio": fecha(f.get("inicio")), "termino": fecha(f.get("termino")),
                "condicion": titulo(f.get("condicion")), "oficial": FICHA_W3.format(fila["id_ficha"]), "web": f.get("web"),
            })
    # 2026-2031: los autores del portal de proyectos («Apellidos, Nombres») y la web de cada cámara.
    wp = {(x["camara"], norm(x["nombre"])): x for x in crudo.get("2026", [])}
    for camara, clave in (("S", "2026-2031-senado"), ("D", "2026-2031-diputados")):
        for a in proyectos_crudo.get(f"2026-{camara}", {}).get("autores", []):
            ap, _, no = a["nombre"].partition(",")
            pasos.append({"periodo": clave, "nombres": no.strip(), "apellidos": ap.strip(), "spley": (f"2026-{camara}", a["id"])})
    for x in pasos:
        x["tokens"] = set(fichas_tokens(f"{x['nombres']} {x['apellidos']}"))
        x["ap"] = set(fichas_tokens(x["apellidos"]))
        x["primero"] = (fichas_tokens(x["nombres"]) or [""])[0]
    # La web de cada cámara de 2026: su enlace y sus etiquetas (partido, distrito).
    for x in pasos:
        if not x["periodo"].startswith("2026"):
            continue
        cam = "senado" if x["periodo"].endswith("senado") else "diputados"
        for (c, n), w in wp.items():
            if c == cam and coincide(x["tokens"], set(n.split()), x["ap"], x["primero"]):
                x["web"] = w["link"]
                x["foto"] = w.get("foto")
                if w.get("votos"):
                    x["votos"] = w["votos"]
                if w.get("condicion"):
                    x["condicion"] = titulo(w["condicion"])
                campo = {"grupo_parlamentario": "bancada", "partido_politico": "partido", "distrito_electoral": "distrito"}
                for cl in w.get("clases") or []:
                    m = re.match(r"^(grupo_parlamentario|partido_politico|distrito_electoral)-(.+)$", str(cl))
                    if m and not x.get(campo[m.group(1)]):
                        valor = m.group(2).replace("-", " ")
                        x[campo[m.group(1)]] = distrito_de(valor) if campo[m.group(1)] == "distrito" else titulo(valor)
                break

    # 2. Las personas: se juntan los pasos con el mismo primer nombre y los mismos apellidos (o el mismo nombre entero).
    padre = list(range(len(pasos)))

    def raiz(i: int) -> int:
        while padre[i] != i:
            padre[i] = padre[padre[i]]
            i = padre[i]
        return i

    por_llave: dict[tuple, int] = {}
    for i, x in enumerate(pasos):
        for llave in ((x["primero"], " ".join(sorted(x["ap"]))), ("T",) + tuple(sorted(x["tokens"]))):
            if llave in por_llave:
                padre[raiz(i)] = raiz(por_llave[llave])
            else:
                por_llave[llave] = i
    # Mismos apellidos y los nombres de uno dentro de los del otro («Michael» y «Wilson Michael»), en periodos distintos.
    por_apellidos: dict[str, list[int]] = defaultdict(list)
    for i, x in enumerate(pasos):
        por_apellidos[" ".join(sorted(x["ap"]))].append(i)
    for idx in por_apellidos.values():
        for i in idx:
            for j in idx:
                if i >= j or pasos[i]["periodo"] == pasos[j]["periodo"]:
                    continue
                ni, nj = pasos[i]["tokens"] - pasos[i]["ap"], pasos[j]["tokens"] - pasos[j]["ap"]
                if ni and nj and (ni <= nj or nj <= ni):
                    padre[raiz(i)] = raiz(j)
    # Los de 2026 con un solo nombre en el portal de proyectos se juntan con 2021 por el id de autor (se mantiene).
    autores_2021 = {a["id"]: a["nombre"] for a in proyectos_crudo.get("2021-C", {}).get("autores", [])}
    for i, x in enumerate(pasos):
        if x.get("spley") and x["spley"][1] in autores_2021:
            ap, _, no = autores_2021[x["spley"][1]].partition(",")
            t = set(fichas_tokens(f"{no} {ap}"))
            for j, y in enumerate(pasos):
                if y["periodo"] == "2021-2026" and coincide(t, y["tokens"], y["ap"], y["primero"]):
                    padre[raiz(i)] = raiz(j)
    grupos: dict[int, list[dict]] = defaultdict(list)
    for i, x in enumerate(pasos):
        grupos[raiz(i)].append(x)
    orden_periodo = {p["clave"]: k for k, p in enumerate(PERIODOS)}
    personas = []
    for g in grupos.values():
        g.sort(key=lambda x: (orden_periodo[x["periodo"]], x.get("inicio") or ""))
        # Un mismo periodo puede traer dos fichas de la misma persona (titular y accesitaria): se quedan las dos.
        base = max(g, key=lambda x: (len(x["tokens"]), bool(x.get("foto"))))
        personas.append({"pasos": g, "nombres": base["nombres"], "apellidos": base["apellidos"], "tokens": set().union(*(x["tokens"] for x in g)),
                         "ap": base["ap"], "primero": base["primero"], "foto": next((x["foto"] for x in g if x.get("foto")), None)})
    print("pasos:", len(pasos), "personas:", len(personas), flush=True)

    # 3. La base (sólo lectura).
    with conexion("prod") as c:
        cur = c.cursor()
        cur.execute("SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY")
        cur.execute("SET statement_timeout = '900s'")
        cur.execute("""SELECT numero_documento, nombre, "año", mef_norm(cargo), partido, region, provincia, distrito, resultado
                         FROM jne_candidaturas WHERE numero_documento IS NOT NULL""")
        candidaturas = cur.fetchall()
        print("candidaturas JNE:", len(candidaturas), flush=True)
        por_doc = defaultdict(list)
        for r in candidaturas:
            por_doc[r[0]].append(r)
        # Empate con el JNE: dentro de la elección del periodo; antes de 2016, nombre idéntico y único.
        jne_eleccion = defaultdict(list)
        por_nombre = defaultdict(set)
        for r in candidaturas:
            t = frozenset(fichas_tokens(r[1]))
            por_nombre[t].add(r[0])
            jne_eleccion[(int(r[2]), r[3])].append((t, r[0]))
        for per in personas:
            docs = set()
            for x in per["pasos"]:
                p = next(pp for pp in PERIODOS if pp["clave"] == x["periodo"])
                hallados = {d for anio in p["elecciones"] for cargo in p["cargos"] for (t, d) in jne_eleccion.get((anio, cargo), [])
                            if coincide(set(t), x["tokens"], x["ap"], x["primero"])}
                if len(hallados) == 1:
                    docs |= hallados
            empate = "documento"
            if not docs:
                exacto = por_nombre.get(frozenset(per["tokens"]), set())
                if len(exacto) == 1:
                    docs, empate = exacto, "nombre"
            per["doc"] = next(iter(docs)) if len(docs) == 1 else None
            per["empate"] = empate if per["doc"] else None
        con_doc = [p for p in personas if p["doc"]]
        print("con documento:", len(con_doc), "por nombre:", sum(p["empate"] == "nombre" for p in con_doc), flush=True)

        cur.execute("""SELECT k.llave, p.org_clave, p.nombre, p.senales, p.sev, p.emp_n, p.emp_monto::float, p.emp_gob_n, p.emp_gob_monto::float,
                              p.ord_entidades, p.ord_monto::float, p.ord_gob_monto::float, p.familia_n, p.sanciones_n, p.aportes_n, p.aportes_monto::float, p.gano
                         FROM partido_politico p JOIN politico_codigo k ON k.codigo = p.codigo WHERE k.llave = ANY(%s)""", ([p["doc"] for p in con_doc],))
        senales = defaultdict(list)
        for r in cur.fetchall():
            senales[r[0]].append(r[1:])

        # Sus empresas (RNP, sólo RUC 20: socio, representante o directivo), lo mismo que la ficha de un político en un
        # partido (backend/api/src/routes/partidosPoliticos.ts): cuánto le vendieron al Estado y si están inhabilitadas.
        docs = [p["doc"] for p in con_doc]
        cur.execute("""SELECT r.numero_documento, r.ruc_empresa::text, er.nombre, string_agg(DISTINCT r.tipo_rol, ', ' ORDER BY r.tipo_rol),
                              to_char(min(r.fecha_inicio_vigencia), 'YYYY-MM-DD'),
                              (COALESCE(er.adj_monto, 0) + COALESCE(er.ord_monto, 0))::float, er.entidades, er.inhabilitada, er.estado_sunat
                         FROM rnp_conformacion_juridica r LEFT JOIN empresa_resumen er ON er.ruc = r.ruc_empresa::text
                        WHERE r.numero_documento = ANY(%s) AND (r.tipo_documento LIKE 'DOC. NACIONAL%%' OR r.tipo_documento = 'REG. UNICO DE CONTRIBUYENTES')
                          AND r.ruc_empresa::text ~ '^20[0-9]{9}$'
                        GROUP BY r.numero_documento, r.ruc_empresa, er.nombre, er.adj_monto, er.ord_monto, er.entidades, er.inhabilitada, er.estado_sunat""", (docs,))
        empresas = defaultdict(list)
        for doc, ruc, nombre, rol, desde, vendido, entidades, inhab, sunat in cur.fetchall():
            empresas[doc].append({"ruc": ruc, "nombre": nombre, "rol": roles(rol), "desde": desde, "vendido": vendido or 0, "entidades": entidades or 0,
                                  "inhabilitada": bool(inhab), "sunat": titulo(sunat) or None})
        # Sus aportes de campaña (ONPE), cada uno una vez.
        cur.execute("""SELECT a.numero_documento, a.partido, a."año", to_char(a.fecha_aporte, 'YYYY-MM-DD'), a.monto::float, a.tipo_aporte
                         FROM onpe_aporte_unico a WHERE a.numero_documento = ANY(%s)""", (docs,))
        aportes = defaultdict(list)
        for doc, partido, anio, fecha_a, monto, tipo in cur.fetchall():
            aportes[doc].append({"partido": titulo(partido), "anio": int(anio) if anio else None, "fecha": fecha_a, "monto": monto or 0, "tipo": titulo(tipo) or None})
        # Las órdenes de servicio que recibió como persona natural (por entidad). Su RUC 10 sólo sirve para leer: nunca sale.
        cur.execute("""SELECT d.doc, pe.entidad_ruc, pe.entidad, pe.ordenes, pe.monto::float, to_char(pe.primera, 'YYYY-MM-DD'), to_char(pe.ultima, 'YYYY-MM-DD')
                         FROM unnest(%s::text[]) AS d(doc)
                         JOIN persona_entidad pe ON pe.ruc BETWEEN '10' || d.doc || '0' AND '10' || d.doc || '9'""", (docs,))
        ordenes = defaultdict(list)
        for doc, eruc, entidad, n_ord, monto, primera, ultima in cur.fetchall():
            ordenes[doc].append({"entidadRuc": eruc, "entidad": titulo(entidad), "ordenes": n_ord or 0, "monto": monto or 0, "primera": primera, "ultima": ultima})
        print("con empresas:", len(empresas), "con aportes:", len(aportes), "con órdenes:", len(ordenes), flush=True)

        # Declaraciones juradas: el nombre completo exacto, «APELLIDOS NOMBRES».
        candidatos = {norm(f"{p['apellidos']} {p['nombres']}"): p for p in personas}
        cur.execute("""SELECT codigo, nombre_norm, declaraciones, entidades, cargo, entidad, to_char(ultima, 'YYYY-MM-DD')
                         FROM funcionario_resumen WHERE nombre_norm = ANY(%s)""", (list(candidatos),))
        for codigo, nn, decl, ents, cargo, entidad, ultima in cur.fetchall():
            p = candidatos[nn]
            if not p.get("rastro") or decl > p["rastro"]["declaraciones"]:
                p["rastro"] = {"codigo": codigo, "declaraciones": decl, "entidades": ents, "cargo": titulo(cargo), "entidad": titulo(entidad), "ultima": ultima}
        print("con declaración jurada:", sum(1 for p in personas if p.get("rastro")), flush=True)

        # Visitas recibidas en el Congreso: por año y por organización (nunca quién visitó).
        cur.execute("""SELECT funcionario_nombre, extract(year FROM fecha_visita)::int, count(*)::int
                         FROM visitas_entidades WHERE entidad_visitada = 'CONGRESO DE LA REPUBLICA'
                          AND (funcionario_cargo ILIKE '%%CONGRESISTA%%' OR funcionario_cargo ILIKE '%%SENADOR%%' OR funcionario_cargo ILIKE '%%DIPUTADO%%')
                        GROUP BY 1, 2""")
        visitas_anio = cur.fetchall()
        cur.execute("""SELECT funcionario_nombre, entidad_visitante, count(*)::int, min(fecha_visita)::text, max(fecha_visita)::text
                         FROM visitas_entidades WHERE entidad_visitada = 'CONGRESO DE LA REPUBLICA'
                          AND (funcionario_cargo ILIKE '%%CONGRESISTA%%' OR funcionario_cargo ILIKE '%%SENADOR%%' OR funcionario_cargo ILIKE '%%DIPUTADO%%')
                          AND tipo_entidad_visitante IN ('privada', 'publica')
                          AND entidad_visitante IS NOT NULL AND btrim(entidad_visitante) <> ''
                        GROUP BY 1, 2""")
        visitas_org = cur.fetchall()
    print("filas de visitas:", len(visitas_anio), len(visitas_org), flush=True)

    # 4. Visitas → personas que estuvieron en el Congreso desde 2020.
    recientes = [p for p in personas if any(x["periodo"] in ("2016-2021", "2021-2026") or x["periodo"].startswith("2026") for x in p["pasos"])]

    def persona_de_visitado(nombre: str) -> dict | None:
        ap, _, no = (nombre or "").partition(",")
        t = [w for w in fichas_tokens(f"{no} {ap}")]
        completos = {w for w in t if len(w) > 1}
        hallados = [p for p in recientes if completos <= p["tokens"] and set(fichas_tokens(ap)) <= p["tokens"] and len(completos) >= 3]
        return hallados[0] if len(hallados) == 1 else None

    cache_visitado: dict[str, dict | None] = {}
    for nombre, anio, n in visitas_anio:
        p = cache_visitado.setdefault(nombre, persona_de_visitado(nombre))
        if p is not None:
            v = p.setdefault("visitas", {"total": 0, "anios": Counter(), "orgs": Counter(), "desde": None, "hasta": None})
            v["total"] += n
            v["anios"][anio] += n
    NATURAL = re.compile(r"^(PERSONA NATURAL|NINGUNA|NINGUNO|PARTICULAR|INDEPENDIENTE|NO REGISTRA|SIN ENTIDAD|SIN INSTITUCION|SIN INSTITUCIÓN|SI|NO|S/E|S/N|OTROS?|-+|\.+|NA|N/A)$")
    for nombre, org, n, desde, hasta in visitas_org:
        p = cache_visitado.get(nombre)
        if p is None or "visitas" not in p:
            continue
        v = p["visitas"]
        v["desde"] = min(filter(None, [v["desde"], desde]))
        v["hasta"] = max(filter(None, [v["hasta"], hasta]))
        o = " ".join(str(org).split()).upper()
        if not NATURAL.match(o) and len(o) > 3 and not re.search(r"\d{8}", o):
            v["orgs"][o] += n
    print("con visitas:", sum(1 for p in personas if p.get("visitas")), flush=True)

    # 5. Proyectos de ley por autor del portal (id) → persona del periodo.
    detalle = {}
    for clave, d in proyectos_crudo.items():
        if not isinstance(d, dict) or "proyectos" not in d:
            continue
        detalle[clave] = {p["num"]: p for p in d["proyectos"]}
        periodo = {"2021-C": "2021-2026", "2026-S": "2026-2031-senado", "2026-D": "2026-2031-diputados"}[clave]
        del_periodo = [p for p in personas if any(x["periodo"] == periodo for x in p["pasos"])]
        for a in d["autores"]:
            ap, _, no = a["nombre"].partition(",")
            t, apt = set(fichas_tokens(f"{no} {ap}")), set(fichas_tokens(ap))
            prim = (fichas_tokens(no) or [""])[0]
            hallados = [p for p in del_periodo if coincide(t, p["tokens"], apt, prim)]
            if not hallados:
                # El portal de proyectos y el de congresistas escriben distinto algunos nombres («Roland» y «Ronald»,
                # «Echaíz de Núñez Izaga»): dos apellidos en común y el mismo primer nombre, o los mismos apellidos y
                # nadie más en el periodo con ellos.
                hallados = [p for p in del_periodo if len(apt & p["tokens"]) >= 2 and prim in p["tokens"]] or [p for p in del_periodo if apt <= p["tokens"] and len(apt) >= 2]
            if len(hallados) != 1:
                print("  autor sin persona:", clave, a["nombre"], len(hallados))
                continue
            firmas = d["firmas"].get(str(a["id"])) or {}
            hallados[0].setdefault("proyectos", []).append({"clave": clave, "periodo": periodo, "firmas": firmas})

    # 5b. La asistencia y los votos del Pleno 2026-2031 (votos_2026.py): por apellidos (y el primer nombre, si el acta lo
    # trae), sólo si el empate es único dentro de su cámara.
    pleno_crudo = DATOS / "votos_2026.json"
    actas = json.loads(pleno_crudo.read_text(encoding="utf-8"))["actas"] if pleno_crudo.exists() else []
    camara_de = {"senado": "2026-2031-senado", "diputados": "2026-2031-diputados"}
    cache_pleno: dict[tuple, dict | None] = {}

    def persona_del_pleno(camara: str, nombre: str) -> dict | None:
        clave = (camara, nombre)
        if clave in cache_pleno:
            return cache_pleno[clave]
        ap, _, no = nombre.partition(",")
        ap_t = fichas_tokens(ap)
        no_t = fichas_tokens(no)
        del_camara = [q for q in personas if any(x["periodo"] == camara_de[camara] for x in q["pasos"])]

        def tiene(q, w):  # la palabra, o su comienzo si el acta la cortó
            return w in q["tokens"] or (len(w) >= 3 and any(t.startswith(w) for t in q["tokens"]))

        hallados = [q for q in del_camara if ap_t and all(tiene(q, w) for w in ap_t) and (not no_t or tiene(q, no_t[0]))]
        cache_pleno[clave] = hallados[0] if len(hallados) == 1 else None
        return cache_pleno[clave]

    pendientes = {c: sum(1 for a in actas if a["camara"] == c and a["pendiente"]) for c in camara_de}
    # El puente: la asistencia trae grupo, apellidos y nombre; con ella se reconoce a quien en una votación sólo sale con
    # su grupo y sus apellidos (dos diputados pueden compartir apellidos, no grupo y apellidos).
    puente: dict[tuple, dict] = {}
    for a in actas:
        for x in a["asistencia"]:
            q = persona_del_pleno(a["camara"], x["nombre"])
            if q is not None:
                puente[(a["camara"], x["grupo"], " ".join(fichas_tokens(x["nombre"].partition(",")[0])))] = q
    for a in actas:
        if a["pendiente"]:
            continue
        for x in a["asistencia"]:
            q = persona_del_pleno(a["camara"], x["nombre"])
            if q is not None:
                pl = q.setdefault("pleno", {"camara": a["camara"], "sesiones": [], "votos": []})
                if not any(z["fecha"] == a["fecha"] for z in pl["sesiones"]):
                    pl["sesiones"].append({"fecha": a["fecha"], "estado": x["estado"], "acta": a["url"]})
        for n, v in enumerate(a["votaciones"]):
            for x in v["votos"]:
                q = puente.get((a["camara"], x["grupo"], " ".join(fichas_tokens(x["apellidos"].partition(",")[0])))) or persona_del_pleno(a["camara"], x["apellidos"])
                if q is not None and x.get("voto"):
                    pl = q.setdefault("pleno", {"camara": a["camara"], "sesiones": [], "votos": []})
                    pl["votos"].append({"fecha": a["fecha"], "asunto": v["asunto"], "voto": x["voto"], "resultado": v["resultado"],
                                        "cuadra": v.get("cuadra", False), "acta": a["url"], "orden": n})
    print("con datos del Pleno 2026:", sum(1 for q in personas if q.get("pleno")), "actas leídas:", sum(1 for a in actas if not a["pendiente"]), flush=True)

    # 6. Votos nominales de las leyes forestales y mineras (2021-2026).
    del_2021 = [p for p in personas if any(x["periodo"] == "2021-2026" for x in p["pasos"])]
    for ley in votaciones["leyes"]:
        for v in ley["votaciones"]:
            for x in v.get("votos") or []:
                t = set(fichas_tokens(x["congresista"]))
                hallados = [p for p in del_2021 if t <= p["tokens"] and len(t) >= 2]
                if len(hallados) == 1:
                    hallados[0].setdefault("votaciones", []).append({
                        "ley": ley["ley"], "titulo": ley["titulo"], "publicada": ley.get("publicada"), "fecha": v["fecha"], "etapa": v.get("etapa"),
                        "voto": x["voto"], "acta": (v.get("fuente") or {}).get("url"), "urlLey": ley.get("url_ley"),
                    })

    # 7. Las salidas.
    ESTADO_LEY = re.compile(r"PUBLICAD", re.I)
    usados: Counter = Counter()
    indice, fichas = [], defaultdict(dict)
    for p in personas:
        nombre = f"{p['nombres']} {p['apellidos']}".strip()
        base_id = slug(nombre)
        usados[base_id] += 1
        pid = base_id if usados[base_id] == 1 else f"{base_id}-{usados[base_id]}"
        periodos = []
        for x in p["pasos"]:
            pp = next(q for q in PERIODOS if q["clave"] == x["periodo"])
            periodos.append({k: v for k, v in {
                "clave": x["periodo"], "nombre": pp["nombre"], "camara": pp["camara"], "partido": x.get("partido") or None,
                "bancada": x.get("bancada") or None, "distrito": x.get("distrito") or None, "votos": x.get("votos"),
                "inicio": x.get("inicio"), "termino": x.get("termino"), "condicion": x.get("condicion") or None,
                "oficial": x.get("oficial"), "web": x.get("web"),
            }.items() if v not in (None, "")})
        # JNE: candidaturas y cruces por partido (por documento, que no sale).
        cands, cruces = [], []
        if p.get("doc"):
            for _, nom, anio, cargo, partido, region, provincia, distrito, resultado in sorted(por_doc[p["doc"]], key=lambda r: -int(r[2])):
                cands.append({"anio": int(anio), "cargo": titulo(cargo), "partido": titulo(partido), "resultado": resultado,
                              "lugar": ", ".join(titulo(z) for z in (distrito, provincia, region) if z) or None})
            for (org, _nom, sen, sev, emp_n, emp_monto, emp_gob_n, emp_gob_monto, ord_ent, ord_monto, ord_gob_monto, fam, sanc, ap_n, ap_monto, gano) in senales.get(p["doc"], []):
                cruces.append({"partido": org, "senales": list(sen or []), "sev": sev, "empresas": emp_n, "empresasMonto": emp_monto,
                               "empresasGobierno": emp_gob_n, "empresasGobiernoMonto": emp_gob_monto, "ordenesEntidades": ord_ent,
                               "ordenesMonto": ord_monto, "ordenesGobiernoMonto": ord_gob_monto, "familiares": fam, "sanciones": sanc,
                               "aportes": ap_n, "aportesMonto": ap_monto, "gano": gano})
            cruces.sort(key=lambda z: (-z["sev"], -len(z["senales"])))
        # Proyectos.
        proys = []
        for pr in p.get("proyectos", []):
            cam = pr["clave"].split("-")[1]
            det = detalle[pr["clave"]]
            autor = [det[n] for n in pr["firmas"].get("1", []) if n in det]
            lista = sorted(({"num": d["num"], "codigo": d["codigo"], "estado": estado_corto(d["estado"]), "fecha": d["fecha"], "titulo": d["titulo"],
                             "url": SPLEY[cam].format(d["num"])} for d in autor), key=lambda z: z["fecha"], reverse=True)
            proys.append({"periodo": pr["periodo"], "autor": len(pr["firmas"].get("1", [])), "coautor": len(pr["firmas"].get("2", [])),
                          "adherente": len(pr["firmas"].get("3", [])), "leyes": sum(1 for d in autor if ESTADO_LEY.search(d["estado"] or "")),
                          "estados": Counter(estado_corto(d["estado"]) for d in autor).most_common(8), "lista": lista})
        v = p.get("visitas")
        visitas = None
        if v:
            visitas = {"total": v["total"], "desde": v["desde"], "hasta": v["hasta"], "anios": [{"anio": a, "n": n} for a, n in sorted(v["anios"].items())],
                       "organizaciones": [{"nombre": o, "n": n} for o, n in v["orgs"].most_common(30)]}
        ficha = {
            "id": pid, "nombre": nombre, "nombres": p["nombres"], "apellidos": p["apellidos"], "foto": p["foto"], "periodos": periodos,
            "candidaturas": cands, "cruces": cruces, "empate": p.get("empate"), "rastro": p.get("rastro"), "visitas": visitas,
            "proyectos": proys, "votaciones": sorted(p.get("votaciones", []), key=lambda z: z["fecha"]),
            "pleno": ({**p["pleno"], "sesiones": sorted(p["pleno"]["sesiones"], key=lambda z: z["fecha"]),
                       "votos": sorted(p["pleno"]["votos"], key=lambda z: (z["fecha"], z["orden"]), reverse=True),
                       "pendientes": pendientes.get(p["pleno"]["camara"], 0)} if p.get("pleno") else None),
            "empresas": sorted(empresas.get(p.get("doc"), []), key=lambda z: -z["vendido"])[:40] if p.get("doc") else [],
            "aportes": sorted(aportes.get(p.get("doc"), []), key=lambda z: z["fecha"] or "", reverse=True)[:60] if p.get("doc") else [],
            "ordenes": sorted(ordenes.get(p.get("doc"), []), key=lambda z: -z["monto"])[:40] if p.get("doc") else [],
        }
        fichas[parte(pid)][pid] = ficha
        ultimo = periodos[0]
        indice.append({
            "id": pid, "nombre": nombre, "apellidos": p["apellidos"], "foto": p["foto"],
            "p": [{k: q.get(k) for k in ("clave", "partido", "bancada", "distrito", "votos") if q.get(k) is not None} for q in periodos],
            "sev": max([z["sev"] for z in cruces], default=0), "senales": sorted({s for z in cruces for s in z["senales"]}),
            "empresas": len(empresas.get(p.get("doc"), [])) if p.get("doc") else 0,
            "proyectos": sum(z["autor"] for z in proys), "leyes": sum(z["leyes"] for z in proys),
            "visitas": visitas["total"] if visitas else 0, "dj": bool(p.get("rastro")),
            "orden": norm(p["apellidos"]) + " " + norm(p["nombres"]), "ultimo": ultimo["clave"],
        })
    indice.sort(key=lambda z: z["orden"])
    # Los periodos con sus cifras.
    periodos_salida = []
    for pp in PERIODOS:
        de = [z for z in indice if any(q["clave"] == pp["clave"] for q in z["p"])]
        partidos = Counter(next(q.get("partido") or q.get("bancada") for q in z["p"] if q["clave"] == pp["clave"]) or "Sin dato" for z in de)
        periodos_salida.append({**{k: pp[k] for k in ("clave", "nombre", "camara", "anios")}, "personas": len(de),
                                "repiten": sum(1 for z in de if len({q["clave"].split("-")[0] for q in z["p"]}) > 1),
                                "partidos": [{"nombre": k, "n": n} for k, n in partidos.most_common()]})
    PUBLICO.mkdir(parents=True, exist_ok=True)
    (PUBLICO / "fichas").mkdir(exist_ok=True)
    salida = {
        "consultado": dt.date.today().isoformat(),
        "fuentes": [
            {"nombre": "Congreso de la República, congresistas por periodo (2000-2026)", "url": "https://www3.congreso.gob.pe/pleno/congresistas/"},
            {"nombre": "Senado de la República (2026-2031)", "url": "https://senado.congreso.gob.pe/"},
            {"nombre": "Cámara de Diputados (2026-2031)", "url": "https://diputados.congreso.gob.pe/"},
            {"nombre": "Congreso de la República, proyectos de ley (2021 en adelante)", "url": "https://wb2server.congreso.gob.pe/spley-portal/"},
            {"nombre": "Congreso de la República, registro de visitas (desde 2020)", "url": "https://wb2server.congreso.gob.pe/regvisitastransparencia/"},
            {"nombre": "Jurado Nacional de Elecciones, candidaturas 2014-2026 (cargadas en Vigía)", "url": "https://plataformaelectoral.jne.gob.pe/"},
            {"nombre": "Contraloría, declaraciones juradas de intereses (cargadas en Vigía)", "url": "https://appdji.contraloria.gob.pe/djic/"},
        ],
        "periodos": periodos_salida,
        "totales": {"personas": len(indice), "pasos": len(pasos), "repiten": sum(1 for z in indice if len(z["p"]) > 1),
                    "conCruces": sum(1 for z in indice if z["senales"]), "conDeclaracion": sum(1 for z in indice if z["dj"]),
                    "proyectos": {k: len(d.get("proyectos", [])) for k, d in proyectos_crudo.items() if isinstance(d, dict)},
                    "visitas": sum(z["visitas"] for z in indice)},
        "personas": indice,
    }
    (PUBLICO / "indice.json").write_text(json.dumps(salida, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for k in range(PARTES):
        (PUBLICO / "fichas" / f"{k:02d}.json").write_text(json.dumps(fichas.get(k, {}), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("listo:", len(indice), "personas;", salida["totales"], flush=True)


if __name__ == "__main__":
    main()
