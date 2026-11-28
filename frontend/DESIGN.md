---
name: Gobserva
description: Los productos de Gobserva (Empleo, Licitaciones, Obras, Salud, Car, Naturaleza) en el mundo Píxel, un color por producto, de noche y de día.
colors:
  carbon-fondo: "#0B0F0F"
  carbon-tarjeta: "#111717"
  carbon-hundido: "#192121"
  carbon-borde-marcado: "#2C3939"
  carbon-filete: "#212C2C"
  carbon-lienzo: "#050808"
  tinta: "#E7F0EE"
  tinta-suave: "#BECDCA"
  tinta-tenue: "#8FA3A0"
  dia-fondo: "#F2F4F3"
  dia-tarjeta: "#FFFFFF"
  dia-hundido: "#EEF1F0"
  dia-filete: "#DEE3E1"
  dia-tinta: "#111817"
  dia-tinta-suave: "#374442"
  dia-tinta-tenue: "#505F5C"
  salud: "#3EE6C9"
  salud-dia: "#0A7266"
  empleo: "#B9A0FF"
  empleo-dia: "#5B35C9"
  licitaciones: "#6DB4FF"
  licitaciones-dia: "#1D5DB8"
  obras: "#FF9A55"
  obras-dia: "#A9480C"
  car: "#FFD23F"
  car-dia: "#7A5A00"
  naturaleza: "#61F28C"
  naturaleza-dia: "#176B3A"
  naturaleza-banda-dia: "#10271C"
  riesgo-alto: "#FF5A4D"
  riesgo-medio: "#FFB020"
  verificado: "#3DDC97"
  nat-suelo: "#242A23"
  nat-bosque-1: "#1A3A24"
  nat-bosque-2: "#1E542C"
  nat-bosque-3: "#286E38"
  nat-perdida: "#D69656"
  nat-perdida-texto: "#E28E46"
  nat-alerta: "#FFCC70"
  nat-fuego: "#FF6E40"
  nat-suelo-dia: "#E4E2D8"
  nat-bosque-3-dia: "#68A864"
  nat-perdida-dia: "#844016"
  nat-alerta-dia: "#D6400C"
  nat-fuego-dia: "#C83614"
  nat-oro: "#F4C448"
  nat-oro-dia: "#966808"
  nat-agua: "#2C6270"
  nat-poza: "#46B0A0"
  nat-lodo: "#967040"
  nat-alerta-geobosques: "#FF8C28"
  nat-alerta-geobosques-ultima: "#FFE23C"
typography:
  vitrina:
    fontFamily: "Space Grotesk, system-ui, sans-serif"
    fontSize: "48px"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  titulo:
    fontFamily: "Space Grotesk, system-ui, sans-serif"
    fontSize: "32px"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  cifra:
    fontFamily: "Space Grotesk, system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 700
    lineHeight: 1
    fontFeature: "tnum"
  seccion:
    fontFamily: "Space Grotesk, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.25
  bloque:
    fontFamily: "Space Grotesk, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: 1.375
  cuerpo:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.625
  dato:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    fontFeature: "tnum"
  meta:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
  micro:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 400
  marca:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "18px"
    fontWeight: 700
    letterSpacing: "-0.06em"
rounded:
  celda: "0px"
  md: "6px"
  lg: "8px"
  xl: "10px"
  2xl: "12px"
  3xl: "16px"
  full: "9999px"
spacing:
  hueco-celda: "1px"
  dentro: "12px"
  bloque: "20px"
  seccion: "48px"
  margen-celular: "16px"
  margen-tableta: "24px"
  margen-escritorio: "32px"
components:
  accion-primaria:
    backgroundColor: "{colors.naturaleza}"
    textColor: "{colors.carbon-fondo}"
    rounded: "{rounded.full}"
    padding: "10px 20px"
    height: "40px"
    typography: "{typography.dato}"
  accion-secundaria:
    backgroundColor: "{colors.carbon-fondo}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.full}"
    padding: "10px 20px"
    height: "40px"
  boton-herramienta:
    backgroundColor: "{colors.naturaleza}"
    textColor: "{colors.carbon-fondo}"
    rounded: "{rounded.lg}"
    size: "44px"
  pestana-enlace:
    textColor: "{colors.tinta-suave}"
    typography: "{typography.dato}"
    height: "44px"
    padding: "0 12px"
  pestana-enlace-activa:
    textColor: "{colors.tinta}"
  puerta:
    backgroundColor: "{colors.carbon-fondo}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.2xl}"
    padding: "20px"
  placa-producto:
    backgroundColor: "{colors.carbon-hundido}"
    textColor: "{colors.naturaleza}"
    rounded: "{rounded.md}"
    padding: "2px 6px"
    typography: "{typography.marca}"
  campo:
    backgroundColor: "{colors.carbon-fondo}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.md}"
    height: "44px"
    padding: "0 8px"
