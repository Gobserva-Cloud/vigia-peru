"""
Las criaturas en pixel art de Gobserva Naturaleza (2026-11-27, el brief «Nature Intelligence»: «pixel art de calidad 16-bit,
paletas limitadas, siluetas reconocibles, animaciones frame-by-frame»). A diferencia de los sprites de la marca (arte.py,
que se pintan con los colores del tema), éstas son ilustraciones: cada una tiene su paleta fija, la de su animal.

Cada criatura es una lista de cuadros; cada cuadro, filas de caracteres; cada carácter, un color de PALETA ('.' vacío).
Este script valida los tamaños, dibuja una hoja de contacto (para revisar el dibujo a ojo) y escribe
frontend/components/naturaleza/pixel/criaturas.ts.

    python frontend/scripts/pixel/criaturas.py            # hoja de contacto + criaturas.ts
"""
import json
import pathlib
import sys
import tempfile

from PIL import Image, ImageDraw

PALETA = {
    "K": "#16120f",  # contorno
    "k": "#4a3424",  # rosetas, sombra café
    "O": "#e39a33",  # jaguar
    "o": "#f6cf79",  # jaguar claro (vientre, cara)
    "W": "#f7f1e3",  # blanco crema
    "B": "#27221f",  # oso
    "b": "#4b413a",  # oso, luz
    "C": "#ead7a4",  # anteojos del oso
    "R": "#d9342b",  # guacamayo rojo
    "r": "#99231d",  # rojo sombra
    "Y": "#f4c93c",  # amarillo
    "U": "#2f73d9",  # azul
    "u": "#1f4795",  # azul sombra
    "G": "#3fa34d",  # verde
    "g": "#1f6236",  # verde sombra
    "L": "#86d86f",  # verde hoja clara
    "P": "#f2a2b6",  # delfín rosado
    "p": "#c66d88",  # rosado sombra
    "Q": "#ff7b1c",  # gallito de las rocas
    "q": "#c4501a",  # naranja sombra
    "N": "#7d5434",  # tronco
    "n": "#4d321f",  # tronco sombra
    "S": "#f3f6fb",  # nieve
    "M": "#8c93a0",  # roca
    "m": "#5d636e",  # roca sombra
    "A": "#3a8fb6",  # agua
    "a": "#93d3e8",  # brillo del agua
    "E": "#0b0b0b",  # ojo
    "H": "#ffffff",  # brillo
    "V": "#61f28c",  # verde Gobserva (la mascota)
    "v": "#2fae5b",  # verde Gobserva sombra
    "D": "#c9ced6",  # metal
    "d": "#7c8592",  # metal sombra
}

C = {}

# ── Jaguar caminando (32 × 16, 4 cuadros): las patas cambian; la cola, un poco. ──
_JAG_CUERPO = [
    "................................",
    "......................KK...KK...",
    ".....................KoOK.KOoK..",
    ".....................KOOOOOOOOK.",
    "....................KOOOOOOOOOOK",
    "....................KOOkOOOEOooK",
    "..kk....KKKKKKKKKKKKOOOOOOOoWWoK",
    ".kOOk..KOOOOOOOOOOOkOOOOOOoWWEK.",
    "..KOOKKOOkOOkOOOkOOkOOOOOOOWK...",
    "...KOOOOOOOOOOOOOOOOOOkOOOOKK...",
    "...KOkOOOkOOkOOOOkOOOOOOOOK.....",
    "....KOOOOOOOOOOOOOOOOOOOOK......",
    "....KoooooooooooooooooooK.......",
]
_PATAS = [
    ["....KOOK.KOOK.......KOOK.KOOK...", "....KOOK..KOK.......KOOK..KOK...", "....KKK...KK........KKK...KK...."],
    ["....KOOK.KOOK.......KOOK.KOOK...", "...KOOK...KOOK.....KOOK...KOOK..", "...KKK.....KKK.....KKK.....KKK.."],
    ["....KOOK.KOOK.......KOOK.KOOK...", "....KOK..KOOK.......KOK..KOOK...", "....KK...KKK........KK...KKK...."],
    ["....KOOK.KOOK.......KOOK.KOOK...", ".....KOOKKOOK........KOOKKOOK...", ".....KKK.KKK.........KKK.KKK...."],
]
C["jaguar"] = [_JAG_CUERPO + p for p in _PATAS]

