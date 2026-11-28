"""
Las tablas de Gobserva Naturaleza en Cloudflare D1 (base «gobserva-naturaleza»).

Cada conjunto de /datos pasa a ser una tabla, con el mismo nombre de columnas: `nat_<clave>` (los guiones, guiones bajos).
Además, `nat_catalogo` dice qué tablas hay, de qué fuente salen, hasta qué fecha llegan y cuándo se cargaron.

Lee los conjuntos del propio sitio (por defecto, el servidor local: http://localhost:3201/naturaleza), así lo que queda
en la base es exactamente lo que el sitio publica: ya pasó las reglas de privacidad (sin personas naturales, sin DNI ni
RUC 10, grupos de tres o más).

Credenciales, del entorno (están en ~/.simplia/secretos.env; nunca van en el repositorio):
  CF_TOKEN_DESPLIEGUE   un token de Cloudflare con permiso sobre D1
  CF_CUENTA             el identificador de la cuenta (opcional; por defecto, la de Gobserva)

    set -a; . ~/.simplia/secretos.env; set +a
    python frontend/scripts/naturaleza/cargar_d1.py [--base http://localhost:3201/naturaleza] [--solo clave1,clave2]

Cada tabla se rehace entera (se borra y se vuelve a crear): la carga es idempotente.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import time
import urllib.error
import urllib.request

API = "https://api.cloudflare.com/client/v4"
CUENTA = os.environ.get("CF_CUENTA", "1cd0748daa880a849a2dae0baadfce34")
BASE_DATOS = "gobserva-naturaleza"
FILAS_POR_INSERT = 40
MAX_PARAMETROS = 95  # D1 admite 100 parámetros por sentencia


def cf(token: str, metodo: str, ruta: str, cuerpo: dict | None = None) -> dict:
    datos = json.dumps(cuerpo).encode() if cuerpo is not None else None
    for intento in range(4):
        pedido = urllib.request.Request(f"{API}{ruta}", data=datos, method=metodo, headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json", "User-Agent": "gobserva-naturaleza"})
        try:
            with urllib.request.urlopen(pedido, timeout=120) as r:
                d = json.load(r)
        except urllib.error.HTTPError as e:
            texto = e.read().decode("utf-8", "replace")[:300]
            if e.code in (429, 500, 502, 503) and intento < 3:
                time.sleep(5 * (intento + 1))
                continue
            raise SystemExit(f"Cloudflare respondió {e.code} en {ruta.split('/')[-1]}: {texto}")
        if not d.get("success"):
            raise SystemExit(f"Cloudflare: {d.get('errors')}")
        return d
    raise SystemExit("Cloudflare no respondió")


def base_de_datos(token: str) -> str:
    """El identificador de la base; si no existe, se crea."""
    lista = cf(token, "GET", f"/accounts/{CUENTA}/d1/database?per_page=100")["result"]
    ya = next((b for b in lista if b["name"] == BASE_DATOS), None)
    if ya:
        return ya["uuid"]
    creada = cf(token, "POST", f"/accounts/{CUENTA}/d1/database", {"name": BASE_DATOS})["result"]
    print("base creada:", BASE_DATOS)
    return creada["uuid"]


def ejecutar(token: str, bd: str, sentencias: list[tuple[str, list]]) -> None:
    for sql, params in sentencias:
        cf(token, "POST", f"/accounts/{CUENTA}/d1/database/{bd}/query", {"sql": sql, "params": params})


def tipo(valores: list) -> str:
    vistos = [v for v in valores if v is not None]
    if vistos and all(isinstance(v, bool) or (isinstance(v, int) and not isinstance(v, bool)) for v in vistos):
        return "INTEGER"
    if vistos and all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in vistos):
        return "REAL"
    return "TEXT"


def columna_sql(nombre: str) -> str:
    c = re.sub(r"[^a-z0-9_]", "_", nombre.lower())
    return c if re.match(r"[a-z_]", c) else f"c_{c}"


def leer(base: str, ruta: str) -> dict:
    with urllib.request.urlopen(urllib.request.Request(f"{base}{ruta}", headers={"User-Agent": "gobserva-naturaleza"}), timeout=180) as r:
        return json.load(r)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://localhost:3201/naturaleza")
    ap.add_argument("--solo", default="")
    a = ap.parse_args()
    token = os.environ.get("CF_TOKEN_DESPLIEGUE", "").strip()
    if not token:
        raise SystemExit("Falta CF_TOKEN_DESPLIEGUE en el entorno (está en ~/.simplia/secretos.env).")
    bd = base_de_datos(token)
    catalogo = leer(a.base, "/datos/catalogo")["conjuntos"]
    solo = {x for x in a.solo.split(",") if x}
    ejecutar(token, bd, [(
        "CREATE TABLE IF NOT EXISTS nat_catalogo (clave TEXT PRIMARY KEY, tabla TEXT NOT NULL, titulo TEXT NOT NULL, tema TEXT, que TEXT, fuente TEXT, licencia TEXT, fecha_corte TEXT, columnas TEXT, filas INTEGER, cargado TEXT NOT NULL)", [],
    )])
    ahora = time.strftime("%Y-%m-%dT%H:%M:%S")
    total = 0
    for c in catalogo:
        if solo and c["clave"] not in solo:
            continue
        filas: list[dict] = []
        while True:
            d = leer(a.base, f"/datos/{c['clave']}?formato=json&limite=5000&desde={len(filas)}")
            filas += d["filas"]
            if len(filas) >= d["total"] or not d["filas"]:
                break
        columnas = c["columnas"]
        cols = [columna_sql(x) for x in columnas]
        tipos = [tipo([f.get(col) for f in filas]) for col in columnas]
        tabla = "nat_" + columna_sql(c["clave"])
        definicion = ", ".join(f'"{n}" {t}' for n, t in zip(cols, tipos))
        ejecutar(token, bd, [(f'DROP TABLE IF EXISTS "{tabla}"', []), (f'CREATE TABLE "{tabla}" ({definicion})', [])])
        por_insert = max(1, min(FILAS_POR_INSERT, MAX_PARAMETROS // max(1, len(cols))))
        marcas = "(" + ", ".join("?" for _ in cols) + ")"
        for i in range(0, len(filas), por_insert):
            trozo = filas[i:i + por_insert]
            params = [f.get(col) if not isinstance(f.get(col), bool) else int(f.get(col)) for f in trozo for col in columnas]
            ejecutar(token, bd, [(f'INSERT INTO "{tabla}" VALUES ' + ", ".join(marcas for _ in trozo), params)])
        ejecutar(token, bd, [(
            "INSERT INTO nat_catalogo (clave, tabla, titulo, tema, que, fuente, licencia, fecha_corte, columnas, filas, cargado) VALUES (?,?,?,?,?,?,?,?,?,?,?) "
            "ON CONFLICT(clave) DO UPDATE SET tabla=excluded.tabla, titulo=excluded.titulo, tema=excluded.tema, que=excluded.que, fuente=excluded.fuente, licencia=excluded.licencia, fecha_corte=excluded.fecha_corte, columnas=excluded.columnas, filas=excluded.filas, cargado=excluded.cargado",
            [c["clave"], tabla, c["titulo"], c["tema"], c["que"], c["fuente"], c["licencia"], c["fecha"], ",".join(cols), len(filas), ahora],
        )])
        total += len(filas)
        print(f"  {tabla}: {len(filas)} filas, {len(cols)} columnas", flush=True)
    print("listo:", total, "filas en la base", BASE_DATOS)


if __name__ == "__main__":
    main()
