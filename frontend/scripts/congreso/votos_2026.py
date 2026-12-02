"""
La asistencia y los votos nominales del Pleno del Senado y de la Cámara de Diputados 2026-2031 (2026-12-02; el usuario:
«¿por qué no salen SUS VOTOS?»). Paso 2b → frontend/data/congreso/votos_2026.json; fichas.py lo junta en cada ficha.

Fuente: las actas «Asistencia y votación» en PDF que cada cámara sube a la biblioteca de medios de su web (WordPress;
su robots.txt no prohíbe nada). Se leen sólo las que traen texto: las PROVISIONAL. Las firmadas («_vb») son escaneos y
piden OCR; quedan para después (si una sesión sólo tiene la firmada, se cuenta como pendiente).

Cómo se lee una votación: la tabla tiene dos mitades (N.°, grupo, apellidos y tres columnas SI, NO, ABST.). La marca del
voto es un carácter de la fuente Wingdings 2 (se extrae como «P») bajo una de las tres columnas; un ausente o con
licencia lleva su código (AUS, LO, LE, LP, L) en lugar de la marca. La marca de agua «COPIA INFORMATIVA» es Helvetica y se
descarta. Cada votación se comprueba contra su «RESULTADO DE LA VOTACIÓN».

    python frontend/scripts/congreso/votos_2026.py
"""
import datetime as dt
import json
import re
import time
from collections import Counter
from pathlib import Path

import pdfplumber
import requests

RAIZ = Path(__file__).resolve().parents[2]
SALIDA = RAIZ / "data" / "congreso" / "votos_2026.json"
CACHE = RAIZ / "data" / "congreso" / "actas"
CACHE.mkdir(parents=True, exist_ok=True)
SITIOS = {"senado": "https://senado.congreso.gob.pe", "diputados": "https://diputados.congreso.gob.pe"}
s = requests.Session()
s.headers["User-Agent"] = "Gobserva/1.0 (+https://gobserva.cloud; datos abiertos)"
PAUSA = 1.5
MESES = {m: i + 1 for i, m in enumerate(["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"])}
MESES["setiembre"] = 9
ESTADOS = {"PRE", "AUS", "LO", "LE", "LP", "L", "LS", "SUS", "F", "CEI"}


def pedir(url: str, **kw) -> requests.Response:
    for intento in range(4):
        try:
            r = s.get(url, timeout=90, **kw)
            if r.status_code < 500:
                return r
        except requests.RequestException:
            pass
        time.sleep(5 * (intento + 1))
    raise SystemExit(f"no respondió: {url}")


def medios(camara: str) -> list[dict]:
    """Los PDF de asistencia y votación de la biblioteca de medios de una cámara."""
    vistos: dict[int, dict] = {}
    for termino in ("votaci", "asistencia"):
        pagina = 1
        while True:
            r = pedir(f"{SITIOS[camara]}/wp-json/wp/v2/media", params={"search": termino, "per_page": 100, "page": pagina, "_fields": "id,date,title,source_url,mime_type"})
            if r.status_code != 200:
                break
            datos = r.json()
            for x in datos:
                if x.get("mime_type") == "application/pdf" and re.search(r"asisten|votaci", x["source_url"], re.I):
                    vistos[x["id"]] = {"id": x["id"], "subido": x["date"][:10], "titulo": x["title"]["rendered"], "url": x["source_url"]}
            if len(datos) < 100:
                break
            pagina += 1
            time.sleep(PAUSA)
        time.sleep(PAUSA)
    return sorted(vistos.values(), key=lambda x: x["subido"])


def fecha_de(texto: str) -> str | None:
    m = re.search(r"Sesi[oó]n del:?\s*(\d{1,2}) de (\w+) de (\d{4})", texto, re.I)
    if m and m.group(2).lower() in MESES:
        return f"{m.group(3)}-{MESES[m.group(2).lower()]:02d}-{int(m.group(1)):02d}"
    m = re.search(r"Fecha:\s*(\d{2})/(\d{2})/(\d{4})", texto)
    return f"{m.group(3)}-{m.group(2)}-{m.group(1)}" if m else None


