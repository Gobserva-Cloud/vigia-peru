# Gobserva Naturaleza

**naturaleza.gobserva.cloud** · estado al 28 de noviembre de 2026 (v2 en curso)

El bosque que se pierde hoy en el Perú, y ahora también su mar, vistos en el mapa y desde el satélite. Todo con datos abiertos del Estado y de la ciencia, sin cuenta y sin pagar, y cada cifra con su fuente, su fecha de corte y si va al día.

Pensado para cinco tipos de visitante: quien vive cerca, quien enseña, quien investiga o informa, quien trabaja en el Estado y quien programa.

El plan de la v2, con el diagnóstico y la evaluación de cada fuente, está en `docs/naturaleza-v2-plan.md`.

---

## 1. Qué hay en el sitio

La navegación tiene cinco grupos. Ninguna dirección cambió respecto de la v1.

### Portada (`/`)

| Bloque | Qué hace |
|---|---|
| Héroe satelital | Un lugar de Madre de Dios de 1985 a 2026, con cortina de antes y ahora. Su botón principal es «Busca tu lugar». |
| Empieza por tu lugar | Buscador grande con resultados al escribir (tolera errores y busca por ubigeo), «Qué hay donde estoy» y ejemplos. |
| Lo más reciente | Cuatro cifras con su fecha: bosque, fuego, sanciones y normas. Llevan a `/hoy`. |
| ¿Para qué vienes? | Las puertas de datos en cinco pestañas: Vivo cerca, Enseño, Investigo o informo, Trabajo en el Estado, Programo. |
| Explora | Las secciones con foto y «La evidencia importa». |
| Cada cambio deja una huella | El Perú en cuadros de 16 km con las alertas de bosque mes a mes. |
| Un territorio extraordinario | Especies amenazadas con foto. |
| Todo se puede verificar | Las fuentes con su fecha y cuántas van al día. |

### Mapa

| Sección | Ruta | Qué muestra |
|---|---|---|
| Satélite | `/satelite` | Cualquier lugar del Perú de 1985 a hoy. La pestaña «Aquí» dice qué hay en el punto; el área protegida se decide por su límite real. |

### Temas

| Sección | Ruta | Qué muestra |
|---|---|---|
| Bosque | `/deforestacion` | Alertas del año por región y distrito, por mes, pestaña «Bosque perdido» en hectáreas, caminos. El bosque perdido va en rosa, con fondo atenuado para que resalte. |
| Bosque en hectáreas | `/deforestacion/hectareas` | La tabla oficial 2001–2024 por departamento, para tocar. |
| Minería | `/mineria-ilegal` | La minería vista por el satélite de 2018 a 2026 (al elegir un año, el fondo pasa a la imagen de ese año), sitios ilegales en áreas protegidas y la pestaña «Desde 1985». |
| Fuego | `/incendios` | Focos de calor de 24 horas y 7 días, y la pestaña «Años» con la serie desde 2012. |
| Mar | `/mar` | App de mapa: la pesca del último año por celdas (Perú, China y las demás banderas), posibles manchas de petróleo, las 200 millas, áreas marinas, temperatura y clorofila. Aparte, en tablas: barcos por bandera y año, manchas, anchoveta por puerto y temperatura del mar desde 1970. |
| Petróleo y gas | `/petroleo` | App de mapa: los 31 lotes con contrato y el Oleoducto Norperuano, coloreados por lo que cruzan (comunidades adentro, área protegida). Cada lote elegido muestra su imagen de satélite de 2000 y de ahora. |
| Concesiones forestales | `/concesiones-forestales` | App de mapa: las 1 776 concesiones por tipo (madera, otros productos, conservación, ecoturismo, reforestación, plantaciones), con filtro por tipo, las que se superponen a un área protegida y las que tienen comunidades adentro. Cada concesión elegida muestra su imagen de satélite. Sin titular: el registro no lo trae. |
| Territorios indígenas | `/territorios-indigenas` | App de mapa: las 6 398 comunidades nativas y campesinas, los 74 pueblos y las reservas para pueblos en aislamiento. Una ficha por comunidad (`/territorios-indigenas/<id>`) con su imagen de satélite. Sólo nombres colectivos. |
| Vida silvestre | `/flora-y-fauna` | Especies por grupo, amenazadas y endémicas. |

### Lugares

| Sección | Ruta | Qué muestra |
|---|---|---|
| Regiones | `/regiones`, `/regiones/[ubigeo]` | Las 25, cada una con su ficha. |
| Provincias | `/provincias`, `/provincias/[ubigeo]` | La suma de sus distritos. |
| Distritos | `/distritos`, `/distritos/[ubigeo]` | Los 397 con alertas: buscador, mapa y ficha con lo que hay a 25 km. |
| Áreas protegidas | `/areas-protegidas`, `/areas-protegidas/[codigo]` | Las 265 en el mapa y su ficha. |
| Comparar | `/regiones/comparar` | Dos regiones, dos distritos (`?tipo=distrito`) o dos áreas (`?tipo=area`), lado a lado. `?a=&b=` queda en la dirección. |