---

# Design System: Gobserva

## Overview

**Creative North Star: "El Estado en cuadros"**

Gobserva mira lo público y lo dibuja con cuadros. Todo sale de la misma rejilla que el ojo y la lupa de la marca: los personajes y lugares de cada producto son sprites de píxeles, el mapa del Perú de Naturaleza es una grilla de unos 6 mil cuadros y lo que se mueve lo hace a saltos, un cuadro por vez. Sobre esa rejilla, la interfaz es sobria: superficies planas con filete de 1 px, letra de producto, cifras tabulares y una sola voz de color por producto. La noche (carbón casi negro) es el modo por defecto; el día (papel blanco sobre un gris verdoso) se elige con el botón de modo y conserva los mismos roles.

Cada producto vive en su marco (`MarcoProducto`): cabecera pegada arriba con la marca «gobserva_» y la placa del producto, su menú, el botón de día y noche y una acción; el contenido; y un pie en banda oscura con los demás productos y las fuentes. Lo único que cambia de un producto a otro es el acento (`data-producto`), los sprites y, cuando un producto lo necesita, una familia de tokens propia (Naturaleza: `--nat-*`). La densidad es la de una herramienta que se lee en el celular: listas de diez, detalle en pestañas, páginas cortas.

El diseño baja el tono donde el dato es fuerte. La jerarquía la dan el tamaño, el borde y la posición; el color queda para el producto, el estado y el dato. Los degradados de color como recurso decorativo fueron retirados del sistema (2026-11-13) y siguen anulados en un solo lugar de `globals.css`.

**Key Characteristics:**
- Un acento por producto, generado, que se expone siempre con el nombre de token `granate`.
- Noche por defecto, día con los mismos roles; todo par texto y fondo pasa AA en los dos.
- Sprites de píxeles nítidos (`crispEdges`) como ilustración, siempre decorativos y nunca acusadores.
- Movimiento a pasos (`steps()`), con el último cuadro quieto bajo movimiento reducido.
- Superficies planas, filetes de 1 px, cifras tabulares, objetivos táctiles de 44 px.

## Colors

Carbón con tinta clara de noche, blanco con tinta oscura de día, y un solo color de producto que hace de marca, acción y foco.

### Primary
- **El acento del producto** (Salud turquesa, Empleo lavanda, Licitaciones azul dato, Obras naranja, Car amarillo, Naturaleza verde bosque): cada uno con su versión de noche (brillante, sobre carbón) y de día (profunda, con texto blanco encima). Es la acción primaria, el enlace, la pestaña activa, el anillo de foco, la selección y la placa del nombre en la marca. Lo escribe `scripts/colores/colores_producto.py` en el bloque marcado de `app/globals.css` (de «Color por producto: inicio» a «fin») y en `lib/colores-producto.ts`; el script revisa los contrastes. En las clases se usa como `granate` (`bg-granate`, `text-granate`, `granate-50` a `granate-900`), nombre que se conserva por los cientos de usos; el valor depende del `data-producto` del marco.
- **Banda de producto de día** (en Naturaleza, verde casi negro): el fondo del pie y de toda `.sobre-oscuro` en modo día; el acento sobre ella pasa a su versión pálida.

### Secondary
- **Estado**: rojo de riesgo alto, ámbar de riesgo medio, menta de verificado, cada uno con su variante de texto (`crimsonTexto`, `amberTexto`, `mossTexto`) y su versión de día. Son semántica, nunca decoración, y siempre van con su palabra.
- **Series de gráficos** (`--serie-1` a `--serie-6`, `--serie-otros`): por rol y en orden fijo, validadas para daltonismo en los dos modos.

