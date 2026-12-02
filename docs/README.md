# Documentación de Vigía

Qué hay en esta carpeta y qué está al día (revisado el 25 de noviembre de 2026). Para empezar: el
[README](../README.md), [ARQUITECTURA.md](../ARQUITECTURA.md) y [CONTRIBUTING.md](../CONTRIBUTING.md).

## Vigente

### Cómo está hecho

- [ARQUITECTURA.md](../ARQUITECTURA.md): qué hace cada pieza, dónde corre, cómo fluye un contrato y cómo se despliega.
- [OBSERVABILITY.md](../OBSERVABILITY.md): registros, cola en vivo, libros de costo, pruebas de calidad y la página `/metricas`.
- [DEV.md](DEV.md): el entorno DEV, con su propia base y sus propios Workers.
- [PROVEEDORES.md](PROVEEDORES.md): dónde corre cada componente y cómo volver a Google Cloud por componente.
- [design/RAG_NORMATIVO_V2.md](design/RAG_NORMATIVO_V2.md): el buscador de normas por fecha y jerarquía, en la propia base.
- [MAPA_INTERACTIVO.md](MAPA_INTERACTIVO.md): cómo está dibujado el mapa del Perú con d3-geo (guía de septiembre de 2026).

### Datos y señales

- [DATA.md](DATA.md): de dónde sale cada dato, con qué se carga y dónde queda.
- [DATOS_Y_SENALES.md](DATOS_Y_SENALES.md): el inventario de datos, banderas y cruces.
- [DATASET_MAP.md](DATASET_MAP.md): las tablas de los datos abiertos del OECE, una por una.
- [DOCUMENTOS_SEACE.md](DOCUMENTOS_SEACE.md): qué documentos publica el SEACE por proceso y qué trae cada uno.
- [EMPRESAS.md](EMPRESAS.md): la ficha de cada empresa que ganó, postuló o recibió órdenes del Estado.
- [PERSONAS.md](PERSONAS.md): personas contratadas, planillas y plazas CAS.
- [CORRUPCION.md](CORRUPCION.md): lo que la Contraloría y la Procuraduría ya investigaron o juzgaron.
- [PRIVACIDAD.md](PRIVACIDAD.md): qué datos personales salen al público y cuáles no.
- [MARCO_NORMATIVO.md](MARCO_NORMATIVO.md): el marco legal de las contrataciones públicas (al 14 de junio de 2026).

### Productos de Gobserva

- [SALUD.md](SALUD.md) y [salud/datos.md](salud/datos.md): Gobserva Salud y sus fuentes.
- [automatizacion_cas.md](automatizacion_cas.md) y [fuentes_bases_cas.md](fuentes_bases_cas.md): Gobserva Empleo, las bases CAS y de dónde salen.
- [PLAN.md](PLAN.md): el plan de la app de Gobserva Licitaciones.

### Proyecto y comunicación

- [business/vigia_proyecto.md](business/vigia_proyecto.md): el dossier del proyecto, con cifras fechadas.
- [campanas/](campanas/): textos y guiones para redes sociales.
- [img/](img/): las imágenes del README y de los documentos.

## Histórico

- [PLAN_VISUAL.md](PLAN_VISUAL.md): el plan de mejora visual del frontend (22 de octubre de 2026); sus reglas siguen en
  la guardia de estilo (`npm run auditar:estilo`).
- [design/](design/): `CUENTAS.md` (con cuenta y sin cuenta) y `RAG_NORMATIVO_V2.md` (el RAG normativo vigente).
- [auditoria-producto/](auditoria-producto/): la auditoría de producto y la visual completa (12 y 13 de noviembre de 2026).

El 2 de diciembre de 2026 se retiraron del repositorio los documentos de versiones anteriores, casi todos de cuando Vigía
corría en Google Cloud: `SOLUCION.md`, `vigia_peru.md`, `propuesta_flujo_trabajo.md`, la entrega al hackathon
(`docs/hackathon/`), los planes de septiembre (`docs/superpowers/`), los diseños de septiembre (`docs/design/`, salvo
los dos de arriba, con sus capturas y la revisión manual de 10 contratos), la prueba A/B de modelos, la propuesta de
agentes ADK, la auditoría visual del 18 de octubre y los informes generados de `docs/auditoria-ui/`. Siguen en el
historial de git: `git log --diff-filter=D --name-only -- docs` los lista y `git show <commit>^:<ruta>` los muestra.
