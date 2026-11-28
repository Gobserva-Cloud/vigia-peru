"""
Hectáreas de bosque húmedo amazónico perdidas por año y por departamento → frontend/data/naturaleza/perdida_ha.json

Geobosques (Programa Nacional de Conservación de Bosques, MINAM) publica la tabla oficial de pérdida de bosque húmedo
amazónico de 2001 a 2024 por departamento en su servidor de mapas (Hosted/serv_perd_bha_2024_dep): una fila por cada uno
de los 15 departamentos con bosque amazónico, con las hectáreas perdidas cada año, el bosque que quedaba en 2024 y lo que
ya no era bosque en 2000. Aquí se guarda tal cual, redondeada a la hectárea.

    python frontend/scripts/naturaleza/perdida_hectareas.py
"""
from comun import arcgis, escribir, hoy

CAPA = "https://gis.bosques.gob.pe/server/rest/services/Hosted/serv_perd_bha_2024_dep/FeatureServer/0"
ANIOS = list(range(2001, 2025))
NOMBRES = {
    "01": "Amazonas", "05": "Ayacucho", "06": "Cajamarca", "08": "Cusco", "09": "Huancavelica", "10": "Huánuco", "12": "Junín",
    "13": "La Libertad", "16": "Loreto", "17": "Madre de Dios", "19": "Pasco", "20": "Piura", "21": "Puno", "22": "San Martín",
    "25": "Ucayali",
}


def main() -> None:
    filas = arcgis(f"{CAPA}/query", {"where": "1=1", "outFields": "*", "returnGeometry": "false"}).get("features", [])
    deps = []
    for f in filas:
        a = f.get("attributes", f)
        ubigeo = str(a["ccdd"]).zfill(2)
        ha = [round(a.get(f"p_{y}") or 0) for y in ANIOS]
        if not sum(ha) and not a.get("bos_2024_h"):
            continue  # departamentos sin bosque húmedo amazónico
        deps.append({
            "ubigeo": ubigeo,
            "nombre": NOMBRES.get(ubigeo, str(a["nombdep"]).title()),
            "ha": ha,
            "total": sum(ha),
            "bosque_2024": round(a.get("bos_2024_h") or 0),
            "no_bosque_2000": round(a.get("no_bos_200") or 0),
        })
    if len(deps) < 10:
        raise SystemExit(f"Geobosques devolvió sólo {len(deps)} departamentos: no se escribe")
    deps.sort(key=lambda d: -d["total"])
    pais = [sum(d["ha"][i] for d in deps) for i in range(len(ANIOS))]
    ruta = escribir("perdida_ha", {
        "consultado": hoy(),
        "fuente": {
            "nombre": "Geobosques, Ministerio del Ambiente: pérdida de bosque húmedo amazónico 2001–2024 por departamento",
            "url": "https://geobosques.minam.gob.pe/geobosque/view/perdida.php",
            "servicio": CAPA,
        },
        "nota": "Sólo bosque húmedo amazónico: no cuenta el bosque seco de la costa norte ni los bosques andinos. Las hectáreas son las de la tabla oficial, redondeadas.",
        "anios": ANIOS,
        "pais": {"ha": pais, "total": sum(pais), "bosque_2024": sum(d["bosque_2024"] for d in deps)},
        "departamentos": deps,
    })
    print(ruta, len(deps), "departamentos;", sum(pais), "ha de 2001 a 2024; bosque 2024:", sum(d["bosque_2024"] for d in deps))


if __name__ == "__main__":
    main()