### Tertiary
- **La tierra de Naturaleza** (familia `--nat-*`, sólo bajo `data-producto="naturaleza"`): el suelo sin bosque; el bosque en tres verdes según cuánto del cuadro es bosque (`nat-bosque-1` a `3`); lo perdido en tierra (`nat-perdida`, `--nat-perdida-2`); la cifra de pérdida escrita como texto (`nat-perdida-texto`, `--nat-perdida-3`); lo más reciente encendido en ámbar (`nat-alerta`); los focos de calor en rojo fuego (`nat-fuego`); y el borde del departamento elegido en la tinta del modo (`--nat-borde`). Bosque y pérdida se separan también por luz, no sólo por tono (al menos 2,5:1, para quien no distingue el rojo del verde): de noche el bosque es oscuro y la tierra clara; de día, el bosque pálido y la tierra honda.

### Neutral
- **Carbón** (fondo y tarjetas con borde), **carbón tarjeta** (paneles), **carbón hundido** (campos, filtros, el lienzo del mapa mientras carga), **filete** (borde por defecto) y **borde marcado**; **lienzo** de la app (`MarcoApp`), un escalón más oscuro que la caja.
- **Tinta** (15,6:1), **tinta suave** (texto secundario, 11,2:1) y **tinta tenue** (terciario, 7:1).
- De día: **fondo gris verdoso** bajo **tarjetas blancas**, **hundido**, **filete**, y tinta, tinta suave y tinta tenue oscuras (la tenue en 6,7:1 sobre tarjeta).

### Named Rules
**The Un Producto, Un Color Rule.** Un producto tiene un acento y nada más: no se inventan acentos secundarios ni se edita el bloque generado a mano. Un color nuevo de producto se agrega en `colores_producto.py` y se regenera.

**The Rol, No Hex Rule.** Los colores son variables de canales RGB que Tailwind envuelve (`rgb(var(--x) / <alpha-value>)`); una clase con hex fijo la marca `scripts/auditar-estilo.mjs`. La excepción es lo que va sobre imagen de satélite (blanco y negro fijos en las etiquetas y la cortina del visor), que no cambia con el modo.

**The Banda Rule.** Una banda oscura (`bg-ink`, `bg-granate-deep`, `.sobre-oscuro`) redefine los tokens en su ámbito: adentro `text-paper` es texto claro y el acento es `maiz`; una placa clara dentro de ella lleva `.sobre-claro`. Nunca se repinta a mano lo que la banda ya resuelve.

## Typography

**Display Font:** Space Grotesk (con system-ui), tope 700
**Body Font:** Inter (con system-ui)
**Label/Mono Font:** JetBrains Mono, sólo para la marca «gobserva_», la placa del producto y códigos

**Character:** Space Grotesk da a títulos y cifras un borde técnico, de instrumento; Inter carga la lectura y los datos sin ruido. La mono es la voz de la marca, no la de las etiquetas.

### Hierarchy
- **Cartel / Vitrina** (700, 58 / 48 px, interlínea 1,05, -0,02em): sólo portadas; el H1 de una portada sube a vitrina en escritorio (`lg:`).
- **Titulo** (700, 32 px): el H1 de página; en el celular baja a cifra (28 px).
- **Cifra** (700, 28 px, interlínea 1, tabulares): la cifra grande de un contador o tarjeta.
- **Seccion** (700, 22 px, interlínea 1,25): cada H2; en portadas sube a cifra desde `sm`.
- **Bloque** (700, 18 px): el H3, el título de una puerta o tarjeta.
- **Cuerpo** (400, 15 px, interlínea 1,625, máximo 62ch): texto corrido y bajadas.
- **Destacado** (16 px): campos de formulario, para que el celular no haga zoom.
- **Dato** (600, 14 px, tabulares): valores, pestañas, acciones chicas.
- **Meta** (13 px), **Rotulo** (12 px), **Micro** (11 px): ayudas y fuentes, chips y contadores, ejes y leyendas.

### Named Rules
**The Once Medidas Rule.** Sólo los tokens de tamaño de `tailwind.config.ts` (micro, rotulo, meta, dato, cuerpo, destacado, bloque, seccion, cifra, titulo, portada, vitrina, cartel). Un `text-[Npx]` o un tamaño de Tailwind por defecto es una regresión que mide la guardia; nada baja de 11 px. Un h2 nunca bajo bloque ni un h3 bajo cuerpo.