### Quién responde

| Sección | Ruta | Qué muestra |
|---|---|---|
| Quién responde | `/quien-responde` | Qué le toca a cada entidad del Estado y dónde ver lo que hizo. |
| Qué hacer si ves algo | `/que-hacer` | Qué anotar y a qué canal oficial acudir. El sitio no recibe denuncias. |
| Sanciones | `/quien-incumple`, `/quien-incumple/[clave]` | Sanciones a personas jurídicas, con su resolución. |
| Normas y metas | `/normas`, `/normas/ley/[clave]` | Metas climáticas, normas publicadas y cinco leyes explicadas. |
| Congreso | `/normas?ver=votos` | Cómo se votó cada ley, voto por voto. |
| Minería y política | `/aportes` | Miniapp con diez vistas: inscritos del REINFO que aportaron a partidos o fueron candidatos, uno por uno y en cifras. |

### Usar los datos

| Sección | Ruta | Qué muestra |
|---|---|---|
| Lo último | `/hoy` | Lo más reciente de cada fuente y cuántas van al día. |
| Descargas, API y MCP | `/datos` | 29 tablas en CSV y JSON. |
| Cómo leer los datos | `/como-leer` | Qué mide cada cifra, con qué detalle y su límite. Cada cifra del sitio enlaza a su apartado. |
| Para el aula | `/aprende` | Ocho actividades y un glosario. |
| Fuentes | `/fuentes` | De dónde sale cada dato y qué tan al día está. |

### Común a todo el sitio

- **Cifra con procedencia**: fecha de corte, «Al día» o «Con retraso», «Cómo se lee» y botón «Citar».
- **«Ver como tabla»** bajo los gráficos.
- **El mapa responde** (todas las apps, `useMapaBase.ts`): lo que se puede tocar se ilumina al pasar el cursor; lo tocado queda delimitado en blanco con un aro; si varias cosas se enciman en un punto sale «Aquí hay N cosas» para elegir. El mapa dibuja en varios lienzos apilados, así que el clic se resuelve buscando en todas las capas.
- **Herramientas dentro del mapa** (`Espacio.tsx` y el visor): capas (ya no es pestaña), todo el Perú, mi ubicación, copiar el enlace de la vista, pantalla completa, escala en km, coordenadas del cursor y barra de carga.
- **Lupa de imágenes** (`LupaImagen.tsx`): toda imagen de una ventana del mapa o de un «antes y ahora» se amplía ahí mismo, con rueda, arrastre y descarga; los recortes de satélite se rearman más grandes y se bajan como PNG.
- **Imagen en cada ventana** (`huecoImagen` en `mapa/capas.ts`): lotes, tramos del oleoducto, concesiones, reservas y sitios de minería muestran al instante el mosaico de 2000 y lo cambian por la imagen de 30 m más reciente sin nubes.
- **Panel**: pestaña activa en píldora, listas numeradas, cifras de la cabecera que abren su pestaña y «Bajar estos datos (CSV)» al pie.
- **«A quién acudir aquí»** en cada ficha de región: la oficina del OEFA, del SERFOR y del SERNANP con dirección, teléfono y horario, según gob.pe (sólo la primera página de sedes de cada entidad; sin nombres de responsables ni correos personales).
- **Capas de derechos en el visor satelital** (`/satelite`, pestaña «Capas»; también `?capa=mineras`, `forestales` o `lotes`): concesiones mineras (INGEMMET, sin etiquetas con nombres), concesiones forestales (SERFOR) y lotes de hidrocarburos (Perupetro), dibujadas por el servidor de cada entidad sobre cualquier imagen y fecha. También los 20 sitios Ramsar (MINAM, `?capa=ramsar`).
- **«Qué ecosistema es»** en el panel «Aquí» del visor: el nombre del ecosistema del punto, según el Mapa Nacional de Ecosistemas del MINAM (se consulta desde el navegador; no va como capa porque su servidor es muy lento).
- **«Dónde baja y dónde sube»** en Bosque en hectáreas: el promedio de los tres últimos años frente a los tres anteriores, por departamento.
- **Tarjeta para compartir** propia en las fichas de región, provincia, distrito, área protegida y comunidad.
- **Imagen real con cada dato del mapa**: cada posible mancha de petróleo trae su imagen de radar; cada foco de calor, la imagen del satélite de ese día; cada sitio de minería, la imagen de 30 m más clara; cada lote, concesión, comunidad, región y provincia, su «antes y ahora».
- **Tarjetas y ventanas**: las explicaciones van en tarjetas con jerarquía (`Puntos`) y el detalle largo en ventanas (`Ventana`), no en texto suelto.
- **404 real** en rutas inexistentes y fichas con clave inválida.
- **Buscador** en la cabecera (tecla `/`) y en la portada.
- **Volver a donde estabas** (`?desde=`) y la vista en la dirección.
- Tema claro y oscuro; se usa igual a 390 px.

