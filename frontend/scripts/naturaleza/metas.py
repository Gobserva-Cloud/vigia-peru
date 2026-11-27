"""
Las metas climáticas del Perú y las leyes clave del bosque y las áreas protegidas → frontend/data/naturaleza/metas.json
(Gobserva Naturaleza).

  NDC        Climate Watch (WRI, licencia CC BY 4.0) resume cada contribución nacional (NDC) que el Perú entregó a la
             ONU: /api/v1/data/ndc_content?countries[]=PER, 50 filas por página. Sus textos están en inglés (WRI los
             traduce del español): de ahí se leen las cifras (MtCO2e, año meta) y aquí se escriben en castellano.
             La API no dice a qué NDC pertenece cada fila: se reconocen por su indicador (ndce_* = la actualización de
             2020; 2025_* y submission = la NDC 3.0 de 2025; pledge_* = las promesas de Copenhague).
  Emisiones  Climate Watch, emisiones históricas (fuente «Climate Watch», id 274): total con y sin uso de la tierra
             (USCUSS / LULUCF) y la del propio USCUSS. Es una estimación internacional, no el inventario oficial (INGEI).
  Leyes      lista hecha a mano (LEYES, abajo), cada una con el enlace a su texto oficial en El Peruano, gob.pe o el
             archivo del Congreso. El script vuelve a comprobar cada enlace y deja fuera el que no responda.

    python frontend/scripts/naturaleza/metas.py
"""
import re
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import escribir, espacios, hoy, pedir  # noqa: E402

CW = "https://www.climatewatchdata.org/api/v1/data"
NDC_PAGINA = "https://www.climatewatchdata.org/countries/PER/ndc-content-overview"

# Verificadas a mano el 2026-11-27: cada enlace abre el texto oficial de la norma («verificar» es un trozo que debe
# aparecer en la página, o None para un PDF; la Ley 26834 se comprobó mirando la página escaneada).
LEYES = [
    {
        "numero": "Ley 26834", "nombre": "Ley de Áreas Naturales Protegidas", "fecha": "1997-07-04",
        "que_dice": ("Define las áreas naturales protegidas como patrimonio de la Nación, sus categorías (parques "
                     "nacionales, santuarios, reservas…) y cómo se crean y se gestionan."),
        "url": "https://leyes.congreso.gob.pe/Documentos/Leyes/26834.pdf",
        "fuente_url": "Archivo del Congreso (página de El Peruano del 4 de julio de 1997)", "verificar": None,
        "verificado": "2026-11-27",
    },
    {
        "numero": "Ley 29763", "nombre": "Ley Forestal y de Fauna Silvestre", "fecha": "2011-07-21",
        "fecha_es": "promulgación",
        "que_dice": ("Regula cómo se usan, conservan y protegen los bosques y la fauna silvestre, crea el SERFOR como "
                     "autoridad nacional y fija los permisos y concesiones para aprovecharlos."),
        "url": "https://www.gob.pe/institucion/congreso-de-la-republica/normas-legales/3579-29763",
        "fuente_url": "gob.pe (Congreso de la República)", "verificar": "29763", "verificado": "2026-11-27",
    },
    {
        "numero": "Ley 30754", "nombre": "Ley Marco sobre Cambio Climático", "fecha": "2018-04-18",
        "que_dice": ("Fija las reglas para que el Estado planifique, ejecute, mida y reporte sus políticas frente al "
                     "cambio climático, incluidas las metas de reducción de emisiones que el Perú presenta a la ONU (NDC)."),
        "url": "https://busquedas.elperuano.pe/dispositivo/NL/1638161-1",
        "fuente_url": "El Peruano", "verificar": "Ley Marco sobre Cambio Clim", "verificado": "2026-11-27",
    },
    {
        "numero": "Decreto Supremo 013-2019-MINAM", "nombre": "Reglamento de la Ley Marco sobre Cambio Climático",
        "fecha": "2019-12-31",
        "que_dice": ("Detalla cómo se aplica la Ley Marco: qué deben hacer el MINAM, los ministerios y los gobiernos "
                     "regionales y locales para cumplir las metas de mitigación y adaptación, y cómo se registran y reportan."),
        "url": "https://busquedas.elperuano.pe/dispositivo/NL/1842032-2",
        "fuente_url": "El Peruano", "verificar": "Reglamento de la Ley N", "verificado": "2026-11-27",
    },
    {
        "numero": "Ley 31973", "nombre": "Ley que modifica la Ley Forestal y de Fauna Silvestre (zonificación forestal)",
        "fecha": "2024-01-11",
        "que_dice": ("Cambia los artículos 29 y 33 de la Ley Forestal, suspendía hasta por tres años la zonificación "
                     "forestal como requisito para dar permisos y declara «áreas de exclusión para fines agrarios» a los "
                     "predios sin bosque con actividad agropecuaria que ya tenían título o posesión antes de la ley."),
        "polemica": ("La demandaron ante el Tribunal Constitucional el Gobierno Regional de San Martín y dos colegios "
                     "profesionales, y organizaciones indígenas y ambientalistas la criticaron por sus riesgos para los "
                     "bosques y los territorios indígenas. El Tribunal (Sentencia 88/2025, 25-02-2025) declaró "
                     "inconstitucionales sus disposiciones transitorias primera y segunda (la suspensión de la "
                     "zonificación) y pidió fiscalizar la reserva mínima de bosque; el resto quedó en pie."),
        "tc": {"sentencia": "88/2025", "fecha": "2025-02-25",
               "url": "https://www.tc.gob.pe/jurisprudencia/2025/00003-2024-AI.html"},
        "url": "https://busquedas.elperuano.pe/dispositivo/NL/2251964-1",
        "fuente_url": "El Peruano", "verificar": "Ley 29763", "verificado": "2026-11-27",
    },
]