def sin_marca_de_agua(pagina):
    """Sin la marca de agua «COPIA INFORMATIVA», que va en vertical (en la hoja de asistencia el texto también es Helvetica)."""
    return pagina.filter(lambda o: o.get("object_type") != "char" or (o.get("upright", True) and (o.get("size") or 0) < 20))


def asistencia(pagina) -> list[dict]:
    """La hoja de asistencia: celdas «GRUPO APELLIDOS, NOMBRES ESTADO», tres por línea."""
    salida = []
    for linea in (sin_marca_de_agua(pagina).extract_text(x_tolerance=1.5) or "").splitlines():
        celda: list[str] = []
        for t in linea.split():
            if t in ESTADOS and len(celda) >= 2:
                nombre = " ".join(celda[1:])
                salida.append({"grupo": celda[0], "nombre": nombre, "estado": t})
                celda = []
            else:
                celda.append(t)
    return salida


def votacion(pagina) -> dict | None:
    """Una página de votación nominal: el asunto, las filas y el resultado."""
    p = sin_marca_de_agua(pagina)
    ws = p.extract_words(x_tolerance=1.2, extra_attrs=["fontname"])
    cab = [w for w in ws if w["text"] in ("SI", "NO", "ABST.")]
    if len(cab) < 3:
        return None
    tope = min(w["top"] for w in cab)
    columnas = sorted(((w["x0"] + w["x1"]) / 2, w["text"]) for w in cab if abs(w["top"] - tope) < 3)
    mitades = [columnas[i:i + 3] for i in range(0, len(columnas), 3)]
    asunto_ws = [w for w in ws if w["top"] < tope - 2]
    texto_arriba = " ".join(w["text"] for w in sorted(asunto_ws, key=lambda w: (round(w["top"]), w["x0"])))
    m = re.search(r"ASUNTO:\s*(.*)$", texto_arriba)
    asunto = " ".join(m.group(1).split()) if m else None
    fin = min([w["top"] for w in ws if w["text"] in ("Leyenda:", "RESULTADO")] + [p.height])
    # Cada fila se ancla en su número (columna «N.°»): el número, los apellidos y la marca no van a la misma altura exacta.
    numeros = sorted(w["x0"] for w in ws if w["text"].startswith("N.") and abs(w["top"] - tope) < 14)
    votos = []
    for k, cols in enumerate(mitades):
        x_si = cols[0][0]
        desde = (mitades[k - 1][-1][0] + 12) if k else 0
        hasta = (mitades[k + 1][0][0] - 190) if k + 1 < len(mitades) else p.width
        x_n = numeros[k] if k < len(numeros) else desde
        anclas = [w for w in ws if w["text"].isdigit() and abs(w["x0"] - x_n) < 14 and tope + 5 < w["top"] < fin - 1]
        for a in anclas:
            celda = sorted((w for w in ws if desde <= w["x0"] < hasta and abs(w["top"] - a["top"]) < 4.5 and w is not a), key=lambda w: w["x0"])
            celda = [a] + celda
            nombre_ws = [w for w in celda[1:] if w["x1"] < x_si - 9]
            marca_ws = [w for w in celda[1:] if w["x1"] >= x_si - 9]
            if len(nombre_ws) < 2:
                continue
            voto = None
            for w in marca_ws:
                if "Wingdings" in w["fontname"] and w["text"] in ("P", "Ü", "ü", "ý"):
                    centro = (w["x0"] + w["x1"]) / 2
                    voto = min(cols, key=lambda c: abs(c[0] - centro))[1]
            if voto is None:
                codigo = "".join(w["text"] for w in marca_ws).strip()
                voto = codigo or None
            votos.append({"n": int(celda[0]["text"]), "grupo": nombre_ws[0]["text"], "apellidos": " ".join(w["text"] for w in nombre_ws[1:]), "voto": voto})
    texto = p.extract_text() or ""
    resultado = {}
    for k, patron in (("si", r"\bSI\s+(\d+)"), ("no", r"\bNO\s+(\d+)"), ("abst", r"ABSTENCIONES\s+(\d+)")):
        m2 = re.search(r"RESULTADO DE LA VOTACI[OÓ]N[\s\S]*?" + patron, texto)
        if m2:
            resultado[k] = int(m2.group(1))
    return {"asunto": asunto, "votos": votos, "resultado": resultado}