---

### Sumado el 2026-11-29

- **Next 15** (React 19, OpenNext 1.20) en producción. Los metadatos van con la página (`htmlLimitedBots`).
- **Mar**: el panel va en bloques con controles que cambian el mapa (dentro o afuera, país, mes con reproducción, capa del radar). `mar_extra.json` trae la pesca de cada cuadro mes a mes, el radar sin señal por cuadro y por mes, las horas por mes adentro y por arte. 234 barcos con ficha (`/mar/barcos/<mmsi>`, el MMSI es el identificador), con su recorrido en el tiempo. Página de cada puerto (`/mar/puertos/<id>`).
- **Permisos de pesca** (`mar_permisos.json`, `scripts/naturaleza/mar_permisos.py`): las resoluciones de la DGPCHDI de PRODUCE que nombran a cada barco de otra bandera que pescó dentro, leídas de gob.pe (sólo `busquedas.json` sin `sheet`, que su robots.txt prohíbe; un pedido cada 3 s). Se guarda sólo la nave. El cruce con los días de pesca dice «sin plazo publicado», nunca «ilegal».
- **Fichas propias**: concesión forestal (`/concesiones-forestales/<id>`), lote (`/petroleo/lotes/<lote>`), sitio Ramsar (`/areas-protegidas/ramsar/<id>`, 14 sitios de la capa del MINAM).
- **Quién tiene derechos**: en la ficha de región, provincia, distrito, área protegida y comunidad.
- **Paneles en bloques** (`components/naturaleza/piezas/Bloques.tsx`): los ocho mapas (Mar, Petróleo, Concesiones forestales, Territorios, Deforestación, Incendios, Minería y Áreas). Cada bloque tiene cabecera y un control que repinta el mapa; arriba, la cifra de lo filtrado.
- **Minería**: con las concesiones a la vista, tocar el mapa pregunta al catastro (JSONP, sólo estado, sustancia, hectáreas y fecha: el titular no se pide).
- **Qué hay de nuevo** (`/novedades`, `lib/naturaleza/novedades-sitio.ts`): lista escrita a mano de lo que el sitio sumó.
- **Índices en tarjetas**: la flota (`/mar/flota`), los puertos (`/mar/puertos`) y los lotes (`/petroleo/lotes`), paginados de a doce.
- **Acciones de ficha** (`components/naturaleza/piezas/AccionesFicha.tsx`): compartir, citar e imprimir o guardar en PDF, en las fichas de barco, puerto, lote, concesión y humedal. La hoja impresa sale sin cabecera, pie ni botones (`globals.css`, `@media print`).
- **Deforestación** en bloques: qué contar (todo el año o la última entrega), diez regiones con «ver todas» y la cifra de lo elegido.
- **Hidratación**: el script del modo va primero en el `<body>` con `type` escrito, no en un `<head>` a mano; la cabecera usa un id fijo. Medido con unas 200 cargas por tanda: de 6,5 % (14 de 216) a cerca de 3 % (12 de 396) de páginas que React repinta. El `type` no cambió la cifra de forma medible; la causa de lo que queda sigue sin hallarse.

## 2. Los datos y sus cifras