# ── Climate Watch ───────────────────────────────────────────────────────────────────────────────────────────────────

def ndc_filas() -> list[dict]:
    filas, pagina = [], 1
    while True:
        r = pedir(f"{CW}/ndc_content", {"countries[]": "PER", "page": pagina})
        lote = r.json().get("data", [])
        filas += lote
        total = int(r.headers.get("Total") or 0)
        if not lote or len(filas) >= total:
            break
        pagina += 1
        time.sleep(0.5)
    print(f"Climate Watch NDC: {len(filas)} filas (el servidor dice {r.headers.get('Total')})")
    return filas


def texto(v) -> str:
    return espacios(re.sub(r"<[^>]+>", " ", str(v or "")))


def valores(filas: list[dict], indicador: str) -> list[str]:
    return [texto(f["value"]) for f in filas if f["indicator_id"] == indicador and f.get("value")]


def fecha_us(t: str) -> str | None:
    m = re.search(r"(\d{1,2})/(\d{1,2})/(\d{4})", t or "")
    return f"{m[3]}-{int(m[1]):02d}-{int(m[2]):02d}" if m else None


def numero_mt(t: str) -> float:
    return float(t.replace(",", "."))


def leer_ndc(filas: list[dict]) -> dict:
    # La actualización de 2020: «a maximum level of 208.8 MtCO2e (unconditional) and 179.0 MtCO2e (conditional) in 2030».
    meta_2030 = None
    for v in valores(filas, "ndce_statement") + valores(filas, "ghg_target"):
        m = re.search(r"([\d.,]+)\s*MtCO2e?\s*\(unconditional\)\s*and\s*([\d.,]+)\s*MtCO2e?\s*\(conditional\)\s*in\s*(\d{4})", v)
        if m:
            meta_2030 = {"anio": int(m[3]), "incondicional_mtco2e": numero_mt(m[1]), "condicional_mtco2e": numero_mt(m[2])}
            break
    # La NDC 3.0 (2025): «to reach a level of GHG emissions that do not exceed 179MtCO2eq by 2035».
    meta_2035 = None
    for v in valores(filas, "2025_statement") + valores(filas, "ghg_target"):
        m = re.search(r"(?:not\s+exceed|not to exceed)\s*([\d.,]+)\s*MtCO2(?:e|eq)?\s*by\s*(\d{4})", v)
        if m:
            meta_2035 = {"anio": int(m[2]), "maximo_mtco2e": numero_mt(m[1])}
            break
    neutralidad = None
    for v in valores(filas, "fairness_ambition"):
        m = re.search(r"net CO2 neutrality by (\d{4})", v)
        if m:
            neutralidad = int(m[1])
            presupuesto = re.search(r"amounts to\s*([\d.,]+)\s*MtCO2", v)
            break
    periodo = next((v for v in valores(filas, "timeframe") if "2031" in v or "2035" in v), None)
    deforestacion_cero = any("net deforestation" in v for v in valores(filas, "pledge_content"))
    sectores = next((v for v in valores(filas, "coverage_sectors") if "LULUCF" in v), None)
    if not (meta_2030 and meta_2035):
        print("AVISO: no se hallaron las metas en Climate Watch; revisar los indicadores")

    ndc: dict = {
        "fuente": {"nombre": "Climate Watch (World Resources Institute), contenido de las NDC, CC BY 4.0", "url": NDC_PAGINA},
        "vigente": {
            "nombre": "NDC 3.0",
            "presentada": fecha_us(next(iter(valores(filas, "submission_date")), "")),
            "periodo": "2031–2035" if periodo else None,
            "meta": meta_2035,
            "texto": (f"El Perú se compromete a que sus emisiones de gases de efecto invernadero no superen "
                      f"{meta_2035['maximo_mtco2e']:g} millones de toneladas de CO2 equivalente (MtCO2e) en "
                      f"{meta_2035['anio']}, una meta sin condiciones.") if meta_2035 else None,
        },
        "anterior": {
            "nombre": "NDC actualizada (2020)",
            "presentada": fecha_us(next(iter(valores(filas, "ndce_date")), "")),
            "meta": meta_2030,
            "texto": (f"Para {meta_2030['anio']}: no superar {meta_2030['incondicional_mtco2e']:g} MtCO2e con "
                      f"esfuerzo propio y {meta_2030['condicional_mtco2e']:g} MtCO2e si hay apoyo internacional."
                      ) if meta_2030 else None,
        },
        "cambio": ("La NDC 3.0 vuelve obligatoria la cifra de 179 MtCO2e, que en 2020 era sólo la meta condicional, y "
                   "la mueve de 2030 a 2035.") if meta_2030 and meta_2035 and meta_2035["maximo_mtco2e"] == meta_2030["condicional_mtco2e"] else None,
        "neutralidad_co2": {"anio": neutralidad,
                            "texto": "Neutralidad de CO2 (emisiones netas cero) según la Estrategia Nacional ante el Cambio Climático al 2050.",
                            "presupuesto_carbono_mtco2": numero_mt(presupuesto[1]) if neutralidad and presupuesto else None,
                            } if neutralidad else None,
        "bosques": {
            "uscuss_incluido": bool(sectores),
            "deforestacion_neta_cero": deforestacion_cero,
            "texto": ("Las metas cubren el uso de la tierra, el cambio de uso y la silvicultura (USCUSS), donde entra la "
                      "deforestación. Desde 2010 (Acuerdo de Copenhague) el Perú prometió reducir a cero la "
                      "deforestación neta de bosques primarios.") if deforestacion_cero else
                     "Las metas cubren el uso de la tierra, el cambio de uso y la silvicultura (USCUSS).",
        },
    }
    return ndc


