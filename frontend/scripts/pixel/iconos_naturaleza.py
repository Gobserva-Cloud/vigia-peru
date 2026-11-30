"""
Los íconos en pixel art de Gobserva Naturaleza (el menú, los capítulos de la portada, los indicadores): 12 × 12, de un solo
color (toman el del texto: `currentColor`), dibujados a mano para leerse a 15 o 18 px. Escribe
frontend/components/naturaleza/pixel/iconosPixel.ts y una hoja de contacto en %TEMP%/pixel-gobserva/iconos.png.

    python frontend/scripts/pixel/iconos_naturaleza.py

'#' es el trazo; '+' es el mismo color a media opacidad (un relleno o un brillo); '.' es vacío.
"""
import json
import pathlib
import sys
import tempfile

from PIL import Image, ImageDraw

I: dict[str, list[str]] = {}

# Explorar: la brújula, con la aguja en diagonal.
I["explorar"] = [
    "....####....",
    "..##....##..",
    ".#........#.",
    ".#.....##.#.",
    "#.....###..#",
    "#....##+#..#",
    "#..#+##....#",
    "#..###.....#",
    ".#.##.....#.",
    ".#........#.",
    "..##....##..",
    "....####....",
]

# Flora y fauna: la huella de un felino.
I["flora"] = [
    "............",
    "...##..##...",
    "...##..##...",
    ".#........#.",
    "##........##",
    "##..####..##",
    "...######...",
    "..########..",
    "..########..",
    "..########..",
    "...##..##...",
    "............",
]

# Deforestación: un árbol en pie y, a su lado, un tocón recién cortado.
I["deforestacion"] = [
    "...##.......",
    "..####......",
    ".######.....",
    "########....",
    ".######.....",
    "########....",
    "########....",
    ".######.....",
    "...##.......",
    "...##..####.",
    "...##..#++#.",
    "############",
]

# Áreas protegidas: el escudo con un árbol adentro.
I["areas"] = [
    "############",
    "#..........#",
    "#....##....#",
    "#...####...#",
    "#..######..#",
    "#.########.#",
    "#....##....#",
    ".#...##...#.",
    ".#........#.",
    "..#......#..",
    "...##..##...",
    ".....##.....",
]

# Incendios: la llama, con su corazón más claro.
I["incendios"] = [
    ".....#......",
    ".....##.....",
    "....###.....",
    "....####..#.",
    "...#####.##.",
    "..#########.",
    ".####+######",
    ".###+++#####",
    ".##++++++###",
    ".##+++++++##",
    "..##+++++##.",
    "...#######..",
]

# Quién incumple: la balanza.
I["quien"] = [
    ".....##.....",
    "############",
    ".#...##...#.",
    ".#...##...#.",
    "#.#..##..#.#",
    "#.#..##..#.#",
    "###..##..###",
    "+++..##..+++",
    ".....##.....",
    ".....##.....",
    "...######...",
    "..########..",
]

# Normas y metas: la hoja con la esquina doblada y sus renglones.
I["normas"] = [
    "#######.....",
    "#.....##....",
    "#.....#+#...",
    "#.....####..",
    "#.###....#..",
    "#........#..",
    "#.######.#..",
    "#........#..",
    "#.#####..#..",
    "#........#..",
    "#........#..",
    "##########..",
]

# Fuentes: la base de datos, en tres discos.
I["fuentes"] = [
    "..########..",
    ".#........#.",
    "#..........#",
    "#+########+#",
    "#..........#",
    "#+########+#",
    "#..........#",
    "#+########+#",
    "#..........#",
    "#..........#",
    ".#........#.",
    "..########..",
]

# El visor satelital: el satélite, con sus dos paneles.
I["satelite"] = [
    "...#....#...",
    "....####....",
    ".....##.....",
    "###.####.###",
    "#+#.####.#+#",
    "############",
    "#+#.####.#+#",
    "###.####.###",
    "....####....",
    ".....##.....",
    "....#..#....",
    "...#....#...",
]

# Minería ilegal: el pico.
I["mineria"] = [
    "..######....",
    ".##....###..",
    "##.......##.",
    "#.......###.",
    ".......####.",
    "......##..##",
    ".....##....#",
    "....##......",
    "...##.......",
    "..##........",
    ".##.........",
    "##..........",
]