VOTOS_B = {"SI": "SI", "NO": "NO", "ABST": "ABST.", "ABST.": "ABST.", "AUS": "AUS", "LP": "LP", "LE": "LE", "LO": "LO", "LV": "LV", "L": "L", "SUS": "SUS",
           "SINRESP": "SIN RESP.", "SinRes": "SIN RESP.", "S/R": "SIN RESP.", "SR": "SIN RESP.", "Abst.": "ABST.", "Abst": "ABST.",
           "Si": "SI", "No": "NO", "***": "PRESIDE"}


def votacion_electronica(pagina) -> dict | None:
    """El reporte del sistema de votación («VOTACIÓN: Fecha… Asunto…»): celdas «GRUPO APELLIDOS, NOMBRES VOTO» y el
    resultado («A FAVOR (SI) 118», «EN CONTRA (NO) 0», «ABSTENCIÓN 1»)."""
    texto = sin_marca_de_agua(pagina).extract_text(x_tolerance=1.5) or ""
    lineas = texto.splitlines()
    try:
        i = next(k for k, x in enumerate(lineas) if x.strip().startswith("Asunto"))
    except StopIteration:
        return None
    asunto, votos, k = [], [], i + 1
    # El asunto: hasta la primera línea con una celda («GRUPO APELLIDOS, NOMBRES VOTO»).
    while k < len(lineas) and not re.search(r",\s*\S+.*\s(SI|NO|ABST\.?|AUS|LP|LE|LO)\b", lineas[k]):
        if len(lineas[k].strip()) > 1:
            asunto.append(re.sub(r"\s+[A-Z]$", "", lineas[k].strip()))
        k += 1
    for linea in lineas[k:]:
        if linea.startswith("Resultado de Grupo"):
            break
        celda: list[str] = []
        for t in linea.split():
            if t in VOTOS_B and len(celda) >= 2:
                votos.append({"grupo": celda[0], "apellidos": " ".join(celda[1:]), "voto": VOTOS_B[t]})
                celda = []
            elif t in ("+++", "---"):
                continue  # la marca que repite el voto («SI +++», «NO ---»), desde septiembre de 2026
            elif len(t) == 1 and not celda:
                continue  # una letra suelta del rótulo vertical del margen
            else:
                celda.append(t)
    resultado = {}
    for clave, patron in (("si", r"A FAVOR \(SI\)\s+(\d+)"), ("no", r"EN CONTRA \(NO\)\s+(\d+)"), ("abst", r"ABSTENCI[OÓ]N\s+(\d+)")):
        m = re.search(patron, texto)
        if m:
            resultado[clave] = int(m.group(1))
    return {"asunto": " ".join(" ".join(asunto).split()) or None, "votos": votos, "resultado": resultado}


def leer(ruta: Path) -> dict:
    with pdfplumber.open(ruta) as pdf:
        todo = "\n".join((pg.extract_text() or "") for pg in pdf.pages[:2])
        fecha = fecha_de(todo)
        asis, votaciones = [], []
        for pg in pdf.pages:
            t = pg.extract_text() or ""
            if re.search(r"VOTACI[OÓ]N:\s*Fecha", t):
                v = votacion_electronica(pg)
                if v and v["votos"]:
                    votaciones.append(v)
            elif re.search(r"VOTACI[OÓ]N\s+NOMINAL", t):
                v = votacion(pg)
                if not v:
                    continue
                previa = votaciones[-1] if votaciones else None
                # La misma votación sigue en la página siguiente (mismo asunto, sin resultado todavía en la anterior).
                if previa and previa["asunto"] == v["asunto"] and not previa["resultado"]:
                    previa["votos"] += v["votos"]
                    previa["resultado"] = v["resultado"] or previa["resultado"]
                else:
                    votaciones.append(v)
            elif re.search(r"ASISTENCIA:\s*Fecha", t) and not asis:
                # La primera llamada de asistencia de la sesión (puede haber otra más tarde).
                asis += asistencia(pg)
        for v in votaciones:
            if v["votos"] and "n" in v["votos"][0]:
                vistos = {}
                for x in v["votos"]:
                    vistos[x["n"]] = x
                v["votos"] = sorted(vistos.values(), key=lambda x: x["n"])
            cuenta = Counter(x["voto"] for x in v["votos"])
            v["cuadra"] = bool(v["resultado"]) and cuenta.get("SI", 0) == v["resultado"].get("si") and cuenta.get("NO", 0) == v["resultado"].get("no") and cuenta.get("ABST.", 0) == v["resultado"].get("abst", 0)
        return {"fecha": fecha, "asistencia": asis, "votaciones": votaciones}


