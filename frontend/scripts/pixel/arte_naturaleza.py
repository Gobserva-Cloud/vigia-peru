"""Los dibujos de Gobserva Naturaleza (2026-11-27). Mismo método que arte_car.py: filas a mano, validadas. agregar(S) los
suma a S.

De 18 x 16, como los de Car. Colores del mundo Píxel:
  #  línea      =  línea media     +  relleno tenue     L  la marca (la copa del árbol)   l  la marca tenue
  S  el fuego (la piel)            H  la madera (el pelo)                  C  lo claro (la llama, el papel)
  k  lo oscuro                     w  el fondo (los paneles del satélite)
Las capas se animan a pasos con las clases px-* de globals.css: la hoja que cae, la luz del satélite, la llama.
"""

ARBOL = [
    "......######......",
    "....##LLLLLL##....",
    "...#LLLLLLLLLL#...",
    "..#LLLLlLLLLLLL#..",
    "..#LLLLLLLLlLLL#..",
    ".#LLlLLLLLLLLLLL#.",
    ".#LLLLLLLLLLLlLL#.",
    ".#LLLLLLLLLLLLLL#.",
    "..#LLLLlLLLLLLL#..",
    "...##LLLLLLLL##...",
    ".....###HH###.....",
    ".......#HH#.......",
    ".......#HH#.......",
    ".......#HH#.......",
    ".....##HHHH##.....",
    "==..==..==..==..==",
]
# La hoja que cae, en dos cuadros.
HOJA_A = ["." * 18] * 11 + ["...............L..", "." * 18, "." * 18, "." * 18, "." * 18]
HOJA_B = ["." * 18] * 13 + ["..............L...", "." * 18, "." * 18]

# El tocón: el bosque que ya no está.
TOCON = [
    "..................",
    "..................",
    "..................",
    "..................",
    "..................",
    "......########....",
    "....##CCCCCCCC##..",
    "...#CC=CCCC=CCC#..",
    "...#C=CC==CC=CC#..",
    "...##CCCCCCCC###..",
    "...#HH##HHHHHH#...",
    "...#HHHHH#HHHH#...",
    "...#HHHHHHHH#H#...",
    "..##HHHHHHHHHH##..",
    ".#HH#HHHHHHHH#HH#.",
    "==..==..==..==..==",
]

# El satélite: la vista desde arriba.
SATELITE = [
    "..................",
    "..................",
    "........#.........",
    "......#####.......",
    "#####.#CCC#.#####.",
    "#www#=#CCC#=#www#.",
    "#=w=#.#CkC#.#=w=#.",
    "#www#=#CCC#=#www#.",
    "#=w=#.#CCC#.#=w=#.",
    "#www#=#CCC#=#www#.",
    "#####.#####.#####.",
    "......#=+=#.......",
    ".......#+#........",
    "........#.........",
    "..................",
    "..................",
]
LUZ = ["." * 18, "........L.........", *["." * 18] * 14]
SENAL = ["." * 18] * 14 + [".......l.l........", "......l...l......."]

# El fuego: los focos de calor.
FUEGO = [
    "..................",
    "........S.........",
    ".......SS.........",
    ".......SSS..S.....",
    "......SSSS.SS.....",
    ".....SSSCSSSS.....",
    ".....SSCCSSSSS....",
    "....SSSCCCSSSS....",
    "....SSCCCCCSSS....",
    "....SSCCCCCSSS....",
    ".....SSCCCSSS.....",
    "......SSSSSS......",
    "....HH#HHHH#HH....",
    "...#HHHH##HHHH#...",
    "....##..##..##....",
    "=.=.=.=.=.=.=.=.=.",
]
LLAMA_A = [".........S........", *["." * 18] * 1, "............S.....", *["." * 18] * 13]
LLAMA_B = ["." * 18, ".......S.....S....", *["." * 18] * 1, "..........S.......", *["." * 18] * 12]

# El letrero de un área natural protegida.
LETRERO = [
    "..................",
    ".################.",
    ".#HHHHHHHHHHHHHH#.",
    ".#HHHHHHLLHHHHHH#.",
    ".#HHHHHLLLLHHHHH#.",
    ".#HHHHLLLLLLHHHH#.",
    ".#HHHHHHkkHHHHHH#.",
    ".#HHHHHHkkHHHHHH#.",
    ".################.",
    "...#H#......#H#...",
    "...#H#......#H#...",
    "...#H#......#H#...",
    "...#H#......#H#...",
    "...#H#......#H#...",
    "..##H##....##H##..",
    "==..==..==..==..==",
]

# La balanza: las sanciones.
BALANZA = [
    "........LL........",
    "..##############..",
    "..#.....##.....#..",
    ".#.#....##....#.#.",
    ".#.#....##....#.#.",
    "#...#...##...#...#",
    "#CCCC#..##..#CCCC#",
    ".####...##...####.",
    "........##........",
    "........##........",
    "........##........",
    "........##........",
    "......######......",
    ".....#++++++#.....",
    "....##########....",
    "..................",
]


# La draga: la minería en los ríos (Madre de Dios, el Nanay). Echa humo.
DRAGA = [
    "..................",
    "..................",
    "..........#.......",
    ".........###......",
    "....#########.....",
    "....#CCCCCCC#.....",
    "....#CwwCwwC#.....",
    "....#CCCCCCC#..#..",
    "..###########.##..",
    ".#HHHHHHHHHHHH#...",
    "..#HHHHHHHHHH#....",
    "...##########.....",
    "=.=.=.=.=.=.=.=.=.",
    ".=.=.=.=.=.=.=.=.=",
    "..................",
    "..................",
]
HUMO_A = [".........+........", "..........+.......", *["." * 18] * 14]
HUMO_B = ["...........+......", ".........+........", *["." * 18] * 14]
OLA_A = ["." * 18] * 12 + ["=.=.=.=.=.=.=.=.=.", "." * 18, "." * 18, "." * 18]
OLA_B = ["." * 18] * 12 + [".=.=.=.=.=.=.=.=.=", "." * 18, "." * 18, "." * 18]