**The Cifra Quieta Rule.** Toda cifra que se compara (montos, conteos, fechas, años del deslizador) va en numerales tabulares (`tabular-nums`, `[data-cifra]`, tablas y mono ya lo traen).

## Layout

Contenedor de página `max-w-7xl` con margen de 16 px en el celular, 24 px en tableta y 32 px en escritorio. El ritmo es más aire entre secciones que dentro de ellas: 48 px entre secciones de una página (`mt-12`), 20 px entre un bloque y el siguiente dentro de la sección (`mt-5`), 12 px dentro de un bloque (`gap-3`). En el escritorio, lo que domina (el mapa, el visor) va a la izquierda y el panel de cifras a la derecha en una columna fija (`20rem` en el mapa, `22rem` en el visor); en el celular se apilan en ese orden. Las cifras en franja miran el ancho de su caja (`@container`): de cuatro a dos y a una por fila.

Las listas son filas divididas por filete (`divide-y`, borde arriba y abajo), no tarjetas: número de orden, nombre y lugar, barra de cuadros, cifra y un botón de 44 px. Los rankings muestran diez o menos; el detalle va en pestañas que viven en la URL (`?ver=`). Todo control táctil mide 44 px como mínimo (`min-h-11`).

El mapa de cuadros escala su celda a un entero de píxeles del dispositivo, cabe a lo ancho y no pasa del 78 % del alto de la pantalla; con celdas de 6 px o más deja 1 px de hueco entre cuadros.

## Elevation & Depth

Plano. Una tarjeta en reposo es borde y fondo, sin sombra; la profundidad se lee por escalón de superficie (lienzo, caja, tarjeta, hundido) y por el filete. De día la caja de la app lleva un relieve corto (`--sombra-caja`) para despegar del gris; de noche, nada. Las sombras de la escala (`pop`, `drawer`, `dialog`) son sólo de lo que flota: menús, cajones y diálogos.

### Shadow Vocabulary
- **Caja de día** (`box-shadow: 0 1px 2px rgb(17 24 23 / 0.05), 0 2px 8px -4px rgb(17 24 23 / 0.08)`): la caja de la app en modo día.
- **Pop** (`box-shadow: 0 4px 8px -2px rgba(0,0,0,0.4), 0 12px 28px -6px rgba(0,0,0,0.55)`): menús y popovers.
- **Dialog** (`box-shadow: 0 16px 32px -8px rgba(0,0,0,0.6), 0 40px 80px -24px rgba(0,0,0,0.7)`): diálogos.

### Named Rules
**The Sin Lavados Rule.** Nada de lavados ni degradados de color para dar jerarquía: ni el fondo de la pantalla, ni la cabecera, ni el tinte de una caja. Los rellenos a cuadros hechos con `repeating-linear-gradient` de cortes duros (la franja de navegación, la de la pestaña, las barras por año) no son degradados: son filas de píxeles y son del mundo.

**The Mira Rule.** Una tarjeta enlazable no se eleva al pasar: sus cuatro esquinas se cierran sobre ella a pasos (`.gs-mira`, esquinas de 16 × 3 px en el acento) y el sprite de adentro da un brinco.

## Shapes

Rejilla, no burbujas. Los cuadros del mapa, de las barras y de los sprites no tienen radio. La interfaz usa una escala corta: 6 px en campos, botones de herramienta pequeños y la placa del producto; 8 px en el botón de reproducir, el grupo de pestañas del visor y los controles del mapa satelital; 10 a 12 px en contenedores (el visor, las puertas, las tarjetas `surface`); píldora para la acción que navega (`EnlaceAccion`) y los chips. Los filetes son de 1 px; la pestaña activa lleva un subrayado de 2 px en el acento.

## Components

### Buttons
- **Shape:** píldora (`rounded-full`) para la acción que navega; esquina de 8 px para los controles de una herramienta.
- **Primary:** relleno del acento y texto carbón de noche (blanco de día), 40 px en el producto, 48 y 52 px en la portada. Una por pantalla. `claseAccion("primario")`.
- **Hover / Focus:** el relleno pasa a `granate-deep`; lo que se toca se hunde 1 px (`translate`); un solo anillo de foco de 2 px en el acento con 2 px de separación (`:focus-visible`), carbón sobre una placa clara.
- **Secondary / Ghost:** borde de filete sobre papel, al pasar borde teñido y fondo `granate-50`; fantasma sin superficie dentro de tarjetas; `oscuro` y `contornoOscuro` sobre bandas.
- **Herramienta:** cuadrado de 44 px con ícono de 18 px (reproducir, pausar, día anterior y siguiente).

