"""Calienta la caché de borde (worker.js) después de un deploy: pide las secciones de Naturaleza del sitemap, una por
segundo, desde el punto de Cloudflare de quien lo corre (desde el Perú, Lima: el de casi todas las visitas).

    GOBSERVA_PRUEBA=… python calentar.py [host] [máximo]

La zona desafía a los programas: la cabecera de prueba (x-gobserva-prueba, de ~/.simplia/secretos.env) los deja pasar.
No se imprime. Sólo pide páginas de primer y segundo nivel (secciones e índices), no las miles de fichas.
"""

import os
import re
import sys
import time
import urllib.request

HOST = sys.argv[1] if len(sys.argv) > 1 else "naturaleza.gobserva.cloud"
MAXIMO = int(sys.argv[2]) if len(sys.argv) > 2 else 80
CLAVE = os.environ.get("GOBSERVA_PRUEBA", "")
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"


def pedir(ruta: str) -> tuple[int, float, str]:
    req = urllib.request.Request(f"https://{HOST}{ruta}", headers={"x-gobserva-prueba": CLAVE, "user-agent": UA, "accept-encoding": "gzip, br"})
    t = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            r.read()
            return r.status, time.perf_counter() - t, r.headers.get("x-borde") or ""
    except urllib.error.HTTPError as e:
        return e.code, time.perf_counter() - t, e.headers.get("x-borde") or ""


def rutas() -> list[str]:
    with urllib.request.urlopen(urllib.request.Request(f"https://{HOST}/sitemap.xml", headers={"x-gobserva-prueba": CLAVE, "user-agent": UA}), timeout=60) as r:
        xml = r.read().decode("utf-8", "replace")
    todas = [re.sub(r"^https?://[^/]+", "", u) or "/" for u in re.findall(r"<loc>([^<]+)</loc>", xml)]
    cortas = [u for u in todas if u.count("/") <= 2 and "?" not in u]
    return list(dict.fromkeys(["/", *cortas]))[:MAXIMO]


if __name__ == "__main__":
    lista = rutas()
    lento = 0.0
    for ruta in lista:
        estado, seg, borde = pedir(ruta)
        lento += seg
        print(f"{estado} {borde:5} {seg * 1000:6.0f} ms  {ruta}", flush=True)
        time.sleep(1)
    print(f"{len(lista)} rutas, {lento:.0f} s en total")