# El menú: tres barras de cuadros.
I["menu"] = [
    "............",
    "............",
    "##########..",
    "##########..",
    "............",
    "##########..",
    "##########..",
    "............",
    "######......",
    "######......",
    "............",
    "............",
]

# Cerrar: la equis.
I["cerrar"] = [
    "............",
    ".##......##.",
    ".###....###.",
    "..###..###..",
    "...######...",
    "....####....",
    "....####....",
    "...######...",
    "..###..###..",
    ".###....###.",
    ".##......##.",
    "............",
]

# Lugar: el marcador.
I["lugar"] = [
    "...######...",
    "..##....##..",
    ".##......##.",
    ".#...##...#.",
    ".#..####..#.",
    ".#...##...#.",
    ".##......##.",
    "..##....##..",
    "...##..##...",
    "....####....",
    ".....##.....",
    "............",
]

# Ave (las especies de aves).
I["ave"] = [
    "............",
    "...###......",
    "..#####.....",
    "#####+#.....",
    "..######....",
    "...#######..",
    "...########.",
    "....#######.",
    ".....####...",
    "......#.#...",
    "......#.#...",
    ".....##.##..",
]

# Hoja (las plantas).
I["hoja"] = [
    "........####",
    "......######",
    ".....####+##",
    "....####+###",
    "...####+####",
    "..####+####.",
    "..###+####..",
    "..##+####...",
    "..#+####....",
    "..+#####....",
    ".#..........",
    "#...........",
]

# Alerta (el rombo con el signo).
I["alerta"] = [
    ".....##.....",
    "....####....",
    "...##..##...",
    "...##..##...",
    "..###..###..",
    "..###..###..",
    ".####..####.",
    ".##########.",
    "#####..#####",
    "#####..#####",
    "############",
    "............",
]

# Reproducir y pausar, para la línea del tiempo.
I["play"] = [
    "..#.........",
    "..##........",
    "..###.......",
    "..####......",
    "..#####.....",
    "..######....",
    "..######....",
    "..#####.....",
    "..####......",
    "..###.......",
    "..##........",
    "..#.........",
]
I["pausa"] = [
    "............",
    "..###..###..",
    "..###..###..",
    "..###..###..",
    "..###..###..",
    "..###..###..",
    "..###..###..",
    "..###..###..",
    "..###..###..",
    "..###..###..",
    "..###..###..",
    "............",
]

# Flecha a la derecha.
I["flecha"] = [
    "............",
    "......#.....",
    "......##....",
    "......###...",
    "#########...",
    "##########..",
    "##########..",
    "#########...",
    "......###...",
    "......##....",
    "......#.....",
    "............",
]


# Capas del mapa: tres rombos apilados.
I["capas"] = [
    ".....##.....",
    "...######...",
    ".##########.",
    "...######...",
    "#....##....#",
    ".##......##.",
    "...######...",
    "#....##....#",
    ".##......##.",
    "...######...",
    ".....##.....",
    "............",
]

# Ampliar a pantalla completa: las cuatro esquinas.
I["ampliar"] = [
    "####....####",
    "#..........#",
    "#..........#",
    "#..........#",
    "............",
    "............",
    "............",
    "............",
    "#..........#",
    "#..........#",
    "#..........#",
    "####....####",
]

# Descargar: la flecha hacia abajo sobre su bandeja.
I["descargar"] = [
    ".....##.....",
    ".....##.....",
    ".....##.....",
    ".....##.....",
    ".#...##...#.",
    ".##..##..##.",
    "..########..",
    "...######...",
    "....####....",
    "#....##....#",
    "#..........#",
    "############",
]

# Acercar y alejar una imagen.
I["mas"] = [
    "............",
    ".....##.....",
    ".....##.....",
    ".....##.....",
    ".....##.....",
    ".##########.",
    ".##########.",
    ".....##.....",
    ".....##.....",
    ".....##.....",
    ".....##.....",
    "............",
]
I["menos"] = [
    "............",
    "............",
    "............",
    "............",
    "............",
    ".##########.",
    ".##########.",
    "............",
    "............",
    "............",
    "............",
    "............",
]


