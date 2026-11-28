# Gobserva Naturaleza v2 — diagnóstico y plan (Fase 0)

28 de noviembre de 2026 · sin cambios de código · espera aprobación

Este documento responde a la Fase 0 del encargo. Lo que digo del repositorio lo leí en el código; lo que digo de las fuentes nuevas se verificó hoy con peticiones reales (sólo lectura, sin cuentas ni claves, con un User-Agent propio). Donde algo no se pudo verificar, lo dice.

---

## 0. Lo primero: choques entre el encargo y el código

Son ocho. Los cuatro primeros necesitan tu decisión antes de la Fase 1.

| # | El encargo dice | El código tiene | Qué propongo |
|---|---|---|---|
| 1 | Cada archivo lleva `fuente`, `url_fuente`, `fecha_corte` y `generado`. | Los 19 JSON usan `fuente: {nombre, url}`, `actualizado` (fecha de corte) y `consultado` (cuándo se generó). Siete no tienen `fuente` en la raíz (la llevan por bloque o no la llevan): `anp_especies`, `anp_extra`, `especies_lugares`, `mapa`, `mineria`, `portada`, `votaciones`. | **DECISIÓN.** A: conservar los nombres actuales y exigirlos en todos (cambio chico, respeta la convención). B: renombrar a los cuatro del encargo en los 19 archivos, sus 16 scripts y sus tipos (cambio grande, sin beneficio para el visitante). Recomiendo A, con un adaptador `procedencia()` que entregue los cuatro campos al componente `Cifra`. |
| 2 | Tarea programada «por ejemplo, GitHub Actions» que abra un PR con datos nuevos. | El CI es GitLab con un runner local en Docker; GitHub es sólo un espejo que se publica con un script. | Hacerlo con un pipeline programado de GitLab que abra un *merge request*. Mismo resultado, sin infraestructura nueva. |
| 3 | El CI falla si un archivo trae «el nombre de una persona natural». | `votaciones.json` trae nombres de congresistas (actos públicos) y `especies.json` trae el autor de cada foto (la licencia obliga a nombrarlo). No hay forma fiable de detectar un nombre propio por patrón. | **DECISIÓN.** Propongo una lista cerrada de campos donde se permite un nombre (`votos[].congresista`, `foto.autor`) y que el CI falle con cualquier otro campo llamado `titular`, `representante`, `nombre_persona`, etc., más DNI y RUC 10. Es una guardia por esquema, no por adivinar nombres. |
| 4 | Páginas por congresista y buscador que las indexe. | La regla vigente es «no se busca por nombre de persona». | **DECISIÓN.** Un congresista es un cargo público y su voto es un acto público, pero indexarlo en el buscador es buscar por nombre de persona. Opciones: indexarlos; o dar página sólo a las bancadas y dejar a los congresistas dentro de cada votación, como hoy. |
| 5 | «Ninguna cifra va escrita a mano en un componente.» | Hay cifras fijas en la portada y en textos: «+20 000 especies de plantas», «40 años de imágenes», «12 medidas», «0,714 hectáreas» (la cancha). | Las que son datos (plantas, años de imágenes) pasan a un archivo con fuente. Las que son constantes del sitio (número de medidas, tamaño de una cancha) se quedan en código, documentadas en «Cómo leer los datos». |
| 6 | `NATURALEZA.md` en la raíz. | Está en `docs/NATURALEZA.md` y todavía no está en el repositorio. | Dejarlo en `docs/`, junto a los demás, y subirlo con este plan. |
| 7 | Pruebas de snapshot o visuales por ficha, «si el proyecto ya las tiene». | No hay snapshots. Hay pruebas de datos (`lib/naturaleza-datos.test.ts`, 83 en verde con las del resto), una guardia de estilo y un recorrido visual manual en `e2e/visual/` que no corre en el CI. | No agregar snapshots. Sí una prueba de humo en el CI que pida cada ruta y revise código de respuesta (cubre el 404, las redirecciones y el sitemap). |
| 8 | Las especies amenazadas usan coordenadas oscurecidas. | Ya es así: los avistamientos se guardan en cuadros de 0,1° y los oscurecidos por iNaturalist no se asignan a áreas protegidas. | Sin cambio; se agrega una prueba que lo cuide. |