# ── Oso de anteojos (24 × 18, 2 cuadros caminando en cuatro patas) ──
_OSO = [
    "................KK..KK..",
    "...............KbbKKbbK.",
    "..............KBBBBBBBBK",
    "..............KBCCBBCCBK",
    "....KKKKKKKKKKBCECBBCECK",
    "..KKBBBBBBBBBBBCCBBBBCCK",
    ".KBBBbBBBBBBBBBBBCCCCBBK",
    "KBBBBBBBBBbBBBBBBCEECBK.",
    "KBBbBBBBBBBBBBBBBBCCBK..",
    "KBBBBBBBBBBBBBBBBBBBK...",
    "KBBBBBBBBBBBBBBBBBBK....",
    ".KBBBBBBBBBBBBBBBBBK....",
    ".KBBBBBBBBBBBBBBBBBK....",
]
C["oso"] = [
    _OSO + ["..KBBK..KBBK.KBBK.KBBK..", "..KBBK..KBBK.KBBK.KBBK..", "..KBBK..KBBK.KBBK.KBBK..", "..KKKK..KKKK.KKKK.KKKK..", "........................"],
    _OSO + [".KBBK..KBBK...KBBK.KBBK.", "KBBK....KBBK.KBBK...KBBK", "KBBK....KBBK.KBBK...KBBK", "KKKK....KKKK.KKKK...KKKK", "........................"],
]

# ── Guacamayo rojo volando (24 × 16, 3 cuadros: alas arriba, medio, abajo) ──
C["guacamayo"] = [
    [
        ".......KK...............",
        "......KUUK..............",
        ".....KUYUK..............",
        ".....KUYYK..............",
        "....KUUYYK.....KKK......",
        "....KUYYRK....KRRRK.....",
        "....KUYRRRK..KRRWEK.....",
        ".....KRRRRRKKRRRWKKK....",
        "......KRRRRRRRRRRKkkK...",
        ".......KRRRRRRRRRKKK....",
        "......KUuRRRRRRRK.......",
        ".....KUuUKRRRRK.........",
        "....KUuUK.KRRK..........",
        "...KUuK....KK...........",
        "...KK...................",
        "........................",
    ],
    [
        "........................",
        "........................",
        "........................",
        "...............KKK......",
        "..............KRRRK.....",
        ".KKKKK.......KRRWEK.....",
        "KUUYYRKKKKKKKRRRWKKK....",
        "KUUYYRRRRRRRRRRRKkkK....",
        ".KUUYYRRRRRRRRRRKKK.....",
        "..KKKKRRRRRRRRRK........",
        "......KUuRRRRRK.........",
        ".....KUuUKRRRK..........",
        "....KUuUK.KRK...........",
        "...KUuK....K............",
        "...KK...................",
        "........................",
    ],
    [
        "........................",
        "........................",
        "........................",
        "...............KKK......",
        "..............KRRRK.....",
        ".............KRRWEK.....",
        ".......KKKKKKRRRWKKK....",
        "......KRRRRRRRRRKkkK....",
        ".....KRRRRRRRRRRKKK.....",
        "....KYYRRRRRRRRK........",
        "...KUYYRKRRRRRK.........",
        "..KUUYRK.KRRRK..........",
        "..KUUYK..KUuK...........",
        "...KUUK.KUuK............",
        "....KK..KK..............",
        "........................",
    ],
]

# ── Gallito de las rocas, el ave nacional (16 × 16, 2 cuadros: la cresta se mueve) ──
_GALLITO_BASE = [
    "........KKKK......",
    "......KKQQQQK.....",
    ".....KQQQQQQQK....",
    "....KQQQQQQQQQK...",
    "....KQQQQQQEQQQK..",
    "....KQQQQQQQQQQYK.",
    "....KQQQQQQQQQQK..",
    "...KQQQQQQQQQQK...",
    "..KQQQQQQQQQQQK...",
    ".KKKKKQQQQQQQQK...",
    "KKKMMMKKQQQQQQK...",
    ".KKKMMMMKKQQQQK...",
    "..KKKKKMMMKKKK....",
    "...KKKKKKKqqK.....",
    ".........KY.KY....",
    ".........KK.KK....",
]
# El segundo cuadro: parpadea y esconde el pico, como cuando ladea la cabeza.
_GALLITO_B = [f.replace("QEQ", "QQQ").replace("QYK", "QK.") for f in _GALLITO_BASE]
C["gallito"] = [_GALLITO_BASE, _GALLITO_BASE, _GALLITO_B]

