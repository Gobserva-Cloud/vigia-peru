"""
Quién tiene cada concesión forestal → frontend/data/naturaleza/concesiones_titulares.json

Fuente: SERFOR, la capa del visor de su geoportal (ArcGIS REST, sin clave), la misma tabla que usa concesiones.py (mismo
OBJECTID y mismo contrato), pero con el titular:
  Visor/Modalidad_Acceso/MapServer/0

Se piden SÓLO cuatro campos: OBJECTID, CONTRA, NOMTIT (el titular) y NUMRUC (para saber si es empresa). La capa también trae
el representante legal y el número de documento de identidad: nunca se piden.

Privacidad (como en los titulares mineros y en Vigía): una empresa, asociación o comunidad va con su nombre; una persona
natural, con el apellido paterno, el materno tapado («•••») y sus nombres. El RUC no se guarda. Los números de titular son
de orden (por superficie), no salen del nombre.

    python frontend/scripts/naturaleza/concesiones_titulares.py
"""
import json
import re

from comun import DATOS, arcgis_todo, es_juridica, escribir, espacios, hoy
from titulares_mineros import COLA, JURIDICA_MINERA, persona

CAPA = "https://geo.serfor.gob.pe/geoservicios/rest/services/Visor/Modalidad_Acceso/MapServer/0"
TAPA = "•••"
# Nombres de pila frecuentes: si uno de estos cierra el nombre y no lo abre, el registro está escrito con los apellidos
# primero («FERNANDEZ FELIPE-MORALES LOURDES CONSUELO») y hay que tapar el segundo apellido, no un nombre.
NOMBRES_PILA = set("""
ABEL ADOLFO ADRIAN AGUSTIN ALBERTO ALEJANDRO ALEJANDRINA ALEX ALFONSO ALFREDO ALICIA AMANDA AMELIA ANA ANDRES ANGEL ANGELA
ANGELICA ANTONIO ARMANDO ARTURO AURELIO BEATRIZ BENITO BERTHA BLANCA CARLOS CARMEN CAROLINA CATALINA CECILIA CESAR CLARA
CONSUELO CRISTINA CRISTIAN DANIEL DAVID DELIA DIANA DIEGO DORA EDGAR EDITH EDUARDO ELENA ELIAS ELIZABETH ELSA EMILIO ENRIQUE
ERNESTO ESTHER EUGENIO FATIMA FELIPE FERNANDO FLOR FRANCISCO GABRIEL GERARDO GLADYS GLORIA GRACIELA GUILLERMO GUSTAVO HECTOR
HILDA HUGO IRMA ISABEL ISMAEL JAIME JAVIER JESUS JOEL JORGE JOSE JOSEFA JUAN JUANA JULIA JULIO KAREN LAURA LEONARDO LIDIA
LILIANA LORENZO LOURDES LUCIA LUIS LUZ MAGDALENA MANUEL MANUELA MARCO MARGARITA MARIA MARIO MARTA MARTHA MARTIN MERCEDES
MIGUEL MIRIAM MONICA NANCY NELLY NESTOR NORMA OLGA OMAR OSCAR PABLO PATRICIA PAULA PEDRO RAFAEL RAMON RAUL RICARDO ROBERTO
ROCIO RODOLFO ROSA ROSARIO RUBEN RUTH SANDRA SANTIAGO SARA SEGUNDO SERGIO SILVIA SONIA TERESA TOMAS VICTOR VICTORIA VILMA
WALTER WILMER YOLANDA ZOILA
""".split())


