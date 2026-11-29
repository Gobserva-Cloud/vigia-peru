"""
Los permisos de pesca que PRODUCE dio a los barcos de bandera extranjera que pescaron dentro de las 200 millas
→ frontend/data/naturaleza/mar_permisos.json (Gobserva Naturaleza).

Un barco extranjero necesita un permiso de pesca del Ministerio de la Producción para pescar en aguas peruanas. La
Dirección General de Pesca para Consumo Humano Directo e Indirecto (DGPCHDI) lo otorga y lo renueva por resolución
directoral, y cada resolución se publica en la Plataforma del Estado Peruano (gob.pe). Este script busca ahí, por el
nombre de cada barco, sus resoluciones, abre cada una y guarda sólo lo que dice del barco: el número, la fecha, qué
resuelve (otorga, renueva, no procede), la matrícula, el recurso y el plazo, con su enlace.

Privacidad: la resolución nombra a la empresa y a su representante. Aquí no se guarda ninguno de los dos: sólo la nave.

Sin apuro y dentro de lo que el sitio permite a los robots: sólo la primera página de cada búsqueda (su robots.txt no
deja paginar con `sheet`), un pedido cada 3 segundos y cada resolución se guarda en disco para no pedirla dos veces.

    python frontend/scripts/naturaleza/mar_permisos.py
"""
import hashlib
import html
import json
import os
import re
import sys
import tempfile
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import escribir, espacios, hoy, pedir, sin_tildes  # noqa: E402

BASE = "https://www.gob.pe"
DATOS = Path(__file__).resolve().parents[2] / "data" / "naturaleza"
CACHE = Path(os.environ.get("PERMISOS_CACHE") or Path(tempfile.gettempdir()) / "gobserva-naturaleza-produce")
MESES = {"enero": 1, "febrero": 2, "marzo": 3, "abril": 4, "mayo": 5, "junio": 6, "julio": 7, "agosto": 8, "setiembre": 9,
         "septiembre": 9, "octubre": 10, "noviembre": 11, "diciembre": 12}
# Cuántas resoluciones se abren por barco, de la más reciente a la más antigua.
POR_BARCO = 14
_ultimo = 0.0


def con_calma(url: str, params: dict | None = None) -> str:
    """Un pedido cada 3 segundos; las páginas de resoluciones se guardan en disco."""
    global _ultimo
    clave = hashlib.sha1((url + json.dumps(params or {}, sort_keys=True)).encode()).hexdigest()
    archivo = CACHE / clave
    if params is None and archivo.exists():
        return archivo.read_text(encoding="utf-8")
    falta = 3.0 - (time.time() - _ultimo)
    if falta > 0:
        time.sleep(falta)
    try:
        texto = pedir(url, params=params, timeout=60).text
    finally:
        _ultimo = time.time()
    if params is None:
        CACHE.mkdir(parents=True, exist_ok=True)
        archivo.write_text(texto, encoding="utf-8")
    return texto


def clave_nombre(nombre: str) -> str:
    """El nombre del barco para comparar: sin «B/P», sin tildes, sin signos."""
    t = sin_tildes(nombre).upper()
    t = re.sub(r"^\s*(B\s*/\s*P|BP|E\s*/\s*P|F\s*/\s*V|FV)\s+", "", t)
    return re.sub(r"[^A-Z0-9]+", " ", t).strip()


def fecha(dia: str, mes: str, anio: str) -> str | None:
    m = MESES.get(sin_tildes(mes).lower())
    return f"{int(anio):04d}-{m:02d}-{int(dia):02d}" if m else None