# ── Delfín rosado saltando (32 × 16, 3 cuadros) ──
C["delfin"] = [
    [
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "...............KKKKK............",
        ".............KKPPPPPKKK.........",
        "...........KKPPPPPPPPPPKK.......",
        ".........KKPPPPPPPPPPPEPPKKKK...",
        "..KK...KKPPPPPPPPPPPPPPPPPPPPK..",
        "..KpKKKpPPPPPPPPPPPPPPPpppKKK...",
        "aAAKpppppppPPPPPPPPPpppKK..AAa..",
        "AAAAKKKKKKKpppppppKKKKAAAAAAAAAA",
        "AAAAAAAAAAAKKKKKKKAAAAAAAAAAAAAA",
    ],
    [
        "................................",
        "................................",
        "...................KKKK.........",
        ".................KKPPPPKK.......",
        "...............KKPPPPPPPPKK.....",
        ".............KKPPPPPPPPPEPPKKK..",
        "....KK.....KKPPPPPPPPPPPPPPPPPK.",
        "....KpK..KKPPPPPPPPPPPPPPPpppKK.",
        ".....KpKKPPPPPPPPPPPPPPppKKK....",
        "......KpppppPPPPPPPPpppK........",
        ".......KKKpppppppppKKK..........",
        "..........KKKKKKKKK.............",
        "................................",
        "aA....a......a..........a....Aa.",
        "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
        "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    ],
    [
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "........a...a.....a....a........",
        ".....a..aa.aaa...aaa..aa..a.....",
        "aA..aAa.AaAAaAa.AaAAa.aAa.aA..Aa",
        "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
        "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    ],
]

# ── Árbol amazónico, un shihuahuaco (24 × 32, 2 cuadros: la copa se mece) ──
def _arbol(desp: int) -> list[str]:
    copa = [
        "........KKKKKKKK........",
        ".....KKKGGLLGGGGKKK.....",
        "...KKGGLLLGGGGgGGGGKK...",
        "..KGGLLGGGGGgGGGLLGGGK..",
        ".KGGLGGGgGGGGGGGGLLGGGK.",
        "KGGGGGGGGGGLLGGgGGGGGGGK",
        "KGgGGLLGGGLLLGGGGGgGGGGK",
        "KGGGGGGGGGGGGGGGGGGLLGgK",
        ".KGGgGGGGgGGGLLGGGGGGGK.",
        "..KKGGGGGGGGGGGGGgGGKK..",
        "....KKKgGGKKKKGGGKKK....",
        "......KKKNKKKKNKKK......",
    ]
    tronco = [
        "..........KNNK..........",
        "..........KNnK..........",
        "..........KNNK..........",
        "..........KNnK..........",
        ".........KNNnNK.........",
        ".........KNNNNK.........",
        ".........KNnNNK.........",
        ".........KNNNnK.........",
        ".........KNNNNK.........",
        ".........KNnNNK.........",
        "........KNNNNNNK........",
        ".......KNNnNNNnNK.......",
        "......KNNK.KK.KNNK......",
        ".....KNNK......KNNK.....",
        "....KKKK........KKKK....",
        "........................",
        "GgGGgGGGGgGGGGgGGGGgGGGG",
        "gGGgGGgGGGGgGGgGGGgGGgGG",
        "................................"[:24],
        "........................",
    ]
    if desp:
        copa = ["." + f[:-1] for f in copa[:6]] + copa[6:]
    return copa + tronco
C["arbol"] = [_arbol(0), _arbol(1)]

# ── Los Andes (48 × 20, quieto) ──
C["andes"] = [[
    "................................................",
    "..............KK................................",
    ".............KSSK...............................",
    "............KSSSSK..............KK..............",
    "...........KSSSSSSK............KSSK.............",
    "..........KSSMSSSSSK..........KSSSSK............",
    ".........KSMMMSSMSSSK........KSSMSSSK...........",
    "........KMMMMMMMMMSSMK......KSMMMMSSSK..........",
    ".......KMMmMMMMMMMMMMMK....KMMMMMMMMMSK.........",
    "......KMMmmMMMMMmMMMMMMK..KMMmMMMMMMMMMK........",
    ".....KMMmmMMMMMmmMMMMMMMKKMMmmMMMMMmMMMMK.......",
    "....KMMmmMMMMMmmmMMMMMMMMMMmmMMMMMmmMMMMMK......",
    "...KMmmMMMMMMmmMMMMMMmMMMMMmMMMMMmmmMMMMMMK.....",
    "..KMmmMMMMMMmmMMMMMMmmMMMMMMMMMMmmMMMMMMMMMK....",
    ".KMmmMMMMMMMmMMMMMMmmMMMMMMMMMMMmMMMMMMmMMMMK...",
    "KGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG",
    "GGgGGGgGGGGgGGGGGgGGGGgGGGGGgGGGGGgGGGGgGGGGGgGG",
    "gGGGGgGGGGgGGGGgGGGGgGGGGGgGGGGgGGGGgGGGGgGGGGgG",
    "GGgGGGGgGGGGgGGGGgGGGGgGGGGgGGGGgGGGGgGGGGgGGGGG",
    "................................................",
]]

# ── El río (32 × 6, 2 cuadros que brillan) ──
C["rio"] = [
    ["AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", "AAaaAAAAAAAAaaAAAAAAAAaaAAAAAAAA", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", "AAAAAAAaaAAAAAAAAAaaAAAAAAAAaaAA", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"],
    ["AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", "AAAAAAaaAAAAAAAAAAaaAAAAAAAAAaaA", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", "AAaaAAAAAAAAaaAAAAAAAAAaaAAAAAAA", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"],
]

# ── Pajarito lejano (7 × 5, 2 cuadros: aleteo) ──
C["pajaro"] = [
    [".......", "W.....W", ".W...W.", "..WWW..", "......."],
    [".......", ".......", "..WWW..", ".W...W.", "W.....W"],
]

# ── La mascota: Obi, el satélite que observa (22 × 14, 3 cuadros: mira, parpadea, mira) ──
_OBI = [
    "..........KK..........",
    "..........KV..........",
    ".........KKKK.........",
    "KKKKKK..KDDDDK..KKKKKK",
    "KUuUuK.KDKKKKDK.KUuUuK",
    "KuUuUKKDKVVVVKDKKuUuUK",
    "KUuUuKDDKVHEVKDDKUuUuK",
    "KuUuUKKDKVVVVKDKKuUuUK",
    "KUuUuK.KDKKKKDK.KUuUuK",
    "KKKKKK..KDDDDK..KKKKKK",
    ".........KddK.........",
    "..........KK..........",
    "......................",
    "......................",
]
# El párpado: el ojo se cierra en una raya verde.
_OBI_PARPADEO = [
    f[:9] + ("KKKK" if y in (5, 7) else "vvvv") + f[13:] if y in (5, 6, 7) else f for y, f in enumerate(_OBI)
]
C["obi"] = [_OBI, _OBI, _OBI_PARPADEO]


# ════ Segunda tanda (2026-11-29, el usuario: «son demasiado simples y no están donde deberían»): criaturas con más cuadros,
# hechas para una escena con sentido (el Perú del mar a la selva) y para el tema de cada app. Se dibujan con código: un
# lienzo de puntos y unas pocas formas, para que todos los cuadros calcen. ════

def _lienzo(w: int, h: int) -> list[list[str]]:
    return [["."] * w for _ in range(h)]


def _pon(g: list[list[str]], x: int, y: int, c: str) -> None:
    if 0 <= y < len(g) and 0 <= x < len(g[0]):
        g[y][x] = c


def _caja(g: list[list[str]], x0: int, y0: int, x1: int, y1: int, c: str) -> None:
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            _pon(g, x, y, c)


def _filas(g: list[list[str]]) -> list[str]:
    return ["".join(f) for f in g]


# ── Cóndor andino planeando (34 × 13, 4 cuadros: las alas suben y bajan despacio, las plumas de la punta se abren) ──
def _condor(inclinacion: int) -> list[str]:
    g = _lienzo(34, 13)
    cx, cy = 17, 6
    for lado in (-1, 1):
        for dx in range(2, 16):
            y = cy + round(inclinacion * dx / 15)
            grosor = 3 if dx < 7 else 2 if dx < 12 else 1
            for k in range(grosor):
                _pon(g, cx + lado * dx, y + k, "B")
            # La franja blanca de arriba del ala, la seña del cóndor.
            if 3 <= dx <= 9:
                _pon(g, cx + lado * dx, y, "W")
            _pon(g, cx + lado * dx, y - 1, "K") if dx % 4 == 0 and dx > 11 else None
        # Las plumas de la punta, separadas como dedos.
        yp = cy + inclinacion
        for k, dy in enumerate((-1, 0, 1)):
            _pon(g, cx + lado * (16 - (k % 2)), yp + dy, "K")
    _caja(g, cx - 1, cy - 1, cx + 1, cy + 3, "B")   # cuerpo
    _caja(g, cx - 1, cy - 1, cx + 1, cy - 1, "W")   # collar blanco
    _pon(g, cx, cy - 2, "p")                         # cabeza
    _pon(g, cx, cy + 4, "K")                         # cola
    _pon(g, cx - 1, cy + 4, "K")
    _pon(g, cx + 1, cy + 4, "K")
    return _filas(g)


C["condor"] = [_condor(-3), _condor(-1), _condor(1), _condor(-1)]


# ── Barco pesquero (30 × 18, 4 cuadros: cabecea sobre la ola y el humo sube) ──
def _barco(k: int) -> list[str]:
    g = _lienzo(30, 18)
    sube = (0, 1, 0, -1)[k] + 1          # el casco sube y baja un punto
    y0 = 8 + sube
    # El casco: un trapecio rojo con su línea de flotación.
    for i, y in enumerate(range(y0, y0 + 4)):
        _caja(g, 2 + i, y, 26 - i // 2, y, "R" if i < 3 else "r")
        _pon(g, 2 + i, y, "K")
        _pon(g, 26 - i // 2, y, "K")
    _caja(g, 2, y0 - 1, 27, y0 - 1, "K")             # la borda
    _caja(g, 16, y0 - 5, 22, y0 - 2, "W")            # la caseta
    _caja(g, 16, y0 - 6, 22, y0 - 6, "K")
    _pon(g, 18, y0 - 4, "U"); _pon(g, 20, y0 - 4, "U")
    _caja(g, 23, y0 - 4, 23, y0 - 2, "d")            # la chimenea
    # El humo, que sube cuadro a cuadro.
    _pon(g, 24, y0 - 6 - (k % 2), "M")
    _pon(g, 25 + (k % 2), y0 - 8 - (k // 2), "M")
    _caja(g, 8, y0 - 8, 8, y0 - 2, "K")              # el mástil
    for i in range(6):                                # la pluma de la red
        _pon(g, 8 - i, y0 - 7 + i, "N")
    _pon(g, 3, y0 - 2, "d"); _pon(g, 3, y0 - 3, "d")  # el cable
    _caja(g, 9, y0 - 8, 11, y0 - 7, "R")             # la bandera
    _caja(g, 9, y0 - 7, 11, y0 - 7, "W")
    # El mar: dos filas de agua con crestas que corren.
    for y in (15, 16, 17):
        for x in range(30):
            _pon(g, x, y, "u" if y > 15 else "U")
    for x in range(k % 4, 30, 6):
        _pon(g, x, 15, "a"); _pon(g, x + 1, 15, "a")
    for x in range((k + 2) % 4, 30, 7):
        _pon(g, x, 16, "a")
    return _filas(g)


C["barco"] = [_barco(k) for k in range(4)]


# ── Cardumen de anchovetas (30 × 10, 4 cuadros: nadan y brillan al girar) ──
def _cardumen(k: int) -> list[str]:
    g = _lienzo(30, 10)
    peces = [(3, 1), (11, 0), (19, 2), (6, 4), (14, 5), (22, 5), (2, 7), (10, 8), (18, 8), (25, 7)]
    for i, (x, y) in enumerate(peces):
        x = x + ((k + i) % 2)                       # avanzan a saltos, no todos a la vez
        brilla = (k + i) % 4 == 0
        _pon(g, x, y, "d")                          # la cola
        _caja(g, x + 1, y, x + 3, y, "H" if brilla else "D")
        _pon(g, x + 4, y, "d")                      # la cabeza
        if y + 1 < 10:
            _pon(g, x + 2, y + 1, "d") if i % 3 == 0 else None
    return _filas(g)


C["cardumen"] = [_cardumen(k) for k in range(4)]


# ── Fuego (16 × 18, 4 cuadros: las lenguas cambian de altura y saltan chispas) ──
def _fuego(k: int) -> list[str]:
    g = _lienzo(16, 18)
    alturas = [
        [3, 6, 9, 7, 11, 14, 10, 13, 16, 12, 9, 11, 7, 5, 3, 2],
        [2, 5, 7, 10, 9, 12, 15, 11, 13, 14, 11, 8, 9, 6, 4, 2],
        [3, 4, 8, 9, 12, 11, 13, 16, 12, 10, 13, 10, 6, 7, 3, 2],
        [2, 6, 7, 11, 10, 14, 12, 14, 15, 11, 10, 9, 8, 4, 4, 2],
    ][k]
    for x, h in enumerate(alturas):
        for i in range(h):
            y = 17 - i
            borde = min(i, h - 1 - i, x, 15 - x)
            c = "R" if h - i <= 2 else "Q" if h - i <= 6 or x in (0, 1, 14, 15) else "Y"
            if c == "Y" and h - i > 9 and 4 <= x <= 11:
                c = "W"                              # el corazón, casi blanco
            _pon(g, x, y, c)
            del borde
    # Chispas que suben.
    for i, (x, y) in enumerate(((3, 2), (12, 1), (7, 0), (10, 3))):
        if (i + k) % 2 == 0:
            _pon(g, x, y + (k % 2), "Y")
    return _filas(g)


C["fuego"] = [_fuego(k) for k in range(4)]


# ── Draga de minería aluvial (34 × 18, 4 cuadros: la bomba tiembla, el chorro cae y el río se enturbia) ──
def _draga(k: int) -> list[str]:
    g = _lienzo(34, 18)
    t = k % 2                                        # el temblor del motor
    _caja(g, 4, 11, 29, 12, "N")                     # la balsa de troncos
    _caja(g, 4, 13, 29, 13, "n")
    for x in range(4, 30, 5):
        _pon(g, x, 11, "n"); _pon(g, x, 12, "n")
    _caja(g, 16, 6 - t, 22, 10, "Y")                 # el motor
    _caja(g, 16, 6 - t, 22, 6 - t, "K")
    _pon(g, 18, 8, "K"); _pon(g, 20, 8, "K")
    _caja(g, 23, 4 - t, 23, 10, "d")                 # el escape
    _pon(g, 24, 3 - t - (k // 2), "M"); _pon(g, 25, 1 - t, "M") if k % 2 else None
    # El techo de calamina sobre cuatro palos.
    _caja(g, 9, 3, 27, 3, "D"); _caja(g, 9, 4, 27, 4, "d")
    for x in (10, 26):
        _caja(g, x, 5, x, 10, "n")
    # La canaleta inclinada por donde baja la arena.
    for i in range(9):
        _pon(g, 5 + i, 10 - i // 2, "D")
        _pon(g, 5 + i, 11 - i // 2, "d") if i % 2 == 0 else None
    # La manguera que chupa el fondo y el chorro de lodo que cae.
    for i in range(5):
        _pon(g, 30 + (i // 2), 10 + i, "K")
    for i in range(3):
        _pon(g, 3 - (i // 2), 11 + i + (k % 2), "k")
    # El río: agua turbia alrededor de la balsa, clara lejos.
    for y in (14, 15, 16, 17):
        for x in range(34):
            turbia = 2 + k <= x <= 20 + k * 2 or y > 15 and x < 26
            _pon(g, x, y, "k" if turbia and (x + y + k) % 3 else "N" if turbia else "A")
    for x in range((k * 2) % 6, 34, 6):
        if g[14][x] == "A":
            _pon(g, x, 14, "a")
    return _filas(g)


C["draga"] = [_draga(k) for k in range(4)]


# ── El mar (32 × 6, 4 cuadros: la cresta corre) ──
def _mar(k: int) -> list[str]:
    g = _lienzo(32, 6)
    for y in range(6):
        for x in range(32):
            _pon(g, x, y, "U" if y < 3 else "u")
    for x in range(k * 2 % 8, 32, 8):
        _pon(g, x, 0, "a"); _pon(g, x + 1, 0, "W"); _pon(g, x + 2, 0, "a")
    for x in range((k * 2 + 4) % 8, 32, 8):
        _pon(g, x, 2, "a"); _pon(g, x + 1, 2, "a")
    for x in range((k + 1) % 5, 32, 5):
        _pon(g, x, 4, "U")
    return _filas(g)


C["mar"] = [_mar(k) for k in range(4)]


# ── El haz de Obi (10 × 20, 4 cuadros: un cono de luz que barre) ──
def _haz(k: int) -> list[str]:
    g = _lienzo(10, 20)
    for y in range(20):
        medio = 4.5 + (k - 1.5) * y * 0.08
        ancho = 0.5 + y * 0.2
        for x in range(10):
            if abs(x - medio) <= ancho and (x + y + k) % 2 == 0:
                _pon(g, x, y, "V" if abs(x - medio) > ancho - 1 else "v")
    return _filas(g)


C["haz"] = [_haz(k) for k in range(4)]


def validar() -> None:
    malos = []
    for nombre, cuadros in C.items():
        ancho = len(cuadros[0][0])
        alto = len(cuadros[0])
        for k, cuadro in enumerate(cuadros):
            if len(cuadro) != alto:
                malos.append(f"{nombre}[{k}] tiene {len(cuadro)} filas, no {alto}")
            for y, fila in enumerate(cuadro):
                if len(fila) != ancho:
                    malos.append(f"{nombre}[{k}] fila {y}: {len(fila)} de ancho, no {ancho}")
                extra = set(fila) - set(PALETA) - {"."}
                if extra:
                    malos.append(f"{nombre}[{k}] fila {y}: colores {extra}")
    if malos:
        print("\n".join(malos))
        sys.exit(1)


def hoja(escala: int = 8) -> pathlib.Path:
    filas = []
    for nombre, cuadros in C.items():
        w, h = len(cuadros[0][0]), len(cuadros[0])
        im = Image.new("RGB", ((w + 2) * escala * len(cuadros) + 10, h * escala + 24), (16, 24, 20))
        d = ImageDraw.Draw(im)
        for k, cuadro in enumerate(cuadros):
            for y, fila in enumerate(cuadro):
                for x, c in enumerate(fila):
                    if c != ".":
                        x0 = 5 + k * (w + 2) * escala + x * escala
                        d.rectangle([x0, y * escala, x0 + escala - 1, y * escala + escala - 1], fill=PALETA[c])
        d.text((5, h * escala + 6), nombre, fill=(230, 240, 230))
        filas.append(im)
    ancho = max(i.width for i in filas)
    total = Image.new("RGB", (ancho, sum(i.height for i in filas)), (16, 24, 20))
    y = 0
    for i in filas:
        total.paste(i, (0, y))
        y += i.height
    destino = pathlib.Path(tempfile.gettempdir()) / "pixel-gobserva" / "criaturas.png"
    destino.parent.mkdir(exist_ok=True)
    total.save(destino)
    return destino


def escribir_ts() -> None:
    from detalle import detallar

    C2, paleta, parpados = detallar(C, PALETA)
    lineas = [
        "/**",
        " * Las criaturas en pixel art de Gobserva Naturaleza: jaguar, oso de anteojos, guacamayo, gallito de las rocas, delfín",
        " * rosado, el árbol, los Andes, el río, los pajaritos y Obi, el satélite que observa. Cada una con su paleta fija (son",
        " * ilustraciones, no cambian con el tema) y sus cuadros de animación. Al doble de detalle (DETALLE) con luz y sombra de",
        " * tono corrido y trama (scripts/pixel/detalle.py). Generado por frontend/scripts/pixel/criaturas.py: no editar a mano.",
        " */",
        "/** Cuántos píxeles del dibujo van en un píxel del diseño original: el tamaño en pantalla no cambia, el detalle sí. */",
        "export const DETALLE = 2;",
        f"export const PALETA_CRIATURAS: Record<string, string> = {json.dumps(paleta, ensure_ascii=False)};",
        "",
        "/** Los ojos que parpadean: el color del párpado y sus píxeles (sólo donde el ojo no se mueve entre cuadros). */",
        f"export const PARPADOS: Partial<Record<string, {{ c: string; p: [number, number][] }}>> = {json.dumps(parpados, ensure_ascii=False)};",
        "",
        "export const CRIATURAS = {",
    ]
    for nombre, cuadros in C2.items():
        lineas.append(f"  {nombre}: {json.dumps(cuadros, ensure_ascii=False)},")
    lineas += ["} satisfies Record<string, string[][]>;", "", "export type NombreCriatura = keyof typeof CRIATURAS;", ""]
    p = pathlib.Path(__file__).resolve().parents[2] / "components" / "naturaleza" / "pixel" / "criaturas.ts"
    p.write_text("\n".join(lineas), encoding="utf-8")
    print("criaturas.ts:", p.stat().st_size, "bytes")


if __name__ == "__main__":
    validar()
    print("hoja:", hoja())
    escribir_ts()
