"""
El doble de detalle para las criaturas de Gobserva Naturaleza (2026-12-01; el usuario: «pixel art más detallado»).

Toma las criaturas de criaturas.py (1×, colores planos) y devuelve otras al doble de resolución con volumen, sin redibujar
a mano:

  1. Escala ×2 con EPX (Scale2x): cada píxel se vuelve cuatro y las diagonales se suavizan donde los vecinos lo piden; el
     borde sigue nítido, sin colores nuevos.
  2. Volumen por material: en cada color de relleno, el borde que da hacia arriba o la izquierda (hacia el cielo o hacia
     el contorno) lleva su luz, y el de abajo su sombra, con dos píxeles de sombra y uno de luz. Luces y sombras con el
     tono corrido, como en los juegos de 16 bits: la luz va hacia el ámbar y la sombra hacia el violeta (nunca negro).
  3. Párpados: los píxeles de ojo («E») del primer cuadro, para una capa que se cierra un instante cada tanto
     (CriaturaPixel la dibuja aparte, con su propio ritmo); sólo si el ojo no se mueve entre cuadros.

    from detalle import detallar   # (C, PALETA) → (C2, PALETA2, PARPADOS)
"""
import colorsys

# Lo que no lleva luz ni sombra: el contorno, los ojos, los brillos y lo transparente.
SIN_VOLUMEN = set("KEH.")
# Caracteres libres para los tonos nuevos (los de PALETA son letras ASCII).
POOL = list("ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõöøùúûüýþÿĀāĂăĄąĆćĈĉĊċČčĎďĐđĒēĔĕĖėĘęĚěĜĝĞğĠġĢģĤĥĦħĨĩĪīĬĭĮįİıĲĳĴĵĶķĸĹĺĻļĽľĿŀŁłŃńŅņŇňŉŊŋŌōŎŏŐőŒœŔŕŖŗŘřŚśŜŝŞşŠšŢţŤťŦŧŨũŪūŬŭŮůŰűŲųŴŵŶŷŸŹźŻżŽž")


def _hex(rgb: tuple[float, float, float]) -> str:
    return "#" + "".join(f"{max(0, min(255, round(c * 255))):02x}" for c in rgb)


def _rgb(h: str) -> tuple[float, float, float]:
    return tuple(int(h[i : i + 2], 16) / 255 for i in (1, 3, 5))  # type: ignore[return-value]


def _corrido(h: str, luz: bool) -> str:
    """La luz o la sombra de un color, con el tono corrido hacia el ámbar (luz) o el violeta (sombra)."""
    hh, ll, ss = colorsys.rgb_to_hls(*_rgb(h))
    if luz:
        objetivo, paso = 50 / 360, 0.10
        ll = min(0.94, ll + 0.13)
        ss = min(1.0, ss * 1.05)
    else:
        objetivo, paso = 260 / 360, 0.12
        ll = max(0.06, ll - 0.16)
        ss = min(1.0, ss * 1.12 + 0.03)
    # Correr el tono un poco hacia el objetivo por el camino corto del círculo.
    d = ((objetivo - hh + 0.5) % 1.0) - 0.5
    hh = (hh + d * paso) % 1.0
    return _hex(colorsys.hls_to_rgb(hh, ll, ss))


def _epx(filas: list[str]) -> list[str]:
    h, w = len(filas), len(filas[0])
    g = lambda x, y: filas[y][x] if 0 <= x < w and 0 <= y < h else "."  # noqa: E731
    salida = [[""] * (w * 2) for _ in range(h * 2)]
    for y in range(h):
        for x in range(w):
            p = filas[y][x]
            a, b, c, d = g(x, y - 1), g(x + 1, y), g(x - 1, y), g(x, y + 1)
            e1 = e2 = e3 = e4 = p
            if c == a and c != d and a != b:
                e1 = a
            if a == b and a != c and b != d:
                e2 = b
            if d == c and d != b and c != a:
                e3 = c
            if b == d and b != a and d != c:
                e4 = d
            salida[2 * y][2 * x], salida[2 * y][2 * x + 1] = e1, e2
            salida[2 * y + 1][2 * x], salida[2 * y + 1][2 * x + 1] = e3, e4
    return ["".join(f) for f in salida]