### Chips
- **Placa del producto:** el nombre en mono sobre `granate-50`, borde `granate/30`, 6 px de radio, junto a «gobserva_».
- **Opción de un grupo:** borde de filete y texto tinta suave; elegida, borde del acento y fondo `granate/10` (`aria-pressed`).

### Cards / Containers
- **Corner Style:** 12 px.
- **Background:** papel con borde de filete; el ícono de la puerta en un cuadro `granate-50` de 80 px.
- **Shadow Strategy:** ninguna (ver Elevation & Depth); la respuesta es la mira.
- **Internal Padding:** 16 px en el celular, 20 px desde `sm`.

### Inputs / Fields
- **Style:** 44 px de alto, borde de filete, fondo papel, 6 px de radio, letra destacado (16 px).
- **Focus:** el anillo común del acento. Las casillas y los deslizadores nativos toman el acento con `accent-color`.

### Navigation
- **Marco:** cabecera de 64 px pegada arriba, marca a la izquierda, menú, botón de modo y la acción; en el celular el menú baja a un riel deslizable de 44 px. Una franja de bloques de 6 px con 2 px de aire en el acento avanza a pasos arriba mientras carga la página siguiente.
- **Pestañas:** enlaces de 44 px de alto con subrayado de 2 px en el acento cuando están activas (`aria-current`), texto dato en semibold; las inactivas en tinta suave.

### Sprites de píxeles
`Pixel` dibuja un sprite de `components/pixel/sprites.ts` como un SVG nítido, un trazo por color. El arte sale de `scripts/pixel/arte*.py` (no se edita el `.ts`). Los colores son tokens `--px-*` (línea, fondo, piel, pelo, rasgos, bata) que siguen al modo y a las bandas; la piel y los rasgos no cambian nunca. `acento="marca"` sobre el fondo o una banda; `acento="accion"` sobre una placa clara. Son decoración (`aria-hidden`) salvo que digan algo que el texto no dice.

### El mapa de cuadros (Naturaleza)
El Perú en un `<canvas>`: cada cuadro es bosque en tres verdes o suelo; adentro, centrado, un cuadrado de tierra cuyo área es la parte del cuadro con alertas o pérdida, y encima lo nuevo en ámbar. Al lado (debajo en el celular, donde el mapa no pasa del 55 % del alto), en este orden: la tira del tiempo, con un botón de reproducir de 44 px y una barra de cuadros apilados por mes o por año (la elegida en ámbar, las pasadas en tierra, las futuras en filete); la cifra en `cifra`/`titulo` tabular dentro de una región `aria-live`; los tres departamentos con más, como botones que también eligen en el mapa (así llega el teclado); la acción principal; y la leyenda con los mismos cuadros. Reproducir avanza un cuadro de tiempo cada 650 ms; al entrar en pantalla corre una vez; en el último cuadro la entrega más reciente parpadea cada 600 ms. Pasar o tocar elige un departamento: los demás bajan al 28 % y su borde se dibuja en la tinta del modo.

### Barra de cuadros
Diez cuadros de 10 px con 1 px de hueco: los llenos en tierra (o fuego), los vacíos en filete. Por año, columnas de cuadros de 7 px apilados con 2 px de aire; el año en curso en ámbar. Siempre con la cifra escrita al lado o en una tabla para lectores de pantalla.

### Naturaleza, «Nature Intelligence» (2026-11-27)
Naturaleza tiene su propia base, encima del mundo Píxel: de noche «Dark Nature» (Forest Black `#07130E` de fondo, Deep Forest `#10271C` en paneles, tinta con un dejo de menta) y de día «Light Editorial» (`#F4F6F2` de fondo, tinta `#17211B`); el acento es Pixel Green `#61F28C` de noche e Institutional Green `#176B3A` de día, y el verde neón va sólo en lo que se toca, en las cifras clave y en lo destacado. Lo que va sobre imagen de satélite (la cabecera de vidrio, el héroe) lleva `.nat-noche`: los tonos de la noche también de día. Los colores fijos sobre oscuro son tokens (`--nat-pixel`, `--nat-negro`, `--nat-brasa`, `--nat-pepita`), nunca hex en una clase.