Sobre «sin rastreadores de terceros»: no encontré scripts de terceros en el marco de Naturaleza ni en el marco común de los productos. Sólo los hay en `components/aliados/`, que Naturaleza no usa. No revisé la configuración de Cloudflare (analítica del lado del servidor).

---

## 1. Stack y ciclo de los datos

**Stack**

- Next.js 14.2 (app router) con React 18 y TypeScript 5.5; estilos con Tailwind 3.4 y una escala propia de letra y color (tokens día y noche).
- Mapas con Leaflet 1.9, cargado en diferido dentro de cada app.
- Se publica en Cloudflare Workers con OpenNext. Naturaleza es una carpeta del mismo frontend que los demás productos: `frontend/app/(gobserva)/naturaleza/`.
- Sin base de datos para Naturaleza: todo sale de archivos.

**Cómo se generan los datos**

- 19 archivos JSON en `frontend/data/naturaleza/` (entre 0,5 KB y 370 KB; 2,3 MB en total).
- 16 scripts de Python en `frontend/scripts/naturaleza/`, uno por fuente, más las utilidades comunes de `comun.py` (peticiones con reintentos, paginación de ArcGIS, filtro de personas jurídicas, escritura).
- Se corren a mano. No hay tarea programada.

**Cómo se validan**

- `lib/naturaleza-datos.test.ts`: que las tablas cuadren (sumas, años, ubigeos), que no haya personas naturales en sanciones, que los avistamientos caigan en el Perú y que los aportes no dejen reconocer a nadie.
- `scripts/auditar-estilo.mjs`: guardia de estilo (tamaños, separadores, recortes mudos, voseo).
- `scripts/auditar-limite-cliente.mjs`: que un componente de servidor no use funciones de un módulo de cliente.
- `tsc` sin errores.

**Cómo se publican**

- Push a `main` en GitLab. El pipeline corre `verificar:web` (tsc, pruebas y las dos auditorías) y deja `deploy:web:prod` como paso manual.
- El runner es local (Docker en una PC). Un despliegue tarda entre 8 y 12 minutos y no admite otro proceso pesado a la vez.
- El cortafuegos responde 403 a clientes automáticos; la verificación en producción se hace con una cabecera de prueba.

**Riesgos del stack para la v2**

- **Peso del paquete.** La compilación de OpenNext ocupa 190 MB en disco y los polígonos nuevos (6 398 comunidades, 68 602 concesiones mineras) no caben como JSON importado. Hay que precalcular las superposiciones en los scripts y publicar sólo resúmenes y geometrías simplificadas, o servir las geometrías como archivos estáticos que el mapa pide en diferido.
- **Datos a mano.** Con el indicador de frescura, las fuentes diarias (focos, alertas) se verán «con retraso» casi siempre hasta que exista la tarea programada. Conviene hacer las dos cosas juntas.

---

## 2. Mapa real de rutas frente a `NATURALEZA.md`

Las 32 rutas del código (páginas y puntos de datos) coinciden con el documento. Diferencias:

| Diferencia | Detalle |
|---|---|
| Rutas que existen y el documento menciona sólo de pasada | `/buscar/indice`, `/datos/catalogo`, `/datos/[conjunto]`, `/satelite/aqui`, `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest`, `/opengraph-image`. |
| Vistas que son parámetros, no rutas | `/normas?ver=votos` (Congreso), `/mineria-ilegal?p=aportes` (Aportes), `/deforestacion?ver=historia` (pérdida año por año) y `?p=` en cada app. |
| Dos menús distintos | El marco común lleva un menú de siete entradas y la cabecera propia de Naturaleza otro de ocho más un menú secundario de ocho. La Fase 2 los reemplaza por uno. |
| Cuenta de fichas de sancionados | El documento dice «personas jurídicas» sin número: sale de agrupar el detalle de sanciones y cambia con cada corte. |
| 404 | Cualquier ruta inexistente y cualquier ficha con clave inválida muestran la página correcta pero responden 200. Causa probable: el `loading.tsx` de la raíz del producto hace que la respuesta empiece a enviarse antes de que la página llame a `notFound()`. Lo confirmo en la Fase 1. |

No hay rutas huérfanas ni rutas documentadas que falten.

---

## 3. Componentes repetidos y qué se puede unificar