def _volumen(filas: list[str], luz: dict[str, str], sombra: dict[str, str]) -> list[str]:
    h, w = len(filas), len(filas[0])
    g = lambda x, y: filas[y][x] if 0 <= x < w and 0 <= y < h else "."  # noqa: E731
    borde = lambda c: c in "K."  # noqa: E731  — el contorno o el aire
    salida = [list(f) for f in filas]
    # Volumen por columna: en cada tramo vertical del cuerpo (lo que no es contorno ni aire), lo de abajo va en sombra, una
    # franja tramada en el medio (dithering) y un segundo brillo arriba. Así una forma grande se lee redonda, no plana.
    for x in range(w):
        y = 0
        while y < h:
            if borde(filas[y][x]):
                y += 1
                continue
            y0 = y
            while y < h and not borde(filas[y][x]):
                y += 1
            largo = y - y0
            if largo < 5:
                continue
            for i in range(largo):
                yy = y0 + i
                c = filas[yy][x]
                if c in SIN_VOLUMEN or c not in luz:
                    continue
                t = i / (largo - 1)
                if t > 0.74 or (t > 0.56 and (x + yy) % 2 == 0):
                    salida[yy][x] = sombra[c]
                elif largo >= 9 and i == 1 and x % 3 != 0:
                    salida[yy][x] = luz[c]
    for y in range(h):
        for x in range(w):
            c = filas[y][x]
            if c in SIN_VOLUMEN or c not in luz:
                continue
            arriba, izq = g(x, y - 1), g(x - 1, y)
            abajo, abajo2, der = g(x, y + 1), g(x, y + 2), g(x + 1, y)
            if borde(abajo) or (borde(abajo2) and abajo == c) or (borde(der) and y % 2 == 1):
                salida[y][x] = sombra[c]
            elif borde(arriba) or (borde(izq) and y % 2 == 0):
                salida[y][x] = luz[c]
    return ["".join(f) for f in salida]


def detallar(C: dict[str, list[list[str]]], PALETA: dict[str, str]) -> tuple[dict, dict, dict]:  # noqa: C901
    pool = iter(POOL)
    paleta = dict(PALETA)
    luz: dict[str, str] = {}
    sombra: dict[str, str] = {}
    for clave, color in PALETA.items():
        if clave in SIN_VOLUMEN:
            continue
        luz[clave], sombra[clave] = next(pool), next(pool)
        paleta[luz[clave]] = _corrido(color, True)
        paleta[sombra[clave]] = _corrido(color, False)
    C2: dict[str, list[list[str]]] = {}
    parpados: dict[str, list[list[int]]] = {}
    for nombre, cuadros in C.items():
        dobles = [_epx(c) for c in cuadros]
        C2[nombre] = [_volumen(c, luz, sombra) for c in dobles]
        # El párpado: los píxeles de ojo del primer cuadro, si están en el mismo lugar en todos.
        ojos = [{(x, y) for y, f in enumerate(c) for x, ch in enumerate(f) if ch == "E"} for c in dobles]
        if ojos[0] and all(o == ojos[0] for o in ojos):
            # Sólo lo de más arriba: los ojos (el jaguar tiene también la nariz en «E»).
            arriba = min(y for _, y in ojos[0])
            ojos[0] = {(x, y) for x, y in ojos[0] if y <= arriba + 2}
            f0 = C2[nombre][0]
            vecinos: dict[str, int] = {}
            for x, y in ojos[0]:
                for dx, dy in ((0, -1), (0, 1), (-1, 0), (1, 0)):
                    yy, xx = y + dy, x + dx
                    if 0 <= yy < len(f0) and 0 <= xx < len(f0[0]) and f0[yy][xx] not in "EK.H":
                        vecinos[f0[yy][xx]] = vecinos.get(f0[yy][xx], 0) + 1
            if vecinos:
                # El párpado va en la sombra de la piel de alrededor: se nota que el ojo se cierra.
                piel = max(vecinos, key=vecinos.get)
                tono = sombra.get(piel, piel) if piel in sombra else piel
                parpados[nombre] = {"c": tono, "p": sorted([x, y] for x, y in ojos[0])}
    # Sólo los colores que se usan.
    usados = ({ch for cuadros in C2.values() for c in cuadros for f in c for ch in f} | {p["c"] for p in parpados.values()}) - {"."}
    return C2, {k: v for k, v in paleta.items() if k in usados}, parpados