- **Cabecera** (`CabeceraNaturaleza`): una cápsula que flota a 8 a 12 px del borde, de 56 px de alto y hasta 1680 px de ancho. Sobre la imagen de la portada es vidrio oscuro (negro bosque al 36 %, desenfoque de 18 px, filete blanco al 14 %); al pasar el héroe, y en las demás páginas, papel al 90 % con filete y sombra. Las ocho secciones del brief con su ícono en pixel art (desde 1440 px; entre 1280 y 1439, sólo el nombre), un subrayado de cuadros de 4 px que crece a pasos (a la mitad al pasar, entero en la actual), la fecha de los datos en mono con un cuadro que late (desde 1600 px), el día y la noche y el menú completo: un panel sólido con las diez puertas (también el visor y la minería), cada una con su ícono en una placa de 44 px y una línea de qué hay adentro. Debajo de 1280 px el menú es el único camino.
- **Héroe** (`HeroeSatelite`): el corredor minero de La Pampa a toda la pantalla (100svh en la computadora, entre 46 y 66 rem; 58svh en el celular, con el texto debajo), en teselas de NASA GIBS de zoom 11 en el celular y 12 desde 1024 px, suavizadas (la foto nunca se pixela). Cortina con línea blanca de 1 px y asa redonda de 56 px (vidrio oscuro, borde blanco, flechas en cuadros); al llegar se mueve sola una vez y una onda verde la señala hasta que alguien la toca; con ratón, un clic en la imagen la trae. Los dos años arriba, en mono de 22 px, con su origen debajo («Landsat, mosaico del año», «Sentinel-2, 14 nov.»). La imagen se acerca muy despacio (7 % en 40 s). El titular en dos tiempos, el segundo en Pixel Green; las cifras cuentan hasta su valor si están a la vista. La línea del tiempo tiene todos los años con imagen, con el hueco de 2000 a 2014 punteado; «Reproducir» los pasa a pantalla completa, uno cada 1,5 s. Resumen ambiental en vidrio a la derecha (desde 1280 px), mini mapa del Perú y pantalla completa. Velos sólo para leer: arriba, a la izquierda y abajo.
- **Íconos y criaturas**: íconos de 12 × 12 de un color (`IconoPixel`, `scripts/pixel/iconos_naturaleza.py`) en el menú, las puertas, las cifras y los botones; criaturas de paleta fija y cuadros (`CriaturaPixel`, `scripts/pixel/criaturas.py`): jaguar, oso de anteojos, guacamayo, gallito de las rocas, delfín rosado, el árbol, los Andes, el río, las aves y Obi, el satélite que observa. Van en los bordes (franjas de 64 a 112 px al pie de un capítulo, aves que cruzan el cielo del héroe), nunca sobre una cifra ni encima del texto.
- **Puertas de la portada** (`Explora`): grilla editorial de 12 columnas (la de biodiversidad alta, de dos filas), foto real de Wikimedia Commons de licencia libre con su crédito debajo de la grilla, velo hacia abajo, ícono en una placa de vidrio, la cifra viva en mono Pixel Green y una mira de cuatro esquinas que se cierra al pasar. «Quién incumple» va sin foto, en papel, con la balanza en cuadros.
- **Apps** (2026-11-27, el usuario: «que se note tipo app, no tipo landing… ¿por qué sigue habiendo texto plano con fondo plano?»): la portada es la única página de relato; todo lo demás es app y no lleva pie. Las secciones con mapa (Satélite, Deforestación, Minería, Áreas protegidas, Incendios) usan `Espacio` (components/naturaleza/app): el mapa llena la pantalla bajo la cabecera y el `PanelApp` va a la derecha (27 rem, con su propio desplazamiento): ícono y título, tres cifras en placas, pestañas pegadas y filas `FilaLugar` que llevan el mapa a su lugar; sobre el mapa, la leyenda plegable (cerrada en el celular), la línea de años o de días abajo y los globos `.nat-popup`. Las secciones sin mapa (Flora y fauna, Quién incumple, Normas y metas, Fuentes, la ficha de un área) usan `Tablero`: barra lateral fija con el título, las cifras, la navegación entre vistas con su cuenta y los filtros; el contenido en `Caja` (encabezado con ícono en placa, título y dato al margen), `CifraCaja`, `Chip` y `Fecha`. Nada va suelto sobre el fondo. El mapa de minería usa teselas propias de Amazon Mining Watch (scripts/naturaleza/mineria_teselas.py) con el año y la parte del píxel que es minería codificados, para pintar sólo hasta el año elegido sin exagerar el área.
- **Botones**: se hunden un píxel al apretarlos (`.nat-boton`); las flechas son cuadros y avanzan 4 px al pasar.
- **Carga**: el jaguar que camina en su sitio sobre una línea punteada y tres cuadros que se encienden por turno.