| Pieza | Dónde se repite hoy | Propuesta |
|---|---|---|
| **Cifra** | `CifraCaja` (8 archivos), una `Cifra` local en `PanelAqui`, las cifras de `Tablero`, y varias rejillas `<dl>` escritas a mano en fichas y apps. | Un solo `Cifra` con valor, unidad, fuente, fecha, frescura, «cómo se calcula» y «citar». `CifraCaja` queda como envoltorio. |
| **Encabezado de ficha** | Región, distrito y área protegida repiten el mismo `<header>` con chips, título, frase, botones y mapa a la derecha. Especie y sancionado tienen variantes propias. | `EncabezadoFicha` con ranuras. Es el primer bloque de la plantilla de la Fase 3. |
| **Series en el tiempo** | Tres gráficos de barras distintos: `BarrasAnios` (áreas), `PerdidaAnual` (hectáreas, interactivo) y barras a mano en sancionado, especie (meses) e incendios (días). | Un `Serie` basado en `PerdidaAnual` (ya tiene foco con teclado y modo acumulado), con «ver como tabla» y «citar». |
| **Barra horizontal con rótulo** | Muchas listas «nombre, barra, valor» escritas a mano (distritos, regiones, departamentos, aportes). | `FilaBarra`. |
| **Mapa del país** | `MapaRegiones` (SVG) se usa en 5 páginas; cada una calcula a mano la proyección de sus puntos. | Mover la proyección dentro del componente (`puntos` en longitud y latitud). |
| **Mapa interactivo** | Las 4 apps y el visor comparten `useMapaBase` y `mapa/capas.ts`, pero cada app repite el panel, la leyenda, las pestañas y el control de años. | Fuera del alcance de la v2 salvo la leyenda y el control de años, que se pueden extraer sin riesgo. |
| **Antes y ahora** | `AntesAhoraLugar` ya es común (área y distrito). | Usarlo también en región, provincia y territorio indígena. |
| **Puertas** | Tres variantes de «tarjeta con ícono, título, detalle y flecha» (ficha de región, ficha de distrito, `PanelAqui`). | `Puerta` única; es el bloque «Alrededor y relacionado». |
| **Copiar** | `CopiarTexto` (hoy, comparador, hectáreas). | Base del botón «Citar». |
| **Buscador** | La lógica ya se comparte entre la cabecera y la portada desde hoy. | Añadir grupos por tipo, ubigeo y tolerancia a errores. |
| **Volver** | `VolverDesde` y `RecordarVista`, comunes. | Sin cambio; se suman las secciones nuevas. |

---

## 4. Evaluación de las fuentes nuevas

Clasificación: **lista** (se puede hacer ya), **con trabajo** (se puede, con el trabajo que se indica) o **no viable** (no se construye; va a «Pendiente»).

### Prioridad A

