"""
A quién acudir en cada región → frontend/data/naturaleza/sedes.json

Fuente: el portal del Estado, gob.pe, que publica las sedes de cada entidad en JSON:
  https://www.gob.pe/institucion/<entidad>/sedes.json     (OEFA, SERFOR, SERNANP)

Se usa sólo la primera página de cada entidad (25 sedes): la paginación (`?sheet=`) está vetada por el robots.txt del
portal y aquí se respeta. Por eso algunas regiones pueden no tener sede en la lista aunque exista: la ficha lo dice y
remite a la sede central.

Sólo datos de la oficina: nombre de la sede, dirección, teléfono y horario; el correo, sólo el buzón general de la sede
principal (los de las demás sedes suelen ser la cuenta de una persona y no se guardan). El portal trae a veces
nombres de responsables (campos «agent»): NO se guardan.

    python frontend/scripts/naturaleza/sedes.py
"""
import re
import time

from comun import DEPARTAMENTOS, escribir, hoy, pedir

ENTIDADES = {
    "oefa": ("OEFA", "Organismo de Evaluación y Fiscalización Ambiental", "Recibe denuncias ambientales: contaminación, derrames, minería o industria que daña el ambiente."),
    "serfor": ("SERFOR", "Servicio Nacional Forestal y de Fauna Silvestre", "Recibe alertas de tala, tráfico de madera y de fauna silvestre."),
    "sernanp": ("SERNANP", "Servicio Nacional de Áreas Naturales Protegidas", "Administra las áreas protegidas: su jefatura es a quien avisar si algo pasa dentro de una."),
}


def limpio(v) -> str | None:
    t = " ".join(str(v or "").split())
    return t if t and t.lower() != "none" else None


def correo(v) -> str | None:
    t = limpio(v)
    # Sólo correos de la entidad (dominio .gob.pe): nunca uno personal.
    return t.lower() if t and re.fullmatch(r"[\w.+-]+@[\w.-]+\.gob\.pe", t.strip(), re.I) else None


def main() -> None:
    entidades = []
    for clave, (sigla, nombre, para) in ENTIDADES.items():
        d = pedir(f"https://www.gob.pe/institucion/{clave}/sedes.json").json()
        sedes = []
        for s in d.get("data", []):
            if str(s.get("status")).lower() != "true" or str(s.get("is_out_of_country")).lower() == "true":
                continue
            ubigeo = str(s.get("ubigeo_id") or "").zfill(6)
            if ubigeo[:2] not in DEPARTAMENTOS:
                continue
            try:
                lat, lon = float(s.get("latitude")), float(s.get("longitude"))
                punto = [round(lon, 5), round(lat, 5)] if -19 < lat < 0.5 and -82 < lon < -68 else None
            except (TypeError, ValueError):
                punto = None
            sedes.append({
                "sede": limpio(s.get("name")),
                "departamento": ubigeo[:2],
                "ubigeo": ubigeo,
                "direccion_sede": ", ".join(x for x in (limpio(s.get("line1")), limpio(s.get("city"))) if x) or None,
                "telefono_sede": limpio(s.get("phone1")),
                # El correo sólo de la sede principal (es un buzón general); los de las demás suelen ser cuentas de una persona.
                "correo_sede": correo(s.get("email1")) if str(s.get("primary_branch")).lower() == "true" else None,
                "horario": limpio(s.get("schedule")),
                "principal": str(s.get("primary_branch")).lower() == "true",
                "punto": punto,
                "actualizado": str(s.get("updated_at") or "")[:10] or None,
            })
        if not sedes:
            raise SystemExit(f"{clave}: sin sedes, no se escribe")
        entidades.append({"clave": clave, "sigla": sigla, "nombre": nombre, "para": para, "url": f"https://www.gob.pe/institucion/{clave}/sedes", "total": int(d.get("total") or len(sedes)), "sedes": sedes})
        print(sigla, len(sedes), "de", d.get("total"), sorted({x["departamento"] for x in sedes}))
        time.sleep(2)
    escribir("sedes", {
        "consultado": hoy(),
        "fuente": {"nombre": "Portal del Estado (gob.pe), sedes de cada entidad", "url": "https://www.gob.pe/"},
        "nota": "Son las sedes que cada entidad publica en gob.pe, sólo la primera página de su lista (25): una región puede no aparecer aunque tenga oficina. Una sede no es una jurisdicción: ante la duda, la sede central orienta.",
        "entidades": entidades,
    })


if __name__ == "__main__":
    main()