| Tema | Cifra hoy | Fuente | Hasta |
|---|---|---|---|
| Alertas de pérdida de bosque | 1 147 910 en 2026, en 397 distritos | Geobosques (MINAM) | 31 oct. 2026 |
| Bosque perdido en hectáreas | 3 203 892 ha de 2001 a 2024; 150 603 ha en 2024 | Geobosques | 2024 |
| Minería vista por satélite | 185 434 ha en la Amazonía, desde 2018 | Amazon Mining Watch | 2026 |
| Minería desde 1985 | De 7 584 ha en 1985 a 197 983 en 2025, todo el país, formal e ilegal | MapBiomas Perú, Colección 4 | 2025 |
| Sitios de minería ilegal | 179 en áreas protegidas | SERNANP | 15 nov. 2026 |
| Minería y política | 37 de 8 122 personas del REINFO aportaron (S/ 89 527); 92 fueron candidatas; ninguna de 7 478 empresas aportó | REINFO y ONPE Claridad | 28 nov. 2026 |
| Focos de calor | 2 680 en 7 días; por año desde 2012 (90 731 en 2020; 48 901 en 2025) | NASA FIRMS | 27 nov. 2026 |
| Áreas protegidas | 265, con sus límites | SERNANP | 15 nov. 2026 |
| Barcos de pesca | En 2025, 244 020 horas de pesca junto a las 200 millas, 92 % de barcos de China | Global Fishing Watch | 31 oct. 2026 |
| Barcos uno por uno | En los últimos 12 meses, 275 barcos pescaron dentro de las 200 millas (248 del Perú, ninguno con bandera china) y 741 en la franja de afuera (621 de China). Nombre, bandera, arte de pesca, horas y fechas; nada del armador | Global Fishing Watch | 1 nov. 2026 |
| Posibles manchas de petróleo | 74 desde 2022 dentro de las 200 millas | SkyTruth Cerulean | 23 nov. 2026 |
| Anchoveta | 827 457 t descargadas en 2026, en 15 puertos | PRODUCE | 20 ago. 2026 |
| Temperatura del mar | Promedio anual en 8 laboratorios costeros, desde 1970 | IMARPE | 31 jul. 2026 |
| Territorios indígenas | 6 398 comunidades (2 558 nativas), 74 pueblos, 14 reservas | Ministerio de Cultura | nov. 2026 |
| Lotes de petróleo y gas | 31 con contrato; 131 comunidades con su centro dentro de 10 lotes; 8 sobre un área protegida; oleoducto de 1 099 km | Perupetro | nov. 2026 |
| Convenios de conservación | 380 comunidades firmaron con el Programa Bosques; 92 convenios vigentes, con 1 827 270 ha de bosque comprometidas. Pestaña y capa en Territorios indígenas | Programa Bosques (MINAM) | 29 nov. 2026 |
| Concesiones mineras | 43 047 tituladas (16 831 502 ha) y 19 342 en trámite; 452 caen dentro de 53 áreas protegidas (115 078 ha). Sumas sin titulares, y los polígonos dibujados por el servidor del INGEMMET sin etiquetas | INGEMMET | 29 nov. 2026 |
| Concesiones forestales | 1 776, que suman 9 259 309 ha; 24 se superponen a un área protegida y 19 tienen comunidades adentro | SERFOR | 29 nov. 2026 |
| Especies | 19 735 registradas; 138 con ficha y mapa | MINAM e iNaturalist | nov. 2026 |
| Sanciones | 5 704 del OSINFOR, 6 281 del SERFOR y 14 937 del OEFA | Registros de cada entidad | 2026 (OEFA: abr. 2024) |
| Normas y votaciones | 175 normas; 4 leyes con 10 votaciones | El Peruano y Congreso | nov. 2026 |

Los datos son archivos JSON en `frontend/data/naturaleza/`, generados por los scripts de `frontend/scripts/naturaleza/` (uno por fuente). Además, cada tabla de `/datos` está cargada en la base D1 `gobserva-naturaleza` de Cloudflare (`cargar_d1.py`); el sitio todavía lee de los archivos.

---

## 3. Para programas y asistentes

- **Descargas** (`/datos`): 51 tablas, en CSV (`/datos/<clave>`) y JSON (`?formato=json`). Temas: Bosques, Minería, Mar, Áreas protegidas, Incendios, Sanciones, Flora y fauna, Leyes y Congreso.
- **Servidor MCP** (`/mcp`), versión 1.9.0, 24 herramientas de sólo lectura: `titulares_mineros` (quién tiene más concesiones y las familias, con un apellido tapado), `concesion_minera` (una concesión del catastro del INGEMMET por su código, sin titular, con lo que la rodea), `concesiones_mineras_de_un_distrito`, `permisos_de_pesca` (resoluciones de PRODUCE por barco, cruzadas con sus días de pesca), `sitios_ramsar`, `barcos_de_pesca` (cada barco con su ficha), `derechos_sobre_el_territorio` (comunidades, lotes y concesiones), `buscar`, `lo_ultimo`, `que_hay_aqui`, `bosque_perdido`, `mar`, `mineria_y_politica`, `series_historicas`, `ficha_region`, `ficha_provincia`, `ficha_distrito`, `ficha_area_protegida`, `ficha_especie`, `sancionado`, `ley`, `votacion_congreso`, `tablas` y `consultar_tabla`.
- **Canal RSS** (`/hoy.xml`): «Lo último» en Atom, una entrada por tema con su fecha de corte y su fuente.
- **Otros puntos de entrada**: `/satelite/aqui?lon=&lat=`, `/buscar/indice`, `/datos/catalogo`, `/sitemap.xml`.
- **OpenAPI** (`/datos/openapi`): la descripción 3.1 de las tablas, de «qué hay en un punto», de `/mar/barcos`, de `/mar/extra` y de las novedades.
- **Tarjetas para insertar** (`/embeber/region/<ubigeo>`, `/embeber/area/<codigo>`, `/embeber/barco/<mmsi>`, `/embeber/lote/<lote>`): HTML sin scripts, lo único del sitio que se deja meter en un iframe (`next.config.js`).

---

## 4. Reglas que cumple