| # | Sección | Fuente y URL verificada | Formato | Licencia o condiciones | Frecuencia | Cuenta o clave | Clasificación |
|---|---|---|---|---|---|---|---|
| 1 | Historia de incendios | NASA FIRMS, archivos anuales por país: `firms.modaps.eosdis.nasa.gov/data/country/{sensor}/{año}/{sensor}_{año}_Peru.csv`. Verificados MODIS 2001, 2024 y 2025 y VIIRS S-NPP 2012, 2024 y 2025 (93 KB a 8,6 MB). | CSV con latitud, longitud, fecha, confianza y potencia. | Datos abiertos de la NASA; pide citar «NASA FIRMS». | Anual; el año cerrado sale a mediados del siguiente. | No. La API sí exige MAP_KEY, pero no hace falta. | **Lista.** No hay DECISIÓN de clave. Aviso: Terra deja de observar el 1 de diciembre de 2026; la serie MODIS termina ahí. |
| 2 | Territorios indígenas | Ministerio de Cultura (BDPI), WFS `geoservicios.cultura.gob.pe/geoserver/geoprocesamiento/ows`: `mc_localidad_ubigeo` (6 398 polígonos: 3 839 campesinas y 2 558 nativas) y `mc_reserva_piaci_ubigeo` (14: reservas indígenas, territoriales y solicitudes). | GeoJSON por WFS. | Sin licencia explícita; el servicio declara «sin tarifas ni restricciones». La BDPI advierte que es «referencial» y «no constitutiva de derechos»: hay que mostrarlo. | No declarada. | No. | **Lista**, con ese aviso. Sin nombres de personas en los campos. Complemento: `gis.bosques.gob.pe/.../Reservas_PIACI` trae el decreto y la pérdida de bosque por reserva. |
| 2b | Idem, SICNA (IBC) | El portal pide usuario y contraseña. Hay servicios públicos, pero sin licencia. RAISG pide registro y prohíbe alterar los datos. | — | No permite reutilizar. | — | Sí. | **No viable.** Haría falta autorización escrita del IBC. |
| 3a | Concesiones mineras | INGEMMET, `geocatmin.ingemmet.gob.pe/arcgis/rest/services/SERV_CATASTRO_MINERO_WGS84/MapServer/0`: 68 602 polígonos (43 047 titulados). | ArcGIS REST, GeoJSON. | Sin licencia; «carácter referencial y sólo de consulta». | Diaria. | No. | **Con trabajo.** (1) El servicio no pagina: hay que bajar por rangos de identificador. (2) No hay campo de tipo de persona ni RUC: el titular sólo se puede clasificar por la forma societaria del nombre, y todo lo que no calce se trata como «persona natural». (3) El nombre de la concesión a veces es un nombre propio: no se muestra. (4) Por tamaño, se publican superposiciones y resúmenes, no los 68 mil polígonos. |
| 3b | Concesiones forestales | SERFOR, `geo.serfor.gob.pe/geoservicios/rest/services/Servicios_OGC/Modalidad_Acceso/MapServer`: 1 781 concesiones (maderables 447, conservación 162, ecoturismo 51, otros productos 879), más permisos, cesiones y bosques locales. | ArcGIS REST y WFS. | Sin licencia declarada. | No declarada. | No. | **Lista.** Esta versión no trae titular en concesiones, así que no hay nada personal que filtrar. Consecuencia: no se puede decir quién es el titular. |
| 3c | Idem, con titular | OSINFOR, `sisfor.osinfor.gob.pe/.../PUBLICABLE_CATASTROFORESTAL/MapServer/0` (2 764 polígonos) y su CSV en datos abiertos (ODC-BY). | ArcGIS REST; CSV de 74 MB. | ODC-BY el CSV. | Anual el CSV; el servicio, al día. | No. | **Con trabajo.** Trae titular y representante legal: se excluye el representante y el titular pasa por el filtro de personas jurídicas que ya existe. Modalidades y estados sin normalizar. |
| 3d | Lotes de hidrocarburos y ductos | Perupetro, WFS `geoportal.perupetro.com.pe/geoserver/wfs`: `lote_contrato` (31 lotes con operador), `Oleoducto_Norperuano` (6 tramos), `ductos_f` (99). | GeoJSON por WFS. | Sin licencia; «información referencial». | No declarada. | No. | **Lista.** Los operadores son empresas. |
| 4 | Qué hacer si ves algo | Enlaces oficiales verificados hoy (todos responden): ficha y formulario del SINADA (OEFA), ficha y formulario de Alerta SERFOR, ficha del Ministerio Público en gob.pe. | — | — | — | — | **Lista**, con dos límites: el SERNANP no tiene canal de denuncias propio verificable (se remite a su sede o al SINADA), y los formularios del Ministerio Público están tras un captcha (se enlaza su ficha en gob.pe, no el formulario). |
| 5 | Cómo leer los datos | Contenido propio: reúne avisos y glosario que ya existen. | — | — | — | — | **Lista.** |
| — | «A quién acudir aquí» (Fase 3) | `gob.pe/institucion/{oefa,sernanp,serfor,mpfn}/sedes.json`: 32, 47, 29 y 35 sedes con dirección, teléfono y ubigeo. | JSON. | Portal del Estado. | Irregular (fechas de 2023 a 2026). | No. | **Con trabajo, parcial.** Da sedes, no jurisdicciones: sólo se puede decir «la oficina del OEFA de tu región es esta». Algunos registros traen nombres de personas, que se excluyen. La segunda página está vetada por su `robots.txt`: se usa sólo la primera (25 sedes) o se pide permiso. **Fiscalías ambientales: no viable** como dato; sólo hay PDF por distrito fiscal. Jefaturas por área protegida: sin fuente. |

### Prioridad B

