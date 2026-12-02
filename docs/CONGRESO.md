# Congreso

La sección `/app/congreso` de Vigía (desde el 2026-12-02): todas las personas que pasaron por el Congreso desde el año
2000 y el Senado y la Cámara de Diputados de 2026-2031, cada una con su ficha (`/app/congreso/<id>`).

## Datos

Tres scripts, en orden. Los dos primeros sólo leen fuentes públicas, de a un pedido con pausa y con el User-Agent de
Gobserva; el tercero lee la base de PROD en sólo lectura.

| Script | Fuente | Salida |
| --- | --- | --- |
| `frontend/scripts/congreso/congresistas.py` | Portal del Congreso (`www3.congreso.gob.pe/pleno/congresistas`, periodos 2000-2001 a 2021-2026: la lista y la ficha de cada uno) y la API de WordPress del Senado y de Diputados (2026-2031) | `frontend/data/congreso/crudo_congresistas.json` |
| `frontend/scripts/congreso/proyectos.py` | API del portal de proyectos de ley (`api.congreso.gob.pe/spley-portal-service`): todos los proyectos de 2021-2026 y 2026-2031 y, por cada autor, los que firmó como autor, coautor o adherente | `frontend/data/congreso/crudo_proyectos.json` |
| `frontend/scripts/congreso/votos_2026.py` | Las actas «Asistencia y votación» del Pleno del Senado y de Diputados 2026-2031, en la biblioteca de medios de cada web (WordPress). Sólo las que traen texto (las PROVISIONAL y algunas firmadas); las escaneadas quedan pendientes de OCR. La marca del voto es un carácter Wingdings 2 bajo la columna SI, NO o ABST.; el reporte del sistema electrónico trae «GRUPO APELLIDOS, NOMBRES VOTO». Cada votación se compara con su resultado oficial («cuadra») | `frontend/data/congreso/votos_2026.json` (y los PDF en `data/congreso/actas/`) |
| `frontend/scripts/congreso/fichas.py` | Los dos anteriores, los votos nominales de `data/naturaleza/votaciones.json` y la base (JNE, partido_politico, funcionario_resumen, visitas_entidades) | `frontend/public/congreso/indice.json` y `frontend/public/congreso/fichas/NN.json` (64 partes) |

Para actualizar: correr los cuatro (congresistas, proyectos, votos_2026 y fichas), `npm test` (la guardia `lib/congreso.test.ts`) y subir. Los crudos
(`data/congreso/crudo_*.json`, unos 9 MB), las actas en PDF y `votos_2026.json` no van al repositorio: los rearman los scripts.

## Reglas

- **Nombres completos**: congresistas, senadores y diputados son autoridades electas.
- **Nunca un documento**: el cruce con el JNE se hace por documento dentro de `fichas.py`; a los archivos públicos sólo
  llega el resultado. La prueba falla si aparece un campo `dni`, `doc` o `llave`, o un valor con forma de DNI o RUC 10.
- **Empate con el JNE**: dentro de la elección de su periodo (2016 y 2020 para 2016-2021, 2021, 2026) por nombre; antes
  de 2016, sólo si el nombre completo es idéntico y único. La ficha dice cómo se empató.
- **Visitas**: sólo el número por año y las organizaciones que dijeron representar (tipo `privada` o `publica`); nunca el
  nombre de quien visitó.
- **Cruces**: los de `partido_politico` (empresas, órdenes, familiares declarados, sanciones), con sus textos de
  `lib/politicos.ts`. Un cruce es un hecho para revisar, no una acusación.
- **Lo que no se toca**: `www2.congreso.gob.pe` (su robots.txt lo prohíbe; ahí están los proyectos y votos de antes de
  2021) y la exportación del portal de proyectos (pide reCAPTCHA). Los votos se leen de las actas, ley por ley.

## Pendiente

- Votos de 2021-2026 más allá de las cuatro leyes forestales y mineras (actas en PDF) y las actas 2026 que sólo están escaneadas (OCR).
- Las actas que una cámara sube de la otra o de sesiones conjuntas se descartan por el tamaño de sus listas.
- Fotos oficiales de 2026-2031 (la web de cada cámara las tiene como `featured_media`).
