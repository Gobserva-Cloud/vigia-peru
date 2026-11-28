"""
Las criaturas en pixel art de Gobserva Naturaleza (2026-11-27, el brief «Nature Intelligence»: «pixel art de calidad 16-bit,
paletas limitadas, siluetas reconocibles, animaciones frame-by-frame»). A diferencia de los sprites de la marca (arte.py,
que se pintan con los colores del tema), éstas son ilustraciones: cada una tiene su paleta fija, la de su animal.

Cada criatura es una lista de cuadros; cada cuadro, filas de caracteres; cada carácter, un color de PALETA ('.' vacío).
Este script valida los tamaños, dibuja una hoja de contacto (para revisar el dibujo a ojo) y escribe
frontend/components/naturaleza/criaturas.ts.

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
    lineas = [
        "/**",
        " * Las criaturas en pixel art de Gobserva Naturaleza: jaguar, oso de anteojos, guacamayo, gallito de las rocas, delfín",
        " * rosado, el árbol, los Andes, el río, los pajaritos y Obi, el satélite que observa. Cada una con su paleta fija (son",
        " * ilustraciones, no cambian con el tema) y sus cuadros de animación. Generado por frontend/scripts/pixel/criaturas.py:",
        " * no editar a mano.",
        " */",
        f"export const PALETA_CRIATURAS: Record<string, string> = {json.dumps(PALETA)};",
        "",
        "export const CRIATURAS = {",
    ]
    for nombre, cuadros in C.items():
        lineas.append(f"  {nombre}: {json.dumps(cuadros)},")
    lineas += ["} satisfies Record<string, string[][]>;", "", "export type NombreCriatura = keyof typeof CRIATURAS;", ""]
    p = pathlib.Path(__file__).resolve().parents[2] / "components" / "naturaleza" / "criaturas.ts"
    p.write_text("\n".join(lineas), encoding="utf-8")
    print("criaturas.ts:", p.stat().st_size, "bytes")


if __name__ == "__main__":
    validar()
    print("hoja:", hoja())
    escribir_ts()