# Mi ubicación: una mira con su punto.
I["ubicacion"] = [
    ".....##.....",
    ".....##.....",
    "...######...",
    "..##....##..",
    "..#......#..",
    "###..##..###",
    "###..##..###",
    "..#......#..",
    "..##....##..",
    "...######...",
    ".....##.....",
    ".....##.....",
]

# Copiar el enlace: dos eslabones.
I["enlace"] = [
    "............",
    "......#####.",
    ".....##...##",
    ".....#.....#",
    "..####..#..#",
    ".##..#.##.##",
    "##.##.#..##.",
    "#..#..####..",
    "#.....#.....",
    "##...##.....",
    ".#####......",
    "............",
]

# Ver todo el país: el marco con la casa adentro.
I["inicio"] = [
    ".....##.....",
    "....####....",
    "...######...",
    "..########..",
    ".##########.",
    "############",
    "..########..",
    "..###..###..",
    "..###..###..",
    "..###..###..",
    "..###..###..",
    "............",
]

# Subir.
I["arriba"] = [
    ".....##.....",
    "....####....",
    "...######...",
    "..########..",
    ".##.####.##.",
    ".....##.....",
    ".....##.....",
    ".....##.....",
    ".....##.....",
    ".....##.....",
    ".....##.....",
    "............",
]


def validar() -> None:
    malos = []
    for nombre, filas in I.items():
        if len(filas) != 12:
            malos.append(f"{nombre}: {len(filas)} filas")
        for y, f in enumerate(filas):
            if len(f) != 12:
                malos.append(f"{nombre} fila {y}: {len(f)} de ancho")
            if set(f) - set("#+."):
                malos.append(f"{nombre} fila {y}: {set(f) - set('#+.')}")
    if malos:
        print("\n".join(malos))
        sys.exit(1)


def hoja(escala: int = 3) -> pathlib.Path:
    """Cada ícono a 1 ×, 1,5 × y a la escala de revisión, en claro y en oscuro."""
    nombres = list(I)
    celda = 12 * escala + 16
    im = Image.new("RGB", (celda * len(nombres), (celda + 14) * 2), (7, 19, 14))
    d = ImageDraw.Draw(im)
    d.rectangle([0, celda + 14, im.width, im.height], fill=(244, 246, 242))
    for k, n in enumerate(nombres):
        for fila, (tinta, medio) in enumerate([((97, 242, 140), (52, 128, 77)), ((23, 33, 27), (140, 150, 144))]):
            oy = fila * (celda + 14) + 4
            for y, f in enumerate(I[n]):
                for x, c in enumerate(f):
                    if c == ".":
                        continue
                    x0 = k * celda + 8 + x * escala
                    d.rectangle([x0, oy + y * escala, x0 + escala - 1, oy + y * escala + escala - 1], fill=tinta if c == "#" else medio)
            d.text((k * celda + 4, oy + 12 * escala + 2), n[:7], fill=(160, 170, 165))
    destino = pathlib.Path(tempfile.gettempdir()) / "pixel-gobserva" / "iconos.png"
    destino.parent.mkdir(exist_ok=True)
    im.save(destino)
    return destino


def escribir_ts() -> None:
    lineas = [
        "/**",
        " * Los íconos en pixel art de Gobserva Naturaleza: 12 × 12, de un solo color ('#' el trazo, '+' a media opacidad).",
        " * Generado por frontend/scripts/pixel/iconos_naturaleza.py: no editar a mano.",
        " */",
        "export const ICONOS_PIXEL = {",
    ]
    for n, filas in I.items():
        lineas.append(f"  {n}: {json.dumps(filas)},")
    lineas += ["} satisfies Record<string, string[]>;", "", "export type NombreIconoPixel = keyof typeof ICONOS_PIXEL;", ""]
    p = pathlib.Path(__file__).resolve().parents[2] / "components" / "naturaleza" / "pixel" / "iconosPixel.ts"
    p.write_text("\n".join(lineas), encoding="utf-8")
    print("iconosPixel.ts:", p.stat().st_size, "bytes")


if __name__ == "__main__":
    validar()
    print("hoja:", hoja())
    escribir_ts()