- **Privacidad**: nunca DNI ni RUC 10. Una persona natural sale como en Vigía: apellido paterno, el materno tapado («•••») y los nombres. Las sanciones sólo nombran personas jurídicas. Los titulares de concesiones mineras (desde el 2026-11-30, a pedido del usuario: «la idea es capturar cuántas concesiones pide, si hay clanes familiares»): las empresas con su nombre y las personas con el apellido materno tapado; las familias (dos a nueve personas con los mismos dos apellidos) se agrupan por ambos pero sólo se muestra el paterno, y sus números son de orden, no salen del nombre. El nombre de la concesión se publica sólo si no parece el de una persona (`nombre_seguro` en `scripts/naturaleza/titulares_mineros.py`; desde el 2026-12-01). El expediente de cada concesión (estado, dónde está, resoluciones y pagos de vigencia) se pide desde el navegador a la API pública del SIDEMCAT del INGEMMET (`lib/naturaleza/sidemcat.ts`), leyendo sólo esos campos: nunca `GetEncabezado` ni el nombre del titular; sus PDF (que traen nombre y domicilio) se enlazan, no se copian. Su cortafuegos responde 500 a los navegadores sin ventana: las capturas de prueba usan Chromium con ventana. Los congresistas figuran por sus votos. El CI falla si un archivo trae un documento o un campo de dato personal fuera de los permitidos.
- **Fuentes abiertas**: sin captchas ni cuentas para el visitante. Una sola fuente pide clave (Global Fishing Watch): la usa únicamente el script que baja los datos, desde el entorno, y su licencia es de uso no comercial.
- **No se inventa nada**: cada cifra sale de un archivo generado desde su fuente, con su fecha; las pruebas del CI revisan que las tablas cuadren.
- **Avisos honestos**: una alerta no es una hectárea; un foco no es un incendio; una mancha en el radar no es un derrame; estar en el REINFO no prueba minería ilegal; pescar fuera de las 200 millas es legal.

---

## 4b. Cómo está ordenado el código

Todo lo de Naturaleza vive en tres lugares del frontend. La regla para cambiar algo: el dato se arregla en su script o en `lib/naturaleza/`, la forma en `components/naturaleza/piezas/`, y la página sólo junta.

| Carpeta | Qué va | Ejemplos |
|---|---|---|
| `app/(gobserva)/naturaleza/` | Las rutas: cada página lee datos de `lib/naturaleza/` y arma piezas. Sin lógica de datos propia. | `quien-incumple/(indice)/page.tsx`, `concesiones-mineras/[codigo]/page.tsx` |
| `lib/naturaleza/` | Los datos y su lógica, sin interfaz. Los que llevan `import "server-only"` leen archivos grandes y sólo corren en el servidor; los demás (`formato.ts`, `sancion.ts`, `catastro-minero.ts`, `menu.ts`) sirven a los dos lados. | `resumen.ts` (los JSON de `data/naturaleza`), `formato.ts` (hectáreas, fechas, «hace 3 días»), `catastro-minero.ts` (el INGEMMET, sin titulares), `sancion.ts` (medidas, UIT en soles, numerales de cada infracción) |
| `components/naturaleza/piezas/` | Las piezas de la interfaz que se repiten: marco de página (`Tablero`, `Caja`, `Chip`), recorrido (`Recorrido`, `SiguientePaso`), elegir y ver (`Elegir`), cifras con su procedencia (`Cifra`), copiar, citar, volver. | `ui.tsx` exporta también los colores por tono (`TEXTO_TONO`, `PLACA_TONO`) |
| `components/naturaleza/apps/` | Las secciones con mapa (Leaflet) y lo que sólo ellas usan. | `AppMineria.tsx`, `AppMar.tsx`, `useMapaBase.ts` |
| `components/naturaleza/fichas/` | Las partes de las fichas de lugares, concesiones, sancionados y especies. | `FichaConcesionMinera.tsx`, `ConcesionesDelDistrito.tsx`, `DetalleOefa.tsx`, `DerechosLugar.tsx` |
| `components/naturaleza/satelite/` | El visor y todo lo que pide imágenes a la NASA. | `VisorSateliteCliente.tsx`, `fechasSatelite.ts`, `EvolucionConcesion.tsx` |
| `components/naturaleza/pixel/` | El pixel art: íconos y criaturas (los generan `scripts/pixel/*.py`). | `IconoPixel.tsx`, `iconosPixel.ts`, `criaturas.ts` |
| `components/naturaleza/portada/`, `marco/`, `mapa/` | La portada; la cabecera, el pie y el buscador; las capas de los mapas. | `NovedadesPortada.tsx`, `CabeceraNaturaleza.tsx`, `mapa/capas.ts` |
| `scripts/naturaleza/` | Los scripts en Python que bajan cada fuente y escriben `data/naturaleza/*.json` (y lo pesado en `public/naturaleza/`). | `sanciones.py` escribe `sanciones.json` y el detalle del OEFA en `public/naturaleza/sanciones-oefa/NN.json` |

Convenciones:

- **Elegir y ver.** Una lista que se explora va con `Elegir` (piezas): el servidor dibuja cada botón y cada detalle, y el componente sólo decide cuál se ve, deja la elección en la dirección (`?a=…`) y trae el detalle a la vista en el celular. No se escribe otro maestro-detalle a mano.
- **Lo pesado, fuera del servidor.** Un detalle que sólo se ve al abrir algo (el detalle de cada infracción del OEFA, las teselas de minería) va en `public/naturaleza/` partido en archivos y se pide desde el navegador. `sanciones.json` no debe pasar de 3 MB: el despliegue arma el servidor con poca memoria.
- **Servicios sin CORS** (el catastro del INGEMMET) se piden con `lib/jsonp.ts`, nunca con un `<script>` escrito a mano.
- **Formatos en un solo lugar**: hectáreas, fechas largas y «hace cuánto» salen de `lib/naturaleza/formato.ts`; las fechas cortas de `lib/naturaleza/datos.ts`.
- **Importar con `@/`** entre carpetas; relativo (`./`, `../`) sólo dentro de la misma familia (`fichas` con `pixel`, por ejemplo).