def leer_resolucion(ruta: str) -> dict | None:
    """Lo que la página de una resolución dice del barco. Nada de la empresa ni de su representante."""
    pagina = con_calma(BASE + ruta)
    cuerpo = re.sub(r"<script.*?</script>|<style.*?</style>", "", pagina, flags=re.S)
    texto = espacios(html.unescape(re.sub(r"<[^>]+>", " ", cuerpo)))
    corte = texto.find("Resolución Directoral N°", texto.find("denominad"))
    resumen = texto[: corte if corte > 0 else len(texto)]
    m = re.search(r"denominad[ao]s?\s+[\"“«]?(.+?)[\"”»]?\s*,?\s+con\s+matr[ií]cula\s+(?:N[°º.]*\s*)?([A-Z0-9][A-Z0-9\-]+)", resumen)
    if not m:
        return None
    inicio = max(resumen.rfind(". ", 0, m.start()) + 2, 0)
    frase = resumen[inicio:]
    plano = sin_tildes(frase).lower()
    if re.search(r"improcedente|deneg|infundad|en abandono|desistimiento|inadmisible", plano):
        tipo = "no procede"
    elif re.search(r"caducidad|dejar sin efecto|cancel|extinci", plano):
        tipo = "termina"
    elif "renov" in plano:
        tipo = "renueva"
    elif re.search(r"^\s*otorgar|otorgar .* permiso de pesca", plano):
        tipo = "otorga"
    else:
        tipo = "otra"
    plazo = re.search(r"del\s+(\d{1,2})\s+de\s+(\w+)(?:\s+de\s+(\d{4}))?\s+al\s+(\d{1,2})\s+de\s+(\w+)\s+de\s+(\d{4})", frase)
    desde = hasta = None
    if plazo:
        hasta = fecha(plazo.group(4), plazo.group(5), plazo.group(6))
        desde = fecha(plazo.group(1), plazo.group(2), plazo.group(3) or plazo.group(6))
        if desde and hasta and desde > hasta:  # «del 21 de diciembre al 21 de enero de 2026»
            desde = f"{int(desde[:4]) - 1}{desde[4:]}"
    recurso = re.search(r"recurso\s+([a-záéíóúñ]+)", frase)
    return {"barco": espacios(m.group(1)), "matricula": m.group(2), "tipo": tipo, "desde": desde, "hasta": hasta,
            "recurso": recurso.group(1).lower() if recurso else None}


def resoluciones_de(nombre: str) -> list[dict]:
    """Las resoluciones de la DGPCHDI que nombran a este barco, de la más reciente a la más antigua."""
    busca = clave_nombre(nombre)
    datos = json.loads(con_calma(f"{BASE}/busquedas.json", {"contenido[]": "normas", "institucion[]": "produce", "sort_by": "recent",
                                                             "term": f'"{busca}" permiso de pesca'}))
    salida = []
    for r in (datos.get("data", {}).get("attributes", {}).get("results") or [])[:POR_BARCO]:
        numero = espacios(r.get("name_with_parent") or "")
        ruta = re.search(r'href="([^"]+)"', r.get("url") or "")
        if "DGPCHDI" not in numero.upper() or not ruta:
            continue
        x = leer_resolucion(ruta.group(1))
        if not x or clave_nombre(x["barco"]) != busca:
            continue
        pub = re.match(r"(\d{1,2}) de (\w+) de (\d{4})", r.get("publication") or "")
        salida.append({"numero": numero, "publicada": fecha(*pub.groups()) if pub else None, "tipo": x["tipo"], "desde": x["desde"],
                       "hasta": x["hasta"], "matricula": x["matricula"], "recurso": x["recurso"], "url": BASE + ruta.group(1)})
    return sorted(salida, key=lambda s: s["publicada"] or "", reverse=True)


def main() -> None:
    detalle = json.loads((DATOS / "mar_barcos_detalle.json").read_text(encoding="utf-8"))
    # Sólo los que no llevan bandera peruana y pescaron dentro: son los que necesitan este permiso.
    barcos = [b for b in detalle["dentro"]["barcos"] if b[0] and b[1] != "PER"]
    filas = []
    for i, b in enumerate(barcos, 1):
        try:
            res = resoluciones_de(b[0])
        except Exception as e:  # noqa: BLE001
            print(f"  {i}/{len(barcos)} {b[0]}: no se pudo consultar ({type(e).__name__})")
            continue
        filas.append({"nombre": b[0], "mmsi": b[6], "bandera": b[1], "resoluciones": res})
        print(f"  {i}/{len(barcos)} {b[0]}: {len(res)} resoluciones")
    escribir("mar_permisos", {
        "consultado": hoy(),
        "fuente": {"nombre": "Ministerio de la Producción, resoluciones directorales de la DGPCHDI en la Plataforma del Estado Peruano",
                   "url": "https://www.gob.pe/institucion/produce/normas-legales"},
        "nota": "Se buscan por el nombre del barco las resoluciones publicadas y se leen hasta las 14 más recientes. Que no aparezca "
                "una resolución no prueba que el barco pescara sin permiso: puede estar publicada con otro nombre, no estar en la "
                "Plataforma o ser un barco peruano que transmite un código de otro país. No se guarda la empresa ni su representante.",
        "consultados": len(filas),
        "con_resoluciones": sum(1 for f in filas if f["resoluciones"]),
        "barcos": filas,
    })


if __name__ == "__main__":
    main()