| # | Sección | Fuente y URL verificada | Formato | Licencia | Frecuencia | Clasificación |
|---|---|---|---|---|---|---|
| 6 | Conflictos socioambientales | Defensoría del Pueblo, reporte mensual en PDF (verificado el n.º 270, 136 páginas). | PDF con tablas de texto. | No encontrada. | Mensual; el último publicado hoy es el de agosto. | **Con trabajo.** Las tablas resumen (por región y estado; por tipo; socioambientales por actividad) se extraen limpias. No hay tabla que cruce región, actividad y estado: eso exigiría leer caso por caso, y los casos nombran personas, así que no se hace. El nombre del archivo cambia cada mes: hay que leer el listado. Necesita una validación de sumas y una herramienta para leer PDF (**dependencia nueva, a preguntar**: `pdftotext` o una biblioteca de Python en los scripts, no en el sitio). |
| 7 | Congreso | Portal antiguo del Congreso, `www3.congreso.gob.pe/pleno/congresistas/`: tabla HTML con 140 filas y 14 grupos. | HTML. | No encontrada. | Estática. | **Lista para las bancadas** con lo que ya está en `votaciones.json` (no hace falta fuente nueva). Las páginas por congresista dependen del choque n.º 4. |
| 8 | Lo que sí funciona | Programa Bosques, `gis.bosques.gob.pe/.../Interoperabilidad/mecanismo_tdc` (380 comunidades con convenio y su estado) y `mecanismo_pip` (69); concesiones de conservación de SERFOR (162); áreas de conservación regional y privada, que ya están en `anp.json`. | ArcGIS REST. | No encontrada. | No declarada. | **Lista.** «Lugares donde la pérdida bajó» sale de datos propios (hectáreas por departamento y por área protegida). |
| 9 | Petróleo y derrames | OEFA: no existe un registro abierto de emergencias ni derrames. Las carpetas del servidor están vacías y el catálogo de datos abiertos no tiene ninguno. | — | — | — | **Derrames: no viable.** Va a «Pendiente»; la salida es una solicitud de acceso a la información. **Lotes y ductos: lista** (fila 3d), con su superposición con territorios indígenas. La superposición con ríos necesita una capa de ríos que no evalué. |

### Prioridad C

| # | Sección | Fuente y URL verificada | Clasificación |
|---|---|---|---|
| 10 | Agua y ríos | ANA: catálogo de 1 651 puntos de monitoreo, sin concentraciones ni fechas; los resultados están en una aplicación con inicio de sesión. OEFA: CSV de monitoreos de agua en datos abiertos (65 MB, ODC-BY), por campañas de evaluación, no una red fija; no se confirmó que traiga mercurio. | **No viable** como serie comparable, que es lo que pide el encargo. Va a «Pendiente». |
| 11 | Glaciares | INAIGEM, servicios públicos en ArcGIS Online: inventario 2026 (8 420 glaciares, 1 103,5 km² en 20 cordilleras) e inventarios de 1989, 2018, 2020 y 2023; lagunas (8 581). | **Con trabajo.** No hay tabla de superficie por año: se arma comparando inventarios con esquemas distintos, y no se verificó que sean comparables. Licencia: los de 2018 prohíben el uso comercial; los demás no declaran ninguna. Propongo mostrar sólo el inventario vigente por cordillera y el retroceso que ya trae cada glaciar. |
| 12 | Uso del suelo | MapBiomas Perú, colección 4 (1985–2025), xlsx por departamento sin registro, CC BY 4.0. | **Lista por departamento** (gráfico en la ficha de región). **Provincia y distrito: no viable** (exige Earth Engine con cuenta, o un archivo que responde 403). **Capa en el satélite: no viable** por lo mismo. |
| 13 | Tráfico de fauna y madera | SERFOR, anuarios en Excel de 2009 a 2020 (cuadros de intervenciones por departamento y especie). | **Con trabajo y desactualizada**: termina en 2020 y cada año cambia el formato. Propongo no hacerla hasta que haya anuarios recientes. |
| 14 | Historias | Sin fuente nueva. | **Lista** como plantilla más un piloto marcado «borrador». |

