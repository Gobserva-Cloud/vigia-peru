"""
Los índices para buscar titulares y concesiones mineras desde el mapa de minería (Gobserva Naturaleza, 2026-12-01; el
usuario: «falta más, tipo en mina, bosque, por concesión, por persona, por empresa»).

Se arman con lo que titulares_mineros.py ya publicó en public/naturaleza/titulares-mineros/, sin pedir nada al INGEMMET:

  indice.json        {"t": [[id, nombre, tipo, concesiones, ha, tituladas, en_trámite, familia], …],
                      "f": [[id, rótulo, personas, concesiones, ha], …]}
                     Todas las empresas, las personas (con el apellido materno tapado, como en los archivos de origen) y
                     las familias, de más a menos concesiones.
  nombres/<x>.json   {"NOMBRE DE LA CONCESIÓN": ["código", …]} partidos por la primera letra o cifra del nombre sin
                     tildes («a» … «z», «0» … «9», «_» lo demás). Sólo los nombres que ya se publican (los que no
                     parecen de una persona: nombre_seguro en titulares_mineros.py).

    python frontend/scripts/naturaleza/titulares_indice.py
"""
import json
import unicodedata
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2] / "public" / "naturaleza" / "titulares-mineros"


def leer(p: Path):
    return json.loads(p.read_text(encoding="utf-8"))


def escribir(p: Path, datos) -> int:
    p.parent.mkdir(parents=True, exist_ok=True)
    texto = json.dumps(datos, ensure_ascii=False, separators=(",", ":"))
    p.write_text(texto, encoding="utf-8")
    return len(texto.encode("utf-8"))


def letra(nombre: str) -> str:
    s = unicodedata.normalize("NFD", nombre).encode("ascii", "ignore").decode().lower().strip()
    c = s[:1]
    return c if c and (c.isalpha() or c.isdigit()) else "_"


def main() -> None:
    titulares = []
    for f in sorted((RAIZ / "t").glob("*.json")):
        for t in leer(f).values():
            titulares.append([t["id"], t["nombre"], t["tipo"], t.get("n", 0), round(t.get("ha") or 0), t.get("tituladas", 0), t.get("en_tramite", 0), t.get("familia") or 0])
    titulares.sort(key=lambda x: (-x[3], x[1]))
    familias = []
    for f in sorted((RAIZ / "f").glob("*.json")):
        for x in leer(f).values():
            familias.append([x["id"], x["rotulo"], x["personas"], x.get("n", 0), round(x.get("ha") or 0)])
    familias.sort(key=lambda x: (-x[3], x[1]))
    peso = escribir(RAIZ / "indice.json", {"t": titulares, "f": familias})
    print(f"indice.json: {len(titulares)} titulares, {len(familias)} familias, {peso // 1024} KB")

    nombres: dict[str, dict[str, list[str]]] = {}
    for f in sorted(RAIZ.glob("[0-9][0-9].json")):
        for codigo, x in leer(f).items():
            if not isinstance(x, dict) or not x.get("n"):
                continue
            nombres.setdefault(letra(x["n"]), {}).setdefault(x["n"], []).append(codigo)
    total = 0
    for clave, m in nombres.items():
        total += escribir(RAIZ / "nombres" / f"{clave}.json", {k: sorted(v) for k, v in sorted(m.items())})
    print(f"nombres/: {sum(len(m) for m in nombres.values())} nombres en {len(nombres)} archivos, {total // 1024} KB")


if __name__ == "__main__":
    main()