def main() -> None:
    actas = []
    for camara in SITIOS:
        lista = medios(camara)
        print(camara, len(lista), "PDF", flush=True)
        por_fecha: dict[str, list] = {}
        for x in lista:
            nombre = re.sub(r"[^\w.-]+", "_", x["url"].rsplit("/", 1)[-1])
            ruta = CACHE / f"{camara}-{nombre}"
            if not ruta.exists():
                r = pedir(x["url"])
                if r.status_code != 200 or not r.content.startswith(b"%PDF"):
                    continue
                ruta.write_bytes(r.content)
                time.sleep(PAUSA)
            try:
                d = leer(ruta)
            except Exception as e:  # un PDF roto no detiene el resto
                print("  no se pudo leer", nombre, e)
                continue
            # Un acta de la otra cámara (o de una sesión conjunta) subida a esta web: por el tamaño de sus listas.
            tam = max([len(d["asistencia"])] + [len(v["votos"]) for v in d["votaciones"]])
            if (camara == "senado" and tam > 75) or (camara == "diputados" and 0 < tam < 90):
                print("  no es de esta cámara:", camara, d["fecha"], tam, nombre, flush=True)
                continue
            con_texto = bool(d["asistencia"] or d["votaciones"])
            if not d["fecha"]:
                # Un escaneo no tiene texto: la fecha, del nombre del archivo («…_17_11_2026_vb», «…-20260813_vb», «27-7-2026»).
                nombre_t = x["url"].rsplit("/", 1)[-1] + " " + x["titulo"]
                m = re.search(r"(20\d{2})(\d{2})(\d{2})", nombre_t)
                m2 = re.search(r"(\d{1,2})[_-](\d{1,2})[_-](20\d{2})", nombre_t)
                if m:
                    d["fecha"] = f"{m.group(1)}-{m.group(2)}-{m.group(3)}"
                elif m2:
                    d["fecha"] = f"{m2.group(3)}-{int(m2.group(2)):02d}-{int(m2.group(1)):02d}"
            d.update({"camara": camara, "url": x["url"], "titulo": x["titulo"], "texto": con_texto})
            if d["fecha"]:
                por_fecha.setdefault(d["fecha"], []).append(d)
            print(" ", camara, d["fecha"], "asistencia", len(d["asistencia"]), "votaciones", len(d["votaciones"]),
                  "cuadran", sum(v["cuadra"] for v in d["votaciones"]), "texto" if con_texto else "escaneo", flush=True)
        # Por sesión, la versión con más votaciones leídas (la provisional con texto); si sólo hay escaneo, pendiente.
        for fecha, ds in sorted(por_fecha.items()):
            mejor = max(ds, key=lambda d: (len(d["votaciones"]), len(d["asistencia"])))
            if not mejor["texto"]:
                actas.append({"camara": camara, "fecha": fecha, "url": mejor["url"], "pendiente": True, "asistencia": [], "votaciones": []})
                continue
            actas.append({k: mejor[k] for k in ("camara", "fecha", "url", "asistencia", "votaciones")} | {"pendiente": False})
    SALIDA.write_text(json.dumps({"consultado": dt.date.today().isoformat(), "actas": actas}, ensure_ascii=False), encoding="utf-8")
    print("listo:", len(actas), "sesiones;", sum(len(a["votaciones"]) for a in actas), "votaciones;",
          sum(1 for a in actas if a["pendiente"]), "pendientes (escaneo)", flush=True)


if __name__ == "__main__":
    main()