---

## 4b2. Buscar en los mapas (2026-12-01)

El usuario: «una sección de buscar donde se filtre, busque barcos, países y demás, y eso se ve en el mapa todo su
recorrido» y «falta más: en mina, bosque, por concesión, por persona, por empresa». Cada mapa con algo que buscar tiene
una pestaña «Buscar» con el mismo orden: un buscador arriba, qué buscar (pestañas con su número), filtros en una fila
cuyos números cuentan con los demás filtros puestos, la lista de a diez con páginas y, al elegir, una ficha con «Volver a
la búsqueda» mientras el mapa deja sólo lo elegido.

- **Mar** (`apps/BarcosMar.tsx`): barco, MMSI, país o puerto; recorridos de todos los que calzan, del color de su bandera,
  cortados donde saltan más de 300 km.
- **Minería** (`apps/BuscarMineria.tsx`): empresas, personas (apellido materno tapado), familias y concesiones por nombre o
  código. Elegir un titular dibuja todas sus concesiones (formas pedidas al catastro desde el navegador, de a 80, hasta
  400). Índices: `public/naturaleza/titulares-mineros/indice.json` y `nombres/<letra>.json` (`titulares_indice.py`, que
  corre `mineria_catastro.py`). La prueba de privacidad revisa también el índice.
- **Concesiones forestales** (`apps/AppConcesiones.tsx`): por contrato, región o empresa. El SERFOR no publica al
  titular: sale sólo cuando el OSINFOR sancionó a una persona jurídica con el código del contrato
  (`concesiones-forestales/datos`, campo `titulares`).

## 4b3. Pixel art y movimiento (2026-12-01)

El usuario: «mejores animaciones, pixel art más detallado». Las criaturas van al doble de detalle sin redibujarlas a mano:
`scripts/pixel/detalle.py` las escala con EPX (diagonales suaves, borde nítido) y les da volumen con luz y sombra de tono
corrido (luz hacia el ámbar, sombra hacia el violeta) y trama en la parte baja; `CriaturaPixel` las dibuja del mismo
tamaño de siempre (`DETALLE = 2`) y los ojos quietos parpadean (`.nat-parpado`). Para redibujar una criatura se edita su
versión 1× en `criaturas.py` y se corre el script.

El momento propio del movimiento es **Obi trabajando** (`pixel/ObiBuscando.tsx`): mientras algo llega (barcos, titulares,
el expediente del INGEMMET, el catastro), Obi flota con su haz sobre un suelo de cuadros que corre a pasos, con el texto
de qué se trae. El panel de cada app cambia de pestaña en tres saltos (`.nat-panel-entra`, `.nat-pestana[aria-selected]`)
y los números de los filtros saltan al cambiar (`.nat-cifra-cambia`, con `key` en el valor). Todo a pasos y quieto con
movimiento reducido.

## 4b4. Flora y fauna ampliada (2026-12-01)

El usuario: «busquemos datasets, imágenes… de animales, flora, fauna» y, al ver la lista, «SOLO 30». Ahora:

- **2 023 especies con ficha** (antes 314): `especies.py` pide los detalles de a 30 por consulta (`/taxa/1,2,3…`) y toma
  la foto curada del taxón si su licencia es libre (revisada foto por foto: la «por defecto» puede ser NC). Topes en
  `POR_GRUPO`. El índice tiene buscador por nombre (`?q=`) y la vista «Protegidas por ley». El build arma sólo las 150
  fichas más vistas; las demás se arman en su primera visita.
- **El catálogo completo** (`especies_catalogo.py`, `data/naturaleza/especies_catalogo.json`, 2,4 MB; el usuario: «no
  debe tener sólo 200 aves y ya»): las 19 251 especies confirmadas en el Perú en iNaturalist, en diez grupos (con
  arácnidos y moluscos), 9 080 con foto libre; las demás salen con su grupo en pixel art (`FotoEspecie`) y un enlace a
  sus fotos en iNaturalist. Cada grupo lista todas; el buscador general del sitio indexa sólo las 3 000 más vistas.
- **Una ficha por especie, también en vivo** (`lib/naturaleza/inat-en-vivo.ts`, `components/naturaleza/fichas/EspecieEnVivo.tsx`;
  el usuario: «quiero tener una ficha por especie… si no hay foto, "aún en búsqueda de su foto. ¿La tienes tú? Súbela"»):
  lo que no está preparado (resumen, foto, galería, canto, láminas, dónde y cuándo) se pide desde el navegador a
  iNaturalist y a Commons al abrir la ficha, con las mismas reglas de licencia. Si no hay ninguna foto libre, la ficha lo
  dice y el botón lleva a subirla a iNaturalist con la especie elegida (`/observations/new?taxon_id=`): la comunidad la
  confirma y, con licencia libre, aparece aquí. No se suben fotos a Gobserva: no hay quién las modere.