**No se pudo verificar** (se confirma al construir cada script): los años intermedios de FIRMS; la licencia expresa de Cultura, INGEMMET, SERFOR, Perupetro y Programa Bosques (sólo hay avisos de «referencial»); la frecuencia real de varias; la bajada completa por páginas de ninguna capa; si el mapa de Google de la Defensoría se actualiza cada mes.

Sobre las licencias: varias fuentes oficiales no declaran ninguna. El sitio ya usa otras en esa situación (Geobosques, SERNANP, REINFO). **DECISIÓN:** ¿se acepta «dato público del Estado sin licencia explícita, con su aviso de referencial y su cita», o sólo fuentes con licencia escrita? Si es lo segundo, de la Prioridad A sólo quedan incendios y el CSV de OSINFOR.

---

## 5. Rutas que cambian de lugar en la navegación

Ninguna URL existente cambia. Cambia dónde aparece cada una:

| Grupo nuevo | Rutas existentes que entran | Rutas nuevas |
|---|---|---|
| **Mapa** | `/satelite` | — («Qué hay donde estoy» es el botón de ubicación, ya existe) |
| **Temas** | `/deforestacion`, `/deforestacion/hectareas`, `/mineria-ilegal`, `/incendios`, `/flora-y-fauna` | `/agua-y-petroleo` (sólo lotes y ductos), `/glaciares` (si se aprueba) |
| **Lugares** | `/regiones`, `/distritos`, `/areas-protegidas`, `/regiones/comparar` | `/provincias`, `/provincias/[ubigeo]`, `/territorios-indigenas`, `/territorios-indigenas/[codigo]` |
| **Quién responde** | `/quien-incumple`, `/normas` | `/quien-responde`, `/concesiones`, `/conflictos`, `/congreso/...`, `/aportes` |
| **Usar los datos** | `/hoy`, `/datos`, `/aprende`, `/fuentes` | `/como-leer`, `/datos/api`, `/novedades` |
| Pie | `/fuentes` | `/que-hacer`, `/como-leer`, `/novedades`, `/datos/api`, `/licencia` |

Tres puntos que tocan URL y por tanto son **DECISIÓN**:

- **Comparar.** Hoy vive en `/regiones/comparar`. Para comparar también distritos y áreas propongo dejar esa ruta y añadirle `?tipo=distrito|area` (por defecto, región), en vez de crear `/comparar`. Así `?a=&b=` sigue igual y no hay redirección.
- **Aportes.** Propongo `/aportes` como página nueva; `/mineria-ilegal?p=aportes` sigue abriendo la pestaña, que queda como resumen con enlace.
- **Congreso.** `/normas?ver=votos` sigue funcionando; `/congreso` sería la entrada nueva. No hace falta redirección.

Bosque: `/deforestacion` ya tiene las tres vistas (alertas, pérdida año por año en el mapa y caminos), pero la pérdida en hectáreas vive aparte en `/deforestacion/hectareas`. Propongo que la pestaña «Bosque perdido» muestre el gráfico de hectáreas dentro de la app y enlace a la página completa.

---

## 6. Plan por fases, ajustado

Tamaño relativo: S (un día o menos), M (dos a cuatro días), L (una semana o más).