### Tarjeta de especie (Naturaleza)
Foto real de iNaturalist (sólo CC0, CC BY o CC BY-SA) en 4:5, con el crédito del autor en una franja negra al pie de la foto y, si la especie está amenazada, su estado en una etiqueta negra al 75 % con un cuadrado de color (rojo para en peligro y en peligro crítico, ámbar para vulnerable). Debajo, el nombre común en `display` y el científico en cursiva; en la ficha larga, el resumen de Wikipedia en cuatro líneas y los enlaces. En la portada van de lado, deslizables en el celular; en la página de flora y fauna, en grilla de dos a cuatro.

### Visor satelital (Naturaleza)
App a toda la pantalla bajo la cabecera (58 % del alto en el celular), con el panel a la derecha y su título arriba. Los controles de zoom son cuadrados de 44 px con los colores del modo; la atribución, en 11 px sobre papel al 85 %. La cortina de «antes y ahora» es una línea blanca con un asa de 44 px (negro al 60 %, borde blanco) que se arrastra; con teclado, una barra debajo del mapa. Las fechas van en etiquetas negras al 70 % con texto blanco, porque están sobre imagen; en el paso del tiempo la fecha sube a `bloque`. El panel tiene tres pestañas (Dónde, Fechas, Capas) y en escritorio se desplaza por dentro a la altura del mapa; en el celular, elegir una imagen sube la página al mapa. En «Fechas», las miniaturas son la tesela real de 30 m del lugar, de tres en fila, cuadradas, nítidas (`pixelated`), con el mes o el año en una franja negra al pie; la que se ve lleva borde del acento y la del «antes», borde ámbar y la marca «Antes». Una imagen nueva entra encima de la anterior y la anterior se va cuando la nueva terminó de cargar: no hay parpadeo. Las áreas protegidas van sólo con su contorno: un relleno tapa la imagen. Las alertas de Geobosques las dibuja su servidor en naranja fijo (`#FF8C28`, la última entrega en `#FFE23C`), porque van sobre imagen y no cambian con el modo; el botón que las oculta repite ese naranja.

## Do's and Don'ts

### Do:
- **Do** tomar el color del producto con los tokens `granate` y `acento`, y agregar o cambiar un producto en `scripts/colores/colores_producto.py`.
- **Do** probar cada pantalla de noche (por defecto) y de día (`html[data-modo="dia"]`), dentro y fuera de una banda.
- **Do** animar a pasos (`steps()`, intervalos) y dejar el último cuadro, completo y quieto, con `prefers-reduced-motion`; nada nace en opacidad 0 esperando a un observador.
- **Do** usar la escala de 11 medidas con nombre y cifras tabulares en todo lo que se compara.
- **Do** dar a todo control táctil 44 px como mínimo y un anillo de foco visible del acento.
- **Do** poner la fuente y la fecha al pie de cada dato (`FuenteDato`) y la cifra escrita junto a cada barra de cuadros.
- **Do** dibujar personajes, lugares e íconos con `Pixel` desde `arte*.py`, decorativos por defecto.

### Don't:
- **Don't** escribir colores fijos en clases (`bg-[#…]`) fuera de lo que va sobre imagen de satélite.
- **Don't** usar lavados o degradados de color como jerarquía; los rellenos a cuadros de cortes duros sí valen.
- **Don't** separar con «·» o «•» ni escribir «—» como valor vacío: «Sin dato» si falta, «Ninguno» si es cero.
- **Don't** usar `text-[Npx]` ni tamaños por defecto de Tailwind, ni letra bajo 11 px.
- **Don't** suavizar con curvas el movimiento de un píxel: un píxel salta, no se desliza.
- **Don't** poner cara de sprite a una sanción ni hacer que un dibujo señale a alguien.
- **Don't** editar a mano `sprites.ts`, `lib/colores-producto.ts` ni el bloque generado de `globals.css`.