def emisiones() -> dict | None:
    """Total con y sin USCUSS y el propio USCUSS, por año (Climate Watch, fuente 274)."""
    r = pedir(f"{CW}/historical_emissions", {"regions[]": "PER", "source_ids[]": 274, "per_page": 100})
    series = {}
    claves = {"Total including LULUCF": "total", "Total excluding LULUCF": "sin_uscuss",
              "Land Use, Land-Use Change and Forestry": "uscuss"}
    for f in r.json().get("data", []):
        if f.get("gas") == "All GHG" and f.get("sector") in claves:
            series[claves[f["sector"]]] = {str(e["year"]): round(e["value"], 1) for e in f["emissions"] if e["value"] is not None}
    if len(series) < 3:
        print("AVISO: Climate Watch no trajo las tres series de emisiones")
        return None
    ultimo = max(series["total"], key=int)
    return {
        "fuente": {"nombre": "Climate Watch, emisiones históricas (estimación internacional)",
                   "url": "https://www.climatewatchdata.org/ghg-emissions?regions=PER"},
        "unidad": "MtCO2e",
        "ultimo_anio": int(ultimo),
        "total": series["total"][ultimo],
        "uscuss": series["uscuss"][ultimo],
        "uscuss_pct": round(100 * series["uscuss"][ultimo] / series["total"][ultimo]),
        "series": series,
        "nota": ("Estimación de Climate Watch con métodos comunes para todos los países; no es el Inventario Nacional "
                 "de Gases de Efecto Invernadero (INGEI) del MINAM, con el que se miden oficialmente las metas."),
    }


# ── Leyes ───────────────────────────────────────────────────────────────────────────────────────────────────────────

def leyes() -> list[dict]:
    """Cada ley con la fecha en que se comprobó su enlace. Si el enlace abre otra cosa, la ley queda fuera; si el sitio
    no responde (El Peruano a veces da 404 o corta la conexión un momento), queda con la fecha de la última comprobación."""
    salida = []
    for ley in LEYES:
        ley = dict(ley)
        verificar = ley.pop("verificar")
        try:
            r = pedir(ley["url"], timeout=90, intentos=4, espera=5)
            ok = (verificar is None and r.headers.get("content-type", "").startswith("application/pdf")) or \
                 (verificar is not None and verificar in r.text)
            if not ok:
                print(f"  {ley['numero']}: el enlace abrió otra cosa; queda fuera")
                continue
            ley["verificado"] = hoy()
        except RuntimeError as e:
            print(f"  {ley['numero']}: {e}; queda con la comprobación del {ley['verificado']}")
        salida.append({k: v for k, v in ley.items() if v is not None})
        time.sleep(1)
    return salida


def main():
    filas = ndc_filas()
    ndc = leer_ndc(filas)
    em = emisiones()
    if em and ndc["vigente"].get("meta"):
        meta = ndc["vigente"]["meta"]["maximo_mtco2e"]
        em["distancia_meta"] = round(em["total"] - meta, 1)
    lista = leyes()
    escribir("metas", {
        "actualizado": ndc["vigente"].get("presentada") or hoy(),
        "consultado": hoy(),
        "fuente": {"nombre": "Climate Watch (WRI), CC BY 4.0; El Peruano; gob.pe; Tribunal Constitucional",
                   "url": NDC_PAGINA},
        "ndc": ndc,
        "emisiones": em,
        "leyes": lista,
    })
    v = ndc["vigente"]
    print(f"NDC vigente: {v.get('meta')} (presentada {v.get('presentada')}); anterior: {ndc['anterior'].get('meta')}; "
          f"emisiones {em and em['ultimo_anio']}: {em and em['total']} MtCO2e ({em and em['uscuss_pct']} % USCUSS); "
          f"{len(lista)} leyes con enlace verificado")


if __name__ == "__main__":
    main()