| Fase | Qué entra | Tamaño | Riesgos y notas |
|---|---|---|---|
| **1. Cimientos** | 404 real y prueba de rutas; «Aquí» con polígono real para áreas protegidas; `Cifra`; frescura; «Citar»; privacidad en el CI; «ver como tabla». | **L** | El 404 puede exigir quitar el `loading.tsx` de la raíz o resolverlo en el middleware; lo confirmo antes de elegir. Los polígonos de las 265 áreas hay que bajarlos de nuevo (hoy sólo se guarda el rectángulo) y simplificarlos. `Cifra` toca casi todas las páginas: se migra por partes, sección por sección. |
| **2. Navegación y portada** | Menú de cinco grupos, pie nuevo, `/quien-responde`, `/aportes`, Bosque con tres pestañas, comparar distritos y áreas, provincias, buscador mejorado, portada reordenada (sin «Lo que sí funciona», que llega en la 4). | **L** | La cabecera actual es una pieza delicada (vidrio sobre el héroe, menú a 1440 px). «Esta semana» pide «última sanción» y «última norma»: existen en `lib/naturaleza-hoy.ts`. La quinta puerta «Trabajo en el Estado» sólo puede ofrecer el ranking, las descargas y la guía; «a quién derivar» depende de la fuente parcial de sedes. Medir el peso de la portada antes y después. |
| **3. Plantilla de fichas** | Componentes de la plantilla y migración de las seis fichas existentes, una por una. Descargas CSV y JSON por ficha. | **L** | «A quién acudir aquí» sale parcial (oficina regional del OEFA y sede del SERFOR o del SERNANP; fiscalía, no). «Embeber» y RSS por ficha son de la Fase 5: en la 3 quedan los huecos preparados. |
| **4A. Secciones nuevas, prioridad A** | Historia de incendios; territorios indígenas; concesiones (forestales, hidrocarburos y mineras); qué hacer; cómo leer. | **L** | El grueso es el cálculo de superposiciones en los scripts (comunidades × concesiones × áreas × alertas). Necesita una biblioteca geométrica en Python (`shapely`, que `regiones_mapa.py` ya usa). El catastro minero es el de más riesgo: tamaño, sin paginación y titulares por heurística. Propongo hacerlo el último. |
| **4B. Prioridad B** | Conflictos (sólo tablas resumen); bancadas; lo que sí funciona; lotes y ductos. | **M** | Conflictos depende de leer PDF con validación de sumas; si un mes no cuadra, no se publica ese mes. Derrames, fuera. |
| **4C. Prioridad C** | Uso del suelo por departamento (MapBiomas); glaciares, inventario vigente; plantilla de historias con un piloto. | **M** | Agua, tráfico y la capa de MapBiomas en el satélite, fuera. Glaciares depende de la decisión sobre licencias. |
| **5. Herramientas** | `/embed/...`, exportar PNG, `/hoy.xml` y feed por región, OpenAPI y `/datos/api`, MCP 1.3.0, `/novedades`. | **M** | Exportar PNG se puede hacer con SVG y canvas del navegador, sin dependencia nueva. El MCP sigue sin estado. |
| **Cierre** | Actualizar `docs/NATURALEZA.md`; resumen final. | **S** | — |

En paralelo, desde la Fase 1: el pipeline programado de GitLab que corre los scripts y abre un *merge request* con los datos nuevos. Sin él, la frescura marcará retraso en las fuentes diarias.

**Lo que este plan deja fuera desde ya, con su motivo**

| Tema | Motivo |
|---|---|
| SICNA (IBC) y RAISG | Sin licencia que permita reutilizar, o con registro obligatorio. |
| Registro de derrames del OEFA | No existe como dato abierto. |
| Calidad de agua (mercurio y metales) | No hay una serie abierta y comparable. |
| MapBiomas por provincia y distrito, y como capa | Exige una cuenta (Earth Engine). |
| Decomisos de SERFOR | La serie termina en 2020. |
| Fiscalías ambientales por lugar | Sólo hay PDF por distrito fiscal. |
| Cruce de conflictos por región, actividad y estado | Exige leer fichas de casos que nombran personas. |
| Inglés y lenguas originarias | El encargo pide no hacerlo. |

---

## 7. Decisiones que necesito antes de empezar

1. **Nombres de los campos de procedencia** (choque 1): conservar los actuales con un adaptador, o renombrar todo.
2. **Guardia de nombres de personas en el CI** (choque 3): lista cerrada de campos permitidos, u otra regla.
3. **Congresistas** (choque 4): página y buscador por congresista, o sólo bancadas.
4. **Licencias**: aceptar fuentes oficiales sin licencia explícita, con aviso y cita, o exigir licencia escrita.
5. **Lector de PDF** para los conflictos: aprobar la dependencia en los scripts, o dejar la sección fuera.
6. **Rutas**: `?tipo=` en `/regiones/comparar` frente a un `/comparar` nuevo; `/aportes`; `/congreso`.
7. **Tarea programada**: pipeline de GitLab con *merge request*, en lugar de GitHub Actions.
8. **Sedes de gob.pe**: usar sólo la primera página de cada entidad, o pedir permiso para la segunda.

Siguen abiertas las cuatro del encargo: cortafuegos del MCP, datos en base de datos o en archivos, revisión legal de las leyes y traducciones.

---

## 8. Tema nuevo: Mar (pedido el 28 de noviembre, evaluado el mismo día)

Barcos cerca de la costa, contaminación del mar y áreas marinas. Verificado con peticiones reales, sin cuentas ni claves.

