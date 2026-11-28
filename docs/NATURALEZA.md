# Gobserva Naturaleza

**naturaleza.gobserva.cloud** · estado al 28 de noviembre de 2026

El bosque que se pierde hoy en el Perú, visto en el mapa y desde el satélite: deforestación, minería, áreas protegidas, incendios, flora y fauna, quién fue sancionado y qué dicen las normas. Todo con datos abiertos del Estado y de la ciencia, sin cuenta y sin pagar, y cada cifra con su fuente.

Pensado para cuatro tipos de visitante: quien vive cerca, quien enseña, quien investiga o informa (ONG, periodistas) y quien programa.

---

## 1. Qué hay en el sitio

### Portada (`/`)

| Bloque | Qué hace |
|---|---|
| Héroe satelital | Un lugar de Madre de Dios de 1985 a 2026, con cortina de antes y ahora, reproducción año por año y el resumen ambiental del momento. |
| Empieza por tu lugar | Buscador grande con resultados al escribir, botón «Qué hay donde estoy» (ubicación redondeada a 1 km, no se guarda) y ejemplos para tocar. |
| Explora | Las cinco secciones con foto (Biodiversidad, Deforestación, Minería ilegal, Incendios, Áreas protegidas) y «La evidencia importa» (Quién incumple). |
| ¿Para qué vienes? | Las puertas de datos en cuatro pestañas: Vivo cerca, Enseño, Investigo o informo, Programo. |
| Cada cambio deja una huella | El Perú en cuadros de 16 km con las alertas de bosque mes a mes. |
| Un territorio extraordinario | Especies amenazadas con foto y pixel art propio. |
| Todo se puede verificar | Las fuentes con su fecha. |

### Apps con mapa

| Sección | Ruta | Qué muestra |
|---|---|---|
| Satélite | `/satelite` | Cualquier lugar del Perú de 1985 a hoy (mosaicos Landsat, HLS de 30 m, MODIS y VIIRS diarios). Pestañas Aquí, Dónde, Fechas y Capas. «Aquí» dice qué hay en el punto: región, distrito y sus alertas, área protegida, focos de calor, minería y especies vistas cerca. |
| Deforestación | `/deforestacion` | Alertas de Geobosques de 2026 por región y distrito, por mes, pérdida 2001–2025 año por año (con las hectáreas de cada año), caminos abiertos en el bosque, imagen de 30 m del distrito elegido. |
| Minería ilegal | `/mineria-ilegal` | La minería vista por el satélite de 2018 a 2026, los seis lugares con más, los sitios ilegales dentro de áreas protegidas, quién responde y la pestaña «Aportes». |
| Áreas protegidas | `/areas-protegidas` | Las 265 áreas en el mapa, con el bosque perdido adentro y los sitios de minería ilegal. |
| Incendios | `/incendios` | Focos de calor de las últimas 24 horas y 7 días, por región y por día. |

### Páginas de datos

| Sección | Ruta | Qué muestra |
|---|---|---|
| Bosque perdido en hectáreas | `/deforestacion/hectareas` | La tabla oficial 2001–2024 por departamento: gráfico para tocar (cada año o acumulado), equivalencia en canchas de fútbol, ranking ordenable de tres maneras. |
| Regiones | `/regiones` | Las 25 regiones en mapa y lista, ordenables por alertas, minería, focos o áreas. |
| Comparar regiones | `/regiones/comparar?a=17&b=25` | Dos regiones lado a lado con 12 medidas, el bosque perdido de las dos año por año y el resumen para copiar. La elección queda en la dirección. |
| Distritos | `/distritos` | Los 397 distritos con alertas: buscador, filtro por región, lista de diez en diez y mapa. |
| Flora y fauna | `/flora-y-fauna` | Especies por grupo, amenazadas y endémicas, con foto y licencia. |
| Quién incumple | `/quien-incumple` | Sanciones del OSINFOR, SERFOR y OEFA a personas jurídicas, con su resolución. |
| Normas y metas | `/normas` | Las metas climáticas del país, las normas ambientales publicadas y cómo votó el Congreso. |
| Lo último | `/hoy` | Lo más reciente de cada fuente con su fecha, y un botón para copiar el resumen. |
| Datos para descargar | `/datos` | 19 tablas en CSV y JSON, y cómo conectar un asistente. |
| Para el aula | `/aprende` | Ocho actividades paso a paso y un glosario. |
| Fuentes | `/fuentes` | De dónde sale cada dato y cada imagen. |