# La pepita de oro.
PEPITA = [
    "..................",
    "..................",
    "..................",
    "......#####.......",
    "....##SSSSS##.....",
    "...#SSCCSSSSS#....",
    "..#SSCCSSSSSSS#...",
    "..#SSSSSSSHSSSS#..",
    ".#SSSSHSSSSSSSS#..",
    ".#SSSSSSSSSSHSS#..",
    "..#SSSSSSSSSSS#...",
    "...##SSSSSSS##....",
    ".....#######......",
    "..................",
    "..................",
    "..................",
]
BRILLO = ["." * 18] * 4 + ["..............C...", ".............CCC..", "..............C...", *["." * 18] * 9]

# El guacamayo verde (Ara militaris): verde, la cara clara, el pico oscuro.
GUACAMAYO = [
    "..................",
    ".......####.......",
    "......#LLLL#......",
    ".....#LCCkLL#.....",
    ".....#LCCLLkk#....",
    ".....#LLLLLLkk#...",
    "......#LLLLLL#....",
    ".....#LLLLLLL#....",
    "....#LLlLLLLL#....",
    "....#LllLLLLL#....",
    "....#LLlLLLL#.....",
    ".....#LLLLLL#.....",
    "......##HH##......",
    ".....#HHHHHHHH#...",
    "........#S#.......",
    "........#S#.......",
]
PARPADEO_GUACAMAYO = ["." * 18] * 3 + [".......CCk........", *["." * 18] * 12]

# La rana (dendrobates): verde con puntos oscuros, ojos grandes.
RANA = [
    "..................",
    "..................",
    "..................",
    "....###....###....",
    "...#kCk#..#kCk#...",
    "...#LLL####LLL#...",
    "..#LLkLLLLLLkLL#..",
    "..#LLLLLkLLLLLL#..",
    "..#LkLLLLLLLkLL#..",
    "...#LLLLkLLLLL#...",
    "..##LL######LL##..",
    ".#LL#........#LL#.",
    ".####........####.",
    "..................",
    "..................",
    "..................",
]
OJOS_RANA = ["." * 18] * 4 + ["...#kkk#..#kkk#...", *["." * 18] * 11]

# El mono (machín): café, la cara clara, la cola enroscada.
MONO = [
    "......####........",
    ".....#HHHH#.......",
    "....#HSSSSH#......",
    "....#SkSSkS#......",
    "....#SSSSSS#......",
    ".....#SkkS#.......",
    "......####........",
    ".....#HHHH#.......",
    "....#HHHHHH#..##..",
    "...#H#HHHH#H##HH#.",
    "...#S#HHHH#S#..#H#",
    ".....#HHHH#....#H#",
    ".....#H##H#...#H#.",
    ".....#H##H#.##H#..",
    "....##S##S###H#...",
    "..................",
]

# La orquídea: flores claras y hojas verdes.
ORQUIDEA = [
    "..................",
    "....###...........",
    "...#CCC#..###.....",
    "..#CCSCC##CCC#....",
    "...#CCC#.#CCSCC#..",
    "....#H#...#CCC#...",
    "....#H#....#H#....",
    ".....#H#..#H#.....",
    "......#H##H#......",
    ".......#HH#.......",
    "...###..#H#..###..",
    "..#LLL#.#H#.#LLL#.",
    "...#LLL##H##LLL#..",
    "....#LLLLHLLLL#...",
    ".....##########...",
    "..................",
]

def _valida(nombre, filas):
    assert len(filas) == 16 and all(len(f) == 18 for f in filas), f"{nombre} no mide 18 x 16: {[len(f) for f in filas]}"


def agregar(S):
    sprites = {
        "arbol": (ARBOL, [("hojaA", "alternaA", HOJA_A), ("hojaB", "alternaB", HOJA_B)]),
        "tocon": (TOCON, []),
        "satelite": (SATELITE, [("luz", "parpadeo", LUZ), ("senal", "late", SENAL)]),
        "fuego": (FUEGO, [("llamaA", "alternaA", LLAMA_A), ("llamaB", "alternaB", LLAMA_B)]),
        "letrero": (LETRERO, []),
        "balanza": (BALANZA, []),
        "draga": (DRAGA, [("humoA", "alternaA", HUMO_A), ("humoB", "alternaB", HUMO_B), ("olaA", "alternaA", OLA_A), ("olaB", "alternaB", OLA_B)]),
        "pepita": (PEPITA, [("brillo", "parpadeo", BRILLO)]),
        "guacamayo": (GUACAMAYO, [("ojo", "parpadeo", PARPADEO_GUACAMAYO)]),
        "rana": (RANA, [("ojos", "parpadeo", OJOS_RANA)]),
        "mono": (MONO, []),
        "orquidea": (ORQUIDEA, []),
    }
    for nombre, (base, capas) in sprites.items():
        _valida(nombre, base)
        for c, _, filas in capas:
            _valida(f"{nombre}.{c}", filas)
        S[nombre] = {"base": base, "capas": [{"nombre": c, "anim": a, "filas": filas} for c, a, filas in capas]}