- **Galería, canto y láminas** (`especies_medios.py`, `components/naturaleza/fichas/MediosEspecie.tsx` y
  `CantoEspecie.tsx`): fotos de observaciones en el Perú con licencia CC0, CC BY o CC BY-SA; el canto con licencia
  abierta de iNaturalist (xeno-canto es casi todo NC y su API pide cuenta); láminas antiguas de Wikimedia Commons de
  dominio público, en el ancho estándar de 500 px, en `public/naturaleza/especies-medios/NN.json` (la ficha los pide desde el navegador: no viajan en el Worker). Se completan para las 2 023 de `especies.json`.
- **Qué la protege** (`especies_legal.py`): DS 004-2014-MINAGRI (fauna), DS 043-2006-AG (flora), el Libro Rojo del
  SERFOR (2018) y los listados CITES del MINAM, en datos de los paquetes de R de Paul E. Santos (MIT); se leen con
  `pyreadr`.
- **Vida marina** (`mar_vida.py`, pestaña de la app del mar): OBIS (zona 190): especies, registros, las 64 amenazadas con
  foto y una grilla de registros en el mapa.
- **Sin dataset abierto**: decomisos o tráfico de fauna por especie (ni SERFOR, ni OSINFOR, ni Fiscalía). GBIF sirve para
  «qué vive aquí» (pendiente), y el Registro de Infractores del SERFOR trae DNI: sólo empresas, si se usa.

## 4c. Velocidad (2026-12-01)

- **La caché de borde:** `naturaleza.gobserva.cloud` entra por el Worker `gobserva-borde`
  (`infrastructure/deploy/cloudflare/gobserva-borde`), que sirve desde la caché del punto de Cloudflare del visitante lo
  que ya armó `vigia-web`. Antes, cada página tardaba 1,3–3,6 s en responder (instancias frías de un Worker de 58 MB);
  desde la caché, 30–60 ms. Se vacía sola en cada deploy de producción (el CI pasa el commit como generación).
- **Sin `headers()` ni `cookies()` en Naturaleza:** la base de los enlaces sale de `baseFija("naturaleza")`
  (`lib/gobserva.ts`, con `NEXT_PUBLIC_GOBSERVA_SUBDOMINIOS=1` en producción), el marco no lee la sesión y el vidrio de la
  cabecera en la portada lo pone el CSS (`.nat-capsula[data-sin-montar]`). Una página nueva usa `baseFija`, nunca
  `baseProducto`: leer cabeceras vuelve a armar la página en cada pedido.
- **Lo que el servidor de producción no alcanza no se pregunta desde el servidor:** el catastro y el SIDEMCAT del
  INGEMMET van desde el navegador (la ficha de concesión esperaba 2 s a que fallara).
- **Consultas del navegador en paralelo:** la ficha de concesión lanza el expediente del SIDEMCAT y los titulares apenas
  abre, junto con el catastro, y las guarda en memoria (`precargarExpediente`, `parte` en `lib/naturaleza/titulares.ts`);
  un error no se guarda.

## 5. Pendiente

| Tema | Estado |
|---|---|
| Conflictos socioambientales | Sólo en PDF; falta decidir si se aprueba un lector de PDF. |
| Plantilla común de fichas | Las fichas ya comparten cifras y navegación, pero no una plantilla única. |
| Error 418 de React en producción | Desde Next 15, algunas cargas con la caché del navegador caliente (~2 %) fallan la hidratación de la raíz y la página se repinta sola. Sin causa hallada; no se reproduce en `next dev`. Descartado (2026-11-30): el service worker (no guarda páginas) y el script de Cloudflare Web Analytics que se inyecta al final del `<body>` (con la etiqueta quitada del HTML: 1 de 72 cargas, igual que sin quitarla). |
| El sitio leyendo de la base D1 | Las tablas están cargadas; falta conectar el sitio. |
| Cortafuegos del MCP | Sigue respondiendo sólo con la cabecera de prueba. |
| Tarea programada de datos | Los scripts se corren a mano; las fuentes diarias se atrasan. |
| Focos de 2025 | El archivo de la NASA pesa la mitad que el de 2024: falta confirmar que esté completo. |
| Derrames, calidad de agua, decomisos | Sin dato abierto o desactualizado. |
| Revisión legal de las leyes | Sin revisar por un abogado. |

## Auditoría de los datos de minería (2026-12-02)

Pedido: «¿no hay datos inventados o falsos, sobre todo en minería?». Resultado: **ningún dato inventado** (sin semillas,
sin `Math.random`; cada JSON tiene su script; el total del REINFO y el conteo del catastro coinciden con la fuente en
vivo). Sí había **lecturas falsas de datos reales**, corregidas:

- **Regiones fuera de la Amazonía** salían «sin minería» (Amazon Mining Watch sólo mide la Amazonía). Ahora la ficha da
  toda la minería del departamento con MapBiomas (`mineriaPaisHa`, el puesto va por esa cifra) y, aparte, la de la
  Amazonía.
- **«Ni el SERNANP ni el satélite registran minería a 25 km»** se decía mirando sólo los 6 mayores focos. Ahora
  `lib/naturaleza/mineria-grilla.ts` suma la grilla de 0,15° (`mineriaCerca`, aproximado) y el texto dice qué mide.
- **REINFO: 22,599 son inscripciones**, no mineros (unos 15,600 RUC distintos: 8,122 personas y 7,478 empresas).
- **Sitios del SERNANP**: 20 activos dentro de áreas (no 22) y cada sitio en el departamento donde cae
  (`lib/naturaleza/geo-departamentos.ts`), no en todos los que toca su área.
- **Ranking de titulares**: fuera quienes no tienen ninguna concesión titulada ni en trámite (el MTC salía primero con
  1,317 derechos de otro estado). La ficha ya no llama «titulada» a lo que no lo es.
- **Rótulos**: la cifra del satélite es «legal e ilegal»; «casi siempre hermanos» y «sin nombres» quitados donde no eran
  ciertos; «S/ 10,000 o más»; 3 700 pedidos por año (no 4 000); OEFA «fiscalización ambiental, hasta abril de 2024»;
  sin porcentaje de candidatos hasta recalcular el total por elección (hoy mezcla elecciones).

Pendiente: recalcular el total de candidatos por elección en `mineria_financia.py` (hace falta la copia de ONPE), las
~15 entidades que la heurística de `titulares_mineros.py` toma por personas, y que «Concesiones alrededor» no se cuente a
sí misma.

## La sección REINFO (2026-12-02)

Pedido: «crea una SECCIÓN ESPECIAL llamada REINFO… pintar en el mapa cuáles concesiones son pedidas por usuarios de
REINFO… qué políticos aprobaron esas leyes, lista de votantes, documentos, prórrogas, historia… vincular con hermanos de
políticos».

- **Datos:** `scripts/naturaleza/reinfo.py` lee la capa pública del REINFO en GEOCATMIN: 22,599 inscripciones vigentes,
  con su punto y el código del derecho minero (`ID_UNIDAD`). Escribe `data/naturaleza/reinfo.json` (resumen) y
  `public/naturaleza/reinfo/` (puntos, quién trabaja cada derecho en 64 partes y el buscador por letra). Las personas,
  con apellido tapado y número ordinal; las empresas, con nombre y RUC 20; nunca un RUC 10 (lo revisa `v2.test.ts`).
- **App** (`/reinfo`, `AppReinfo.tsx`):
  - Un punto por inscripción y, desde el zoom 12, la forma de las concesiones donde trabaja algún inscrito
    (`consultarFormas` del catastro).
  - Una cuenta regresiva al 31-12-2026 y un buscador.
  - La historia (`lib/naturaleza/reinfo-historia.ts`): 18 normas con la fecha de El Peruano y su enlace oficial,
    verificadas una por una. El predictamen a 2028 va marcado «hoy», porque no es ley.
  - Las votaciones de las leyes 31388, 32213 y 32537 por bancada y por congresista, de las actas.
  - La política: aportes y candidaturas, de `mineria_financia.py`.
  - Las empresas, con enlace a Vigía.
- **Familiares de funcionarios** (`scripts/naturaleza/reinfo_familiares.py`): cruza el documento de cada persona del
  REINFO con los parientes que los funcionarios declararon en su DJI (`dji_vinculos` de Vigía, PROD en sólo lectura por
  `tunel_rds.py`). Al 2026-12-02 había 215 vínculos en 100 entidades, entre 102,554 DJI leídas. Se nombra sólo a
  autoridades y directivos (26), con su cargo y entidad; del resto van totales. **El pariente nunca se nombra**, y un
  apellido igual NO cuenta como vínculo. No apareció ningún congresista ni alcalde, pero aún faltan DJI por leer
  (ver la memoria de la captura de DJI).
- **Autoridades electas en el REINFO** (`scripts/naturaleza/reinfo_autoridades.py`): cruce por documento con
  `jne_candidaturas` (resultado «electo») y `jne_autoridades` (vigentes). Al 2026-12-02: 19 electos (11 alcaldes
  distritales, 7 regidores, 1 consejero regional; 15 en funciones). Ningún congresista, senador ni diputado. Otros
  165 inscritos postularon sin ganar. Las autoridades van con nombre: son figuras públicas.
- **Pendiente:** las inscripciones suspendidas. Sólo están en el formulario del MINEM (`pad.minem.gob.pe/REINFO_WEB`,
  sin captcha; su publicación la manda el D.S. 009-2021-EM). Hay que leerlas con calma, página por página.