### Fichas (una página por cada cosa)

| Ficha | Ruta | Cuántas | Qué trae |
|---|---|---|---|
| Región | `/regiones/[ubigeo]` | 25 | Alertas y sus distritos, bosque perdido en hectáreas año por año, minería, focos, áreas protegidas, sanciones, especies vistas, puertas a cada mapa. |
| Distrito | `/distritos/[ubigeo]` | 397 | Puesto en el país y en su región, imagen de satélite de 2000 y de ahora, qué hay a 25 km, especies cerca, vecinos de región. |
| Área protegida | `/areas-protegidas/[codigo]` | 265 | Categoría, norma, bosque perdido adentro por año, minería, especies, antes y ahora. |
| Especie | `/flora-y-fauna/[id]` | 138 | Foto, mapa de avistamientos, regiones, meses, estado de conservación, áreas donde se ve, preguntas para clase. |
| Sancionado | `/quien-incumple/[clave]` | personas jurídicas | Línea de tiempo de sanciones, quién sancionó, barras por año, enlace a su ficha en Vigía. |
| Ley | `/normas/ley/[clave]` | 5 | La ley explicada, con qué cambia, a quién toca y con qué normas se relaciona. |

### Navegación común

- **Buscador** en la cabecera (tecla `/`) y en la portada: regiones, áreas protegidas, distritos, especies, sancionados, leyes, secciones y tablas.
- **Volver a donde estabas**: cada enlace entre secciones lleva `?desde=` y la ficha ofrece regresar a la vista exacta que dejaste.
- **La vista en la dirección**: pestaña, región elegida, centro del mapa y fechas quedan en la URL para compartir.
- Tema claro y oscuro; se usa igual en el celular (390 px, sin desplazamiento horizontal).

---

## 2. Los datos y sus cifras

| Tema | Cifra hoy | Fuente | Hasta |
|---|---|---|---|
| Alertas de pérdida de bosque | 1 147 910 en 2026, en 397 distritos | Geobosques (MINAM) | 31 oct. 2026 |
| Bosque perdido en hectáreas | 3 203 892 ha de 2001 a 2024; 150 603 ha en 2024; pico en 2020 (203 270 ha); 67,5 millones de ha en pie | Geobosques, tabla oficial por departamento (15 con bosque amazónico) | 2024 |
| Caminos abiertos en el bosque | km por año desde 2017 | Geobosques | 2025 |
| Minería vista por satélite | 185 434 ha en la Amazonía, por año desde 2018 | Amazon Mining Watch | 2026 |
| Sitios de minería ilegal | 179 registrados en áreas protegidas | SERNANP | 2026 |
| Mineros en formalización | 22 599 inscritos | REINFO (INGEMMET, MINEM) | 6 nov. 2026 |
| Aportes a la política | 37 de 8 122 personas del REINFO figuran como aportantes: S/ 89 527 a 24 organizaciones | REINFO y ONPE Claridad | 28 nov. 2026 |
| Áreas protegidas | 265, con bosque perdido adentro por año | SERNANP | 2026 |
| Focos de calor | 2 680 en 7 días | NASA FIRMS (VIIRS 375 m) | 27 nov. 2026 |
| Especies | 19 735 registradas; 1 857 aves; 138 con ficha y mapa | MINAM (cifras oficiales) e iNaturalist (fotos y avistamientos) | nov. 2026 |
| Sanciones | 5 704 del OSINFOR, 6 281 del SERFOR y 14 937 del OEFA | Registros de cada entidad | 2026 |
| Normas ambientales | 175 publicadas | El Peruano | nov. 2026 |
| Votaciones del Congreso | 4 leyes (31973, 31388, 32213, 32537), 10 votaciones voto por voto | Congreso de la República | 2026 |
| Imágenes de satélite | Landsat 1985–2025, HLS 30 m, MODIS y VIIRS diarios | NASA GIBS | diario |