| Qué | Fuente y URL verificada | Licencia o condiciones | Cuenta o clave | Clasificación |
|---|---|---|---|---|
| Temperatura del mar y clorofila, a diario | NASA GIBS: `GHRSST_L4_MUR_Sea_Surface_Temperature`, su capa de anomalías y `OCI_PACE_Chlorophyll_a` (teselas probadas, al 27 y 28 de noviembre) | Datos abiertos de la NASA | No | **Lista.** Son capas para el visor satelital, que ya usa GIBS. |
| Áreas marinas protegidas | SERNANP, el mismo servicio de siempre: Dorsal de Nasca, Paracas, San Fernando, Mar Tropical de Grau, Islas y Puntas Guaneras | Las del sitio | No | **Lista.** Ya están en `anp.json`. |
| Las 200 millas | Marine Regions (VLIZ), WFS `geo.vliz.be/geoserver/MarineRegions/wfs`, capa `eez`, Perú: 854 698 km² | CC BY; «sin valor legal» | No | **Lista**, rotulada «referencial». |
| Las 5 millas de la pesca artesanal | MINAM, `geoservidorperu.minam.gob.pe/.../ServicioGeoMAR/MapServer` capa 13 | No encontrada. Es una franja geométrica, no el límite legal de PRODUCE | No | **Con trabajo**: sirve de referencia, con ese aviso. |
| Descargas de anchoveta por puerto | PRODUCE en datosabiertos.gob.pe, CSV de 2023 al segundo trimestre de 2026 | ODC-BY | No | **Lista.** |
| Temperatura del mar en la costa, desde 1970 | IMARPE en datosabiertos.gob.pe, CSV diario por laboratorio costero | ODC-BY | No | **Lista.** |
| Estado sanitario de playas | DIGESA, `veranosaludable.minsa.gob.pe/mapPlayas.php`: 340 playas con su última inspección | No encontrada; no es una API documentada | No | **Con trabajo**: hay que confirmar qué valor es «saludable» y mostrar siempre la fecha. |
| Barcos pesqueros del Perú (SISESAT) | PRODUCE en datosabiertos.gob.pe, CSV de 6,95 GB, sólo 2023 | ODC-BY | No | **Con trabajo**: el identificador es por transmisión, no por nave: da densidad, no rutas. Un solo año. |
| Posibles manchas de petróleo en el mar | SkyTruth Cerulean, API abierta `api.cerulean.skytruth.org`: 10 328 detecciones frente al Perú de 2022 a ayer | CC BY-SA 4.0 y uso limitado a conservación ambiental | No | **DECISIÓN** por licencia. Exige decir «posibles manchas», nunca «derrames confirmados»; el barco asociado es un candidato del modelo, no un culpable. |
| Barcos por AIS, flotas extranjeras, barcos «oscuros» por radar | Global Fishing Watch, API v3 | CC BY-NC 4.0: sólo uso no comercial | **Sí**: token gratis con cuenta, que no puede ir en el navegador | **DECISIÓN** por clave y por licencia. Sin token sólo hay un histórico anual en Zenodo (esfuerzo pesquero 2012–2024, sin radar ni eventos). |
| Derrames en puertos 2008–2017 | MTC-APN en datosabiertos.gob.pe, xlsx | ODC-BY | No | **Con trabajo**: histórico, sin abrir. |
| Basura marina y microplásticos | Sin conjunto abierto | — | — | **No viable.** |
| Registro de naves y estado de puertos (DICAPI) | Bloqueado o sin punto de datos | — | — | **No viable**; además expondría propietarios. |

Las señales de los barcos (AIS) son públicas, pero el dato ordenado lo publica Global Fishing Watch con dos condiciones que chocan con las reglas del encargo: pide una clave y prohíbe el uso comercial. Si Gobserva vuelve a cobrar, habría que pedirles permiso.

**Propuesta de sección «Mar» sin esperar decisiones:** capas de temperatura y clorofila en el satélite, las 200 millas y las 5 millas, las áreas marinas protegidas con su ficha, las descargas de anchoveta por puerto, la temperatura del mar desde 1970 y las playas de DIGESA. **Con decisión tuya:** las posibles manchas de petróleo (Cerulean) y los barcos (Global Fishing Watch).