def tapar_persona(t: str) -> str:
    """Una persona natural con el apellido materno tapado, sin los sufijos del registro («(LOTE A)», «- PUCAWICSA»)."""
    t = re.sub(r"\s*\([^)]*\)\s*$", "", t)
    t = re.sub(r"\s+-\s+.*$", "", t).replace(",", " ").strip()
    # «REGINA PALLA VDA. DE CALLE»: lo de la viuda va tapado; antes, nombre y apellido.
    viuda = re.match(r"^(.*?)\s+VDA\.?\s+DE\s+.+$", t)
    if viuda:
        ws = viuda.group(1).split()
        return f"{ws[-1]} {TAPA} {' '.join(ws[:-1])}".strip() if len(ws) > 1 else f"{ws[0]} {TAPA}"
    ws = t.split()
    if len(ws) >= 3 and ws[-1] in NOMBRES_PILA and ws[0] not in NOMBRES_PILA:
        # Apellidos primero: el primero es el paterno; el segundo (el materno) se tapa.
        return f"{ws[0]} {TAPA} {' '.join(ws[2:])}"
    return persona(t)["mostrar"]


def titular(nombre: str, ruc: str | None) -> tuple[str, str, str]:
    """(lo que se muestra, «e» o «p», llave interna para juntar las concesiones de un mismo titular)."""
    t = COLA.sub("", espacios(nombre or ""))
    if not t:
        return ("", "", "")
    ruc = re.sub(r"\D", "", ruc or "")
    # Una empresa: RUC 20, o un nombre de empresa (aunque la fuente le ponga un RUC 10 por error: el nombre de un negocio no
    # es el de una persona, y su RUC no se guarda).
    if (ruc.startswith("20") and len(ruc) == 11) or es_juridica(t) or JURIDICA_MINERA.search(t.upper()):
        return (t, "e", t.upper())
    lados = [x.strip() for x in t.upper().split(" Y ")]
    if len(lados) > 1 and all(len(x.split()) >= 2 for x in lados):
        return ("; ".join(tapar_persona(x) for x in lados), "p", t.upper())
    return (tapar_persona(t.upper()), "p", t.upper())


def main() -> None:
    filas = arcgis_todo(CAPA, campos="OBJECTID,CONTRA,NOMTIT,NUMRUC", geometria=False, por_pagina=2000)
    concesiones = json.loads((DATOS / "concesiones.json").read_text(encoding="utf-8"))
    ha = {c[0]: c[4] for c in concesiones["concesiones"]}
    grupos: dict[str, dict] = {}
    por_concesion: dict[int, str] = {}
    for f in filas:
        p = f.get("properties", {})
        oid = int(p.get("OBJECTID") or 0)
        if oid not in ha:
            continue
        mostrar, tipo, llave = titular(p.get("NOMTIT") or "", p.get("NUMRUC"))
        if not llave:
            continue
        g = grupos.setdefault(llave, {"mostrar": mostrar, "tipo": tipo, "n": 0, "ha": 0})
        g["n"] += 1
        g["ha"] += ha[oid]
        por_concesion[oid] = llave
    orden = sorted(grupos.items(), key=lambda kv: (-kv[1]["ha"], kv[1]["mostrar"]))
    ids = {llave: i + 1 for i, (llave, _) in enumerate(orden)}
    salida = {
        "consultado": hoy(),
        "fuente": {"nombre": "SERFOR, geoportal: titulares de las concesiones forestales", "url": "https://geo.serfor.gob.pe/geoserfor/"},
        "nota": "Una empresa, asociación o comunidad va con su nombre; una persona natural, con el apellido paterno, el materno tapado y sus nombres, como en Vigía. Nunca su documento ni su RUC.",
        "campos": ["id", "nombre", "tipo", "concesiones", "ha"],
        "titulares": [[ids[k], g["mostrar"], g["tipo"], g["n"], round(g["ha"])] for k, g in orden],
        "por_concesion": {str(oid): ids[llave] for oid, llave in sorted(por_concesion.items())},
    }
    escribir("concesiones_titulares", salida)
    e = sum(1 for g in grupos.values() if g["tipo"] == "e")
    print(len(filas), "filas;", len(por_concesion), "concesiones con titular;", len(grupos), "titulares:", e, "empresas,", len(grupos) - e, "personas")
    print("las 8 con más superficie:", [(g["mostrar"], g["tipo"], g["n"], g["ha"]) for _, g in orden[:8]])


if __name__ == "__main__":
    main()