Los datos son archivos JSON en `frontend/data/naturaleza/`, generados por los scripts de `frontend/scripts/naturaleza/` (uno por fuente).

---

## 3. Para programas y asistentes

### Descargas (`/datos`)

19 tablas, cada una en CSV (`/datos/<clave>`) y JSON (`?formato=json`, con `limite` y `desde` para paginar):

- **Bosques**: `bosque-perdido-por-anio`, `alertas-por-departamento`, `alertas-por-distrito`, `alertas-por-mes`, `caminos-en-el-bosque`
- **Minería**: `mineria-por-anio`, `mineria-por-departamento`, `sitios-de-mineria-ilegal`, `aportes-politicos-reinfo`
- **Áreas protegidas**: `areas-protegidas`
- **Incendios**: `focos-de-calor`
- **Sanciones**: `sanciones-osinfor`, `sanciones-oefa`, `sancionados`
- **Flora y fauna**: `especies-por-region`, `especies-por-mes`
- **Leyes y Congreso**: `votaciones-del-congreso`, `normas-ambientales`, `leyes-clave`

### Servidor MCP (`/mcp`)

JSON-RPC sobre HTTP, sin estado y sin cuenta, versión 1.2.0, con 13 herramientas de sólo lectura:

| Herramienta | Para qué |
|---|---|
| `buscar` | Encontrar cualquier cosa por su nombre. |
| `lo_ultimo` | Lo más reciente de cada fuente. |
| `que_hay_aqui` | Todo lo que se sabe de un punto, por latitud y longitud. |
| `bosque_perdido` | Hectáreas perdidas por año, del país o de un departamento. |
| `ficha_region` | Todo de una región. |
| `ficha_distrito` | Un distrito y lo que tiene alrededor. |
| `ficha_area_protegida` | Un área protegida por dentro. |
| `ficha_especie` | Una especie, dónde y cuándo se ve. |
| `sancionado` | Las sanciones de una persona jurídica. |
| `ley` | Una ley explicada. |
| `votacion_congreso` | Cómo se votó una ley. |
| `tablas` y `consultar_tabla` | Listar y leer las tablas de datos. |

Otros puntos de entrada: `/satelite/aqui?lon=&lat=` (lo mismo que `que_hay_aqui`, en JSON), `/buscar/indice`, `/datos/catalogo`, `/sitemap.xml`.

---

## 4. Reglas que cumple

- **Privacidad**: nunca DNI ni RUC 10; no se busca por nombre de persona. Las sanciones sólo nombran personas jurídicas. Los congresistas figuran por sus votos, que son actos públicos. En «Aportes» sólo hay totales, y una organización o un departamento se desglosa únicamente con tres aportantes o más.
- **Fuentes abiertas**: sólo datos públicos y servicios abiertos; sin captchas, sin cuentas, sin búsqueda comercial.
- **No se inventa nada**: cada cifra sale de un archivo generado desde su fuente, con su fecha; las pruebas del CI revisan que las tablas cuadren.
- **Avisos honestos**: una alerta es un punto y no una hectárea; las hectáreas cuentan sólo bosque húmedo amazónico; «Aquí» decide el área protegida por su rectángulo; estar en el REINFO no prueba minería ilegal.

---

## 5. Pendiente

| Tema | Estado |
|---|---|
| Cortafuegos del MCP | El MCP sólo responde con la cabecera de prueba. Falta decidir si se abre una excepción para `/mcp` o se mueve a `mcp.gobserva.cloud`. |
| Datos en base de datos | Hoy son archivos generados a mano. Falta decidir si pasan a la base de Vigía con una tarea semanal. |
| Código 404 | La página de «no encontramos esa página» responde con 200. |
| Historia de incendios | Sólo hay 7 días de focos; la serie larga necesita otra fuente. |
| Revisión legal | Las líneas de tiempo de las leyes no han pasado por un abogado. |
| Congresistas y bancadas | No tienen página propia; sólo aparecen dentro de cada votación. |
